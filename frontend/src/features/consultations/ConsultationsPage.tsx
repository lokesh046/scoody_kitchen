import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useBackToClose } from '../../hooks/useBackToClose';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { formatNaiveDateTime } from '../../utils/date';
import { fetchMyPets, fetchPetHealthRecords } from '../../api/pets';
import { fetchIpLocation, lookupPincode, reverseGeocode } from '../../api/geo';
import { API_BASE_URL } from '../../api/client';
import { useAuthStore } from '../../store/auth';
import {
  fetchDoctors, fetchDoctorSlots,
  fetchMyConsultations, cancelConsultation,
  fetchDoctorById, fetchDoctorAvailability,
  fetchNearbyClinics, fetchClinicDetails, buildDirectionsUrl, buildClinicPhotoUrl,
  type NearbyClinicResult, type PlaceDetailsResponse, type NearbyClinicCategory,
  fetchConsultationById, createConsultationPaymentIntent,
  bookConsultationWithPayment
} from '../../api/consultations';

import { Eyebrow } from '../../components/Eyebrow';
import { CartDrawer } from '../../components/CartDrawer';
import { Header } from '../../components/Header';
import { FeaturePrivacyNote } from '../../components/FeaturePrivacyNote';
import { Map, MapMarker, MapControls, type MapRefHandle } from '../../components/ui/map';
import {
  ArrowLeft,
  Clock, Stethoscope, Loader2, AlertCircle, XCircle,
  Compass, Calendar as CalendarIcon, Star, Video,
  CheckCircle2, ShieldCheck, ChevronRight, ChevronDown, CreditCard, Receipt, MapPin, Navigation, Phone, Search, Pill,
} from 'lucide-react';
import { submitDoctorReview } from '../../api/reviews';
import { loadRazorpaySDK } from '../../utils/razorpay';
import { useFeatureFlag, useVetAccess } from '../../hooks/useFeatureFlag';
import { RouteUnavailable } from '../../components/RouteUnavailable';
import { posthog } from '../../lib/posthog';
import {
  DoctorAvatar,
  SuggestedDoctorsList,
  getDoctorAvatarUrl,
  formatDisplayDate,
  getUpcomingAlternativeDates,
} from './SuggestedDoctors';

