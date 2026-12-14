import React, { useCallback, useRef, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Wallet, UserX } from 'lucide-react-native';
import { COLORS } from '../../theme/colors';
import { FONT_DISPLAY, FONT_BODY, FONT_BODY_BOLD, LEDGER_MONO } from '../../theme/typography';
import {
  getMyEarnings,
  getMyEarningsSummary,
  DoctorEarningResponse,
  DoctorEarningStatus,
  MyEarningsSummary,
} from '../../api/doctor';

const FILTERS: { key: DoctorEarningStatus | 'all'; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Pending' },
  { key: 'paid', label: 'Paid' },
  { key: 'no_show', label: 'No Show' },
];

function formatAmount(value: string): string {
  const n = Number(value);
  return `₹${Number.isFinite(n) ? n.toLocaleString('en-IN', { maximumFractionDigits: 0 }) : value}`;
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch {
    return iso;
  }
}

function formatDateTime(iso: string | null): string | null {
  if (!iso) return null;
  try {
    const d = new Date(iso);
    const date = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    const time = d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
    return `${date} • ${time}`;
  } catch {
    return iso;
  }
}

/** Who missed the session, inferred from the backend-recorded attendance note. */
function whoMissed(note: string | null): string | null {
  if (!note) return null;
  const lower = note.toLowerCase();
  if (lower.includes('neither')) return 'Neither joined';
  if (lower.includes('doctor')) return 'You missed this session';
  if (lower.includes('customer')) return 'Patient missed this session';
  return null;
}

