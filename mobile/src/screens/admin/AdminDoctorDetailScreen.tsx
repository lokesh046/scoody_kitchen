import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, Calendar, CalendarClock, Wallet, UserX } from 'lucide-react-native';
import { COLORS } from '../../theme/colors';
import { FONT_DISPLAY, FONT_BODY, FONT_BODY_BOLD, LEDGER_MONO } from '../../theme/typography';
import {
  getAdminDoctor,
  fetchAdminConsultationsForDoctor,
  getAdminDoctorAvailability,
  fetchAdminDoctorEarnings,
  markAdminDoctorEarningsPaid,
  AdminDoctorResponse,
} from '../../api/admin';
import { ConsultationResponse, DoctorAvailabilityResponse, DoctorEarningResponse, DayOfWeek } from '../../api/doctor';

type Section = 'bookings' | 'timing' | 'earnings';

const DAYS: { key: DayOfWeek; label: string }[] = [
  { key: 'monday', label: 'Mon' },
  { key: 'tuesday', label: 'Tue' },
  { key: 'wednesday', label: 'Wed' },
  { key: 'thursday', label: 'Thu' },
  { key: 'friday', label: 'Fri' },
  { key: 'saturday', label: 'Sat' },
  { key: 'sunday', label: 'Sun' },
];

function formatAmount(value: string): string {
  const n = Number(value);
  return `₹${Number.isFinite(n) ? n.toLocaleString('en-IN', { maximumFractionDigits: 0 }) : value}`;
}

function formatWhen(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  } catch {
    return iso;
  }
}