export const ConsultationsPage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuthStore();
  const [isCartOpen, setIsCartOpen] = useState(false);

  // Payment states
  const [isPaying, setIsPaying] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);

  // Review Modal State
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const [selectedReviewConsultationId, setSelectedReviewConsultationId] = useState<number | null>(null);
  const [selectedReviewDoctorName, setSelectedReviewDoctorName] = useState<string>('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  
  // Platform Feature Flags
  const isAltDoctorsEnabled = useFeatureFlag('consultations_suggest_alternative_doctors', true);
  const isReviewsEnabled = useFeatureFlag('consultations_reviews', true);
  // Two sides, two flags: online consultations (booking) and nearby clinics (GPS locator). The page
  // opens when either side is on; when both are off it shows only the status (see useVetAccess).
  const vet = useVetAccess();
  const isBookingEnabled = vet.booking === 'on';
  const isGpsEnabled = vet.gps === 'on';
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);
  const [reviewSubmitError, setReviewSubmitError] = useState<string | null>(null);
  const [reviewSubmitSuccess, setReviewSubmitSuccess] = useState(false);

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReviewConsultationId) return;
    setIsSubmittingReview(true);
    setReviewSubmitError(null);
    setReviewSubmitSuccess(false);

    try {
      await submitDoctorReview(selectedReviewConsultationId, {
        rating: reviewRating,
        comment: reviewComment || null,
      });
      setReviewSubmitSuccess(true);
      setTimeout(() => {
        setIsReviewModalOpen(false);
        queryClient.invalidateQueries({ queryKey: ['consultations'] });
      }, 1500);
    } catch (err: any) {
      setReviewSubmitError(err.response?.data?.detail || 'Failed to submit review. Please try again.');
    } finally {
      setIsSubmittingReview(false);
    }
  };

  // Form State
  const [selectedPetId, setSelectedPetId] = useState<string>('');
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>('');
  const [targetDate, setTargetDate] = useState<string>('');
  const [selectedSlot, setSelectedSlot] = useState<string>('');
  const [reason, setReason] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [formError, setFormError] = useState<string>('');

  // Delight overlay states
  const [showSuccessOverlay, setShowSuccessOverlay] = useState(false);
  const [lastBookedSession, setLastBookedSession] = useState<{ doctorName: string; scheduledAt: string } | null>(null);

  // "Consult Vet" lands on nearby clinics/pharmacies by default, with a
  // header toggle to switch into the video-call booking flow below --
  // unless the GPS-locator feature flag is off, in which case there's no
  // nearby section to land on at all.
  const [pageMode, setPageMode] = useState<'nearby' | 'consult'>(isGpsEnabled ? 'nearby' : 'consult');
  // Never sit on a side that is switched off (flags can finish loading after the first render).
  useEffect(() => {
    if (pageMode === 'nearby' && !isGpsEnabled && isBookingEnabled) setPageMode('consult');
    if (pageMode === 'consult' && !isBookingEnabled && isGpsEnabled) setPageMode('nearby');
  }, [pageMode, isGpsEnabled, isBookingEnabled]);

  // Tab & Booking Stepper States
  const [activeSection, setActiveSection] = useState<'directory' | 'sessions' | 'book'>('directory');
  const [bookingStep, setBookingStep] = useState<number>(1);
  const [isDirectBooking, setIsDirectBooking] = useState(false);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCityFilter, setSelectedCityFilter] = useState('');
  const [selectedSpecializationFilter, setSelectedSpecializationFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED'>('ALL');

  // Nearby Vets Finder States ("Vets Near Me" — registered vets merged
  // with real-world clinics from Google Places)
  const mapRef = useRef<MapRefHandle | null>(null);
  const [mapCoords, setMapCoords] = useState<{ lat: number; lng: number }>({ lat: 13.0827, lng: 80.2707 });
  const [pincodeQuery, setPincodeQuery] = useState('');
  const [isPincodeSearching, setIsPincodeSearching] = useState(false);
  const [searchRadius, setSearchRadius] = useState<5 | 15 | 25>(5);
  const [nearbyCategory, setNearbyCategory] = useState<NearbyClinicCategory>('clinic');
  const [nearbyClinics, setNearbyClinics] = useState<NearbyClinicResult[]>([]);
  const [nearbyRadiusUsed, setNearbyRadiusUsed] = useState<number | null>(null);
  const [nearbyFallback, setNearbyFallback] = useState(false);
  const [isSearchingNearby, setIsSearchingNearby] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [hasSearchedNearby, setHasSearchedNearby] = useState(false);
  const [showManualLocationControls, setShowManualLocationControls] = useState(false);
  // Human-readable readout of the searched coordinates ("Indiranagar,
  // Bengaluru" / "Postal Code: 560038 · Karnataka") -- best-effort, from
  // the same reverse-geocode service Checkout uses; null just means we
  // show the raw coordinates instead, never a fabricated placename.
  const [nearbyLocationLabel, setNearbyLocationLabel] = useState<{
    locality: string;
    postcode: string;
    state: string;
  } | null>(null);
  // Lazy details for Google-sourced clinics — fetched only when a clinic
  // card is opened in the side drawer, cached by place_id so reopening
  // doesn't re-fetch.
  const [clinicDetailsCache, setClinicDetailsCache] = useState<Record<string, PlaceDetailsResponse>>({});
  const [inspectingClinic, setInspectingClinic] = useState<NearbyClinicResult | null>(null);
  const [isLoadingClinicDetails, setIsLoadingClinicDetails] = useState(false);
  // Tracks a failed fetch (rate-limited, network error, etc.) separately
  // from "Google genuinely has nothing to show" — both used to render as
  // the same silent-looking state, which made a rate limit look like a
  // missing-data clinic instead of a retriable failure.
  const [clinicDetailsError, setClinicDetailsError] = useState<string | null>(null);

  // Doctor Detail Modal States
  const [inspectingDoctorId, setInspectingDoctorId] = useState<number | null>(null);
  const [inspectingDoctor, setInspectingDoctor] = useState<any | null>(null);
  const [inspectingSchedule, setInspectingSchedule] = useState<any | null>(null);
  const [isLoadingInspecting, setIsLoadingInspecting] = useState(false);

  // On a phone, Back closes an open clinic or specialist panel instead of leaving this page for the landing page.
  useBackToClose(inspectingClinic !== null, () => setInspectingClinic(null));
  useBackToClose(inspectingDoctorId !== null, () => setInspectingDoctorId(null));

  // Queries
  const { data: pets } = useQuery({
    queryKey: ['pets'],
    queryFn: fetchMyPets,
  });

  const { data: allDoctorsData } = useQuery({
    queryKey: ['allDoctors'],
    queryFn: () => fetchDoctors({ limit: 100 }),
  });

  const allDoctors = allDoctorsData?.items || [];
  const uniqueCities = Array.from(new Set(allDoctors.map(d => d.clinic?.city).filter(Boolean))) as string[];
  const uniqueSpecializations = Array.from(new Set(allDoctors.map(d => d.specialization).filter(Boolean))) as string[];

  const { data: doctorsData, isLoading: isDoctorsLoading } = useQuery({
    queryKey: ['doctors', searchQuery, selectedCityFilter, selectedSpecializationFilter],
    queryFn: () => fetchDoctors({
      search: searchQuery || undefined,
      city: selectedCityFilter || undefined,
      specialization: selectedSpecializationFilter || undefined,
    }),
  });

  const { data: consultationsData, isLoading: isConsultationsLoading } = useQuery({
    queryKey: ['consultations'],
    queryFn: () => fetchMyConsultations(),
  });

  const doctors = doctorsData?.items || [];
  const consultations = consultationsData?.items || [];

  const { id } = useParams<{ id?: string }>();
  const [selectedConsultationId, setSelectedConsultationId] = useState<number | null>(null);

  // Automatically open consultation details journal if loaded via /consultations/:id (e.g. from notification)
  useEffect(() => {
    if (id && !isNaN(Number(id))) {
      setSelectedConsultationId(Number(id));
      setActiveSection('sessions');
    }
  }, [id]);

  const { data: consultationDetails, isLoading: isConsultationDetailsLoading } = useQuery({
    queryKey: ['consultationDetails', selectedConsultationId],
    queryFn: () => fetchConsultationById(selectedConsultationId!),
    enabled: selectedConsultationId !== null,
  });

  const { data: petHealthHistory } = useQuery({
    queryKey: ['petHealthHistory', consultationDetails?.pet_id],
    queryFn: () => fetchPetHealthRecords(consultationDetails!.pet_id),
    enabled: !!consultationDetails?.pet_id,
  });

  const matchingHealthRecord = petHealthHistory?.records?.find(
    r => r.consultation_id === selectedConsultationId
  );

  // Fetch slots query (triggered when doctor AND date are chosen)
  const { data: slotsData, isLoading: isSlotsLoading } = useQuery({
    queryKey: ['slots', selectedDoctorId, targetDate],
    queryFn: () => fetchDoctorSlots(parseInt(selectedDoctorId), targetDate),
    enabled: !!selectedDoctorId && !!targetDate,
  });

  const getTodayLocalDateString = () => {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const getFilteredAvailableSlots = () => {
    const rawSlots = slotsData?.slots || [];
    const todayStr = getTodayLocalDateString();
    
    if (targetDate !== todayStr) {
      return rawSlots;
    }
    
    const now = new Date();
    const currentHours = String(now.getHours()).padStart(2, '0');
    const currentMinutes = String(now.getMinutes()).padStart(2, '0');
    const currentTimeStr = `${currentHours}:${currentMinutes}`;
    
    return rawSlots.filter((slot) => slot > currentTimeStr);
  };

  const availableSlots = getFilteredAvailableSlots();

  const currentSelectedDoc = doctors.find((d: any) => d.id.toString() === selectedDoctorId) || 
    allDoctors.find((d: any) => d.id.toString() === selectedDoctorId);
  const currentDocName = currentSelectedDoc 
    ? `Dr. ${currentSelectedDoc.user?.first_name || 'Specialist'} ${currentSelectedDoc.user?.last_name || ''}`.trim()
    : 'Practitioner';

  const getAlternativeDoctors = () => {
    if (!currentSelectedDoc) return [];
    const currentCity = currentSelectedDoc.clinic?.city?.toLowerCase()?.trim();
    const currentSpec = currentSelectedDoc.specialization?.toLowerCase()?.trim();

    // 1. Same city doctors (excluding currently selected doctor)
    const sameCity = allDoctors.filter((d: any) => 
      d.id.toString() !== selectedDoctorId &&
      d.clinic?.city &&
      d.clinic.city.toLowerCase().trim() === currentCity
    );

    // 2. Same specialization doctors (not already in sameCity)
    const sameSpec = allDoctors.filter((d: any) => 
      d.id.toString() !== selectedDoctorId &&
      d.specialization &&
      d.specialization.toLowerCase().trim() === currentSpec &&
      !sameCity.some((sc: any) => sc.id === d.id)
    );

    // 3. Other verified doctors across platform
    const others = allDoctors.filter((d: any) => 
      d.id.toString() !== selectedDoctorId &&
      !sameCity.some((sc: any) => sc.id === d.id) &&
      !sameSpec.some((ss: any) => ss.id === d.id)
    );

    // Candidate pool limited to top 8 to check slots in parallel, UI displays strictly top 4
    return [...sameCity, ...sameSpec, ...others].slice(0, 8);
  };

  // Reset slot selection if doctor or date changes
  useEffect(() => {
    setSelectedSlot('');
  }, [selectedDoctorId, targetDate]);

  // Set default values when data loads
  useEffect(() => {
    if (pets && pets.length > 0 && !selectedPetId) {
      setSelectedPetId(pets[0].id.toString());
    }
  }, [pets, selectedPetId]);

  useEffect(() => {
    if (doctors && doctors.length > 0 && !selectedDoctorId) {
      setSelectedDoctorId(doctors[0].id.toString());
    }
  }, [doctors, selectedDoctorId]);

  // Cancel Mutation
  const cancelMutation = useMutation({
    mutationFn: (consultationId: number) => cancelConsultation(consultationId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['consultations'] });
    },
    onError: (err) => {
      console.error('Cancellation failed:', err);
    }
  });

  // Core "Vets Near Me" search — merges registered vets with real-world
  // clinics from Google Places (see /doctors/nearby-clinics). Shared by
  // both the one-click "Find Vets Near Me" flow and the manual
  // radius/coordinate controls, so there's exactly one place that knows
  // how to call the endpoint.
  const runNearbySearch = async (lat: number, lng: number, radius: 5 | 15 | 25, category: NearbyClinicCategory = nearbyCategory) => {
    setIsSearchingNearby(true);
    setHasSearchedNearby(true);
    setInspectingClinic(null);

    // Fire-and-forget -- the search itself doesn't need to wait on this,
    // and a failed/slow lookup just means the location panel keeps
    // showing raw coordinates instead of a place name.
    reverseGeocode(lat, lng)
      .then((data) => {
        const addr = data?.address;
        if (!addr) return;
        const locality = addr.suburb || addr.neighbourhood || addr.road || addr.city || addr.town || '';
        const city = addr.city || addr.town || addr.village || '';
        setNearbyLocationLabel({
          locality: [locality, city].filter(Boolean).filter((v, i, arr) => arr.indexOf(v) === i).join(', '),
          postcode: addr.postcode || '',
          state: addr.state || addr.region || '',
        });
      })
      .catch(() => setNearbyLocationLabel(null));

    try {
      const data = await fetchNearbyClinics(lat, lng, radius, category);
      setNearbyClinics(data.results);
      setNearbyRadiusUsed(data.radius_km_used);
      setNearbyFallback(data.fallback_to_registered_only);
      if (data.results.length === 0) {
        setSearchError(category === 'pharmacy' ? 'No pharmacies or pet shops found within the specified radius.' : 'No clinics or specialists found within the specified radius.');
      }
    } catch (err: any) {
      console.error('Nearby search failed:', err);
      setSearchError(err.response?.data?.detail || 'Nearby search failed.');
    } finally {
      setIsSearchingNearby(false);
    }
  };

  // Moves the map picker's pin (used by drag, click, "Locate Me", and
  // pincode search alike) so there's exactly one place that keeps the map
  // view and the marker position in sync.
  const updateMapPin = (lat: number, lng: number) => {
    setMapCoords({ lat, lng });
    mapRef.current?.flyTo({ center: [lng, lat], zoom: 14, duration: 800 });
  };

  // The main "Find Vets Near Me" action — detects location (GPS, falling
  // back to IP) and immediately searches with it, in one click, rather
  // than making the user detect location and then separately press search.
  const handleFindVetsNearMe = () => {
    posthog.capture('vet_locate_me_clicked');
    setSearchError('');

    const fallbackToIp = async () => {
      try {
        const data = await fetchIpLocation();
        if (data.latitude === undefined || data.longitude === undefined) {
          throw new Error('Coordinates not found in IP payload');
        }
        const lat = Number(data.latitude);
        const lng = Number(data.longitude);
        setMapCoords({ lat, lng });
        setSearchError('🌐 Located approximately via secure IP Geolocation.');
        await runNearbySearch(lat, lng, searchRadius);
      } catch (err: any) {
        console.error('IP Geolocation fallback failed:', err);
        setSearchError('Could not capture location automatically. Please pick a location on the map below.');
      }
    };

    if (!navigator.geolocation) {
      fallbackToIp();
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        setMapCoords({ lat, lng });
        runNearbySearch(lat, lng, searchRadius);
      },
      (error) => {
        console.warn('Browser Geolocation failed, attempting IP-based fallback...', error);
        fallbackToIp();
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  // "Search this location" — runs the nearby search from wherever the map
  // pin currently sits (after a drag, a map click, "Locate Me", or a
  // pincode search below).
  const handleSearchThisLocation = async () => {
    setSearchError('');
    await runNearbySearch(mapCoords.lat, mapCoords.lng, searchRadius);
  };

  const handleChangeCategory = (category: NearbyClinicCategory) => {
    setNearbyCategory(category);
    if (hasSearchedNearby) runNearbySearch(mapCoords.lat, mapCoords.lng, searchRadius, category);
  };

  // "Consult Vet" lands here by default, so detect location and search
  // immediately rather than waiting for a button press.
  useEffect(() => {
    if (pageMode === 'nearby' && !hasSearchedNearby) {
      handleFindVetsNearMe();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageMode]);

  // Pincode/zip search for the map picker — moves the pin to the looked-up
  // location and searches it immediately, mirroring Checkout's own pincode
  // lookup pattern for consistency across the app.
  const handlePincodeSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pincodeQuery.trim()) {
      setSearchError('Please enter a pincode, zip code or place name to search.');
      return;
    }

    setIsPincodeSearching(true);
    setSearchError('');
    try {
      const results = await lookupPincode(pincodeQuery);
      if (results && results.length > 0) {
        const lat = parseFloat(results[0].lat);
        const lng = parseFloat(results[0].lon);
        updateMapPin(lat, lng);
        await runNearbySearch(lat, lng, searchRadius);
      } else {
        setSearchError('Place not found. Try another name or pincode, or drag the pin instead.');
      }
    } catch (err) {
      console.error('Pincode lookup failed:', err);
      setSearchError('Failed to search that pincode.');
    } finally {
      setIsPincodeSearching(false);
    }
  };

  // Opens the clinic side drawer (same slide-in pattern as the doctor "View
  // Bio & Shifts" drawer). Google clinics need a lazy Details fetch for
  // phone/hours/photo — only called once per place_id, then cached.
  const handleOpenClinicDrawer = async (clinic: NearbyClinicResult) => {
    setInspectingClinic(clinic);
    setClinicDetailsError(null);
    if (!clinic.place_id || clinicDetailsCache[clinic.place_id]) return;

    setIsLoadingClinicDetails(true);
    try {
      const details = await fetchClinicDetails(clinic.place_id);
      setClinicDetailsCache((prev) => ({ ...prev, [clinic.place_id!]: details }));
    } catch (err: any) {
      console.error('Failed to load clinic details:', err);
      setClinicDetailsError(
        err?.response?.status === 429
          ? "You've opened a lot of details in a short time — please wait a moment and try again."
          : "Couldn't load this clinic's details. Please try again."
      );
    } finally {
      setIsLoadingClinicDetails(false);
    }
  };

  // Load details & schedule for selected inspecting doctor
  useEffect(() => {
    if (!inspectingDoctorId) {
      setInspectingDoctor(null);
      setInspectingSchedule(null);
      return;
    }

    const loadDoctorDetails = async () => {
      setIsLoadingInspecting(true);
      try {
        const [docData, scheduleData] = await Promise.all([
          fetchDoctorById(inspectingDoctorId),
          fetchDoctorAvailability(inspectingDoctorId)
        ]);
        setInspectingDoctor(docData);
        setInspectingSchedule(scheduleData);
      } catch (err) {
        console.error('Failed to load doctor details modal:', err);
        setInspectingDoctorId(null);
      } finally {
        setIsLoadingInspecting(false);
      }
    };

    loadDoctorDetails();
  }, [inspectingDoctorId]);

  const handleStartBooking = (doctorId: number) => {
    posthog.capture('vet_doctor_booking_started', { doctor_id: doctorId });
    setSelectedDoctorId(doctorId.toString());
    setIsDirectBooking(true);
    setBookingStep(1);
    setActiveSection('book');
    setInspectingDoctorId(null);
  };

  const handleProceedToPayment = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!selectedPetId) {
      setFormError('Please select a pet patient profile.');
      return;
    }
    if (!selectedDoctorId) {
      setFormError('Please select a veterinary specialist.');
      return;
    }
    if (!targetDate) {
      setFormError('Please select a consultation date.');
      return;
    }
    if (!selectedSlot) {
      setFormError('Please choose a time slot.');
      return;
    }
    if (reason.trim().length < 3) {
      setFormError('Please enter the reason for visit (minimum 3 characters).');
      return;
    }

    setBookingStep(5);
  };

  const handleInitiatePayment = async () => {
    setPaymentError(null);
    setIsPaying(true);

    const selectedDoc = doctors.find((d: any) => d.id.toString() === selectedDoctorId) || 
      allDoctors.find((d: any) => d.id.toString() === selectedDoctorId);

    const scheduledAt = `${targetDate}T${selectedSlot}:00`;

    try {
      const intent = await createConsultationPaymentIntent({
        pet_id: parseInt(selectedPetId),
        doctor_id: parseInt(selectedDoctorId),
        scheduled_at: scheduledAt,
      });

      if (intent.razorpay_order_id && intent.razorpay_key_id) {
        const options = {
          key: intent.razorpay_key_id,
          amount: Math.round(parseFloat(intent.amount) * 100),
          currency: intent.currency || 'INR',
          name: "Hearth & One",
          description: `Veterinary Consultation - Dr. ${selectedDoc?.user?.first_name || 'Specialist'}`,
          order_id: intent.razorpay_order_id,
          handler: async (response: any) => {
            try {
              const confirmedConsultation = await bookConsultationWithPayment({
                pet_id: parseInt(selectedPetId),
                doctor_id: parseInt(selectedDoctorId),
                scheduled_at: scheduledAt,
                reason,
                customer_notes: notes.trim() || null,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              });

              queryClient.invalidateQueries({ queryKey: ['consultations'] });

              const docName = `Dr. ${selectedDoc?.user?.first_name || ''} ${selectedDoc?.user?.last_name || ''}`.trim();
              setLastBookedSession({
                doctorName: docName,
                scheduledAt: confirmedConsultation.scheduled_at,
              });
              setShowSuccessOverlay(true);
              setTimeout(() => {
                setShowSuccessOverlay(false);
                setActiveSection('sessions');
              }, 4000);

              setReason('');
              setNotes('');
              setSelectedSlot('');
              setFormError('');
              setSelectedDoctorId('');
              setSelectedPetId('');
              setIsDirectBooking(false);
              setBookingStep(1);
            } catch (err: any) {
              console.error('Paid booking verification error:', err);
              setPaymentError(err.response?.data?.detail || 'Payment verification failed. Please contact support.');
            } finally {
              setIsPaying(false);
            }
          },
          prefill: {
            name: user ? `${user.first_name || ''} ${user.last_name || ''}`.trim() : 'Pet Parent',
            email: user?.email || '',
            contact: user?.phone || '',
          },
          theme: {
            color: '#D09E6B',
          },
          modal: {
            ondismiss: () => {
              setIsPaying(false);
              setPaymentError('Payment was not completed. Your consultation appointment has not been booked.');
            }
          }
        };

        const isLoaded = await loadRazorpaySDK();
        if (isLoaded && (window as any).Razorpay) {
          const rzp = new (window as any).Razorpay(options);
          rzp.open();
        } else {
          setIsPaying(false);
          setPaymentError('Razorpay checkout SDK failed to load. Please check your internet connection.');
        }
      } else {
        // Direct booking when Razorpay keys are not active in server config
        const confirmedConsultation = await bookConsultationWithPayment({
          pet_id: parseInt(selectedPetId),
          doctor_id: parseInt(selectedDoctorId),
          scheduled_at: scheduledAt,
          reason,
          customer_notes: notes.trim() || null,
        });

        queryClient.invalidateQueries({ queryKey: ['consultations'] });

        const docName = `Dr. ${selectedDoc?.user?.first_name || ''} ${selectedDoc?.user?.last_name || ''}`.trim();
        setLastBookedSession({
          doctorName: docName,
          scheduledAt: confirmedConsultation.scheduled_at,
        });
        setShowSuccessOverlay(true);
        setTimeout(() => {
          setShowSuccessOverlay(false);
          setActiveSection('sessions');
        }, 4000);

        setReason('');
        setNotes('');
        setSelectedSlot('');
        setFormError('');
        setSelectedDoctorId('');
        setSelectedPetId('');
        setIsDirectBooking(false);
        setBookingStep(1);
        setIsPaying(false);
      }
    } catch (err: any) {
      console.error('Payment intent failed:', err);
      setPaymentError(err.response?.data?.detail || 'Could not initiate consultation booking. Please check slot availability.');
      setIsPaying(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status.toUpperCase()) {
      case 'PENDING':
        return 'text-amber-800 bg-amber-50 border-amber-300';
      case 'CONFIRMED':
      case 'IN_PROGRESS':
        return 'text-emerald-800 bg-emerald-50 border-emerald-300';
      case 'COMPLETED':
        return 'text-sky-800 bg-sky-50 border-sky-300';
      case 'CANCELLED':
        return 'text-rose-800 bg-rose-50 border-rose-300';
      default:
        return 'text-ink bg-gray-50 border-gray-200';
    }
  };

  const filteredConsultations = consultations.filter((c: any) => {
    if (statusFilter === 'ALL') return true;
    return c.status.toUpperCase() === statusFilter;
  });

  const getCountForStatus = (status: 'ALL' | 'PENDING' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED') => {
    if (status === 'ALL') return consultations.length;
    return consultations.filter((c: any) => c.status.toUpperCase() === status).length;
  };

  // Vets Near Me — a real, visible section shown right at the top of the
  // Specialist Directory (the page's default landing view), not buried
  // inside the booking wizard where it's easy to never see at all.
  // Shared by both the results list and the map's numbered markers, so
  // clicking either a card or its pin opens the exact same detail view.
  const openClinicResult = (clinic: NearbyClinicResult) =>
    clinic.source === 'google'
      ? handleOpenClinicDrawer(clinic)
      : clinic.doctor_id && setSelectedDoctorId(clinic.doctor_id.toString());

  const returnHomeLink = (
    <Link to="/" className="inline-flex min-h-11 items-center gap-2 rounded-sm text-sm font-semibold text-ink/80 hover:text-ink hover:underline focus-visible:outline-2">
      <ArrowLeft aria-hidden="true" className="h-4 w-4" />
      Return to home
    </Link>
  );

  const vetsNearMeSection = isGpsEnabled && (
    <div className="space-y-5">
      {/* Full-bleed banner: headline + location/consult CTA on the left, brand mascot art bleeding off the right edge. */}
      <div className="-mx-4 md:-mx-8 relative isolate overflow-hidden bg-[linear-gradient(to_bottom,#fde6d2_91.15%,#fdf7ef_91.15%)]">
        <div className="relative z-10 px-4 pt-2 pb-8 sm:pl-[4%] sm:pr-[44%] lg:pt-3 lg:pb-10">
          <div className="min-w-0 space-y-3">
            {returnHomeLink}
            <h1 className="font-serif font-bold text-4xl sm:text-5xl lg:text-[clamp(3rem,4.8vw,5.2rem)] tracking-tight text-ink leading-[1.05]">
              Find a vet nearby
            </h1>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setShowManualLocationControls((v) => !v)}
                aria-expanded={showManualLocationControls}
                aria-label={`Change location: ${nearbyLocationLabel?.locality || "Search by place or pincode"}`}
                className="flex min-h-11 max-w-full items-center gap-2 min-w-0 border border-[#d7ae90] rounded-sm bg-white px-4 py-2.5 cursor-pointer hover:border-turmeric transition-colors"
              >
                <MapPin className="w-4 h-4 text-herb shrink-0" />
                {hasSearchedNearby ? (
                  <span className="font-body text-sm font-bold text-ink break-words text-left">
                    {nearbyLocationLabel?.locality || `${mapCoords.lat.toFixed(4)}, ${mapCoords.lng.toFixed(4)}`}
                  </span>
                ) : (
                  <span className="font-body text-sm text-ink/80">Choose location</span>
                )}
                <ChevronDown className="w-3.5 h-3.5 text-ink/40 shrink-0" />
              </button>
              <button
                type="button"
                onClick={handleFindVetsNearMe}
                disabled={isSearchingNearby}
                title="Detect my current location"
                aria-label="Detect my current location"
                className="shrink-0 w-11 h-11 flex items-center justify-center rounded-full border border-cardboard bg-paper hover:border-turmeric disabled:opacity-50 cursor-pointer transition-colors"
              >
                {isSearchingNearby ? (
                  <Loader2 className="w-4 h-4 animate-spin text-herb" />
                ) : (
                  <Navigation className="w-4 h-4 text-herb" />
                )}
              </button>
              {vet.booking !== 'hide' && (
                <button
                  type="button"
                  disabled={!isBookingEnabled}
                  onClick={() => {
                    setPageMode('consult');
                    setActiveSection('directory');
                  }}
                  className="min-h-11 disabled:opacity-60 disabled:cursor-not-allowed bg-[#123d29] hover:bg-[#0c3020] text-white font-body text-sm px-5 py-2.5 font-bold rounded-sm flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <Video className="w-4 h-4" />
                  <span>Consult online{!isBookingEnabled && (vet.booking === 'coming_soon' ? ' · Coming soon' : ' · Unavailable')}</span>
                </button>
              )}
            </div>
          </div>
        </div>
        <img
          src="/images/hero/vet-finder-beagle-tabby.webp"
          alt=""
          aria-hidden="true"
          width={717}
          height={271}
          className="pointer-events-none absolute right-0 top-[91.15%] hidden h-auto max-h-full w-auto max-w-[43%] -translate-y-[91.15%] sm:block [mask-image:linear-gradient(to_right,transparent,black_10%)]"
        />
      </div>

      {/* Category toggle + radius, in a clean strip right under the banner. */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-cardboard border-opacity-50 pb-4">
        <div className="inline-flex border border-cardboard rounded-full overflow-hidden bg-paperLight shrink-0">
          <button
            type="button"
            onClick={() => handleChangeCategory('clinic')}
            className={`flex items-center gap-1.5 px-4 py-2 font-body text-[10px] uppercase font-bold tracking-wide cursor-pointer transition-colors ${
              nearbyCategory === 'clinic' ? 'bg-herb text-white' : 'text-ink/60 hover:bg-paper'
            }`}
          >
            <Stethoscope className="w-3.5 h-3.5" />
            Clinics and Hospitals
            {nearbyCategory === 'clinic' && hasSearchedNearby && <span className="opacity-80">({nearbyClinics.length})</span>}
          </button>
          <button
            type="button"
            onClick={() => handleChangeCategory('pharmacy')}
            className={`flex items-center gap-1.5 px-4 py-2 font-body text-[10px] uppercase font-bold tracking-wide cursor-pointer transition-colors border-l border-cardboard ${
              nearbyCategory === 'pharmacy' ? 'bg-herb text-white' : 'text-ink/60 hover:bg-paper'
            }`}
          >
            <Pill className="w-3.5 h-3.5" />
            Pharmacy &amp; pet shop
            {nearbyCategory === 'pharmacy' && hasSearchedNearby && <span className="opacity-80">({nearbyClinics.length})</span>}
          </button>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {([5, 15, 25] as const).map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setSearchRadius(preset)}
              className={`px-3 py-2 font-body text-[10px] uppercase font-bold rounded-full border cursor-pointer transition-colors ${
                searchRadius === preset
                  ? 'bg-paprika border-paprika text-white'
                  : 'border-cardboard text-ink/70 hover:bg-paperLight'
              }`}
            >
              {preset} km
            </button>
          ))}
        </div>
      </div>

      {showManualLocationControls && (
        <div className="flex flex-wrap items-center gap-2.5 border border-dashed border-cardboard border-opacity-50 rounded-sm bg-paperLight p-3">
          <form onSubmit={handlePincodeSearch} className="flex gap-2 flex-1 min-w-[220px]">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-ink/35 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Search pincode, zip code or place"
                value={pincodeQuery}
                onChange={(e) => setPincodeQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 border border-cardboard rounded-sm bg-paper text-ink text-xs focus:outline-none focus:border-turmeric"
              />
            </div>
            <button
              type="submit"
              disabled={isPincodeSearching}
              className="px-4 py-1.5 border border-cardboard hover:bg-paper text-ink font-body text-[9px] uppercase font-bold rounded-sm disabled:opacity-50 cursor-pointer shrink-0"
            >
              {isPincodeSearching ? <Loader2 className="w-3 h-3 animate-spin" /> : 'Go'}
            </button>
          </form>
          <p className="font-body text-[9px] uppercase font-bold text-ink/40 shrink-0">
            Or drag the pin / click the map
          </p>
          <button
            type="button"
            onClick={handleSearchThisLocation}
            disabled={isSearchingNearby}
            className="shrink-0 bg-paprika hover:bg-opacity-90 text-white font-body text-[9px] uppercase px-4 py-1.5 font-bold rounded-sm flex items-center gap-1.5 disabled:opacity-50 cursor-pointer transition-colors"
          >
            {isSearchingNearby ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Navigation className="w-3.5 h-3.5" />}
            <span>Search This Location</span>
          </button>
        </div>
      )}

      {/* LIST + MAP, both full width, the map always visible and persistent
          (sticky) instead of buried behind the old "manual search" toggle. */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_420px] gap-5 items-start">
        {/* LEFT: results */}
        <div className="space-y-4 min-w-0 order-2 lg:order-1">
          {searchError && (
            <div className="text-[10px] text-paprika bg-rose-50 p-2.5 rounded-sm font-body">{searchError}</div>
          )}

          {hasSearchedNearby && nearbyClinics.length > 0 && (
            <>
              <p className="font-mono text-[10px] uppercase text-ink/50">
                {nearbyClinics.length} within {nearbyRadiusUsed ?? searchRadius} km
              </p>

              <div className="space-y-3">
                {nearbyClinics.map((clinic, idx) => {
                  const key = clinic.source === 'registered' ? `reg-${clinic.doctor_id}` : `google-${clinic.place_id}`;
                  const isGoogle = clinic.source === 'google';
                  const imageUrl = isGoogle
                    ? clinic.place_id ? buildClinicPhotoUrl(clinic.place_id) : null
                    : clinic.profile_image_url;
                  const title = isGoogle ? clinic.name : clinic.clinic_name || clinic.name;
                  const handleOpen = () => openClinicResult(clinic);

                  return (
                    <div
                      key={key || idx}
                      role="button"
                      tabIndex={0}
                      onClick={handleOpen}
                      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && handleOpen()}
                      className="text-left border border-cardboard rounded-md bg-paperLight p-3.5 hover:border-turmeric hover:shadow-xs transition-all cursor-pointer flex gap-3.5"
                    >
                      {imageUrl ? (
                        <img src={imageUrl} alt="" className="w-20 h-20 rounded-md object-cover border border-cardboard shrink-0 bg-paper" />
                      ) : (
                        <div className="w-20 h-20 rounded-md border border-cardboard shrink-0 bg-herb/10 flex items-center justify-center">
                          {nearbyCategory === 'pharmacy' ? (
                            <Pill className="w-7 h-7 text-herb" />
                          ) : (
                            <Stethoscope className="w-7 h-7 text-herb" />
                          )}
                        </div>
                      )}

                      <div className="flex flex-col gap-1.5 min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-body text-sm font-bold text-ink truncate">
                            {title || 'Unnamed clinic'}
                          </span>
                          <span className="font-mono text-[9px] font-bold text-ink/50 bg-paper border border-cardboard rounded-full px-2 py-0.5 shrink-0">
                            {clinic.distance_km.toFixed(1)} km
                          </span>
                        </div>

                        {clinic.source === 'registered' ? (
                          <span className="inline-flex items-center gap-1 font-mono text-[8px] uppercase font-bold text-herb bg-herb/15 rounded-full px-2 py-0.5 w-fit">
                            <ShieldCheck className="w-2.5 h-2.5" />
                            Registered
                          </span>
                        ) : (
                          <span className="inline-flex items-center font-mono text-[8px] uppercase font-bold text-ink/50 bg-ink/8 rounded-full px-2 py-0.5 w-fit">
                            Google
                          </span>
                        )}

                        {!isGoogle && clinic.name && (
                          <p className="text-xs font-body text-ink/70">Dr. {clinic.name}</p>
                        )}

                        <p className="font-body text-xs text-ink/60 line-clamp-1">{clinic.address || ''}</p>

                        {!isGoogle && clinic.specialization && (
                          <p className="font-body text-xs text-ink/60">
                            <span className="font-bold text-ink/80">Specialty:</span> {clinic.specialization}
                          </p>
                        )}

                        <div className="flex items-center justify-between gap-2 pt-1">
                          {!isGoogle && clinic.consultation_fee ? (
                            <span className="font-mono text-[9px] uppercase font-bold text-turmeric">
                              ₹{clinic.consultation_fee} consultation
                            </span>
                          ) : (
                            <span />
                          )}
                          {clinic.source === 'registered' ? (
                            <span className="inline-flex items-center gap-1.5 bg-herb text-white font-mono text-[9px] uppercase font-bold px-3.5 py-2 rounded-full">
                              Book In-Person Exam
                              <ChevronRight className="w-3 h-3" />
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 bg-paper border border-cardboard text-ink font-mono text-[9px] uppercase font-bold px-3.5 py-2 rounded-full">
                              See availability
                              <ChevronRight className="w-3 h-3" />
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {hasSearchedNearby && nearbyFallback && (
            <div className="p-2.5 bg-turmeric/10 border border-turmeric border-opacity-40 rounded-sm text-[10px] font-body text-ink/80">
              No nearby clinics found. Consider{' '}
              <button
                type="button"
                onClick={() => {
                  setPageMode('consult');
                  setActiveSection('book');
                }}
                className="text-herb underline font-bold cursor-pointer"
              >
                booking an online consultation
              </button>{' '}
              instead.
            </div>
          )}
        </div>

        {/* RIGHT: persistent map, always visible, numbered pins per result */}
        <div className="order-1 lg:order-2 space-y-3 lg:sticky lg:top-24">
          <div className="relative w-full h-[280px] lg:h-[560px] border border-cardboard rounded-md overflow-hidden bg-paper">
            <Map
              ref={mapRef}
              center={[mapCoords.lng, mapCoords.lat]}
              zoom={13}
              className="w-full h-full"
              onClick={(coords) => setMapCoords({ lat: coords.lat, lng: coords.lng })}
            >
              <MapControls
                position="top-right"
                showZoom={true}
                showCompass={false}
                showGeolocate={true}
                isLocating={isSearchingNearby}
                onGeolocate={(coords) => setMapCoords({ lat: coords.latitude, lng: coords.longitude })}
              />
              <MapMarker
                position={[mapCoords.lng, mapCoords.lat]}
                draggable={true}
                onDragEnd={(coords) => setMapCoords({ lat: coords.lat, lng: coords.lng })}
              >
                <div className="flex flex-col items-center cursor-grab active:cursor-grabbing -translate-y-1/2">
                  <MapPin className="w-7 h-7 text-turmeric fill-turmeric/20 drop-shadow-md" />
                </div>
              </MapMarker>
              {hasSearchedNearby &&
                nearbyClinics.map((clinic, idx) =>
                  clinic.latitude != null && clinic.longitude != null ? (
                    <MapMarker
                      key={clinic.source === 'registered' ? `pin-reg-${clinic.doctor_id}` : `pin-google-${clinic.place_id}`}
                      position={[clinic.longitude, clinic.latitude]}
                      onClick={() => openClinicResult(clinic)}
                    >
                      <div className="flex items-center justify-center w-7 h-7 rounded-full bg-herb text-white border-2 border-white shadow-md -translate-y-1/2 font-mono text-[10px] font-bold cursor-pointer">
                        {idx + 1}
                      </div>
                    </MapMarker>
                  ) : null
                )}
            </Map>
          </div>

          <div className="border border-herb/30 bg-herb/5 rounded-md p-3.5 flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-herb shrink-0 mt-0.5" />
            <p className="font-body text-xs text-ink/70 leading-relaxed">
              <span className="font-bold text-herb uppercase text-[10px] tracking-wide">Hearth &amp; One Guarantee — </span>
              Clinics labeled "Registered" follow verified sanitary protocols, botanical safety standards, and transparent billing schedules.
            </p>
          </div>
        </div>
      </div>

      <FeaturePrivacyNote>
        With your explicit permission, we access your device location to locate licensed veterinary clinics
        and registered dispensaries via Google Places. You can decline and specify a postal code at any time.
      </FeaturePrivacyNote>
    </div>
  );

  if (vet.blocked) {
    // Both sides are off: show only which kind of "off" it is, none of the page's content.
    return (
      <RouteUnavailable
        variant={vet.blockedVariant}
        activeTab="consultations"
        title={vet.blockedVariant === 'coming_soon' ? 'Coming Soon' : 'Unavailable'}
        actionLabel="Back to Home"
        actionPath="/"
      />
    );
  }

  return (
    <div className="min-h-screen bg-paper flex flex-col font-body selection:bg-turmeric selection:text-paper w-full">
      {/* Full-width Navigation Header */}
      <Header activeTab="consultations" onCartToggle={() => setIsCartOpen(true)} />

      {/* Main Container */}
      <main className={`flex-grow max-w-[1800px] w-full mx-auto px-4 md:px-8 pb-8 ${pageMode === 'nearby' ? '' : 'pt-8'}`}>
        {pageMode !== 'nearby' && <div className="mb-6 text-left">{returnHomeLink}</div>}

        {/* Section Header Title — the "nearby" mode has its own banner with its
            own headline and "Consult online" CTA, so this generic title and
            mode-switch pill would be redundant there. */}
        {pageMode !== 'nearby' && (
          <div className="space-y-1 text-left mb-8">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h1 className="font-display font-black text-2xl sm:text-4xl text-ink tracking-tight">
                  Veterinary Consultations
                </h1>
                <p className="font-body text-xs sm:text-sm text-ink opacity-75 max-w-2xl mt-1">
                  Schedule one-on-one live video consultations with verified pet nutritionists and veterinary doctors.
                </p>
              </div>
              <div className="flex items-center space-x-2 shrink-0">
                {(() => {
                  // The switch points at the OTHER side (nearby). If that side is off, show it disabled with
                  // its tag ("Coming soon" / "Unavailable"), or hide it when its fallback is "hide".
                  const otherSide = vet.gps;
                  if (otherSide === 'hide') return null;
                  const otherOff = otherSide !== 'on';
                  const tag = otherSide === 'coming_soon' ? 'Coming soon' : 'Unavailable';
                  return (
                    <button
                      type="button"
                      disabled={otherOff}
                      aria-disabled={otherOff}
                      onClick={() => !otherOff && setPageMode('nearby')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm text-xs font-mono font-bold transition-colors ${
                        otherOff
                          ? 'bg-cardboard/40 text-ink opacity-70 cursor-not-allowed'
                          : 'bg-herb text-white cursor-pointer hover:bg-opacity-90'
                      }`}
                    >
                      <Compass className="w-3.5 h-3.5" />
                      <span>Near Me</span>
                      {otherOff && <span className="text-[9px] uppercase tracking-wider">· {tag}</span>}
                    </button>
                  );
                })()}
              </div>
            </div>
          </div>
        )}

        {pageMode === 'nearby' ? (
          <div className="w-full text-left animate-fade-in">
            {vetsNearMeSection}
          </div>
        ) : (
        <>
        {/* Banner: same treatment as the Locate Your Vet page, adapted for online consults. */}
        <div className="-mx-4 md:-mx-8 relative overflow-hidden bg-turmeric/15 mb-8">
          <div className="px-4 sm:px-8 pt-6 pb-8 sm:pt-8 sm:pb-10 flex items-start justify-between gap-6 flex-wrap">
            <div className="min-w-0 flex-1 space-y-4 max-w-xl">
              <h1 className="font-display font-black text-3xl sm:text-5xl text-ink leading-[1.05]">
                Talk to a vet online
              </h1>
              <p className="font-body text-sm text-ink/60 max-w-md">
                Book a live video consultation with a verified vet or nutritionist — no travel, no waiting room.
              </p>
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="flex items-center gap-2 border border-cardboard rounded-full bg-paper px-4 py-2.5">
                  <Stethoscope className="w-4 h-4 text-herb shrink-0" />
                  <span className="font-body text-sm font-bold text-ink">{doctors.length} specialists available</span>
                </div>
                {vet.gps === 'on' && (
                  <button
                    type="button"
                    onClick={() => setPageMode('nearby')}
                    className="shrink-0 bg-ink hover:bg-ink/90 text-white font-body text-sm px-5 py-2.5 font-bold rounded-full flex items-center gap-2 cursor-pointer transition-colors"
                  >
                    <Compass className="w-4 h-4" />
                    <span>Find a vet nearby</span>
                  </button>
                )}
              </div>
            </div>
          </div>
          <img
            src="/images/hero/vet-finder-beagle-tabby.webp"
            alt=""
            aria-hidden="true"
            className="hidden sm:block absolute right-2 md:right-6 bottom-0 w-40 md:w-56 lg:w-64 h-auto object-contain translate-y-3"
          />
        </div>

        {/* Binder Tab Navigation Bar */}
        <div className="flex border-b border-cardboard border-opacity-35 mb-8 font-mono text-xs uppercase tracking-wider font-bold overflow-x-auto custom-scrollbar">
          <button
            type="button"
            onClick={() => {
              setActiveSection('directory');
              setIsDirectBooking(false);
            }}
            className={`px-5 py-3.5 border-b-2 transition-all flex items-center space-x-2 shrink-0 cursor-pointer ${
              activeSection === 'directory'
                ? 'border-turmeric text-ink bg-paperLight font-black shadow-xs'
                : 'border-transparent text-ink opacity-60 hover:opacity-100 hover:text-turmeric'
            }`}
          >
            <Stethoscope className="w-4 h-4 text-turmeric" />
            <span>Specialist Directory</span>
            <span className="text-[10px] bg-cardboard/30 px-1.5 py-0.5 rounded-sm font-mono">{doctors.length}</span>
          </button>
          
          <button
            type="button"
            onClick={() => setActiveSection('sessions')}
            className={`px-5 py-3.5 border-b-2 transition-all flex items-center space-x-2 shrink-0 cursor-pointer ${
              activeSection === 'sessions'
                ? 'border-turmeric text-ink bg-paperLight font-black shadow-xs'
                : 'border-transparent text-ink opacity-60 hover:opacity-100 hover:text-turmeric'
            }`}
          >
            <CalendarIcon className="w-4 h-4 text-turmeric" />
            <span>Session Ledger</span>
            <span className="text-[10px] bg-cardboard/30 px-1.5 py-0.5 rounded-sm font-mono">{consultations.length}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveSection('book');
              setIsDirectBooking(false);
              setSelectedDoctorId('');
              setBookingStep(1);
            }}
            className={`px-5 py-3.5 border-b-2 transition-all flex items-center space-x-2 shrink-0 cursor-pointer ${
              activeSection === 'book'
                ? 'border-turmeric text-ink bg-paperLight font-black shadow-xs'
                : 'border-transparent text-ink opacity-60 hover:opacity-100 hover:text-turmeric'
            }`}
          >
            <Clock className="w-4 h-4 text-turmeric" />
            <span>Schedule Appointment</span>
          </button>
        </div>

        {/* 1. DIRECTORY SECTION */}
        {activeSection === 'directory' && (
          <div className="max-w-7xl mx-auto space-y-8 text-left animate-fade-in">
            {/* Search & Filter Toolbar — one scannable row instead of a boxed, labeled form. */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="w-3.5 h-3.5 text-ink/35 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  id="search-directory"
                  placeholder="Search by name, qualification, or clinic..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-4 py-2.5 border border-cardboard rounded-full bg-paperLight font-body text-xs text-ink placeholder-ink/40 focus:outline-none focus:border-turmeric transition-colors"
                />
              </div>

              <select
                id="city-filter"
                value={selectedCityFilter}
                onChange={(e) => setSelectedCityFilter(e.target.value)}
                className="px-4 py-2.5 border border-cardboard rounded-full bg-paperLight font-body text-xs text-ink focus:outline-none focus:border-turmeric cursor-pointer shrink-0"
              >
                <option value="">All Cities ({uniqueCities.length})</option>
                {uniqueCities.map((city) => (
                  <option key={city} value={city}>{city}</option>
                ))}
              </select>

              <select
                id="specialization-filter"
                value={selectedSpecializationFilter}
                onChange={(e) => setSelectedSpecializationFilter(e.target.value)}
                className="px-4 py-2.5 border border-cardboard rounded-full bg-paperLight font-body text-xs text-ink focus:outline-none focus:border-turmeric cursor-pointer shrink-0"
              >
                <option value="">All Specializations ({uniqueSpecializations.length})</option>
                {uniqueSpecializations.map((spec) => (
                  <option key={spec} value={spec}>{spec}</option>
                ))}
              </select>
            </div>

            {/* Results Grid */}
            {isDoctorsLoading ? (
              <div className="py-20 text-center space-y-4">
                <Loader2 className="w-8 h-8 text-turmeric animate-spin mx-auto" />
                <p className="font-mono text-[11px] uppercase tracking-wider text-herb font-bold animate-pulse">
                  Retrieving certified specialist ledger...
                </p>
              </div>
            ) : doctors.length === 0 ? (
              <div className="border border-cardboard border-dashed bg-paperLight p-12 rounded-sm text-center space-y-4">
                <Stethoscope className="w-12 h-12 text-cardboard mx-auto stroke-1" />
                <div>
                  <h4 className="font-display font-bold text-lg text-ink">No Specialists Matching Filters</h4>
                  <p className="font-body text-xs text-ink opacity-70 max-w-sm mx-auto mt-1">
                    Try clearing or expanding your city and specialization filters to view all verified veterinarians.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedCityFilter('');
                    setSelectedSpecializationFilter('');
                  }}
                  className="bg-turmeric text-ink font-body font-bold text-xs uppercase px-5 py-2.5 rounded-sm tracking-wide hover-bounce cursor-pointer"
                >
                  Reset Filter Ledger
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {doctors.map((d: any) => {
                  const doctorName = `Dr. ${d.user?.first_name || 'Specialist'} ${d.user?.last_name || ''}`.trim();
                  const doctorImg = getDoctorAvatarUrl(d);
                  return (
                    <div
                      key={d.id}
                      className="border border-cardboard border-opacity-40 bg-paperLight rounded-sm shadow-xs flex flex-col justify-between overflow-hidden relative group hover:border-turmeric transition-colors"
                    >
                      {/* Left vertical notebook spine motif */}
                      <div className="absolute left-1 top-0 bottom-0 border-l border-dashed border-cardboard opacity-30"></div>

                      <div className="p-6 pl-8 space-y-4 flex-grow">
                        {/* Top Doctor Avatar & Info Header */}
                        <div className="flex items-start space-x-4">
                          <DoctorAvatar
                            src={doctorImg}
                            name={doctorName}
                            className="w-16 h-16"
                            shape="circle"
                            initialsClassName="font-display font-black text-2xl text-turmeric"
                          />

                          <div className="min-w-0 flex-1">
                            <span className="inline-block font-body text-[9px] uppercase tracking-wider font-bold text-herb bg-herb/10 px-2 py-0.5 rounded-xs mb-1">
                              {d.specialization}
                            </span>
                            <h3 className="font-display font-black text-lg text-ink truncate">
                              {doctorName}
                            </h3>
                            <p className="font-body font-bold text-sm text-ink truncate">
                              {d.qualification}
                            </p>
                          </div>
                        </div>

                        {/* Bio summary */}
                        <p className="font-body text-xs text-ink opacity-80 line-clamp-2 leading-relaxed">
                          {d.bio || 'Dedicated clinical nutritionist specializing in canine allergies, small-batch recovery diets, and digestive balance.'}
                        </p>

                        <hr className="border-t border-dashed border-cardboard border-opacity-35" />

                        {/* Metadata Grid */}
                        <div className="grid grid-cols-3 gap-2 font-body text-[10px] text-center bg-paper/60 p-2.5 rounded-sm border border-cardboard/30">
                          <div>
                            <span className="text-[8.5px] uppercase text-ink opacity-60 block font-bold">Experience</span>
                            <span className="font-bold text-ink">{d.experience_years} Yrs</span>
                          </div>
                          <div>
                            <span className="text-[8.5px] uppercase text-ink opacity-60 block font-bold">Clinic City</span>
                            <span className="font-bold text-ink truncate block">{d.clinic?.city || 'Chennai'}</span>
                          </div>
                          <div>
                            <span className="text-[8.5px] uppercase text-ink opacity-60 block font-bold">Consult Fee</span>
                            <span className="font-bold text-herb">₹{parseFloat(d.consultation_fee).toFixed(2)}</span>
                          </div>
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div className="border-t border-cardboard border-opacity-35 p-3.5 pl-8 bg-paper/40 flex space-x-2.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setInspectingDoctorId(d.id)}
                          className="flex-1 border border-cardboard border-opacity-60 hover:bg-paper text-ink font-body font-bold text-xs uppercase py-2.5 rounded-sm tracking-wide text-center cursor-pointer transition-colors"
                        >
                          View Bio & Shifts
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStartBooking(d.id)}
                          className="flex-1 bg-herb hover:bg-herb/90 text-white font-body font-bold text-xs uppercase py-2.5 rounded-sm tracking-wide text-center cursor-pointer transition-colors shadow-xs"
                        >
                          Book Slot
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* 2. SESSIONS SECTION */}
        {activeSection === 'sessions' && (
          <div className="max-w-7xl mx-auto space-y-6 text-left animate-fade-in">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              
              {/* Left Column (9 cols): Consultation Sessions List */}
              <div className="lg:col-span-9 space-y-6 order-2 lg:order-1">
                {isConsultationsLoading ? (
                  <div className="py-20 text-center space-y-4">
                    <Loader2 className="w-8 h-8 text-turmeric animate-spin mx-auto" />
                    <p className="font-mono text-[11px] uppercase tracking-wider text-herb font-bold">
                      Reading consultation logs...
                    </p>
                  </div>
                ) : filteredConsultations.length === 0 ? (
                  <div className="border border-cardboard border-dashed bg-paperLight p-10 rounded-sm text-center space-y-4">
                    <Stethoscope className="w-12 h-12 text-cardboard mx-auto stroke-1" />
                    <div>
                      <h4 className="font-display font-bold text-lg text-ink">No Consultations Found</h4>
                      <p className="font-body text-xs text-ink opacity-70 max-w-sm mx-auto mt-1">
                        {statusFilter === 'ALL'
                          ? "You haven't scheduled any veterinary consultation sessions yet."
                          : `No sessions registered with status '${statusFilter}' at this time.`}
                      </p>
                    </div>
                    {statusFilter === 'ALL' && (
                      <button
                        type="button"
                        onClick={() => setActiveSection('book')}
                        className="bg-herb hover:bg-herb/90 text-white font-mono text-[10px] uppercase font-bold py-2.5 px-6 rounded-sm tracking-wider transition-colors cursor-pointer"
                      >
                        Schedule First Appointment 🩺
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="space-y-4">
                    {filteredConsultations.map((consult: any) => {
                      const docName = consult.doctor?.user?.first_name || consult.doctor?.user?.last_name
                        ? `Dr. ${consult.doctor.user.first_name || ''} ${consult.doctor.user.last_name || ''}`.trim()
                        : `Dr. ID #${consult.doctor_id}`;

                      return (
                        <div 
                          key={consult.id}
                          className="bg-paperLight border border-cardboard border-opacity-40 p-5 rounded-sm shadow-xs flex flex-col justify-between relative overflow-hidden group hover:border-turmeric transition-colors"
                        >
                          <div className="absolute top-0 bottom-0 left-2 border-l border-dashed border-cardboard opacity-30"></div>

                          <div className="space-y-4 pl-6 md:pl-8">
                            {/* Card Header */}
                            <div className="flex flex-wrap justify-between items-center gap-2">
                              <div className="flex items-center space-x-2">
                                <span className="font-mono text-[9px] uppercase font-bold text-ink bg-cardboard/30 px-2 py-0.5 rounded-xs">
                                  LOG #{consult.id}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setSelectedConsultationId(consult.id)}
                                  className="text-turmeric hover:underline font-mono text-[10px] font-bold"
                                >
                                  [inspect file]
                                </button>
                              </div>
                              <span className={`font-mono text-[10px] font-bold border px-2.5 py-0.5 rounded-sm uppercase tracking-wider ${getStatusColor(consult.status)}`}>
                                {consult.status}
                              </span>
                            </div>

                            {/* Details Row */}
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 font-mono text-xs border-y border-cardboard border-dashed py-3">
                              <div>
                                <span className="text-[9px] uppercase text-paprika font-bold block">Scheduled At</span>
                                <span className="font-bold text-ink">{formatNaiveDateTime(consult.scheduled_at).full}</span>
                              </div>
                              <div>
                                <span className="text-[9px] uppercase text-paprika font-bold block">Pet Patient</span>
                                <span className="font-bold text-ink">🐾 {consult.pet?.name || 'Pet'} ({consult.pet?.species || 'Canine'})</span>
                              </div>
                              <div>
                                <span className="text-[9px] uppercase text-paprika font-bold block">Specialist</span>
                                <div className="flex items-center space-x-2 mt-0.5">
                                    <DoctorAvatar
                                      src={getDoctorAvatarUrl(consult.doctor)}
                                      name={docName}
                                      className="w-6 h-6"
                                      shape="circle"
                                      initialsClassName="font-mono font-bold text-[9px] text-turmeric"
                                    />
                                    <span className="font-bold text-ink truncate">{docName}</span>
                                  </div>
                              </div>
                            </div>

                            {/* Reason for visit */}
                            <div>
                              <span className="font-mono text-[9px] uppercase text-paprika font-bold block">Reason For Consultation</span>
                              <p className="font-body text-xs text-ink opacity-85 mt-0.5">{consult.reason}</p>
                            </div>

                            {/* Doctor Clinical Notes */}
                            {consult.doctor_notes && (
                              <div className="bg-paper p-3 rounded-sm border border-cardboard border-dashed">
                                <span className="font-mono text-[9px] uppercase text-herb font-bold block">Veterinary Clinical Assessment</span>
                                <p className="font-body text-xs text-ink opacity-90 italic mt-0.5">{consult.doctor_notes}</p>
                              </div>
                            )}
                          </div>

                          {/* Action Bar */}
                          <div className="mt-4 pt-3.5 border-t border-cardboard border-opacity-35 flex flex-wrap justify-end gap-2.5 pl-6">
                            {(consult.status.toUpperCase() === 'PENDING' || consult.status.toUpperCase() === 'CONFIRMED' || consult.status.toUpperCase() === 'IN_PROGRESS') && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => navigate(`/consultations/${consult.id}/call`)}
                                  className="bg-emerald-700 hover:bg-emerald-800 text-white font-body font-bold text-xs uppercase py-2.5 px-4 rounded-sm tracking-wider transition-colors flex items-center space-x-1.5 shadow-xs cursor-pointer animate-pulse"
                                >
                                  <Video className="w-3.5 h-3.5" />
                                  <span>Join Video Call</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => cancelMutation.mutate(consult.id)}
                                  disabled={cancelMutation.isPending}
                                  className="border border-cardboard hover:bg-paper text-ink font-body font-bold text-xs uppercase py-2.5 px-3.5 rounded-sm tracking-wider transition-colors disabled:opacity-50 flex items-center space-x-1.5 cursor-pointer"
                                >
                                  {cancelMutation.isPending && cancelMutation.variables === consult.id ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : (
                                    <>
                                      <XCircle className="w-3.5 h-3.5" />
                                      <span>Cancel</span>
                                    </>
                                  )}
                                </button>
                              </>
                            )}

                            {isReviewsEnabled && consult.status === 'COMPLETED' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedReviewConsultationId(consult.id);
                                  setSelectedReviewDoctorName(docName);
                                  setReviewRating(5);
                                  setReviewComment('');
                                  setReviewSubmitError(null);
                                  setReviewSubmitSuccess(false);
                                  setIsReviewModalOpen(true);
                                }}
                                className="bg-turmeric hover:bg-opacity-95 text-ink font-body font-bold text-xs uppercase py-2.5 px-4 rounded-sm tracking-wider transition-colors flex items-center space-x-1.5 cursor-pointer shadow-xs hover-bounce"
                              >
                                <Star className="w-3.5 h-3.5 fill-ink text-ink" />
                                <span>Rate Vet Specialist</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Right Column (3 cols): Status Filter Card */}
              <div className="lg:col-span-3 order-1 lg:order-2 w-full">
                <div className="bg-paperLight border border-cardboard border-opacity-40 p-5 rounded-sm shadow-xs space-y-4 text-left">
                  <div className="space-y-1">
                    <span className="font-mono text-[9px] uppercase font-bold text-paprika tracking-wider block">
                      Status Ledger
                    </span>
                    <h3 className="font-display font-black text-lg text-ink">
                      Filter Sessions
                    </h3>
                  </div>

                  <hr className="border-t border-dashed border-cardboard border-opacity-35" />

                  <div className="space-y-1.5 font-mono text-xs uppercase font-bold">
                    {[
                      { id: 'ALL', label: 'All Sessions' },
                      { id: 'CONFIRMED', label: 'Confirmed' },
                      { id: 'PENDING', label: 'Pending' },
                      { id: 'COMPLETED', label: 'Completed' },
                      { id: 'CANCELLED', label: 'Cancelled' },
                    ].map((filter) => {
                      const isActive = statusFilter === filter.id;
                      const count = getCountForStatus(filter.id as any);
                      return (
                        <button
                          key={filter.id}
                          type="button"
                          onClick={() => setStatusFilter(filter.id as any)}
                          className={`w-full flex justify-between items-center py-2 px-3 border rounded-sm transition-colors text-left cursor-pointer ${
                            isActive
                              ? 'bg-paper border-turmeric text-ink shadow-xs'
                              : 'bg-transparent border-transparent text-ink opacity-65 hover:opacity-100 hover:bg-paper'
                          }`}
                        >
                          <span className="flex items-center space-x-1.5">
                            {isActive ? <span>🐾</span> : <span className="w-3.5" />}
                            <span>{filter.label}</span>
                          </span>
                          <span className="bg-cardboard/30 text-ink font-mono text-[9px] px-1.5 py-0.5 rounded-xs">
                            {count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

            </div>
          </div>
        )}

        {/* 3. BOOKING SECTION */}
        {activeSection === 'book' && (
          <div className={`mx-auto space-y-6 text-left animate-fade-in transition-all ${bookingStep === 3 ? 'max-w-5xl' : 'max-w-2xl'}`}>
            
            {/* 5-Step Architectural Ledger Stepper */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 sm:gap-2 bg-paperLight border border-cardboard border-opacity-40 p-2 sm:p-2.5 rounded-sm font-mono text-[9px] text-center shadow-xs">
              {[
                { step: 1, label: '1. PATIENT', complete: !!selectedPetId },
                { step: 2, label: '2. SPECIALIST', complete: !!selectedDoctorId },
                { step: 3, label: '3. SCHEDULE', complete: !!(targetDate && selectedSlot) },
                { step: 4, label: '4. SYMPTOMS', complete: !!reason.trim() },
                { step: 5, label: '5. CONFIRM & PAY', complete: false },
              ].map((item) => {
                const isCurrent = bookingStep === item.step;
                const isPast = bookingStep > item.step;
                const canClick = isPast || (item.step === 2 && isDirectBooking);

                return (
                  <button
                    key={item.step}
                    type="button"
                    disabled={!canClick && !isCurrent}
                    onClick={() => {
                      if (canClick) {
                        setBookingStep(item.step);
                      }
                    }}
                    className={`py-2 px-1.5 rounded-xs transition-all flex items-center justify-center space-x-1 ${
                      isCurrent 
                        ? 'bg-turmeric text-ink font-bold shadow-2xs' 
                        : isPast 
                          ? 'bg-herb/15 text-herb font-bold hover:bg-herb/25 cursor-pointer' 
                          : 'text-ink/40 cursor-default'
                    }`}
                  >
                    <span>{item.label}</span>
                    {isPast && <CheckCircle2 className="w-2.5 h-2.5 text-herb shrink-0" />}
                  </button>
                );
              })}
            </div>

            {/* Main Form Wizard Box */}
            <div className="bg-paperLight border border-cardboard border-opacity-40 p-6 md:p-8 rounded-sm shadow-md space-y-6 relative overflow-hidden">
              
              {formError && (
                <div className="text-xs text-rose-800 bg-rose-50 border border-rose-200 p-3 rounded-sm font-body">
                  {formError}
                </div>
              )}

              {!isBookingEnabled ? (
                <div className="text-center py-8 space-y-4">
                  <AlertCircle className="w-8 h-8 text-turmeric mx-auto stroke-1" />
                  <div>
                    <h4 className="font-display font-bold text-base text-ink">Online Bookings Paused</h4>
                    <p className="font-body text-xs text-ink opacity-75 max-w-sm mx-auto mt-1">
                      Online appointment bookings are currently paused by administrator. You can still explore verified veterinarians in the directory below.
                    </p>
                  </div>
                </div>
              ) : !pets || pets.length === 0 ? (
                <div className="text-center py-8 space-y-4">
                  <AlertCircle className="w-8 h-8 text-turmeric mx-auto stroke-1" />
                  <div>
                    <h4 className="font-display font-bold text-base text-ink">No Pets Registered Yet</h4>
                    <p className="font-body text-xs text-ink opacity-75 max-w-xs mx-auto mt-1">
                      Please create a pet profile before scheduling a veterinary review.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('/pets/app')}
                    className="bg-herb hover:bg-herb/90 text-white font-body font-bold text-xs uppercase px-5 py-2.5 rounded-sm tracking-wider cursor-pointer"
                  >
                    Create Pet Profile 🐾
                  </button>
                </div>
              ) : (
                <div>
                  {/* STEP 1: Select Pet */}
                  {bookingStep === 1 && (
                    <div className="space-y-4 animate-fade-in">
                      <div className="space-y-1">
                        <Eyebrow label="STEP 1 OF 5 // PET IDENTIFIER" />
                        <h3 className="font-display font-black text-xl text-ink">Choose Pet Patient</h3>
                        <p className="font-body text-xs text-ink opacity-70">
                          Select which pet this veterinary consultation dossier is scheduled for:
                        </p>
                      </div>

                      {/* Doctor Confirmed Notice if Direct Booking */}
                      {isDirectBooking && selectedDoctorId && (() => {
                        const selectedDoc = doctors.find((d: any) => d.id.toString() === selectedDoctorId) || 
                          allDoctors.find((d: any) => d.id.toString() === selectedDoctorId);
                        if (!selectedDoc) return null;
                        const docImg = getDoctorAvatarUrl(selectedDoc);
                        const docName = `Dr. ${selectedDoc.user?.first_name || 'Specialist'} ${selectedDoc.user?.last_name || ''}`.trim();
                        return (
                          <div className="p-3 bg-paper border border-herb/40 rounded-sm flex items-center justify-between shadow-xs">
                            <div className="flex items-center space-x-3 min-w-0">
                              <DoctorAvatar
                                src={docImg}
                                name={docName}
                                className="w-9 h-9"
                                shape="square"
                                initialsClassName="font-bold text-turmeric text-xs"
                              />
                              <div className="min-w-0">
                                <div className="flex items-center space-x-1.5">
                                  <span className="font-mono text-[9px] uppercase font-bold text-herb tracking-wide">Selected Specialist</span>
                                  <CheckCircle2 className="w-3.5 h-3.5 text-herb" />
                                </div>
                                <span className="font-display font-bold text-xs text-ink block truncate">{docName} ({selectedDoc.specialization})</span>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setIsDirectBooking(false);
                                setBookingStep(2);
                              }}
                              className="font-mono text-[9px] uppercase font-bold text-herb hover:underline shrink-0 ml-2 cursor-pointer"
                            >
                              Change Vet
                            </button>
                          </div>
                        );
                      })()}

                      <hr className="border-t border-dashed border-cardboard border-opacity-35" />

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        {pets.map((p) => {
                          const isSelected = selectedPetId === p.id.toString();
                          return (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => {
                                setSelectedPetId(p.id.toString());
                                if (isDirectBooking) {
                                  setBookingStep(3);
                                } else {
                                  setBookingStep(2);
                                }
                              }}
                              className={`p-4 border text-left rounded-sm transition-all cursor-pointer flex items-center space-x-3.5 ${
                                isSelected 
                                  ? 'bg-paper border-herb ring-1 ring-herb/40 shadow-xs' 
                                  : 'bg-paperLight border-cardboard border-opacity-50 hover:border-turmeric'
                              }`}
                            >
                              <div className="w-12 h-12 rounded-sm bg-paper border border-cardboard overflow-hidden flex items-center justify-center shrink-0 shadow-2xs">
                                {p.profile_image_url ? (
                                  <img 
                                    src={p.profile_image_url} 
                                    alt={p.name} 
                                    referrerPolicy="no-referrer"
                                    className="w-full h-full object-cover" 
                                  />
                                ) : (
                                  <span className="text-xl">🐾</span>
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center space-x-1.5">
                                  <span className="font-display font-bold text-ink block truncate">{p.name}</span>
                                  {isSelected && (
                                    <span className="font-mono text-[8px] uppercase font-bold text-herb bg-herb/15 px-1.5 py-0.2 rounded-xs border border-herb/30">
                                      Selected
                                    </span>
                                  )}
                                </div>
                                <span className="font-mono text-[9px] uppercase tracking-wider text-paprika block truncate">
                                  {p.species} • {p.breed || 'Mixed Breed'}
                                </span>
                                {p.weight && (
                                  <span className="font-mono text-[8.5px] text-ink/60 block">
                                    Weight: {p.weight} kg
                                  </span>
                                )}
                              </div>
                              {isSelected ? (
                                <CheckCircle2 className="w-5 h-5 text-herb shrink-0" />
                              ) : (
                                <span className="font-mono text-[9px] uppercase text-ink/40 font-bold">Select ➔</span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* STEP 2: Select Veterinarian */}
                  {bookingStep === 2 && (
                    <div className="space-y-4 animate-fade-in">
                      <div className="space-y-1">
                        <Eyebrow label="STEP 2 OF 5 // PRACTITIONER ROSTER" />
                        <h3 className="font-display font-black text-xl text-ink">Select Specialist</h3>
                        <p className="font-body text-xs text-ink opacity-70">
                          Choose a certified practitioner or search by doctor name / specialization:
                        </p>
                      </div>

                      {/* Search Bar for Doctors */}
                      <div className="flex gap-2 pt-1">
                        <input
                          type="text"
                          placeholder="Search vet by name, specialty, or clinic city..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          className="w-full px-3.5 py-2 border border-cardboard border-opacity-60 rounded-sm bg-paper font-body text-xs text-ink focus:outline-none focus:border-turmeric focus:ring-1 focus:ring-turmeric transition-colors"
                        />
                        {searchQuery && (
                          <button
                            type="button"
                            onClick={() => setSearchQuery('')}
                            className="px-3 py-1.5 text-[10px] font-mono uppercase font-bold text-paprika border border-cardboard rounded-sm hover:bg-paper cursor-pointer shrink-0"
                          >
                            Clear
                          </button>
                        )}
                      </div>

                      {/* Doctor Select Cards */}
                      <div className="space-y-2 max-h-[320px] overflow-y-auto pr-1 custom-scrollbar">
                        {doctors.length === 0 ? (
                          <div className="p-6 bg-paper/40 border border-dashed border-cardboard rounded-sm text-center font-mono text-xs text-ink/60 space-y-1">
                            <span>No specialists found matching your search.</span>
                            <button
                              type="button"
                              onClick={() => setSearchQuery('')}
                              className="text-herb underline font-bold block mx-auto text-[10px] cursor-pointer"
                            >
                              Clear search query
                            </button>
                          </div>
                        ) : (
                          doctors.map((d: any) => {
                            const isSelected = selectedDoctorId === d.id.toString();
                            const doctorName = `Dr. ${d.user?.first_name || 'Specialist'} ${d.user?.last_name || ''}`.trim();
                            const doctorImg = getDoctorAvatarUrl(d);
                            
                            return (
                              <button
                                key={d.id}
                                type="button"
                                onClick={() => {
                                  setSelectedDoctorId(d.id.toString());
                                  setBookingStep(3);
                                }}
                                className={`w-full p-3.5 border text-left rounded-sm transition-all cursor-pointer flex justify-between items-center gap-3 ${
                                  isSelected 
                                    ? 'bg-paper border-herb ring-1 ring-herb/40 shadow-xs' 
                                    : 'bg-paperLight border-cardboard border-opacity-50 hover:border-turmeric'
                                }`}
                              >
                                <div className="flex items-center space-x-3 min-w-0 pr-2">
                                  <DoctorAvatar
                                    src={doctorImg}
                                    name={doctorName}
                                    className="w-12 h-12"
                                    shape="square"
                                    initialsClassName="font-display font-black text-sm text-turmeric"
                                  />
                                  <div className="min-w-0">
                                    <div className="flex items-center space-x-1.5">
                                      <span className="font-display font-bold text-xs sm:text-sm text-ink block truncate">{doctorName}</span>
                                      {Number(d.average_rating) > 0 && (
                                        <span className="font-mono text-[9px] text-amber-800 bg-amber-50 border border-amber-200 px-1 py-0.2 rounded-xs inline-flex items-center space-x-0.5">
                                          <Star className="w-2.5 h-2.5 text-amber-500 fill-amber-500" />
                                          <span>{Number(d.average_rating).toFixed(1)}</span>
                                        </span>
                                      )}
                                    </div>
                                    <span className="font-mono text-[9px] uppercase tracking-wider text-paprika block truncate">
                                      {d.specialization} • Exp: {d.experience_years} yrs • {d.clinic?.city || 'Chennai'}
                                    </span>
                                    {d.qualification && (
                                      <span className="font-mono text-[8.5px] text-ink/60 block truncate">
                                        {d.qualification}
                                      </span>
                                    )}
                                  </div>
                                </div>
                                <div className="text-right shrink-0">
                                  <span className="font-mono text-xs font-bold text-herb bg-herb/10 border border-herb/30 px-2.5 py-1 rounded-sm block">
                                    ₹{parseFloat(d.consultation_fee).toFixed(2)}
                                  </span>
                                  <span className="font-mono text-[8.5px] uppercase font-bold text-paprika mt-1 block">
                                    Select Vet ➔
                                  </span>
                                </div>
                              </button>
                            );
                          })
                        )}
                      </div>
                    </div>
                  )}

                  {/* STEP 3: Date & Slot Booking (HORIZONTAL WORKSPACE) */}
                  {bookingStep === 3 && (
                    <div className="space-y-5 animate-fade-in text-left">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-cardboard border-opacity-40 pb-3">
                        <div>
                          <Eyebrow label="STEP 3 OF 5 // CLINICAL SCHEDULE" />
                          <h3 className="font-display font-black text-xl sm:text-2xl text-ink">
                            Select Consultation Date & Time
                          </h3>
                        </div>
                        <span className="font-mono text-[10px] text-herb uppercase font-bold bg-herb/10 border border-herb/30 px-2.5 py-1 rounded-sm self-start sm:self-auto">
                          In-Person & Telehealth
                        </span>
                      </div>

                      {/* Top Horizontal Row: Selected Doctor (Left) + Consultation Date Input (Right) */}
                      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center bg-paper p-3.5 sm:p-4 rounded-sm border border-cardboard border-opacity-60 shadow-2xs">
                        {/* Doctor Info (Left 7 cols) */}
                        <div className="md:col-span-7 flex items-center justify-between gap-3 pr-2">
                          <div className="flex items-center space-x-3 min-w-0">
                            <DoctorAvatar
                              src={getDoctorAvatarUrl(currentSelectedDoc)}
                              name={currentDocName}
                              className="w-12 h-12"
                              shape="square"
                              initialsClassName="font-display font-black text-base text-turmeric"
                            />
                            <div className="min-w-0">
                              <span className="font-mono text-[9px] uppercase font-bold text-herb block">Attending Practitioner</span>
                              <span className="font-display font-bold text-sm sm:text-base text-ink block truncate">{currentDocName}</span>
                              <span className="font-mono text-[10px] text-paprika uppercase block truncate">
                                {currentSelectedDoc?.specialization} • ₹{parseFloat(currentSelectedDoc?.consultation_fee || '0').toFixed(2)}
                              </span>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setIsDirectBooking(false);
                              setBookingStep(2);
                            }}
                            className="font-mono text-[10px] uppercase font-bold text-herb hover:text-paprika underline underline-offset-2 shrink-0 cursor-pointer"
                          >
                            Change Doctor
                          </button>
                        </div>

                        {/* Date Picker Input (Right 5 cols) */}
                        <div className="md:col-span-5 md:border-l md:border-cardboard md:border-dashed md:border-opacity-40 md:pl-4 space-y-1">
                          <label htmlFor="date" className="font-mono text-[10px] uppercase font-bold text-paprika flex items-center justify-between">
                            <span>Consultation Date:</span>
                            <span className="text-ink/60">{formatDisplayDate(targetDate)}</span>
                          </label>
                          <input
                            type="date"
                            id="date"
                            value={targetDate}
                            min={getTodayLocalDateString()}
                            onChange={(e) => setTargetDate(e.target.value)}
                            className="w-full px-3 py-2 border border-cardboard border-opacity-60 rounded-sm bg-paperLight font-body text-xs text-ink focus:outline-none focus:border-turmeric focus:ring-1 focus:ring-turmeric transition-colors cursor-pointer"
                          />
                        </div>
                      </div>

                      {/* Main Slots / Recovery View */}
                      {targetDate && (
                        <div className="space-y-4 pt-1">
                          {isSlotsLoading ? (
                            <div className="text-center py-10 bg-paper/30 border border-cardboard border-opacity-40 rounded-sm">
                              <Loader2 className="w-7 h-7 text-turmeric animate-spin mx-auto" />
                              <span className="font-mono text-xs text-herb uppercase font-bold mt-2 block">
                                Checking appointment windows in RAM...
                              </span>
                            </div>
                          ) : availableSlots.length === 0 ? (
                            /* HORIZONTAL RECOVERY WORKSPACE (No Slots Available) */
                            <div className="space-y-4 animate-fade-in">
                              {/* Full-Width Notice Banner */}
                              <div className="p-3.5 bg-amber-500/10 border border-amber-500/30 rounded-sm text-xs text-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div className="flex items-center space-x-2.5">
                                  <AlertCircle className="w-5 h-5 text-paprika shrink-0" />
                                  <div>
                                    <span className="font-bold font-mono uppercase text-[11px] text-paprika block">
                                      No Consultation Slots on {formatDisplayDate(targetDate)}
                                    </span>
                                    <span className="font-body text-xs text-ink/80">
                                      All consultation windows for <strong>{currentDocName}</strong> are booked or closed on this date.
                                    </span>
                                  </div>
                                </div>
                                <div className="font-mono text-[10px] bg-paper px-2.5 py-1 rounded-sm border border-cardboard text-herb uppercase font-bold shrink-0 self-start sm:self-auto">
                                  {isAltDoctorsEnabled ? '2 Options Side-by-Side Below ➔' : 'Upcoming Dates Below ➔'}
                                </div>
                              </div>

                              {/* HORIZONTAL COLUMNS (Feature Gated) */}
                              <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-stretch">
                                
                                {/* LEFT HORIZONTAL BLOCK: Next Available Dates for This Doctor */}
                                <div className={`${isAltDoctorsEnabled ? 'md:col-span-6' : 'md:col-span-12'} bg-paperLight border border-cardboard border-opacity-60 p-4 sm:p-5 rounded-sm shadow-xs space-y-4 relative overflow-hidden flex flex-col justify-between`}>
                                  {/* Left dashed notebook spine */}
                                  <div className="absolute top-0 bottom-0 left-2 border-l border-dashed border-cardboard border-opacity-35"></div>

                                  <div className="pl-2.5 space-y-3">
                                    <div className="flex items-center justify-between border-b border-cardboard border-opacity-40 pb-2.5">
                                      <div>
                                        <span className="font-mono text-[9px] uppercase font-bold text-paprika block">
                                          OPTION 1 // SAME SPECIALIST
                                        </span>
                                        <h4 className="font-display font-black text-sm sm:text-base text-ink flex items-center gap-1.5 mt-0.5">
                                          <CalendarIcon className="w-4 h-4 text-turmeric shrink-0" />
                                          <span>Upcoming Dates for {currentDocName}</span>
                                        </h4>
                                      </div>
                                      <span className="font-mono text-[9px] bg-paper border border-cardboard px-2 py-0.5 rounded-sm text-herb uppercase font-bold shrink-0">
                                        6 Dates
                                      </span>
                                    </div>

                                    <p className="font-body text-xs text-ink/75">
                                      Want to consult with <strong>{currentDocName}</strong>? Tap an upcoming date to immediately load open slots:
                                    </p>

                                    {/* 6 Clean Date Selection Tiles */}
                                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
                                      {getUpcomingAlternativeDates(targetDate, 6).map((alt) => (
                                        <button
                                          key={alt.dateStr}
                                          type="button"
                                          onClick={() => setTargetDate(alt.dateStr)}
                                          className="p-2.5 border border-cardboard hover:border-turmeric hover:bg-paper rounded-sm text-left transition-all cursor-pointer group shadow-2xs hover:shadow-xs active:scale-98"
                                        >
                                          <span className="font-mono text-[9px] uppercase font-bold text-herb block group-hover:text-paprika transition-colors truncate">
                                            {alt.label}
                                          </span>
                                          <span className="font-display font-black text-sm text-ink block mt-0.5">
                                            {alt.formatted}
                                          </span>
                                          <span className="font-mono text-[9px] text-ink/45 group-hover:text-paprika mt-1 block">
                                            Check Slots ➔
                                          </span>
                                        </button>
                                      ))}
                                    </div>
                                  </div>
                                </div>

                                {/* RIGHT HORIZONTAL BLOCK: Alternative Doctors in the Area Today (Feature Gated) */}
                                {isAltDoctorsEnabled && (
                                  <div className="md:col-span-6 bg-paperLight border border-cardboard border-opacity-60 p-4 sm:p-5 rounded-sm shadow-xs space-y-3 relative overflow-hidden flex flex-col justify-between">
                                    {/* Left dashed notebook spine */}
                                    <div className="absolute top-0 bottom-0 left-2 border-l border-dashed border-cardboard border-opacity-35"></div>

                                    <div className="pl-2.5 space-y-3">
                                      <div className="flex items-center justify-between border-b border-cardboard border-opacity-40 pb-2.5">
                                        <div>
                                          <span className="font-mono text-[9px] uppercase font-bold text-herb block">
                                            OPTION 2 // SAME-DAY CARE
                                          </span>
                                          <h4 className="font-display font-black text-sm sm:text-base text-ink flex items-center gap-1.5 mt-0.5">
                                            <Stethoscope className="w-4 h-4 text-paprika shrink-0" />
                                            <span>Other Vets in {currentSelectedDoc?.clinic?.city || 'Your Area'}</span>
                                          </h4>
                                        </div>
                                        <span className="font-mono text-[9px] bg-paper border border-cardboard px-2 py-0.5 rounded-sm text-paprika uppercase font-bold shrink-0">
                                          Top 4 Vets
                                        </span>
                                      </div>

                                    <p className="font-body text-xs text-ink/75">
                                      Need an appointment on <strong>{formatDisplayDate(targetDate)}</strong>? Book another verified veterinarian:
                                    </p>

                                    {/* Suggested Doctors Stack */}
                                    {(() => {
                                      const altDoctors = getAlternativeDoctors();
                                      if (altDoctors.length === 0) {
                                        return (
                                          <div className="p-4 bg-paper/40 border border-dashed border-cardboard rounded-sm text-center text-xs font-mono text-ink/60">
                                            No other doctors currently listed in this specific area.
                                          </div>
                                        );
                                      }
                                      return (
                                        <SuggestedDoctorsList
                                          doctors={altDoctors}
                                          targetDate={targetDate}
                                          onSelectDoctor={(docId) => {
                                            setSelectedDoctorId(docId.toString());
                                            setSelectedSlot('');
                                          }}
                                          onSelectSlot={(docId, slot) => {
                                            setSelectedDoctorId(docId.toString());
                                            setSelectedSlot(slot);
                                            setBookingStep(4);
                                          }}
                                        />
                                      );
                                    })()}
                                  </div>
                                </div>
                              )}

                              </div>
                            </div>
                          ) : (
                            /* HORIZONTAL SLOTS WORKSPACE (Slots Available) */
                            <div className="bg-paperLight border border-cardboard border-opacity-60 p-5 sm:p-6 rounded-sm shadow-xs space-y-4">
                              <div className="flex items-center justify-between border-b border-cardboard border-opacity-40 pb-2.5">
                                <span className="font-mono text-xs uppercase font-bold text-paprika flex items-center space-x-1.5">
                                  <Clock className="w-4 h-4 text-turmeric" />
                                  <span>Available Time Slots ({availableSlots.length} Windows Open)</span>
                                </span>
                                <span className="font-mono text-[10px] text-herb font-bold uppercase bg-herb/10 border border-herb/30 px-2 py-0.5 rounded-sm">
                                  Select to proceed
                                </span>
                              </div>

                              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
                                {availableSlots.map((slot: string) => {
                                  const isSelected = selectedSlot === slot;
                                  return (
                                    <button
                                      key={slot}
                                      type="button"
                                      onClick={() => {
                                        setSelectedSlot(slot);
                                        setBookingStep(4);
                                      }}
                                      className={`py-3 px-3 border text-center font-mono text-xs font-bold rounded-sm transition-all cursor-pointer shadow-2xs ${
                                        isSelected 
                                          ? 'bg-herb text-white border-herb shadow-xs scale-102' 
                                          : 'bg-paper hover:bg-white border-cardboard border-opacity-60 text-ink hover:border-turmeric'
                                      }`}
                                    >
                                      {slot}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* STEP 4: Symptoms & Notes context */}
                  {bookingStep === 4 && (
                    <form onSubmit={handleProceedToPayment} className="space-y-4 animate-fade-in">
                      <div className="space-y-1">
                        <Eyebrow label="STEP 4 OF 5" />
                        <h3 className="font-display font-black text-xl text-ink">Clinical Reason & Notes</h3>
                        <p className="font-body text-xs text-ink opacity-70">
                          Provide medical context and dietary background for the doctor:
                        </p>
                      </div>

                      {/* Doctor & Patient Summary Banner in Step 4 */}
                      {(() => {
                        const selectedDoc = doctors.find((d: any) => d.id.toString() === selectedDoctorId) || 
                          allDoctors.find((d: any) => d.id.toString() === selectedDoctorId);
                        const selectedPet = pets?.find((p: any) => p.id.toString() === selectedPetId);
                        const docImg = getDoctorAvatarUrl(selectedDoc);
                        const docName = `Dr. ${selectedDoc?.user?.first_name || 'Specialist'} ${selectedDoc?.user?.last_name || ''}`.trim();
                        return (
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 p-3 bg-paper border border-cardboard border-opacity-40 rounded-sm">
                            <div className="flex items-center space-x-2.5 min-w-0">
                              <DoctorAvatar
                                src={docImg}
                                name={docName}
                                className="w-9 h-9"
                                shape="square"
                                initialsClassName="font-bold text-turmeric text-xs"
                              />
                              <div className="min-w-0">
                                <span className="font-mono text-[8px] uppercase text-herb font-bold block">Specialist</span>
                                <span className="font-display font-bold text-xs text-ink truncate block">
                                  {docName}
                                </span>
                              </div>
                            </div>
                            <div className="flex items-center space-x-2.5 min-w-0">
                              <div className="w-9 h-9 rounded-sm bg-paperLight border border-cardboard border-opacity-40 overflow-hidden flex items-center justify-center shrink-0">
                                {selectedPet?.profile_image_url ? (
                                  <img src={selectedPet.profile_image_url} alt={selectedPet.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                                ) : (
                                  <span className="text-sm">🐾</span>
                                )}
                              </div>
                              <div className="min-w-0">
                                <span className="font-mono text-[8px] uppercase text-paprika font-bold block">Patient</span>
                                <span className="font-display font-bold text-xs text-ink truncate block">
                                  {selectedPet?.name || 'Pet'} ({selectedPet?.species || 'Canine'})
                                </span>
                              </div>
                            </div>
                            <div className="flex items-center space-x-2.5 min-w-0 sm:border-l sm:border-cardboard sm:border-dashed sm:pl-2.5">
                              <CalendarIcon className="w-5 h-5 text-turmeric shrink-0" />
                              <div className="min-w-0">
                                <span className="font-mono text-[8px] uppercase text-herb font-bold block">Schedule Window</span>
                                <span className="font-mono font-bold text-xs text-ink truncate block">
                                  {targetDate} • {selectedSlot}
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })()}

                      <hr className="border-t border-dashed border-cardboard border-opacity-35" />

                      {/* Common Clinical Concern Quick-Chips */}
                      <div className="space-y-1.5 text-left">
                        <span className="font-mono text-[9px] uppercase font-bold text-paprika block">
                          Tap Common Consultation Reason:
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {[
                            '🐾 Routine Wellness & Diet Review',
                            '🍗 Food Allergy & Skin Itch',
                            '🤢 Digestion & Sensitive Stomach',
                            '⚖️ Weight & Portion Planning',
                            '🩹 Senior Mobility & Joint Support',
                            '🩺 Post-Surgery Recovery Nutrition',
                          ].map((chip) => (
                            <button
                              key={chip}
                              type="button"
                              onClick={() => setReason(chip)}
                              className={`px-2.5 py-1 text-[10px] font-mono rounded-sm border transition-colors cursor-pointer ${
                                reason === chip 
                                  ? 'bg-herb text-white border-herb font-bold shadow-2xs' 
                                  : 'bg-paper border-cardboard border-opacity-60 text-ink hover:border-turmeric hover:bg-turmeric/10'
                              }`}
                            >
                              {chip}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-1.5 text-left">
                        <label htmlFor="reason" className="font-mono text-[10px] uppercase font-bold text-paprika block">
                          Reason for Consultation (required):
                        </label>
                        <input
                          type="text"
                          id="reason"
                          placeholder="e.g. Skin allergy, digestion review, custom meal plan transition"
                          value={reason}
                          onChange={(e) => setReason(e.target.value)}
                          className="w-full px-3.5 py-2.5 border border-cardboard border-opacity-60 rounded-sm bg-paper font-body text-xs text-ink placeholder-cardboard focus:outline-none focus:border-turmeric transition-colors"
                          required
                        />
                      </div>

                      <div className="space-y-1.5 text-left">
                        <label htmlFor="notes" className="font-mono text-[10px] uppercase font-bold text-paprika block">
                          Additional Clinical Notes (optional):
                        </label>
                        <textarea
                          id="notes"
                          rows={3}
                          placeholder="Detail current food brands, stool consistency, appetite, or past medications..."
                          value={notes}
                          onChange={(e) => setNotes(e.target.value)}
                          className="w-full px-3.5 py-2.5 border border-cardboard border-opacity-60 rounded-sm bg-paper font-body text-xs text-ink placeholder-cardboard focus:outline-none focus:border-turmeric transition-colors resize-none"
                        />
                      </div>

                      <div className="flex gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => setBookingStep(3)}
                          className="w-1/3 border border-cardboard hover:bg-paper text-ink font-mono text-[10px] uppercase py-3 font-bold rounded-sm cursor-pointer"
                        >
                          ← Back to Slot
                        </button>
                        <button
                          type="submit"
                          className="w-2/3 bg-herb hover:bg-herb/90 text-white font-mono text-[10px] uppercase py-3 font-bold rounded-sm tracking-wider transition-colors flex items-center justify-center space-x-2 cursor-pointer shadow-sm"
                        >
                          <span>Review Invoice & Pay ➔</span>
                        </button>
                      </div>
                    </form>
                  )}

                  {/* STEP 5: Invoice Review & Strict Upfront Payment */}
                  {bookingStep === 5 && (
                    <div className="space-y-5 animate-fade-in text-left">
                      <div className="space-y-1">
                        <Eyebrow label="STEP 5 OF 5 // PAYMENT & INVOICE" />
                        <h3 className="font-display font-black text-xl text-ink">Invoice & Secure Payment</h3>
                        <p className="font-body text-xs text-ink opacity-70">
                          Review your veterinary consultation appointment voucher and complete payment:
                        </p>
                      </div>

                      <hr className="border-t border-dashed border-cardboard border-opacity-35" />

                      {/* Invoice Details Card */}
                      {(() => {
                        const selectedDoc = doctors.find((d: any) => d.id.toString() === selectedDoctorId) || 
                          allDoctors.find((d: any) => d.id.toString() === selectedDoctorId);
                        const selectedPet = pets?.find((p: any) => p.id.toString() === selectedPetId);
                        const docImg = getDoctorAvatarUrl(selectedDoc);
                        const docName = `Dr. ${selectedDoc?.user?.first_name || 'Specialist'} ${selectedDoc?.user?.last_name || ''}`.trim();
                        const fee = selectedDoc ? parseFloat(selectedDoc.consultation_fee) : 0;

                        return (
                          <div className="space-y-4">
                            {/* Summary Box */}
                            <div className="bg-paper p-4 border border-cardboard border-opacity-60 rounded-sm space-y-3 shadow-xs">
                              <div className="flex items-center justify-between border-b border-dashed border-cardboard border-opacity-40 pb-3">
                                <div className="flex items-center space-x-3 min-w-0">
                                  <DoctorAvatar
                                    src={docImg}
                                    name={docName}
                                    className="w-11 h-11"
                                    shape="square"
                                    initialsClassName="font-display font-black text-sm text-turmeric"
                                  />
                                  <div className="min-w-0">
                                    <span className="font-display font-bold text-sm text-ink block truncate">{docName}</span>
                                    <span className="font-mono text-[9px] uppercase tracking-wider text-paprika block truncate">
                                      {selectedDoc?.specialization} • {selectedDoc?.qualification}
                                    </span>
                                  </div>
                                </div>
                                <span className="font-mono text-xs font-bold text-herb bg-herb/10 border border-herb/30 px-2.5 py-1 rounded-sm shrink-0">
                                  ₹{fee.toFixed(2)}
                                </span>
                              </div>

                              <div className="grid grid-cols-2 gap-2 text-xs font-mono pt-1">
                                <div>
                                  <span className="text-[9px] uppercase text-paprika font-bold block">Patient Pet</span>
                                  <span className="font-bold text-ink">🐾 {selectedPet?.name || 'Pet'} ({selectedPet?.species || 'Canine'})</span>
                                </div>
                                <div>
                                  <span className="text-[9px] uppercase text-paprika font-bold block">Scheduled Appointment</span>
                                  <span className="font-bold text-ink">{targetDate} • {selectedSlot}</span>
                                </div>
                              </div>

                              <div className="text-xs font-mono pt-1 border-t border-dashed border-cardboard border-opacity-40">
                                <span className="text-[9px] uppercase text-paprika font-bold block">Reason For Visit</span>
                                <p className="font-body text-xs text-ink opacity-85 mt-0.5">{reason}</p>
                                {notes && <p className="font-body text-[11px] text-ink opacity-65 italic mt-1">Note: {notes}</p>}
                              </div>
                            </div>

                            {/* Itemized Payment Table in INR */}
                            <div className="bg-paperLight border border-cardboard border-opacity-50 rounded-sm p-4 space-y-2 font-mono text-xs">
                              <div className="flex justify-between items-center text-ink opacity-80">
                                <span>Veterinary Clinical Consultation (30 mins)</span>
                                <span>₹{fee.toFixed(2)}</span>
                              </div>
                              <div className="flex justify-between items-center text-ink opacity-80">
                                <span>Encrypted Telehealth Video Call & Digital Health File</span>
                                <span className="text-herb font-bold">FREE (Included)</span>
                              </div>
                              <div className="flex justify-between items-center text-ink opacity-80">
                                <span>Platform Service & Compliance</span>
                                <span className="text-herb font-bold">₹0.00</span>
                              </div>
                              <div className="border-t border-cardboard border-dashed pt-2 mt-2 flex justify-between items-center font-bold text-sm text-ink">
                                <span className="uppercase text-paprika text-xs">Total Payable Amount:</span>
                                <span className="text-herb text-base">₹{fee.toFixed(2)}</span>
                              </div>
                            </div>

                            {/* Payment Error Alert */}
                            {paymentError && (
                              <div className="bg-rose-50 border border-rose-200 text-paprika p-3.5 rounded-sm text-xs font-body flex items-start space-x-2">
                                <AlertCircle className="w-4 h-4 text-paprika shrink-0 mt-0.5" />
                                <div>
                                  <span className="font-bold block">Payment Incomplete</span>
                                  <span>{paymentError}</span>
                                </div>
                              </div>
                            )}

                            {/* Payment Actions */}
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => setBookingStep(4)}
                                className="w-1/3 border border-cardboard hover:bg-paper text-ink font-mono text-[10px] uppercase py-3.5 font-bold rounded-sm cursor-pointer"
                              >
                                ← Edit Notes
                              </button>
                              <button
                                type="button"
                                onClick={handleInitiatePayment}
                                disabled={isPaying}
                                className="w-2/3 bg-herb hover:bg-herb/90 text-white font-mono text-[11px] uppercase py-3.5 font-bold rounded-sm tracking-wider transition-colors flex items-center justify-center space-x-2 cursor-pointer disabled:opacity-50 shadow-sm"
                              >
                                {isPaying ? (
                                  <>
                                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                                    <span>Connecting to Gateway...</span>
                                  </>
                                ) : (
                                  <>
                                    <CreditCard className="w-4 h-4 mr-1.5" />
                                    <span>Pay ₹{fee.toFixed(2)} & Confirm Appointment 💳</span>
                                  </>
                                )}
                              </button>
                            </div>

                            <p className="text-center font-mono text-[9px] text-ink opacity-60 uppercase tracking-wide">
                              🔒 256-Bit SSL Encrypted • Powered by Razorpay • Instant Digital Confirmation
                            </p>
                          </div>
                        );
                      })()}
                    </div>
                  )}

                  {/* Stepper Navigation Controls */}
                  <div className="flex justify-between items-center pt-6 border-t border-cardboard border-opacity-35 mt-6">
                    {bookingStep > 1 ? (
                      <button
                        type="button"
                        onClick={() => {
                          if (bookingStep === 3 && isDirectBooking) {
                            setBookingStep(1);
                          } else {
                            setBookingStep(bookingStep - 1);
                          }
                        }}
                        className="border border-cardboard border-opacity-60 hover:bg-paper text-ink font-mono text-[9px] uppercase py-2 px-4 font-bold rounded-sm cursor-pointer"
                      >
                        ← Previous Step
                      </button>
                    ) : <div />}

                    <span className="font-mono text-[10px] text-ink/50 uppercase tracking-widest font-bold">
                      Step {bookingStep} of 5
                    </span>

                    {bookingStep < 4 && (
                      <button
                        type="button"
                        disabled={
                          (bookingStep === 1 && !selectedPetId) ||
                          (bookingStep === 2 && !selectedDoctorId) ||
                          (bookingStep === 3 && (!targetDate || !selectedSlot))
                        }
                        onClick={() => {
                          if (bookingStep === 1 && isDirectBooking && selectedDoctorId) {
                            setBookingStep(3);
                          } else {
                            setBookingStep(bookingStep + 1);
                          }
                        }}
                        className="bg-ink hover:bg-ink/90 text-paper font-mono text-[9px] uppercase py-2 px-4 font-bold rounded-sm cursor-pointer disabled:opacity-50 flex items-center space-x-1"
                      >
                        <span>Next Step</span>
                        <ChevronRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
        </>
        )}

      </main>

      {/* Doctor Bio & Schedule Drawer */}
      {inspectingDoctorId && (
        <div className="fixed inset-0 z-50 overflow-hidden font-body animate-fade-in">
          <div 
            onClick={() => setInspectingDoctorId(null)}
            className="absolute inset-0 bg-ink bg-opacity-40 backdrop-blur-xs transition-opacity"
          />

          <div className="absolute inset-y-0 right-0 max-w-full flex pl-10">
            <div className="w-screen max-w-md bg-paperLight border-l border-cardboard shadow-2xl flex flex-col justify-between relative animate-slide-in-right">
              
              <div className="absolute left-1.5 top-0 bottom-0 border-l border-dashed border-cardboard opacity-35"></div>

              {/* Header */}
              <div className="p-6 border-b border-cardboard border-opacity-40 flex justify-between items-center bg-paperLight pl-8">
                <div className="text-left space-y-1">
                  <Eyebrow label={`SPECIALIST PROFILE ID #${inspectingDoctorId}`} />
                  <h3 className="font-display font-black text-xl text-ink">
                    {isLoadingInspecting ? 'Loading Credentials...' : inspectingDoctor ? `Dr. ${inspectingDoctor.user?.first_name || ''} ${inspectingDoctor.user?.last_name || ''}` : 'Specialist Detail'}
                  </h3>
                </div>
                <button 
                  onClick={() => setInspectingDoctorId(null)}
                  className="p-1 hover:bg-paper rounded-full text-ink opacity-70 hover:opacity-100 transition-colors cursor-pointer border-none bg-transparent"
                >
                  <XCircle className="w-5 h-5" />
                </button>
              </div>

              {/* Content */}
              <div className="flex-grow overflow-y-auto p-6 space-y-6 pl-8 text-left custom-scrollbar">
                {isLoadingInspecting ? (
                  <div className="h-full flex flex-col items-center justify-center space-y-2 py-20">
                    <Loader2 className="w-8 h-8 text-turmeric animate-spin" />
                    <span className="font-mono text-[10px] uppercase text-herb font-bold animate-pulse">Retrieving Credentials...</span>
                  </div>
                ) : inspectingDoctor ? (
                  <div className="space-y-5">
                    {/* Avatar */}
                    {(() => {
                      const modalDocImg = getDoctorAvatarUrl(inspectingDoctor);
                      return (
                        <div className="w-24 h-24 mx-auto rounded-full bg-paper border-2 border-turmeric overflow-hidden flex items-center justify-center shadow-xs">
                          {modalDocImg ? (
                            <img 
                              src={modalDocImg} 
                              alt={inspectingDoctor.user?.first_name} 
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="font-display font-black text-3xl text-turmeric">
                              {inspectingDoctor.user?.first_name?.[0]?.toUpperCase() || 'D'}
                            </span>
                          )}
                        </div>
                      );
                    })()}

                    <div className="text-center space-y-1">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-herb font-bold bg-herb/10 px-2.5 py-0.5 rounded-sm">
                        {inspectingDoctor.specialization}
                      </span>
                    </div>

                    {/* Metadata */}
                    <div className="grid grid-cols-2 gap-3 bg-paper p-4 border border-cardboard border-opacity-40 rounded-sm font-mono text-[11px]">
                      <div>
                        <span className="text-[9px] uppercase text-paprika font-bold block">Qualifications</span>
                        <span className="text-ink font-bold">{inspectingDoctor.qualification}</span>
                      </div>
                      <div>
                        <span className="text-[9px] uppercase text-paprika font-bold block">Experience</span>
                        <span className="text-ink font-bold">{inspectingDoctor.experience_years} Years</span>
                      </div>
                      <div>
                        <span className="text-[9px] uppercase text-paprika font-bold block">Consultation Fee</span>
                        <span className="text-herb font-bold">₹{parseFloat(inspectingDoctor.consultation_fee).toFixed(2)}</span>
                      </div>
                      <div>
                        <span className="text-[9px] uppercase text-paprika font-bold block">Clinic Mapping</span>
                        <span className="text-ink font-bold">{inspectingDoctor.clinic?.name || 'Private Practice'}</span>
                      </div>
                    </div>

                    {/* Bio */}
                    {inspectingDoctor.bio && (
                      <div className="space-y-1">
                        <span className="font-mono text-[10px] uppercase font-bold text-paprika">Biography & Expertise</span>
                        <p className="text-ink opacity-85 leading-relaxed bg-paper p-3.5 border border-cardboard border-dashed rounded-sm text-xs">
                          {inspectingDoctor.bio}
                        </p>
                      </div>
                    )}

                    {/* Clinic Address */}
                    {inspectingDoctor.clinic && (
                      <div className="space-y-1 font-mono text-[10px]">
                        <span className="text-[10px] uppercase font-bold text-paprika block">Clinic Location</span>
                        <p className="font-body text-xs text-ink bg-paper p-3 border border-cardboard border-dashed rounded-sm">
                          {inspectingDoctor.clinic.address}, {inspectingDoctor.clinic.city}
                        </p>
                      </div>
                    )}

                    {/* Weekly Hours */}
                    <div className="space-y-2">
                      <span className="font-mono text-[10px] uppercase font-bold text-paprika block flex items-center">
                        <CalendarIcon className="w-3.5 h-3.5 mr-1 text-turmeric" />
                        <span>Weekly Consulting Hours</span>
                      </span>

                      {inspectingSchedule?.schedule && inspectingSchedule.schedule.length > 0 ? (
                        <div className="grid grid-cols-1 gap-1.5 font-mono text-[10px]">
                          {inspectingSchedule.schedule.map((slot: any) => (
                            <div key={slot.id} className="border border-cardboard border-opacity-50 p-2 rounded-sm bg-paper flex justify-between items-center">
                              <span className="font-bold capitalize">{slot.day_of_week}</span>
                              <span className="opacity-80 font-bold">{slot.start_time.substring(0, 5)} - {slot.end_time.substring(0, 5)}</span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-[10px] text-cardboard italic">No regular weekly shift planner registered.</p>
                      )}
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-paprika">Failed to load doctor profile details.</p>
                )}
              </div>

              {/* Drawer Actions */}
              {inspectingDoctor && (
                <div className="p-6 bg-paperLight border-t border-cardboard border-opacity-40 pl-8 space-y-2">
                  <button
                    type="button"
                    onClick={() => handleStartBooking(inspectingDoctor.id)}
                    className="w-full bg-herb hover:bg-herb/90 text-white font-body font-bold text-xs uppercase py-3 rounded-sm tracking-wider transition-colors shadow-sm cursor-pointer"
                  >
                    Book Appointment With Dr. {inspectingDoctor.user?.first_name}
                  </button>
                  <button
                    type="button"
                    onClick={() => setInspectingDoctorId(null)}
                    className="w-full border border-cardboard hover:bg-paper text-ink font-body font-bold text-xs uppercase py-2.5 rounded-sm tracking-wider transition-colors cursor-pointer"
                  >
                    Close Profile
                  </button>
                </div>
              )}

            </div>
          </div>
        </div>
      )}

      {/* Clinic Detail Drawer — same slide-in pattern as the doctor drawer
          above, for a Google-sourced "Vets Near Me" result. */}
      {inspectingClinic && (
        <div className="fixed inset-0 z-50 overflow-hidden font-body animate-fade-in">
          <div
            onClick={() => setInspectingClinic(null)}
            className="absolute inset-0 bg-ink bg-opacity-40 backdrop-blur-xs transition-opacity"
          />

          <div className="absolute inset-y-0 right-0 max-w-full flex pl-10">
            <div className="w-screen max-w-md bg-paperLight border-l border-cardboard shadow-2xl flex flex-col relative animate-slide-in-right">

              <div className="absolute left-1.5 top-0 bottom-0 border-l border-dashed border-cardboard opacity-35"></div>

              {/* Header */}
              <div className="p-6 border-b border-cardboard border-opacity-40 flex justify-between items-center bg-paperLight pl-8">
                <div className="text-left space-y-1 min-w-0">
                  <Eyebrow label="CLINIC PROFILE" />
                  <h3 className="font-display font-black text-xl text-ink truncate">
                    {inspectingClinic.name || 'Clinic Detail'}
                  </h3>
                </div>
                <button
                  onClick={() => setInspectingClinic(null)}
                  className="p-1 hover:bg-paper rounded-full text-ink opacity-70 hover:opacity-100 transition-colors cursor-pointer border-none bg-transparent shrink-0"
                >
                  <XCircle className="w-5 h-5" />
                </button>
              </div>

              {/* Content */}
              <div className="flex-grow overflow-y-auto p-6 space-y-5 pl-8 text-left custom-scrollbar">
                {(() => {
                  const placeDetails = inspectingClinic.place_id ? clinicDetailsCache[inspectingClinic.place_id] : undefined;
                  const isLoading = isLoadingClinicDetails && !placeDetails;
                  const directionsUrl = buildDirectionsUrl(inspectingClinic);

                  return (
                    <>
                      <div className="relative w-full aspect-[4/3] rounded-md border border-cardboard overflow-hidden bg-paper">
                        {isLoading ? (
                          <div className="w-full h-full flex items-center justify-center">
                            <Loader2 className="w-6 h-6 text-turmeric animate-spin" />
                          </div>
                        ) : placeDetails?.photo_url ? (
                          <img
                            src={`${API_BASE_URL}${placeDetails.photo_url}`}
                            alt={placeDetails.name || 'Clinic photo'}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center bg-herb/10">
                            {nearbyCategory === 'pharmacy' ? (
                              <Pill className="w-10 h-10 text-herb" />
                            ) : (
                              <Stethoscope className="w-10 h-10 text-herb" />
                            )}
                          </div>
                        )}
                        <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                          <span className="font-mono text-[9px] uppercase tracking-wider font-bold text-ink bg-paperLight/95 px-2.5 py-1 rounded-full shadow-xs">
                            Google
                          </span>
                          <span className="flex items-center gap-1 font-mono text-[9px] font-bold text-white bg-herb px-2.5 py-1 rounded-full shadow-xs">
                            <MapPin className="w-3 h-3" />
                            {inspectingClinic.distance_km.toFixed(1)} km away
                          </span>
                        </div>
                      </div>

                      {(inspectingClinic.address) && (
                        <div className="flex items-start justify-between gap-3 bg-paper border border-cardboard rounded-md p-3">
                          <div className="flex items-start gap-2 min-w-0">
                            <MapPin className="w-4 h-4 text-herb shrink-0 mt-0.5" />
                            <p className="font-body text-sm text-ink/80">{inspectingClinic.address}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => navigator.clipboard?.writeText(inspectingClinic.address || '')}
                            className="font-mono text-[9px] uppercase font-bold text-herb shrink-0 cursor-pointer hover:underline"
                          >
                            Copy
                          </button>
                        </div>
                      )}

                      {!isLoading && placeDetails?.phone && (
                        <div className="flex items-center justify-between gap-3 bg-paper border border-cardboard rounded-md p-3">
                          <p className="flex items-center gap-2 text-sm font-body text-ink/80 min-w-0 truncate">
                            <Phone className="w-4 h-4 text-herb shrink-0" />
                            {placeDetails.phone}
                          </p>
                          <a
                            href={`tel:${placeDetails.phone}`}
                            className="flex items-center gap-1.5 bg-herb text-white font-mono text-[9px] uppercase font-bold px-3 py-1.5 rounded-full shrink-0"
                          >
                            <Phone className="w-3 h-3" />
                            Call
                          </a>
                        </div>
                      )}

                      {!isLoading && placeDetails?.opening_hours && placeDetails.opening_hours.length > 0 && (
                        <div className="space-y-1.5">
                          <p className="flex items-center gap-2 text-[11px] font-mono uppercase font-bold text-ink/50">
                            <Clock className="w-3.5 h-3.5 text-herb shrink-0" />
                            Opening Hours
                          </p>
                          <div className="rounded-md border border-cardboard overflow-hidden divide-y divide-dashed divide-cardboard">
                            {placeDetails.opening_hours.map((line, i) => {
                              const separatorIndex = line.indexOf(':');
                              const day = separatorIndex === -1 ? line : line.slice(0, separatorIndex);
                              const hours = separatorIndex === -1 ? '' : line.slice(separatorIndex + 1).trim();
                              const jsToday = new Date().getDay();
                              const isToday = i === (jsToday === 0 ? 6 : jsToday - 1);
                              return (
                                <div
                                  key={line}
                                  className={`flex items-center justify-between gap-3 px-3 py-2 text-[12px] font-body ${
                                    isToday ? 'bg-turmeric/10' : 'bg-paperLight'
                                  }`}
                                >
                                  <span className={`shrink-0 ${isToday ? 'font-bold text-turmeric' : 'text-ink/70'}`}>
                                    {day}
                                    {isToday && <span className="ml-1.5 font-mono text-[8px] uppercase">Today</span>}
                                  </span>
                                  <span className={`font-mono text-right ${hours.toLowerCase() === 'closed' ? 'text-ink/35' : 'text-ink/70'}`}>
                                    {hours}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {!isLoading && clinicDetailsError && (
                        <div className="bg-rose-50 border border-rose-200 rounded-md p-3 space-y-2">
                          <p className="text-sm font-body text-rose-800">{clinicDetailsError}</p>
                          <button
                            type="button"
                            onClick={() => handleOpenClinicDrawer(inspectingClinic)}
                            className="font-mono text-[9px] uppercase font-bold text-rose-800 underline cursor-pointer"
                          >
                            Try again
                          </button>
                        </div>
                      )}

                      {!isLoading && !clinicDetailsError && placeDetails && !placeDetails.phone && !placeDetails.photo_url && (!placeDetails.opening_hours || placeDetails.opening_hours.length === 0) && (
                        <p className="text-sm font-body text-ink/40">No further details available from Google for this clinic.</p>
                      )}

                      {directionsUrl && (
                        <div className="flex gap-2">
                          <a
                            href={directionsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex-1 bg-herb hover:bg-herb/90 text-white font-mono text-[10px] uppercase py-3 font-bold rounded-full flex items-center justify-center gap-2 cursor-pointer transition-colors"
                          >
                            <Navigation className="w-4 h-4" />
                            Get Directions
                          </a>
                          {placeDetails?.phone && (
                            <a
                              href={`tel:${placeDetails.phone}`}
                              aria-label="Call"
                              className="w-12 h-12 shrink-0 bg-herb/15 text-herb rounded-full flex items-center justify-center hover:bg-herb/25 transition-colors"
                            >
                              <Phone className="w-4 h-4" />
                            </a>
                          )}
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Consultation Details Modal */}
      {selectedConsultationId !== null && (
        <div className="fixed inset-0 bg-ink bg-opacity-40 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-paperLight border border-cardboard rounded-sm shadow-xl max-w-md w-full p-6 space-y-4 animate-fade-in relative text-left">
            <button 
              onClick={() => setSelectedConsultationId(null)}
              className="absolute top-4 right-4 text-ink opacity-60 hover:opacity-100 font-bold cursor-pointer"
            >
              ✕
            </button>

            <div className="space-y-1">
              <Eyebrow label="VETERINARY APPOINTMENT JOURNAL" />
              <h3 className="font-display font-black text-xl text-ink">
                Consultation File #{selectedConsultationId}
              </h3>
            </div>

            {isConsultationDetailsLoading ? (
              <div className="py-8 text-center space-y-2">
                <Loader2 className="w-6 h-6 text-turmeric animate-spin mx-auto" />
                <span className="font-mono text-xs uppercase text-ink opacity-60">Retrieving Record...</span>
              </div>
            ) : !consultationDetails ? (
              <p className="font-body text-xs text-ink opacity-60">Failed to load consultation details.</p>
            ) : (
              <div className="space-y-4 text-xs font-body">
                {/* General Info */}
                <div className="p-4 border border-cardboard border-opacity-40 rounded-sm bg-paper space-y-3">
                  <div className="flex justify-between items-center">
                    <div>
                      <span className="font-mono text-[8px] uppercase tracking-wider text-cardboard font-bold block">SCHEDULED TIME</span>
                      <span className="font-mono text-xs text-ink font-bold">{formatNaiveDateTime(consultationDetails.scheduled_at).full}</span>
                    </div>
                    <span className={`font-mono text-[9px] font-bold border px-2 py-0.5 rounded-sm uppercase tracking-wider ${getStatusColor(consultationDetails.status)}`}>
                      {consultationDetails.status}
                    </span>
                  </div>
                  
                  <hr className="border-t border-cardboard border-dashed" />
                  
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[10px] font-mono text-ink">
                    <div>
                      <span className="text-[9px] uppercase text-paprika font-bold block">Patient Pet</span>
                      <span className="font-bold">🐾 {consultationDetails.pet?.name || 'Pet'} ({consultationDetails.pet?.species})</span>
                    </div>
                    <div>
                      <span className="text-[9px] uppercase text-paprika font-bold block">Specialist Vet</span>
                      <span className="font-bold">
                        {consultationDetails.doctor?.user?.first_name || consultationDetails.doctor?.user?.last_name 
                          ? `Dr. ${consultationDetails.doctor.user.first_name || ''} ${consultationDetails.doctor.user.last_name || ''}`.trim() 
                          : `Dr. ID #${consultationDetails.doctor_id}`} ({consultationDetails.doctor?.specialization || 'Vet'})
                      </span>
                    </div>
                  </div>
                </div>

                {/* Reason & Notes */}
                <div className="space-y-2">
                  <div>
                    <span className="font-mono text-[9px] uppercase text-herb font-bold block">Reason for Inquiry</span>
                    <p className="font-body text-xs text-ink opacity-90">{consultationDetails.reason}</p>
                  </div>
                  {consultationDetails.customer_notes && (
                    <div>
                      <span className="font-mono text-[9px] uppercase text-herb font-bold block">Your Session Notes</span>
                      <p className="font-body text-xs text-ink opacity-75 italic">"{consultationDetails.customer_notes}"</p>
                    </div>
                  )}
                </div>

                {/* Clinical Notes & Health Record */}
                <div className="border-t border-cardboard border-dashed pt-3 space-y-3">
                  {consultationDetails.doctor_notes ? (
                    <div className="bg-paper p-3 border border-cardboard border-dashed rounded-sm space-y-1">
                      <span className="font-mono text-[9px] uppercase text-turmeric font-bold block">Veterinary Diagnosis & Notes</span>
                      <p className="font-body text-xs text-ink opacity-90 italic">"{consultationDetails.doctor_notes}"</p>
                    </div>
                  ) : (
                    <p className="font-body text-[10px] text-ink opacity-60 italic">Doctor has not added consultation notes yet.</p>
                  )}

                  {matchingHealthRecord && (
                    <div className="bg-emerald-50 p-3 border border-emerald-200 rounded-sm space-y-1.5 font-mono text-[10px]">
                      <span className="text-[8px] uppercase text-herb font-bold block">Prescription & Follow-up Plan</span>
                      {matchingHealthRecord.medications && (
                        <div><strong>Medications:</strong> {matchingHealthRecord.medications}</div>
                      )}
                      {matchingHealthRecord.treatment && (
                        <div><strong>Treatment:</strong> {matchingHealthRecord.treatment}</div>
                      )}
                      {matchingHealthRecord.follow_up_date && (
                        <div className="text-paprika font-bold">
                          📅 Follow-up Date: {new Date(matchingHealthRecord.follow_up_date).toLocaleDateString()}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {(consultationDetails.status.toUpperCase() === 'CONFIRMED' || consultationDetails.status.toUpperCase() === 'IN_PROGRESS') && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedConsultationId(null);
                      navigate(`/consultations/${consultationDetails.id}/call`);
                    }}
                    className="w-full bg-emerald-700 hover:bg-emerald-800 text-white font-mono text-[10px] uppercase font-bold py-3 tracking-wider rounded-sm transition-colors flex items-center justify-center space-x-1.5 cursor-pointer shadow-md"
                  >
                    <Video className="w-3.5 h-3.5" />
                    <span>Enter Video Consultation</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setSelectedConsultationId(null)}
                  className="w-full bg-paper border border-cardboard hover:bg-paperLight text-ink font-mono text-[9px] uppercase font-bold py-2.5 tracking-wider rounded-sm transition-colors text-center cursor-pointer"
                >
                  Close Record
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Success Booking Delight Overlay */}
      {showSuccessOverlay && lastBookedSession && (
        <div className="fixed inset-0 bg-ink bg-opacity-50 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="w-full max-w-sm bg-paperLight border border-cardboard p-8 rounded-sm shadow-2xl text-center space-y-6 relative overflow-hidden flex flex-col items-center">
            
            <div className="w-16 h-16 rounded-full bg-herb/15 text-herb border border-herb flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <div className="space-y-2">
              <span className="font-mono text-[9px] uppercase tracking-widest text-herb font-bold block">
                PAYMENT VERIFIED & APPOINTMENT CONFIRMED
              </span>
              <h3 className="font-display font-black text-2xl text-ink">
                Session Booked! 🩺
              </h3>
              <p className="font-body text-xs text-ink opacity-80 leading-relaxed max-w-xs">
                Your consultation with <strong>Dr. {lastBookedSession.doctorName}</strong> is ledgered for <strong>{formatNaiveDateTime(lastBookedSession.scheduledAt).full}</strong>.
              </p>
              <div className="mt-3 p-2.5 bg-paper border border-cardboard border-dashed rounded-xs text-[10px] font-mono text-herb font-bold flex items-center justify-center space-x-1.5">
                <Receipt className="w-3.5 h-3.5 text-turmeric shrink-0" />
                <span>Invoice receipt dispatched to your email in background</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Rate Vet Specialist Modal Overlay */}
      {isReviewModalOpen && selectedReviewConsultationId && (
        <div className="fixed inset-0 bg-ink bg-opacity-60 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="w-full max-w-md bg-paper border border-cardboard p-6 sm:p-8 rounded-sm shadow-2xl space-y-6 relative overflow-hidden text-left">
            <button
              type="button"
              onClick={() => setIsReviewModalOpen(false)}
              className="absolute top-4 right-4 z-10 text-ink opacity-60 hover:opacity-100 cursor-pointer"
            >
              <XCircle className="w-5 h-5" />
            </button>

            <div className="space-y-1">
              <span className="font-mono text-[9px] uppercase tracking-widest text-herb font-bold block">
                SUBMIT PROFESSIONAL FEEDBACK
              </span>
              <h3 className="font-display font-black text-2xl text-ink">
                Rate {selectedReviewDoctorName}
              </h3>
              <p className="font-body text-xs text-ink opacity-70">
                Help pet parents in the Hearth & One community by rating your consultation experience.
              </p>
            </div>

            <hr className="border-t border-dashed border-cardboard border-opacity-40" />

            <form onSubmit={handleReviewSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="font-mono text-[10px] uppercase font-bold text-paprika block">Your Star Rating</label>
                <div className="flex space-x-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setReviewRating(star)}
                      className="hover:scale-110 transition-transform cursor-pointer"
                    >
                      <Star
                        className={`w-7 h-7 ${
                          star <= reviewRating
                            ? 'fill-[#00b67a] text-[#00b67a]'
                            : 'text-cardboard opacity-40'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="font-mono text-[10px] uppercase font-bold text-paprika block">Consultation Feedback</label>
                <textarea
                  placeholder="How was the consultation? Did the doctor provide actionable nutritional or wellness guidance?"
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  maxLength={1000}
                  rows={4}
                  className="w-full px-3.5 py-2.5 border border-cardboard rounded-sm bg-paperLight font-body text-xs text-ink focus:outline-none focus:border-turmeric focus:ring-1 focus:ring-turmeric resize-none"
                  required
                />
              </div>

              {reviewSubmitError && (
                <div className="text-xs text-rose-800 bg-rose-50 border border-rose-200 p-2.5 rounded-sm font-body">
                  {reviewSubmitError}
                </div>
              )}

              {reviewSubmitSuccess && (
                <div className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 p-2.5 rounded-sm font-body font-bold">
                  Thank you! Your review has been successfully submitted.
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmittingReview}
                className="w-full bg-herb hover:bg-herb/90 text-white font-mono text-[10px] uppercase font-bold py-3.5 tracking-wider transition-colors disabled:opacity-50 cursor-pointer shadow-sm"
              >
                {isSubmittingReview ? 'Submitting...' : 'Submit Session Feedback'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Cart Drawer */}
      <CartDrawer isOpen={isCartOpen} onClose={() => setIsCartOpen(false)} />
    </div>
  );
};
