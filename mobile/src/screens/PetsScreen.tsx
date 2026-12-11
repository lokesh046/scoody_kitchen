import React, { useState, useEffect, useCallback, useMemo, useRef, memo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  Platform,
  Alert,
  ActivityIndicator,
  RefreshControl,
  Image as RNImage,
  Linking,
} from 'react-native';
import { Image } from 'expo-image';
import AIDogIcon from '../components/AIDogIcon';
import SafeAreaView from '../components/FeatureSafeArea';
import {
  PawPrint,
  Plus,
  Sparkles,
  Check,
  AlertCircle,
  Camera,
  Stethoscope,
  FileText,
  Paperclip,
  FileType as PdfIcon,
  Image as ImageIcon,
  Trash2,
} from 'lucide-react-native';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { useFonts, Outfit_700Bold, Outfit_600SemiBold } from '@expo-google-fonts/outfit';
import { Quicksand_400Regular, Quicksand_700Bold } from '@expo-google-fonts/quicksand';
import { COLORS } from '../theme/colors';
import { LEDGER_MONO } from '../theme/typography';
import { PetProfile } from '../types';
import {
  fetchMyPets,
  createPet,
  updatePet as apiUpdatePet,
  deletePet,
  fetchPetHealthRecords,
  HealthRecord,
  fetchPetDocuments,
  uploadPetDocument,
  deletePetDocument,
  PetDocumentResponse,
} from '../api/pets';
import { uploadAvatarImage } from '../api/auth';
import { getOptimizedImageUrl, IMAGE_SIZE } from '../utils/cloudinaryImage';
import { useAuthStore } from '../store/authStore';
import { usePetStore } from '../store/petStore';
import { tabPrefetchCache } from '../services/tabPrefetch';
import { ScreenHeader, headerActionStyle, HEADER_GOLD } from '../components/ScreenHeader';
import PetVisionModal from '../components/PetVisionModal';
import { useResponsive } from '../hooks/useResponsive';
import ResponsiveContainer from '../components/ResponsiveContainer';
import { useFeatureFlag, useFeatureFlagFallback } from '../hooks/useFeatureFlag';
import VaccinationsModal from '../components/vaccination/VaccinationsModal';
import VaccinationHistoryModal from '../components/vaccination/VaccinationHistoryModal';
import { fetchVaccinations, type VaccinationOverview } from '../api/vaccinations';
import { estimateWeightKg } from '../utils/estimateWeight';
import { useFocusRefresh } from '../hooks/useFocusRefresh';
import {
  CompanionSelectorTab,
  CompanionLedgerCard,
  CompanionTargetGrid,
  HealthRecordCard,
  PetDossierModal,
  PetWelcomeCelebration,
  DeletePetConfirmModal,
} from '../components/PetCards';

// DESIGN.md's brand faces: Outfit for display/headings, Quicksand for body copy.
// Ledger Monospace Rule now uses the shared Courier Prime token (see
// theme/typography.ts) instead of falling back to the platform system
// monospace, matching every other screen and the web frontend.
const FONT_DISPLAY = 'Outfit_700Bold';
const FONT_DISPLAY_SEMIBOLD = 'Outfit_600SemiBold';
const FONT_BODY = 'Quicksand_400Regular';
const FONT_BODY_BOLD = 'Quicksand_700Bold';
// --- Main Pets Screen ---