export default function AdminDoctorDetailScreen({ navigation, route }: any) {
  const { doctorId, doctorName } = route?.params || {};

  const [doctor, setDoctor] = useState<AdminDoctorResponse | null>(null);
  const [section, setSection] = useState<Section>('bookings');
  const [loading, setLoading] = useState(true);

  const [consultations, setConsultations] = useState<ConsultationResponse[]>([]);
  const [availability, setAvailability] = useState<DoctorAvailabilityResponse[]>([]);
  const [earnings, setEarnings] = useState<DoctorEarningResponse[]>([]);
  const [selectedEarningIds, setSelectedEarningIds] = useState<number[]>([]);
  const [markingPaid, setMarkingPaid] = useState(false);

  const loadAll = useCallback(async () => {
    if (!doctorId) return;
    setLoading(true);
    try {
      const [doctorData, consultData, availData, earningsData] = await Promise.all([
        getAdminDoctor(doctorId),
        fetchAdminConsultationsForDoctor(doctorId, 1, 50),
        getAdminDoctorAvailability(doctorId),
        fetchAdminDoctorEarnings(doctorId, 1, 50),
      ]);
      setDoctor(doctorData);
      setConsultations(consultData.items);
      setAvailability(availData);
      setEarnings(earningsData.items);
    } catch {
      Alert.alert('Error', 'Could not load this doctor’s details.');
    } finally {
      setLoading(false);
    }
  }, [doctorId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const toggleEarningSelected = (id: number) => {
    setSelectedEarningIds((prev) => (prev.includes(id) ? prev.filter((e) => e !== id) : [...prev, id]));
  };

  const handleMarkPaid = async () => {
    if (!selectedEarningIds.length) return;
    setMarkingPaid(true);
    try {
      await markAdminDoctorEarningsPaid(selectedEarningIds);
      setSelectedEarningIds([]);
      const refreshed = await fetchAdminDoctorEarnings(doctorId, 1, 50);
      setEarnings(refreshed.items);
      Alert.alert('Done', 'Selected earnings marked as paid.');
    } catch (err: any) {
      Alert.alert('Error', err?.response?.data?.detail || 'Failed to mark earnings paid.');
    } finally {
      setMarkingPaid(false);
    }
  };

  if (loading || !doctor) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn} accessibilityRole="button" accessibilityLabel="Go back">
            <ArrowLeft size={20} color={COLORS.textCoffee} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{doctorName || 'Doctor'}</Text>
          <View style={{ width: 36 }} />
        </View>
        <View style={styles.centerFill}>
          <ActivityIndicator size="large" color={COLORS.coffee} />
        </View>
      </SafeAreaView>
    );
  }

  const pendingEarnings = earnings.filter((e) => e.status === 'pending');
  const paidEarnings = earnings.filter((e) => e.status === 'paid');
  const noShowEarnings = earnings.filter((e) => e.status === 'no_show');

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn} accessibilityRole="button" accessibilityLabel="Go back">
          <ArrowLeft size={20} color={COLORS.textCoffee} />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>{doctorName || 'Doctor'}</Text>
        <View style={{ width: 36 }} />
      </View>

      <View style={styles.identityCard}>
        <Text style={styles.specialization}>{doctor.specialization}</Text>
        <Text style={styles.meta}>{doctor.qualification} • {doctor.experience_years ?? '—'} yrs • ₹{doctor.consultation_fee} / consult</Text>
      </View>

      <View style={styles.segmentRow}>
        <TouchableOpacity
          style={[styles.segment, section === 'bookings' && styles.segmentActive]}
          onPress={() => setSection('bookings')}
          accessibilityRole="button"
          accessibilityLabel="Bookings"
          accessibilityState={{ selected: section === 'bookings' }}
        >
          <Calendar size={14} color={section === 'bookings' ? '#FFFFFF' : COLORS.textMuted} />
          <Text style={[styles.segmentText, section === 'bookings' && styles.segmentTextActive]}>Bookings</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.segment, section === 'timing' && styles.segmentActive]}
          onPress={() => setSection('timing')}
          accessibilityRole="button"
          accessibilityLabel="Timing"
          accessibilityState={{ selected: section === 'timing' }}
        >
          <CalendarClock size={14} color={section === 'timing' ? '#FFFFFF' : COLORS.textMuted} />
          <Text style={[styles.segmentText, section === 'timing' && styles.segmentTextActive]}>Timing</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.segment, section === 'earnings' && styles.segmentActive]}
          onPress={() => setSection('earnings')}
          accessibilityRole="button"
          accessibilityLabel="Earnings"
          accessibilityState={{ selected: section === 'earnings' }}
        >
          <Wallet size={14} color={section === 'earnings' ? '#FFFFFF' : COLORS.textMuted} />
          <Text style={[styles.segmentText, section === 'earnings' && styles.segmentTextActive]}>Earnings</Text>
        </TouchableOpacity>
      </View>

      {section === 'bookings' && (
        <FlatList
          data={consultations}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <View style={styles.row}>
              <View style={styles.rowLeft}>
                <Text style={styles.rowTitle}>{item.pet?.name || 'Pet'}</Text>
                <Text style={styles.rowMeta}>{formatWhen(item.scheduled_at)}</Text>
              </View>
              <View style={styles.statusPill}>
                <Text style={styles.statusPillText}>{item.status}</Text>
              </View>
            </View>
          )}
          ListEmptyComponent={<Text style={styles.emptyText}>No bookings yet.</Text>}
        />
      )}

      {section === 'timing' && (
        <FlatList
          data={DAYS}
          keyExtractor={(d) => d.key}
          contentContainerStyle={styles.listContent}
          renderItem={({ item: day }) => {
            const daySlots = availability.filter((s) => s.day_of_week === day.key);
            return (
              <View style={styles.dayRow}>
                <Text style={styles.dayLabel}>{day.label}</Text>
                {daySlots.length === 0 ? (
                  <Text style={styles.dayOff}>Off</Text>
                ) : (
                  <View style={styles.slotsWrap}>
                    {daySlots.map((s) => (
                      <Text key={s.id} style={styles.slotText}>
                        {s.start_time}–{s.end_time}
                      </Text>
                    ))}
                  </View>
                )}
              </View>
            );
          }}
        />
      )}

      {section === 'earnings' && (
        <FlatList
          data={earnings}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.listContent}
          ListHeaderComponent={
            <View style={styles.earningsSummary}>
              <Text style={styles.earningsSummaryText}>
                Pending: {formatAmount(String(pendingEarnings.reduce((sum, e) => sum + Number(e.amount), 0)))} ({pendingEarnings.length}) {'  •  '}
                Paid: {formatAmount(String(paidEarnings.reduce((sum, e) => sum + Number(e.amount), 0)))} ({paidEarnings.length})
                {noShowEarnings.length > 0 ? `  •  No Show: ${noShowEarnings.length}` : ''}
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const isNoShow = item.status === 'no_show';
            const missedBy = item.attendance_note?.toLowerCase().includes('neither')
              ? 'Neither joined'
              : item.attendance_note?.toLowerCase().includes('doctor')
              ? 'Doctor missed'
              : item.attendance_note?.toLowerCase().includes('customer')
              ? 'Patient missed'
              : null;
            return (
              <TouchableOpacity
                style={[styles.row, isNoShow && styles.rowNoShow]}
                onPress={() => item.status === 'pending' && toggleEarningSelected(item.id)}
                disabled={item.status !== 'pending'}
                accessibilityRole={item.status === 'pending' ? 'checkbox' : undefined}
                accessibilityState={item.status === 'pending' ? { checked: selectedEarningIds.includes(item.id) } : undefined}
                accessibilityLabel={`Consultation #${item.consultation_id}, ${formatAmount(item.amount)}, ${item.status}`}
              >
                <View style={styles.rowLeft}>
                  <Text style={[styles.rowTitle, isNoShow && styles.rowTitleNoShow]}>{formatAmount(item.amount)}</Text>
                  <Text style={styles.rowMeta}>
                    {item.pet_name || 'Unknown pet'}{item.customer_name ? ` • ${item.customer_name}` : ''}
                  </Text>
                  <Text style={styles.rowMeta}>
                    {item.consultation_scheduled_at ? formatWhen(item.consultation_scheduled_at) : 'Consultation'} #{item.consultation_id}
                  </Text>
                  {isNoShow && missedBy && (
                    <Text style={styles.rowNoShowNote}>{missedBy} — not paid</Text>
                  )}
                </View>
                {item.status === 'pending' ? (
                  <View style={[styles.checkbox, selectedEarningIds.includes(item.id) && styles.checkboxChecked]} />
                ) : isNoShow ? (
                  <View style={[styles.statusPill, styles.statusPillNoShow]}>
                    <UserX size={10} color={COLORS.accentRedTintText} style={{ marginRight: 3 }} />
                    <Text style={[styles.statusPillText, styles.statusPillTextNoShow]}>NOT PAID</Text>
                  </View>
                ) : (
                  <View style={[styles.statusPill, styles.statusPillPaid]}>
                    <Text style={[styles.statusPillText, styles.statusPillTextPaid]}>PAID</Text>
                  </View>
                )}
              </TouchableOpacity>
            );
          }}
          ListEmptyComponent={<Text style={styles.emptyText}>No earnings recorded yet.</Text>}
          ListFooterComponent={
            selectedEarningIds.length > 0 ? (
              <TouchableOpacity
                style={[styles.markPaidBtn, markingPaid && styles.btnDisabled]}
                onPress={handleMarkPaid}
                disabled={markingPaid}
                accessibilityRole="button"
                accessibilityLabel={`Mark ${selectedEarningIds.length} earnings paid`}
                accessibilityState={{ busy: markingPaid }}
              >
                {markingPaid ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.markPaidBtnText}>Mark {selectedEarningIds.length} Paid</Text>
                )}
              </TouchableOpacity>
            ) : null
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.canvas },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.kraftBorder,
    backgroundColor: COLORS.canvas,
  },
  backBtn: { padding: 8, borderRadius: 8, backgroundColor: COLORS.cardAlt },
  headerTitle: { fontSize: 16, fontFamily: FONT_DISPLAY, color: COLORS.textCoffee, flex: 1, textAlign: 'center' },
  centerFill: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  identityCard: { paddingHorizontal: 16, paddingVertical: 12, gap: 2 },
  specialization: { fontSize: 14, fontFamily: FONT_BODY_BOLD, color: COLORS.brandGold },
  meta: { fontSize: 11.5, fontFamily: FONT_BODY, color: COLORS.textMuted },
  segmentRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingBottom: 12 },
  segment: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.kraftBorder,
    backgroundColor: COLORS.card,
  },
  segmentActive: { backgroundColor: COLORS.coffee, borderColor: COLORS.coffee },
  segmentText: { fontSize: 11.5, fontFamily: FONT_BODY_BOLD, color: COLORS.textMuted },
  segmentTextActive: { color: '#FFFFFF' },
  listContent: { padding: 16, gap: 10, flexGrow: 1 },
  emptyText: { fontSize: 13, fontFamily: FONT_BODY, color: COLORS.textMuted, textAlign: 'center', paddingTop: 24 },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.kraftBorder,
    borderRadius: 14,
    padding: 14,
  },
  rowNoShow: { backgroundColor: COLORS.accentRedTintBg, borderColor: COLORS.accentRedTintBorder },
  rowLeft: { gap: 3, flex: 1, paddingRight: 10 },
  rowTitle: { fontSize: 14, fontFamily: FONT_DISPLAY, color: COLORS.textCoffee },
  rowTitleNoShow: { color: COLORS.textLight, textDecorationLine: 'line-through' },
  rowMeta: { fontSize: 11, fontFamily: LEDGER_MONO, color: COLORS.textMuted },
  rowNoShowNote: { fontSize: 11, fontFamily: FONT_BODY_BOLD, color: COLORS.accentRedTintText, marginTop: 2 },
  statusPill: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, backgroundColor: COLORS.cardAlt },
  statusPillPaid: { backgroundColor: COLORS.sageTintBadgeBg },
  statusPillNoShow: { backgroundColor: COLORS.accentRedTintBorder },
  statusPillText: { fontSize: 9.5, fontFamily: FONT_BODY_BOLD, letterSpacing: 0.4, color: COLORS.textMuted, textTransform: 'uppercase' },
  statusPillTextPaid: { color: COLORS.sageTintText },
  statusPillTextNoShow: { color: COLORS.accentRedTintText },
  checkbox: { width: 20, height: 20, borderRadius: 5, borderWidth: 1.5, borderColor: COLORS.kraftBorder, backgroundColor: COLORS.card },
  checkboxChecked: { backgroundColor: COLORS.coffee, borderColor: COLORS.coffee },
  dayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.kraftBorder,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  dayLabel: { fontSize: 12.5, fontFamily: FONT_BODY_BOLD, color: COLORS.textCoffee, width: 40 },
  dayOff: { fontSize: 11.5, fontFamily: FONT_BODY, color: COLORS.textLight },
  slotsWrap: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'flex-end' },
  slotText: { fontSize: 11, fontFamily: LEDGER_MONO, color: COLORS.textCoffee, backgroundColor: COLORS.cardAlt, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  earningsSummary: { paddingBottom: 4 },
  earningsSummaryText: { fontSize: 11.5, fontFamily: FONT_BODY_BOLD, color: COLORS.textMuted },
  markPaidBtn: { backgroundColor: COLORS.coffee, borderRadius: 12, paddingVertical: 13, alignItems: 'center', marginTop: 4 },
  markPaidBtnText: { fontSize: 13, fontFamily: FONT_BODY_BOLD, color: '#FFFFFF' },
  btnDisabled: { opacity: 0.5 },
});
