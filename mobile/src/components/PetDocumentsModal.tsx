import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { Paperclip, FileType as PdfIcon, Image as ImageIcon, Trash2 } from 'lucide-react-native';
import { COLORS } from '../theme/colors';
import { FONT_BODY_BOLD, FONT_BODY, FONT_DISPLAY_SEMIBOLD } from '../theme/typography';
import {
  fetchPetDocuments,
  uploadPetDocument,
  deletePetDocument,
  PetDocumentResponse,
} from '../api/pets';

export default function PetDocumentsModal({
  visible,
  petId,
  petName,
  onClose,
}: {
  visible: boolean;
  petId: number;
  petName: string;
  onClose: () => void;
}) {
  const [documents, setDocuments] = useState<PetDocumentResponse[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setDocuments(await fetchPetDocuments(petId));
    } catch {
      setDocuments([]);
    } finally {
      setLoading(false);
    }
  }, [petId]);

  useEffect(() => {
    if (visible) load();
  }, [visible, load]);

  const handleUpload = () => {
    if (uploading) return;
    Alert.alert('Upload Document', `Share a lab report or other record for ${petName}`, [
      {
        text: 'Choose Photo',
        onPress: async () => {
          try {
            const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85 });
            if (res.canceled || !res.assets[0]) return;
            const asset = res.assets[0];
            setUploading(true);
            await uploadPetDocument(petId, {
              uri: asset.uri,
              name: asset.fileName || `document-${Date.now()}.jpg`,
              type: asset.mimeType || 'image/jpeg',
            });
            await load();
          } catch {
            Alert.alert('Upload Failed', 'Could not upload your document. Please try again.');
          } finally {
            setUploading(false);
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
            setUploading(true);
            await uploadPetDocument(petId, {
              uri: asset.uri,
              name: asset.name || `document-${Date.now()}.pdf`,
              type: asset.mimeType || 'application/pdf',
            });
            await load();
          } catch {
            Alert.alert('Upload Failed', 'Could not upload your document. Please try again.');
          } finally {
            setUploading(false);
          }
        },
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const handleDelete = (doc: PetDocumentResponse) => {
    if (deletingId) return;
    Alert.alert('Delete Document', `Remove "${doc.original_filename}"? This cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setDeletingId(doc.id);
          try {
            await deletePetDocument(petId, doc.id);
            setDocuments((prev) => prev.filter((d) => d.id !== doc.id));
          } catch {
            Alert.alert('Delete Failed', 'Could not delete this document. Please try again.');
          } finally {
            setDeletingId(null);
          }
        },
      },
    ]);
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.screen}>
        <View style={styles.header}>
          <LinearGradient
            colors={['#0E0B08', '#362820']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <Image
            source={require('../../assets/pet/lab-documents.png')}
            style={styles.headIcon}
            resizeMode="contain"
            accessibilityIgnoresInvertColors
          />
          <Text style={styles.title}>{petName}: Documents</Text>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn} accessibilityRole="button" accessibilityLabel="Close documents">
            <Text style={styles.closeText}>Close</Text>
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.introCard}>
            <Text style={styles.introTitle}>Lab Reports & Other Records</Text>
            <Text style={styles.introSub}>
              Upload a lab report, prescription, or any other record for {petName}. Any vet who has
              consulted with {petName} can view these too.
            </Text>
            <TouchableOpacity style={styles.uploadBtn} onPress={handleUpload} disabled={uploading} accessibilityRole="button" accessibilityLabel={`Upload a document for ${petName}`}>
              {uploading ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Text style={styles.uploadBtnText}>Upload Document</Text>}
            </TouchableOpacity>
          </View>

          {loading ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="small" color={COLORS.coffee} />
              <Text style={styles.loadingText}>Fetching documents...</Text>
            </View>
          ) : documents.length === 0 ? (
            <View style={styles.emptyCard}>
              <Paperclip size={26} color={COLORS.brandGold} />
              <Text style={styles.emptyTitle}>No Documents Yet</Text>
            </View>
          ) : (
            <View style={styles.documentsList}>
              {documents.map((doc) => (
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
                    onPress={() => handleDelete(doc)}
                    disabled={deletingId === doc.id}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    accessibilityRole="button"
                    accessibilityLabel={`Delete ${doc.original_filename}`}
                  >
                    {deletingId === doc.id ? (
                      <ActivityIndicator size="small" color={COLORS.accentRed} />
                    ) : (
                      <Trash2 size={16} color={COLORS.accentRed} />
                    )}
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.canvas },
  header: {
    paddingTop: 52,
    paddingHorizontal: 16,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  headIcon: { width: 34, height: 34, marginRight: 10 },
  title: { color: COLORS.textWhite, fontSize: 18, fontFamily: FONT_BODY_BOLD, flex: 1 },
  closeBtn: { minHeight: 44, justifyContent: 'center', paddingLeft: 12 },
  closeText: { color: COLORS.textWhite, fontFamily: FONT_BODY_BOLD },
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  introCard: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.kraftBorder,
    borderRadius: 16,
    padding: 16,
    gap: 8,
  },
  introTitle: { fontSize: 15, fontFamily: FONT_DISPLAY_SEMIBOLD, color: COLORS.textCoffee },
  introSub: { fontSize: 12, fontFamily: FONT_BODY, color: COLORS.textMuted, lineHeight: 17 },
  uploadBtn: {
    marginTop: 4,
    backgroundColor: COLORS.coffee,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  uploadBtnText: { fontSize: 13, fontFamily: FONT_BODY_BOLD, color: '#FFFFFF' },
  loadingBox: { alignItems: 'center', justifyContent: 'center', paddingVertical: 32, gap: 10 },
  loadingText: { fontSize: 12, color: COLORS.textMuted, fontFamily: FONT_BODY },
  emptyCard: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.kraftBorder,
    borderRadius: 16,
    paddingVertical: 32,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: { fontSize: 14, color: COLORS.textCoffee, fontFamily: FONT_DISPLAY_SEMIBOLD },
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
  documentDeleteBtn: { paddingHorizontal: 14, paddingVertical: 12 },
  documentName: { fontSize: 13, fontFamily: FONT_BODY_BOLD, color: COLORS.textCoffee },
  documentMeta: { fontSize: 10.5, fontFamily: FONT_BODY, color: COLORS.textMuted, marginTop: 1 },
});