export default function DoctorEarningsScreen() {
  const [summary, setSummary] = useState<MyEarningsSummary | null>(null);
  const [items, setItems] = useState<DoctorEarningResponse[]>([]);
  const [filter, setFilter] = useState<DoctorEarningStatus | 'all'>('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lastFetchedRef = useRef(0);
  const load = useCallback(async (activeFilter: DoctorEarningStatus | 'all', isRefresh = false) => {
    if (!isRefresh && Date.now() - lastFetchedRef.current < 12000) {
      setLoading(false);
      return;
    }
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const [summaryData, earningsData] = await Promise.all([
        getMyEarningsSummary(),
        getMyEarnings(1, 50, activeFilter === 'all' ? undefined : activeFilter),
      ]);
      setSummary(summaryData);
      setItems(earningsData.items);
      setError(null);
      lastFetchedRef.current = Date.now();
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Could not load your earnings.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load(filter);
    }, [load, filter])
  );

  const handleFilterChange = (next: DoctorEarningStatus | 'all') => {
    setFilter(next);
    lastFetchedRef.current = 0;
    setLoading(true);
    load(next);
  };

  const renderItem = useCallback(
    ({ item }: { item: DoctorEarningResponse }) => {
      const isNoShow = item.status === 'no_show';
      const scheduled = formatDateTime(item.consultation_scheduled_at);
      const missedBy = whoMissed(item.attendance_note);
      return (
        <View style={[styles.row, isNoShow && styles.rowNoShow]}>
          <View style={styles.rowTopLine}>
            <Text style={[styles.rowAmount, isNoShow && styles.rowAmountNoShow]}>{formatAmount(item.amount)}</Text>
            <View
              style={[
                styles.statusPill,
                item.status === 'paid'
                  ? styles.statusPillPaid
                  : isNoShow
                  ? styles.statusPillNoShow
                  : styles.statusPillPending,
              ]}
            >
              {isNoShow && <UserX size={10} color={COLORS.accentRedTintText} style={{ marginRight: 3 }} />}
              <Text
                style={[
                  styles.statusPillText,
                  item.status === 'paid'
                    ? styles.statusTextPaid
                    : isNoShow
                    ? styles.statusTextNoShow
                    : styles.statusTextPending,
                ]}
              >
                {isNoShow ? 'NOT PAID' : item.status.toUpperCase()}
              </Text>
            </View>
          </View>

          <Text style={styles.rowPatient}>
            {item.pet_name || 'Unknown pet'}{item.customer_name ? ` • ${item.customer_name}` : ''}
          </Text>
          <Text style={styles.rowMeta}>
            {scheduled || formatDate(item.created_at)} • Consultation #{item.consultation_id}
          </Text>

          {isNoShow && missedBy && (
            <Text style={styles.rowNoShowNote}>{missedBy} — no payout for this session</Text>
          )}
        </View>
      );
    },
    []
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <View style={styles.headerIconCircle}>
          <Wallet size={18} color={COLORS.brandGold} />
        </View>
        <Text style={styles.headerTitle}>My Earnings</Text>
      </View>

      {loading && !summary ? (
        <View style={styles.centerFill}>
          <ActivityIndicator size="large" color={COLORS.coffee} />
        </View>
      ) : error ? (
        <View style={styles.centerFill}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity
            style={styles.retryBtn}
            onPress={() => load(filter)}
            accessibilityRole="button"
            accessibilityLabel="Retry loading earnings"
          >
            <Text style={styles.retryBtnText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(filter, true)} tintColor={COLORS.coffee} />}
          ListHeaderComponent={
            <View style={styles.listHeader}>
              {summary && (
                <View style={styles.summaryCard}>
                  <View style={styles.summaryTotalRow}>
                    <Text style={styles.summaryTotalLabel}>Total Earned</Text>
                    <Text style={styles.summaryTotalAmount}>{formatAmount(summary.total_amount)}</Text>
                  </View>
                  <View style={styles.summaryDivider} />
                  <View style={styles.summaryStatsRow}>
                    <View style={styles.summaryStat}>
                      <Text style={styles.summaryStatAmountPending}>{formatAmount(summary.pending_amount)}</Text>
                      <Text style={styles.summaryStatLabel}>Pending ({summary.pending_count})</Text>
                    </View>
                    <View style={styles.summaryStatDivider} />
                    <View style={styles.summaryStat}>
                      <Text style={styles.summaryStatAmountPaid}>{formatAmount(summary.paid_amount)}</Text>
                      <Text style={styles.summaryStatLabel}>Paid ({summary.paid_count})</Text>
                    </View>
                  </View>
                  <Text style={styles.summaryHint}>
                    Payouts are settled outside the app (bank transfer). This shows what's owed to you.
                  </Text>
                </View>
              )}

              <View style={styles.filterRow}>
                {FILTERS.map((f) => (
                  <TouchableOpacity
                    key={f.key}
                    style={[styles.filterChip, filter === f.key && styles.filterChipActive]}
                    onPress={() => handleFilterChange(f.key)}
                    accessibilityRole="button"
                    accessibilityLabel={`Filter: ${f.label}`}
                    accessibilityState={{ selected: filter === f.key }}
                  >
                    <Text style={[styles.filterChipText, filter === f.key && styles.filterChipTextActive]}>{f.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          }
          ListEmptyComponent={
            <View style={styles.centerFill}>
              <Text style={styles.emptyText}>No earnings recorded yet.</Text>
            </View>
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
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.kraftBorder,
    backgroundColor: COLORS.canvas,
  },
  headerIconCircle: { width: 34, height: 34, borderRadius: 17, backgroundColor: COLORS.cardAlt, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 17, fontFamily: FONT_DISPLAY, color: COLORS.textCoffee },
  centerFill: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  errorText: { fontSize: 13, fontFamily: FONT_BODY, color: COLORS.textMuted, textAlign: 'center' },
  emptyText: { fontSize: 13, fontFamily: FONT_BODY, color: COLORS.textMuted, paddingTop: 24 },
  retryBtn: { backgroundColor: COLORS.coffee, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 10 },
  retryBtnText: { fontSize: 12.5, fontFamily: FONT_BODY_BOLD, color: '#FFFFFF' },
  listContent: { padding: 16, gap: 10, flexGrow: 1 },
  listHeader: { gap: 14, marginBottom: 4 },
  summaryCard: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.kraftBorder,
    borderRadius: 16,
    padding: 16,
    gap: 12,
  },
  summaryTotalRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  summaryTotalLabel: { fontSize: 11, fontFamily: FONT_BODY_BOLD, color: COLORS.textMuted, textTransform: 'uppercase' },
  summaryTotalAmount: { fontSize: 22, fontFamily: FONT_DISPLAY, color: COLORS.textCoffee },
  summaryDivider: { height: 1, backgroundColor: COLORS.kraftBorder, borderStyle: 'dashed', borderWidth: 1, borderColor: COLORS.kraftBorder },
  summaryStatsRow: { flexDirection: 'row', alignItems: 'center' },
  summaryStat: { flex: 1, alignItems: 'center', gap: 2 },
  summaryStatDivider: { width: 1, height: 36, backgroundColor: COLORS.kraftBorder },
  summaryStatAmountPending: { fontSize: 16, fontFamily: LEDGER_MONO, fontWeight: '700', color: COLORS.brandGold },
  summaryStatAmountPaid: { fontSize: 16, fontFamily: LEDGER_MONO, fontWeight: '700', color: COLORS.sageIcon },
  summaryStatLabel: { fontSize: 10, fontFamily: FONT_BODY, color: COLORS.textMuted },
  summaryHint: { fontSize: 10.5, fontFamily: FONT_BODY, color: COLORS.textLight, lineHeight: 15 },
  filterRow: { flexDirection: 'row', gap: 8 },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.kraftBorder,
    backgroundColor: COLORS.card,
  },
  filterChipActive: { backgroundColor: COLORS.coffee, borderColor: COLORS.coffee },
  filterChipText: { fontSize: 12, fontFamily: FONT_BODY_BOLD, color: COLORS.textMuted },
  filterChipTextActive: { color: '#FFFFFF' },
  row: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.kraftBorder,
    borderRadius: 14,
    padding: 14,
    gap: 4,
  },
  rowNoShow: { backgroundColor: COLORS.accentRedTintBg, borderColor: COLORS.accentRedTintBorder },
  rowTopLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 },
  rowLeft: { gap: 3 },
  rowAmount: { fontSize: 15, fontFamily: LEDGER_MONO, fontWeight: '700', color: COLORS.textCoffee },
  rowAmountNoShow: { color: COLORS.textLight, textDecorationLine: 'line-through' },
  rowPatient: { fontSize: 13, fontFamily: FONT_BODY_BOLD, color: COLORS.textCoffee },
  rowMeta: { fontSize: 11, fontFamily: FONT_BODY, color: COLORS.textMuted },
  rowNoShowNote: { fontSize: 11, fontFamily: FONT_BODY_BOLD, color: COLORS.accentRedTintText, marginTop: 2 },
  statusPill: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  statusPillPending: { backgroundColor: COLORS.accentGoldTintBg },
  statusPillPaid: { backgroundColor: COLORS.sageTintBadgeBg },
  statusPillNoShow: { backgroundColor: COLORS.accentRedTintBorder },
  statusPillText: { fontSize: 9.5, fontFamily: FONT_BODY_BOLD, letterSpacing: 0.4 },
  statusTextPending: { color: COLORS.brandGold },
  statusTextPaid: { color: COLORS.sageTintText },
  statusTextNoShow: { color: COLORS.accentRedTintText },
});