export default function PetsScreen({ navigation, route }: any) {
  // Loads the brand faces once; Text using FONT_DISPLAY/FONT_BODY renders in
  // the system font until this resolves, then re-renders automatically.
  useFonts({ Outfit_700Bold, Outfit_600SemiBold, Quicksand_400Regular, Quicksand_700Bold });
  const { user, isGuest } = useAuthStore();
  const { pets, setPets, addPet, updatePet: storeUpdatePet, removePet } = usePetStore();
  const { isTablet } = useResponsive();
  const isPhotoUploadEnabled = useFeatureFlag('pets_photo_upload', true);
  const isVaccinationsEnabled = useFeatureFlag('pets_vaccinations', false);
  // "Book Vet Consultation" follows the same flag as the Vet tab; the hidden Telemedicine alias route
  // skips the tab's own gate, so the check has to happen here.
  const isConsultationsEnabled = useFeatureFlag('consultations_booking', true);
  const consultationsFallback = useFeatureFlagFallback('consultations_booking');

  const [selectedPetId, setSelectedPetId] = useState<number | null>(null);
  // If the app-boot prefetch already wrote pets into the shared store before
  // this screen mounted, skip the spinner entirely instead of hiding
  // already-available data behind one.
  const [loading, setLoading] = useState(() => pets.length === 0);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Clinical Health Records State
  const [healthRecords, setHealthRecords] = useState<HealthRecord[]>([]);
  const [loadingRecords, setLoadingRecords] = useState(false);
  const [recordsErrorMsg, setRecordsErrorMsg] = useState('');

  // Pet Documents (lab reports, prescriptions, etc.) State
  const [petDocuments, setPetDocuments] = useState<PetDocumentResponse[]>([]);
  const [loadingPetDocuments, setLoadingPetDocuments] = useState(false);
  const [uploadingPetDocument, setUploadingPetDocument] = useState(false);
  const [deletingDocumentId, setDeletingDocumentId] = useState<number | null>(null);

  // Add / Edit Pet Modal State
  const [modalMode, setModalMode] = useState<'add' | 'edit'>('add');
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [petToEdit, setPetToEdit] = useState<PetProfile | null>(null);
  const [visionPrefill, setVisionPrefill] = useState<{
    species?: string;
    breed?: string;
    imageUrl?: string;
    weight?: number;
  } | null>(null);
  // Bumped only on a genuinely new dossier session (see PetDossierModal's
  // sessionId prop) — returning from an AI Vision scan mid-session must not
  // bump this, or the form resets and silently discards what was typed.
  const [dossierSessionId, setDossierSessionId] = useState(0);
  // Drives the post-registration celebration in place of a plain Alert.
  const [celebratingPet, setCelebratingPet] = useState<PetProfile | null>(null);
  // Vaccinations: the full screen, and the mandatory history step for an older pet that was just added.
  const [vaccinationsOpen, setVaccinationsOpen] = useState(false);
  const [historyGate, setHistoryGate] = useState<{ pet: PetProfile; overview: VaccinationOverview } | null>(null);
  // Drives the branded, type-to-confirm destructive sheet in place of a
  // plain Alert.alert for the one irreversible action on this screen.
  const [pendingDeletePet, setPendingDeletePet] = useState<{ id: number; name: string } | null>(null);
  const [isDeletingPet, setIsDeletingPet] = useState(false);

  // AI Pet Vision Scanner Modal State
  const [isVisionModalVisible, setIsVisionModalVisible] = useState(false);
  // True only while the scanner was opened from inside an in-progress
  // add/edit dossier session, so we know to resume that same session
  // (preserving modalMode/petToEdit/typed fields) instead of starting fresh.
  const isResumingFromVisionRef = useRef(false);

  // Seeded from the app-boot prefetch (see services/tabPrefetch.ts) so this
  // screen's mount-time fetch recognizes already-fresh data (already
  // written into usePetStore by that prefetch) and skips a redundant,
  // immediate refetch right after mount.
  const petsLastFetchedRef = useRef(tabPrefetchCache.petsFetchedAt || 0);
  const loadPets = useCallback(
    async (force = false) => {
      if (!user && isGuest) {
        setLoading(false);
        setRefreshing(false);
        return;
      }
      // Skip refetching if we already have a recent copy — avoids a redundant
      // network round-trip every time this tab regains focus.
      if (!force && Date.now() - petsLastFetchedRef.current < 12000) {
        setLoading(false);
        setRefreshing(false);
        return;
      }

      setErrorMsg('');
      try {
        const serverPets = await fetchMyPets();
        setPets(serverPets || []);
        petsLastFetchedRef.current = Date.now();
        if (serverPets && serverPets.length > 0) {
          setSelectedPetId((prev) => {
            if (!prev || !serverPets.some((p) => p.id === prev)) {
              return serverPets[0].id;
            }
            return prev;
          });
        }
      } catch (err: any) {
        console.log('Error fetching pets:', err);
        setErrorMsg('Could not fetch pets from the backend API.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [user, isGuest, setPets]
  );

  const loadHealthRecords = useCallback(async (petId: number) => {
    setLoadingRecords(true);
    setRecordsErrorMsg('');
    try {
      const data = await fetchPetHealthRecords(petId);
      setHealthRecords(data?.records || []);
    } catch (err) {
      console.log('Error fetching pet health records:', err);
      setHealthRecords([]);
      setRecordsErrorMsg("Couldn't load health records right now. Check your connection and try again.");
    } finally {
      setLoadingRecords(false);
    }
  }, []);

  const loadPetDocuments = useCallback(async (petId: number) => {
    setLoadingPetDocuments(true);
    try {
      const docs = await fetchPetDocuments(petId);
      setPetDocuments(docs);
    } catch (err) {
      console.log('Error fetching pet documents:', err);
      setPetDocuments([]);
    } finally {
      setLoadingPetDocuments(false);
    }
  }, []);

  // Initial load
  useEffect(() => {
    loadPets();
  }, [loadPets]);

  // Sync pets & records when tab is focused
  useFocusRefresh(() => {
    if (user && !isGuest) {
      loadPets();
    }
  }, `${user?.id ?? ''}-${isGuest}`);

  const currentPet = useMemo(
    () => pets.find((p) => p.id === selectedPetId) || pets[0] || null,
    [pets, selectedPetId]
  );

  useEffect(() => {
    if (currentPet?.id) {
      loadHealthRecords(currentPet.id);
      loadPetDocuments(currentPet.id);
    } else {
      setHealthRecords([]);
      setPetDocuments([]);
    }
  }, [currentPet?.id, loadHealthRecords, loadPetDocuments]);

  const handleUploadPetDocument = useCallback(() => {
    if (!currentPet || uploadingPetDocument) return;
    const petId = currentPet.id;
    Alert.alert('Upload Document', `Share a lab report or other record for ${currentPet.name}`, [
      {
        text: 'Choose Photo',
        onPress: async () => {
          try {
            const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85 });
            if (res.canceled || !res.assets[0]) return;
            const asset = res.assets[0];
            setUploadingPetDocument(true);
            await uploadPetDocument(petId, {
              uri: asset.uri,
              name: asset.fileName || `document-${Date.now()}.jpg`,
              type: asset.mimeType || 'image/jpeg',
            });
            await loadPetDocuments(petId);
          } catch {
            Alert.alert('Upload Failed', 'Could not upload your document. Please try again.');
          } finally {
            setUploadingPetDocument(false);
          }
        },
      },
      {
        text: 'Choose PDF',
        onPress: async () => {
          try {
            const res = await DocumentPicker.getDocumentAsync({ type: ['application/pdf'] });
            if (res.canceled || !res.assets[0]) return;
            const asset = res.assets[0];
            setUploadingPetDocument(true);
            await uploadPetDocument(petId, {
              uri: asset.uri,
              name: asset.name || `document-${Date.now()}.pdf`,
              type: asset.mimeType || 'application/pdf',
            });
            await loadPetDocuments(petId);
          } catch {
            Alert.alert('Upload Failed', 'Could not upload your document. Please try again.');
          } finally {
            setUploadingPetDocument(false);
          }
        },
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }, [currentPet, uploadingPetDocument, loadPetDocuments]);

  const handleDeletePetDocument = useCallback((doc: PetDocumentResponse) => {
    if (!currentPet || deletingDocumentId) return;
    Alert.alert('Delete Document', `Remove "${doc.original_filename}"? This cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setDeletingDocumentId(doc.id);
          try {
            await deletePetDocument(currentPet.id, doc.id);
            setPetDocuments((prev) => prev.filter((d) => d.id !== doc.id));
          } catch {
            Alert.alert('Delete Failed', 'Could not delete this document. Please try again.');
          } finally {
            setDeletingDocumentId(null);
          }
        },
      },
    ]);
  }, [currentPet, deletingDocumentId]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadPets(true);
    if (currentPet?.id) {
      loadHealthRecords(currentPet.id);
      loadPetDocuments(currentPet.id);
    }
  }, [loadPets, currentPet?.id, loadHealthRecords, loadPetDocuments]);

  const openAddModal = useCallback(() => {
    setModalMode('add');
    setPetToEdit(null);
    setVisionPrefill(null);
    setDossierSessionId((id) => id + 1);
    setIsModalVisible(true);
  }, []);

  const openEditModal = useCallback((pet?: PetProfile) => {
    const target = pet || currentPet;
    if (!target) return;
    setModalMode('edit');
    setPetToEdit(target);
    setVisionPrefill(null);
    setDossierSessionId((id) => id + 1);
    setIsModalVisible(true);
  }, [currentPet]);

  const handleApplyVisionDetails = useCallback((details: {
    species: string;
    breed: string;
    imageUrl?: string;
    careInsights?: any;
  }) => {
    if (isResumingFromVisionRef.current) {
      // Scanned from inside an in-progress add/edit form — return to that
      // exact session (modalMode/petToEdit untouched) instead of starting fresh.
      isResumingFromVisionRef.current = false;
    } else {
      // Scanned standalone (e.g. from the empty state) — this always starts
      // a brand new Add session.
      setModalMode('add');
      setPetToEdit(null);
      setDossierSessionId((id) => id + 1);
    }
    setVisionPrefill({
      species: details.species,
      breed: details.breed,
      imageUrl: details.imageUrl,
      weight: estimateWeightKg(details.careInsights?.adult_size_category),
    });
    // Android drops a Modal that opens while another one is still closing, so close the scanner
    // first and open the form once it is gone (same pause as handleOpenVisionFromModal).
    setIsVisionModalVisible(false);
    setTimeout(() => setIsModalVisible(true), 350);
  }, []);

  // A scan started from the Home screen ("Identify Your Pet") arrives here as route params:
  // open the Add Pet form pre-filled with the scanned breed, then clear the params so it only runs once.
  const homeVisionDetails = route?.params?.visionDetails;
  const homeVisionNonce = route?.params?.visionNonce;
  useEffect(() => {
    if (!homeVisionDetails) return;
    handleApplyVisionDetails(homeVisionDetails);
    navigation.setParams?.({ visionDetails: undefined, visionNonce: undefined });
  }, [homeVisionNonce]); // eslint-disable-line react-hooks/exhaustive-deps

  const saveDirectPhoto = useCallback(async (pet: PetProfile, uri: string) => {
    try {
      const uploadRes = await uploadAvatarImage(uri);
      const updated = await apiUpdatePet(pet.id, { profile_image_url: uploadRes.url });
      storeUpdatePet(pet.id, updated);
      Alert.alert('Photo Updated', `${pet.name}'s photo has been saved.`);
    } catch {
      Alert.alert('Upload Failed', 'Could not upload pet photo.');
    }
  }, [storeUpdatePet]);

  const handleDirectPhoto = useCallback((pet: PetProfile) => {
    Alert.alert('Update Pet Photo', `Choose a photo for ${pet.name}`, [
      {
        text: 'Take Photo',
        onPress: async () => {
          try {
            const perm = await ImagePicker.requestCameraPermissionsAsync();
            if (!perm.granted) return;
            const res = await ImagePicker.launchCameraAsync({
              allowsEditing: true,
              aspect: [1, 1],
              quality: 0.85,
            });
            if (!res.canceled && res.assets[0]) {
              saveDirectPhoto(pet, res.assets[0].uri);
            }
          } catch (e) {
            console.log('Direct camera error:', e);
          }
        },
      },
      {
        text: 'Choose from Gallery',
        onPress: async () => {
          try {
            const res = await ImagePicker.launchImageLibraryAsync({
              mediaTypes: ['images'],
              allowsEditing: true,
              aspect: [1, 1],
              quality: 0.85,
            });
            if (!res.canceled && res.assets[0]) {
              saveDirectPhoto(pet, res.assets[0].uri);
            }
          } catch (e) {
            console.log('Direct gallery error:', e);
          }
        },
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }, [saveDirectPhoto]);

  const handleSavePetData = useCallback(async (data: {
    name: string;
    species: string;
    breed?: string;
    gender: string;
    weight: number;
    date_of_birth?: string;
    profile_image_url?: string;
    microchip_number?: string | null;
    category?: string | null;
  }) => {
    if (modalMode === 'add') {
      const newPet = await createPet(data);
      addPet(newPet);
      setSelectedPetId(newPet.id);
      setIsModalVisible(false);
      let gate: { pet: PetProfile; overview: VaccinationOverview } | null = null;
      if (isVaccinationsEnabled) {
        try {
          const overview = await fetchVaccinations(newPet.id);
          if (overview.supported && overview.history_required && !overview.history_complete) gate = { pet: newPet, overview };
        } catch { /* if this check fails, don't block adding the pet */ }
      }
      if (gate) {
        // Android drops a Modal that opens while another is still closing, so wait for the form to go.
        const g = gate;
        setTimeout(() => setHistoryGate(g), 350);
      } else {
        setCelebratingPet(newPet);
      }
    } else if (modalMode === 'edit' && petToEdit) {
      const updated = await apiUpdatePet(petToEdit.id, data);
      storeUpdatePet(petToEdit.id, updated);
      setIsModalVisible(false);
      Alert.alert('Pet Ledger Updated', `${updated.name}'s details were updated.`);
    }
  }, [modalMode, petToEdit, addPet, storeUpdatePet, isVaccinationsEnabled]);

  const handleDeletePet = useCallback((petId: number, petName: string) => {
    setPendingDeletePet({ id: petId, name: petName });
  }, []);

  const handleCancelDeletePet = useCallback(() => {
    if (isDeletingPet) return; // don't let a background dismiss abandon an in-flight delete
    setPendingDeletePet(null);
  }, [isDeletingPet]);

  const handleConfirmDeletePet = useCallback(async () => {
    if (!pendingDeletePet) return;
    const { id: petId, name: petName } = pendingDeletePet;
    setIsDeletingPet(true);
    try {
      await deletePet(petId);
      removePet(petId);
      const remaining = pets.filter((p) => p.id !== petId);
      setSelectedPetId(remaining.length > 0 ? remaining[0].id : null);
      setPendingDeletePet(null);
      Alert.alert('Pet Removed', `${petName}'s profile has been removed.`);
    } catch {
      Alert.alert('Error', 'Failed to delete pet.');
    } finally {
      setIsDeletingPet(false);
    }
  }, [pendingDeletePet, pets, removePet]);

  const handleOpenVisionFromModal = useCallback(() => {
    isResumingFromVisionRef.current = true;
    setIsModalVisible(false);
    setTimeout(() => setIsVisionModalVisible(true), 250);
  }, []);

  // Cancelling the scanner (no result applied) should return the user to
  // their in-progress dossier form exactly as they left it, not strand them
  // with no modal open and no way back except a button that wipes the form.
  const handleCloseVisionModal = useCallback(() => {
    setIsVisionModalVisible(false);
    if (isResumingFromVisionRef.current) {
      isResumingFromVisionRef.current = false;
      setIsModalVisible(true);
    }
  }, []);

  // Stable references for PetDossierModal/PetWelcomeCelebration's onClose —
  // both are memo()'d specifically so typing/animating inside them doesn't
  // re-render the rest of this screen; an inline arrow here would hand them
  // a new prop identity every render and quietly defeat that memoization.
  const handleCloseDossierModal = useCallback(() => setIsModalVisible(false), []);
  const handleDismissCelebration = useCallback(() => setCelebratingPet(null), []);

  const handleOpenAIConsult = useCallback(() => {
    if (!currentPet) return;
    const weightVal = currentPet.weight || currentPet.weight_kg || 15;
    navigation.navigate('Chatbot', {
      initialQuery: `What is the best diet and feeding plan for my dog ${currentPet.name} (${currentPet.breed || 'Dog'}, ${weightVal}kg)?`,
    });
  }, [currentPet, navigation]);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* Compact toolbar; the pet roster scrolls with the page. */}
      <ScreenHeader
        title="Know Your Pet"
        rightContent={
          <TouchableOpacity
            style={[styles.addPetBtn, headerActionStyle]}
            onPress={openAddModal}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Register a new pet"
          >
            <Plus size={20} color={HEADER_GOLD} strokeWidth={2.5} />
          </TouchableOpacity>
        }
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollBody}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.coffee]} />
        }
      >
        <ResponsiveContainer maxWidth={960} style={styles.sectionsColumn}>
        {
          pets.length > 0 && (
            <View style={styles.rosterRow}>
              <View style={styles.rosterStack}>
                {pets.slice(0, 3).map((p, idx) => (
                  <View
                    key={p.id}
                    style={[
                      styles.rosterAvatarWrap,
                      { marginLeft: idx === 0 ? 0 : -10, zIndex: 3 - idx },
                    ]}
                  >
                    {p.profile_image_url ? (
                      <Image
                        source={{ uri: getOptimizedImageUrl(p.profile_image_url, IMAGE_SIZE.avatarThumb) }}
                        style={styles.rosterAvatarImg}
                        contentFit="cover"
                        cachePolicy="memory-disk"
                      />
                    ) : (
                      <View style={styles.rosterAvatarFallback}>
                        <PawPrint size={10} color={COLORS.brandGold} />
                      </View>
                    )}
                  </View>
                ))}
              </View>
              <Text style={styles.rosterCountText}>{pets.length} Registered</Text>
            </View>
          )
        }

        {loading ? (
          <View style={styles.centerContainer}>
            <ActivityIndicator size="large" color={COLORS.coffee} />
            <Text style={styles.loadingText}>Fetching pet registry...</Text>
          </View>
        ) : errorMsg ? (
          <View style={styles.errorContainer}>
            <AlertCircle size={28} color="#C25E48" />
            <Text style={styles.errorText}>{errorMsg}</Text>
            <TouchableOpacity
              style={styles.retryBtn}
              onPress={() => loadPets(true)}
              accessibilityRole="button"
              accessibilityLabel="Retry"
            >
              <Text style={styles.retryBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : pets.length === 0 ? (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconCircle}>
              <PawPrint size={36} color={COLORS.brandGold} fill={COLORS.brandGold} />
            </View>
            <Text style={styles.emptyTitle}>No Pets Registered</Text>
            <Text style={styles.emptySub}>
              Register your dog to monitor clinical health history, calculate daily metabolic targets, and tailor kitchen recipes.
            </Text>
            <TouchableOpacity
              style={styles.primaryAddBtn}
              onPress={openAddModal}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Register pet"
            >
              <Plus size={16} color="#FFFFFF" strokeWidth={2.5} />
              <Text style={styles.primaryAddBtnText}>Register Pet</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.primaryAddBtn, styles.visionEmptyBtn]}
              onPress={() => {
                isResumingFromVisionRef.current = false;
                setIsVisionModalVisible(true);
              }}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Scan with AI Pet Vision"
            >
              <Sparkles size={16} color="#FFFFFF" strokeWidth={2.4} />
              <Text style={styles.primaryAddBtnText}>Scan with AI Pet Vision</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {/* AI Pet Vision Scanner Banner Card */}
            <TouchableOpacity
              style={styles.visionBannerCard}
              onPress={() => {
                isResumingFromVisionRef.current = false;
                setIsVisionModalVisible(true);
              }}
              activeOpacity={0.88}
              accessibilityRole="button"
              accessibilityLabel="Identify your pet with AI Pet Vision"
            >
              <RNImage source={require('../../assets/toolkit/scan-diagnose.webp')} style={styles.visionBannerIcon} resizeMode="contain" />
              <View style={styles.visionBannerContent}>
                <Text style={styles.visionBannerTitle}>Identify Your Pet</Text>
                <Text style={styles.visionBannerDesc}>
                  Discover your pet's breed, characteristics, and care needs
                </Text>
              </View>
              <View style={styles.visionScanArrow}>
                <Camera size={16} color="#FFFFFF" />
              </View>
            </TouchableOpacity>

            {/* Horizontal Companion Selector */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.petSelectorRow}
            >
              {pets.map((p) => (
                <CompanionSelectorTab
                  key={p.id}
                  pet={p}
                  isSelected={p.id === currentPet?.id}
                  onSelect={setSelectedPetId}
                />
              ))}
            </ScrollView>

            {currentPet && (
              <>
                {/* Companion Ledger Card */}
                <CompanionLedgerCard
                  pet={currentPet}
                  onDelete={handleDeletePet}
                  onEdit={openEditModal}
                  onDirectPhoto={handleDirectPhoto}
                  photoUploadEnabled={isPhotoUploadEnabled}
                />

                {/* Nutritional Target Breakdown */}
                <CompanionTargetGrid
                  weight={currentPet.weight || currentPet.weight_kg}
                />

                {/* Scooby AI Canine Nutritionist Consultation Trigger */}
                <TouchableOpacity
                  style={styles.aiConsultBtn}
                  onPress={handleOpenAIConsult}
                  activeOpacity={0.88}
                  accessibilityRole="button"
                  accessibilityLabel="Ask Bravo"
                >
                  <View style={styles.aiConsultInner}>
                    <AIDogIcon size={46} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.aiConsultTitle}>Ask Bravo</Text>
                      <Text style={styles.aiConsultSubtitle}>
                        Talk to Bravo and get answers to your pet care questions.
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>

                {isVaccinationsEnabled && (
                  <TouchableOpacity
                    style={[styles.aiConsultBtn, { marginTop: 12 }]}
                    onPress={() => setVaccinationsOpen(true)}
                    activeOpacity={0.88}
                    accessibilityRole="button"
                    accessibilityLabel={`Vaccinations for ${currentPet.name}`}
                  >
                    <View style={styles.aiConsultInner}>
                      <RNImage
                        source={require('../../assets/pet/vaccination.webp')}
                        style={styles.vaccinationIcon}
                        resizeMode="contain"
                        accessibilityIgnoresInvertColors
                      />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.aiConsultTitle}>Vaccinations</Text>
                        <Text style={styles.aiConsultSubtitle}>
                          Vaccine schedule, recorded doses with card photos, and a shareable vaccine card.
                        </Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                )}

                {/* Clinical Health Records Timeline */}
                <View style={styles.recordsSection}>
                  <View style={styles.sectionHeaderRow}>
                    <View style={styles.sectionHeaderLeft}>
                      <RNImage source={require('../../assets/pet/health-records.webp')} style={styles.sectionHeadingIcon} resizeMode="contain" />
                      <Text style={styles.sectionHeading}>Clinical Health Ledger</Text>
                    </View>
                    <View style={styles.recordsCountBadge}>
                      <Text style={styles.recordsCountText}>{healthRecords.length}</Text>
                    </View>
                  </View>

                  {loadingRecords ? (
                    <View style={styles.recordsLoadingBox}>
                      <ActivityIndicator size="small" color={COLORS.coffee} />
                      <Text style={styles.recordsLoadingText}>Fetching clinical records from ledger...</Text>
                    </View>
                  ) : recordsErrorMsg ? (
                    <View style={styles.emptyRecordsCard}>
                      <AlertCircle size={26} color="#C25E48" />
                      <Text style={styles.emptyRecordsTitle}>Couldn't Load Records</Text>
                      <Text style={styles.emptyRecordsSub}>{recordsErrorMsg}</Text>
                      <TouchableOpacity
                        style={styles.bookConsultBtn}
                        onPress={() => currentPet && loadHealthRecords(currentPet.id)}
                        activeOpacity={0.85}
                        accessibilityRole="button"
                        accessibilityLabel="Retry loading health records"
                      >
                        <Text style={styles.bookConsultBtnText}>Retry</Text>
                      </TouchableOpacity>
                    </View>
                  ) : healthRecords.length === 0 ? (
                    <View style={styles.emptyRecordsCard}>
                      <FileText size={26} color={COLORS.brandGold} />
                      <Text style={styles.emptyRecordsTitle}>No Clinical Records Stamped</Text>
                      <Text style={styles.emptyRecordsSub}>
                        Veterinary consultation notes, diagnosis summaries, and vaccination logs from veterinarians will automatically synchronize into this ledger.
                      </Text>
                      {isConsultationsEnabled ? (
                        <TouchableOpacity
                          style={styles.bookConsultBtn}
                          onPress={() => navigation?.navigate('Consult')}
                          activeOpacity={0.85}
                          accessibilityRole="button"
                          accessibilityLabel="Book vet consultation"
                        >
                          <Stethoscope size={14} color="#FFFFFF" strokeWidth={2.2} />
                          <Text style={styles.bookConsultBtnText}>Book Vet Consultation</Text>
                        </TouchableOpacity>
                      ) : consultationsFallback !== 'hide' ? (
                        <View style={[styles.bookConsultBtn, { opacity: 0.55 }]} accessibilityRole="text">
                          <Stethoscope size={14} color="#FFFFFF" strokeWidth={2.2} />
                          <Text style={styles.bookConsultBtnText}>
                            {consultationsFallback === 'coming_soon' ? 'Vet Consultations Coming Soon' : 'Vet Consultations Unavailable'}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                  ) : (
                    <View style={styles.recordsList}>
                      {healthRecords.map((record) => (
                        <HealthRecordCard key={record.id} record={record} />
                      ))}
                    </View>
                  )}
                </View>

                {/* Lab Reports & Other Documents — pet-wide, not tied to a single consultation */}
                <View style={styles.recordsSection}>
                  <View style={styles.sectionHeaderRow}>
                    <View style={styles.sectionHeaderLeft}>
                      <Paperclip size={18} color={COLORS.brandGold} />
                      <Text style={styles.sectionHeading}>Lab Reports & Documents</Text>
                    </View>
                    <TouchableOpacity
                      style={styles.uploadDocBtn}
                      onPress={handleUploadPetDocument}
                      disabled={uploadingPetDocument}
                      accessibilityRole="button"
                      accessibilityLabel={`Upload a document for ${currentPet?.name || 'this pet'}`}
                    >
                      {uploadingPetDocument ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <Text style={styles.uploadDocBtnText}>Upload</Text>
                      )}
                    </TouchableOpacity>
                  </View>

                  {loadingPetDocuments ? (
                    <View style={styles.recordsLoadingBox}>
                      <ActivityIndicator size="small" color={COLORS.coffee} />
                      <Text style={styles.recordsLoadingText}>Fetching documents...</Text>
                    </View>
                  ) : petDocuments.length === 0 ? (
                    <View style={styles.emptyRecordsCard}>
                      <Paperclip size={26} color={COLORS.brandGold} />
                      <Text style={styles.emptyRecordsTitle}>No Documents Yet</Text>
                      <Text style={styles.emptyRecordsSub}>
                        Upload a lab report, prescription, or any other record for {currentPet?.name || 'your pet'}.
                        Any vet who has consulted with {currentPet?.name || 'your pet'} can view these too.
                      </Text>
                    </View>
                  ) : (
                    <View style={styles.documentsList}>
                      {petDocuments.map((doc) => (
                        <View key={doc.id} style={styles.documentRow}>
                          <TouchableOpacity
                            style={styles.documentRowOpenArea}
                            onPress={() => Linking.openURL(doc.file_url)}
                            accessibilityRole="button"
                            accessibilityLabel={`Open ${doc.original_filename}`}
                          >
                            {doc.file_type === 'pdf' ? (
                              <PdfIcon size={16} color={COLORS.brandGold} />
                            ) : (
                              <ImageIcon size={16} color={COLORS.brandGold} />
                            )}
                            <View style={{ flex: 1 }}>
                              <Text style={styles.documentName} numberOfLines={1}>{doc.original_filename}</Text>
                              <Text style={styles.documentMeta}>
                                {new Date(doc.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                              </Text>
                            </View>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={styles.documentDeleteBtn}
                            onPress={() => handleDeletePetDocument(doc)}
                            disabled={deletingDocumentId === doc.id}
                            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                            accessibilityRole="button"
                            accessibilityLabel={`Delete ${doc.original_filename}`}
                          >
                            {deletingDocumentId === doc.id ? (
                              <ActivityIndicator size="small" color={COLORS.accentRed} />
                            ) : (
                              <Trash2 size={16} color={COLORS.accentRed} />
                            )}
                          </TouchableOpacity>
                        </View>
                      ))}
                    </View>
                  )}
                </View>
              </>
            )}
          </>
        )}
        </ResponsiveContainer>
      </ScrollView>

      {/* Add / Edit Pet Dossier Modal with Isolated State */}
      <PetDossierModal
        visible={isModalVisible}
        mode={modalMode}
        sessionId={dossierSessionId}
        initialPet={petToEdit}
        initialVisionDetails={visionPrefill}
        onClose={handleCloseDossierModal}
        onSave={handleSavePetData}
        onOpenVision={handleOpenVisionFromModal}
      />

      {/* AI Pet Vision Scanner Modal */}
      <PetVisionModal
        visible={isVisionModalVisible}
        onClose={handleCloseVisionModal}
        onApplyPetDetails={handleApplyVisionDetails}
      />

      {isVaccinationsEnabled && currentPet && (
        <VaccinationsModal
          visible={vaccinationsOpen}
          petId={currentPet.id}
          petName={currentPet.name}
          dob={currentPet.date_of_birth ? currentPet.date_of_birth.split('T')[0] : null}
          onClose={() => setVaccinationsOpen(false)}
          onFindVet={() => { setVaccinationsOpen(false); setTimeout(() => navigation.navigate('Consult'), 350); }}
        />
      )}

      {/* Mandatory vaccination history for an older pet that was just added (cannot be skipped) */}
      {historyGate && (
        <VaccinationHistoryModal
          visible
          petId={historyGate.pet.id}
          petName={historyGate.pet.name}
          dob={historyGate.pet.date_of_birth ? historyGate.pet.date_of_birth.split('T')[0] : null}
          items={historyGate.overview.items}
          dismissible={false}
          onDone={() => { const p = historyGate.pet; setHistoryGate(null); setTimeout(() => setCelebratingPet(p), 350); }}
        />
      )}

      {/* Post-Registration Celebration */}
      <PetWelcomeCelebration pet={celebratingPet} onDismiss={handleDismissCelebration} />

      <DeletePetConfirmModal
        visible={!!pendingDeletePet}
        petName={pendingDeletePet?.name ?? ''}
        isDeleting={isDeletingPet}
        onCancel={handleCancelDeletePet}
        onConfirm={handleConfirmDeletePet}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#FAF7F2' },
  // A real avatar cluster of the registered companions, not a decorative
  // count pill — the roster's own faces are the header's identity here.
  rosterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  rosterStack: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rosterAvatarWrap: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: '#FAF7F2',
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
  },
  rosterAvatarImg: { width: '100%', height: '100%' },
  rosterAvatarFallback: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FAF0DE',
  },
  rosterCountText: {
    fontSize: 11,
    fontFamily: LEDGER_MONO,
    color: COLORS.textMuted,
  },
  addPetBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.coffee,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 10,
    shadowColor: COLORS.coffee,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 3,
  },
  scrollBody: { padding: 18, paddingBottom: 40 },
  // The gap belongs here, not on scrollBody — the ScrollView's only direct
  // child is ResponsiveContainer, so a gap on scrollBody has nothing to space
  // (Fragments are transparent to layout, so this still spaces every section
  // — vision banner, pet selector, ledger card, target grid, AI consult,
  // records — as if they were direct children).
  sectionsColumn: { gap: 20 },
  centerContainer: { paddingVertical: 60, alignItems: 'center', gap: 12 },
  loadingText: { fontSize: 13, color: COLORS.textMuted, fontFamily: FONT_BODY },
  errorContainer: {
    backgroundColor: '#FEE2E2',
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#FCA5A5',
    alignItems: 'center',
    gap: 8,
  },
  errorText: { fontSize: 13, color: '#991B1B', textAlign: 'center', fontFamily: FONT_BODY_BOLD },
  retryBtn: {
    backgroundColor: '#991B1B',
    paddingHorizontal: 16,
    paddingVertical: 14,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    marginTop: 6,
  },
  retryBtnText: { color: '#FFFFFF', fontSize: 12, fontFamily: FONT_BODY_BOLD },
  emptyContainer: {
    backgroundColor: COLORS.card,
    borderRadius: 20,
    padding: 30,
    borderWidth: 1,
    borderColor: COLORS.kraftBorder,
    alignItems: 'center',
    gap: 12,
    marginTop: 20,
  },
  emptyIconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#FAF4EB',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: COLORS.brandGold,
  },
  emptyTitle: { fontSize: 18, color: COLORS.textCoffee, fontFamily: FONT_DISPLAY },
  emptySub: { fontSize: 12, color: COLORS.textMuted, textAlign: 'center', lineHeight: 18, fontFamily: FONT_BODY },
  primaryAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 44,
    backgroundColor: COLORS.coffee,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 14,
    marginTop: 8,
  },
  primaryAddBtnText: { color: '#FFFFFF', fontSize: 13, fontFamily: FONT_BODY_BOLD },

  // Companion Selector Chips
  petSelectorRow: { gap: 10, paddingBottom: 2 },

  // Scooby AI Nutritionist Consultation Trigger Card
  aiConsultBtn: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#D2E3D8',
    padding: 14,
    shadowColor: COLORS.coffeeDark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  vaccinationIcon: { width: 46, height: 46 },
  aiConsultInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  aiIconBubble: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.coffee,
    alignItems: 'center',
    justifyContent: 'center',
  },
  aiConsultTitle: {
    marginBottom: 2,
    fontSize: 14,
    color: COLORS.textCoffee,
    fontFamily: FONT_DISPLAY_SEMIBOLD,
  },
  aiConsultSubtitle: {
    fontSize: 11.5,
    color: COLORS.textMuted,
    lineHeight: 16,
    fontFamily: FONT_BODY,
  },

  // Clinical Records Section
  recordsSection: { gap: 12, marginTop: 4 },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 2,
  },
  sectionHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sectionHeading: {
    fontSize: 17,
    color: COLORS.textCoffee,
    fontFamily: FONT_DISPLAY,
  },
  sectionHeadingIcon: { width: 26, height: 26 },
  recordsCountBadge: {
    backgroundColor: '#FAF5EE',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.kraftBorder,
  },
  recordsCountText: {
    fontSize: 11,
    color: COLORS.textCoffee,
    fontFamily: LEDGER_MONO,
  },
  recordsLoadingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 20,
  },
  recordsLoadingText: { fontSize: 12, color: COLORS.textMuted, fontFamily: FONT_BODY },
  emptyRecordsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 24,
    borderWidth: 1,
    borderColor: COLORS.kraftBorder,
    alignItems: 'center',
    gap: 8,
  },
  emptyRecordsTitle: { fontSize: 14, color: COLORS.textCoffee, fontFamily: FONT_DISPLAY_SEMIBOLD },
  emptyRecordsSub: { fontSize: 11, color: COLORS.textMuted, textAlign: 'center', lineHeight: 16, fontFamily: FONT_BODY },
  bookConsultBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    backgroundColor: COLORS.coffee,
    paddingHorizontal: 14,
    paddingVertical: 15,
    borderRadius: 10,
    marginTop: 6,
  },
  bookConsultBtnText: { color: '#FFFFFF', fontSize: 12, fontFamily: FONT_BODY_BOLD },
  recordsList: { gap: 10 },
  uploadDocBtn: {
    backgroundColor: COLORS.coffee,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 7,
    minWidth: 64,
    minHeight: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadDocBtnText: { fontSize: 11.5, fontFamily: FONT_BODY_BOLD, color: '#FFFFFF' },
  documentsList: { gap: 10 },
  documentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.kraftBorder,
    borderRadius: 12,
  },
  documentRowOpenArea: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
  },
  documentDeleteBtn: {
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  documentName: { fontSize: 13, fontFamily: FONT_BODY_BOLD, color: COLORS.textCoffee },
  documentMeta: { fontSize: 10.5, fontFamily: FONT_BODY, color: COLORS.textMuted, marginTop: 1 },

  /* AI Vision Scanner Integration Styles */
  visionBannerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E8DCB9',
    shadowColor: COLORS.brandGold,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 2,
    gap: 12,
  },
  visionBannerIcon: { width: 52, height: 52 },
  visionBannerIconCol: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FAF4EB',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#EFE3D3',
  },
  visionBannerContent: {
    flex: 1,
  },
  visionBannerTitle: {
    fontSize: 14,
    color: COLORS.textCoffee,
    fontFamily: FONT_DISPLAY_SEMIBOLD,
  },
  visionBannerDesc: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 2,
    lineHeight: 15,
    fontFamily: FONT_BODY,
  },
  visionScanArrow: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.coffee,
    alignItems: 'center',
    justifyContent: 'center',
  },
  visionEmptyBtn: {
    backgroundColor: COLORS.brandGold,
    marginTop: 10,
  },
});
