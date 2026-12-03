import React, { useCallback, useMemo, memo } from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Image } from 'expo-image';
import {
  Stethoscope,
  Video,
  ShieldCheck,
  Clock,
  CheckCircle2,
  XCircle,
  FileText,
  X,
  PawPrint,
  Building2,
  Star,
} from 'lucide-react-native';
import { COLORS } from '../../theme/colors';
import { Doctor } from '../../types';
import { Consultation } from '../../api/consultations';
import { styles } from './vetStyles';
import { getStatusBadge, getDoctorImageUrl, formatDate } from './vetHelpers';

// Pure Memoized Consultation Card Component
interface ConsultationCardItemProps {
  consultation: Consultation;
  isJoining: boolean;
  onJoinVideo: (consultation: Consultation) => void;
  onCancel: (consultationId: number) => void;
  onReview: (consultationId: number) => void;
  reviewsEnabled: boolean;
  cardWidth?: any;
}

export const ConsultationCardItem = memo(function ConsultationCardItem({
  consultation,
  isJoining,
  onJoinVideo,
  onCancel,
  onReview,
  reviewsEnabled,
  cardWidth,
}: ConsultationCardItemProps) {
  const doc = consultation.doctor;
  const pet = consultation.pet;
  const docImg = getDoctorImageUrl(doc);
  const isCallActive =
    consultation.status === 'confirmed' || consultation.status === 'in_progress';
  const isCompleted = consultation.status === 'completed';
  const isPending = consultation.status === 'pending';
  // The slot's end + grace period has passed server-side (calculate_session_timing)
  // but no one joined before it expired, so the booking never flipped to COMPLETED.
  const isMissed = isCallActive && consultation.is_expired === true;
  const statusInfo = isMissed
    ? { bg: COLORS.cardAlt, text: COLORS.textMuted, label: 'MISSED' }
    : getStatusBadge(consultation.status);

  const scheduledDateStr = useMemo(
    () => formatDate(consultation.scheduled_at),
    [consultation.scheduled_at]
  );

  const handleJoin = useCallback(() => {
    onJoinVideo(consultation);
  }, [onJoinVideo, consultation]);

  const handleCancel = useCallback(() => {
    onCancel(consultation.id);
  }, [onCancel, consultation.id]);

  const handleReview = useCallback(() => {
    onReview(consultation.id);
  }, [onReview, consultation.id]);

  return (
    <View style={[styles.consultationCard, cardWidth ? { width: cardWidth } : null]}>
      {/* Card Top Row: ID, Time, Badge */}
      <View style={styles.cardHeaderRow}>
        <View style={styles.cardIdBadge}>
          <Text style={styles.cardIdText}>APPT #{consultation.id}</Text>
        </View>
        <View style={[styles.statusBadge, { backgroundColor: statusInfo.bg }]}>
          {isCallActive && !isMissed && <View style={styles.livePulseDot} />}
          <Text style={[styles.statusBadgeText, { color: statusInfo.text }]}>
            {statusInfo.label}
          </Text>
        </View>
      </View>

      {/* Doctor Profile Info */}
      <View style={styles.doctorInfoRow}>
        {docImg ? (
          <Image source={{ uri: docImg }} style={styles.doctorAvatar} />
        ) : (
          <View style={styles.doctorAvatarFallback}>
            <Stethoscope size={22} color={COLORS.forestGreen} />
          </View>
        )}
        <View style={styles.doctorTextCol}>
          <Text style={styles.doctorName}>
            {doc?.user?.first_name
              ? `Dr. ${doc.user.first_name} ${doc.user.last_name || ''}`.trim()
              : 'Veterinary Specialist'}
          </Text>
          <Text style={styles.doctorSpec}>
            {doc?.specialization || 'Clinical Nutritionist'}
          </Text>
          {doc?.clinic?.name && (
            <View style={styles.clinicRow}>
              <Building2 size={12} color={COLORS.textMuted} />
              <Text style={styles.clinicText}>
                {doc.clinic.name} • {doc.clinic.city || 'India'}
              </Text>
            </View>
          )}
        </View>
      </View>

      <View style={styles.cardDivider} />

      {/* Patient & Appointment Details */}
      <View style={styles.detailsGrid}>
        <View style={styles.detailItem}>
          <Text style={styles.detailLabel}>PATIENT</Text>
          <View style={styles.detailValueRow}>
            <PawPrint size={13} color={COLORS.brandGold} />
            <Text style={styles.detailValueText}>
              {pet ? `${pet.name} (${pet.breed || pet.species})` : 'Registered Pet'}
            </Text>
          </View>
        </View>

        <View style={styles.detailItem}>
          <Text style={styles.detailLabel}>SCHEDULED TIME</Text>
          <View style={styles.detailValueRow}>
            <Clock size={13} color={COLORS.forestGreen} />
            <Text style={styles.detailValueText}>{scheduledDateStr}</Text>
          </View>
        </View>
      </View>

      {/* Reason / Symptoms Card */}
      <View style={styles.reasonBox}>
        <Text style={styles.reasonLabel}>CHIEF REASON / SYMPTOMS:</Text>
        <Text style={styles.reasonText}>"{consultation.reason}"</Text>
      </View>

      {/* Doctor Clinical Notes & Dietary Advice (If Completed) */}
      {isCompleted && (
        <View style={styles.doctorNotesBox}>
          <View style={styles.notesHeader}>
            <FileText size={15} color={COLORS.forestGreen} />
            <Text style={styles.notesHeaderTitle}>
              Doctor's Clinical Notes & Dietary Advice
            </Text>
          </View>
          <Text style={styles.doctorNotesText}>
            {consultation.doctor_notes ||
              'Consultation completed. Formal dietary notes and meal formulation instructions are being finalized by the specialist.'}
          </Text>
        </View>
      )}

      {/* Action Buttons */}
      <View style={styles.cardActionRow}>
        {isCallActive && !isMissed && (
          <TouchableOpacity
            style={[styles.joinCallBtn, isJoining && styles.btnDisabled]}
            onPress={handleJoin}
            disabled={isJoining}
          >
            {isJoining ? (
              <ActivityIndicator size="small" color={COLORS.textWhite} />
            ) : (
              <>
                <Video size={16} color={COLORS.textWhite} />
                <Text style={styles.joinCallBtnText}>Join Live Video Call</Text>
              </>
            )}
          </TouchableOpacity>
        )}

        {isMissed && (
          <View style={styles.missedStamp}>
            <XCircle size={14} color={COLORS.textMuted} />
            <Text style={styles.missedStampText}>Missed — Call Not Joined</Text>
          </View>
        )}

        {isPending && (
          <TouchableOpacity style={styles.cancelBtn} onPress={handleCancel}>
            <X size={14} color={COLORS.accentRedTintText} />
            <Text style={styles.cancelBtnText}>Cancel Booking</Text>
          </TouchableOpacity>
        )}

        {isCompleted && (
          <View style={styles.completedStamp}>
            <CheckCircle2 size={14} color={COLORS.forestGreen} />
            <Text style={styles.completedStampText}>Consultation Completed</Text>
          </View>
        )}

        {(isCompleted || (isCallActive && !isMissed)) && reviewsEnabled && (
          <TouchableOpacity style={styles.leaveReviewBtn} onPress={handleReview}>
            <Star size={14} color={COLORS.brandGold} />
            <Text style={styles.leaveReviewBtnText}>Leave a Review</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
});

// Pure Memoized Doctor Directory Card Component
interface DoctorDirectoryCardProps {
  doc: Doctor;
  onSelectProfile: (doc: Doctor) => void;
  onBook: (doc: Doctor) => void;
  cardWidth?: any;
}

export const DoctorDirectoryCard = memo(function DoctorDirectoryCard({
  doc,
  onSelectProfile,
  onBook,
  cardWidth,
}: DoctorDirectoryCardProps) {
  const docName =
    doc.name ||
    (doc.user
      ? `Dr. ${doc.user.first_name} ${doc.user.last_name || ''}`.trim()
      : 'Veterinary Specialist');
  const docImg = getDoctorImageUrl(doc);

  const handleProfilePress = useCallback(() => {
    onSelectProfile(doc);
  }, [onSelectProfile, doc]);

  const handleBookPress = useCallback(() => {
    onBook(doc);
  }, [onBook, doc]);

  return (
    <View style={[styles.docCard, cardWidth ? { width: cardWidth } : null]}>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel={`View profile for ${docName}`} activeOpacity={0.85} onPress={handleProfilePress}>
        <View style={styles.docCardTop}>
          {docImg ? (
            <Image source={{ uri: docImg }} style={styles.docImg} />
          ) : (
            <View style={styles.docImgFallback}>
              <Stethoscope size={26} color={COLORS.forestGreen} />
            </View>
          )}
          <View style={{ flex: 1 }}>
            <View style={styles.docNameRatingRow}>
              <View style={styles.verifiedRow}>
                <Text style={styles.docCardName} numberOfLines={1}>{docName}</Text>
                {doc.is_verified && <ShieldCheck size={16} color={COLORS.forestGreen} />}
              </View>
              {doc.average_rating ? (
                <View style={styles.ratingBadge}>
                  <Star size={10} color="#D97706" fill="#D97706" />
                  <Text style={styles.ratingBadgeText}>
                    {doc.average_rating.toFixed(1)} ({doc.review_count || 0})
                  </Text>
                </View>
              ) : null}
            </View>
            <Text style={styles.docCardSpec} numberOfLines={1}>
              {doc.specialization}
            </Text>
          </View>
        </View>
      </TouchableOpacity>

      {/* Degree / Experience / City — one glance, instead of hunting
          through separate lines of text. */}
      <View style={styles.docStatBox}>
        <View style={styles.docStatCol}>
          <Text style={styles.docStatLabel}>DEGREE</Text>
          <Text style={styles.docStatValue} numberOfLines={1}>
            {doc.qualification || '—'}
          </Text>
        </View>
        <View style={[styles.docStatCol, styles.docStatColDivider]}>
          <Text style={styles.docStatLabel}>EXPERIENCE</Text>
          <Text style={styles.docStatValue}>
            {doc.experience_years ? `${doc.experience_years} yrs` : '—'}
          </Text>
        </View>
        <View style={[styles.docStatCol, styles.docStatColDivider]}>
          <Text style={styles.docStatLabel}>CITY</Text>
          <Text style={styles.docStatValue} numberOfLines={1}>
            {doc.clinic?.city
              ? doc.clinic.city.charAt(0).toUpperCase() + doc.clinic.city.slice(1).toLowerCase()
              : '—'}
          </Text>
        </View>
      </View>

      <View style={styles.cardDivider} />

      <View style={styles.docCardBottom}>
        <View>
          <Text style={styles.feeLabel}>CONSULTATION FEE</Text>
          <Text style={styles.feeVal}>
            ₹{Number(doc.consultation_fee).toFixed(0)}
            <Text style={styles.feeUnit}> / video consult</Text>
          </Text>
        </View>

        <View style={styles.docCardActionsRow}>
          <TouchableOpacity
            style={[styles.bookDocBtn, !doc.is_available && styles.bookDocBtnDisabled]}
            disabled={!doc.is_available}
            onPress={handleBookPress}
          >
            <Video size={14} color="#FFFFFF" />
            <Text style={styles.bookDocBtnText}>
              {doc.is_available ? 'Book consult' : 'Away'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
});
