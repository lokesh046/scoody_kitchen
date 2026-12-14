import React, { useCallback, useRef, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Stethoscope, ChevronRight } from 'lucide-react-native';
import { COLORS } from '../../theme/colors';
import { FONT_DISPLAY, FONT_BODY, FONT_BODY_BOLD } from '../../theme/typography';
import { fetchAdminDoctors, AdminDoctorResponse } from '../../api/admin';

export default function AdminDoctorsListScreen({ navigation }: any) {
  const [doctors, setDoctors] = useState<AdminDoctorResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lastFetchedRef = useRef(0);
  const load = useCallback(async (isRefresh = false) => {
    if (!isRefresh && Date.now() - lastFetchedRef.current < 12000) {
      setLoading(false);
      return;
    }
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const data = await fetchAdminDoctors(1, 100);
      setDoctors(data.items);
      setError(null);
      lastFetchedRef.current = Date.now();
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Could not load doctors.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const renderItem = useCallback(
    ({ item }: { item: AdminDoctorResponse }) => {
      const name = `Dr. ${item.first_name || ''} ${item.last_name || ''}`.trim() || `Doctor #${item.id}`;
      return (
        <TouchableOpacity
          style={styles.card}
          onPress={() => navigation.navigate('AdminDoctorDetail', { doctorId: item.id, doctorName: name })}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel={`${name}, ${item.specialization}`}
        >
          <View style={styles.cardTop}>
            <Text style={styles.doctorName}>{name}</Text>
            <View style={styles.badges}>
              {item.is_verified && (
                <View style={[styles.badge, styles.badgeVerified]}>
                  <Text style={[styles.badgeText, styles.badgeTextVerified]}>VERIFIED</Text>
                </View>
              )}
              {!item.is_active && (
                <View style={[styles.badge, styles.badgeInactive]}>
                  <Text style={[styles.badgeText, styles.badgeTextInactive]}>INACTIVE</Text>
                </View>
              )}
            </View>
          </View>
          <Text style={styles.specialization}>{item.specialization}</Text>
          <View style={styles.cardBottomRow}>
            <Text style={styles.feeText}>Consultation fee: ₹{item.consultation_fee || '—'}</Text>
            <ChevronRight size={16} color={COLORS.textLight} />
          </View>
        </TouchableOpacity>
      );
    },
    [navigation]
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <View style={styles.headerIconCircle}>
          <Stethoscope size={18} color={COLORS.brandGold} />
        </View>
        <Text style={styles.headerTitle}>All Doctors</Text>
      </View>

      {loading ? (
        <View style={styles.centerFill}>
          <ActivityIndicator size="large" color={COLORS.coffee} />
        </View>
      ) : error ? (
        <View style={styles.centerFill}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity
            style={styles.retryBtn}
            onPress={() => load()}
            accessibilityRole="button"
            accessibilityLabel="Retry loading doctors"
          >
            <Text style={styles.retryBtnText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={doctors}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={COLORS.coffee} />}
          ListEmptyComponent={
            <View style={styles.centerFill}>
              <Text style={styles.emptyText}>No doctors found.</Text>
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
  headerTitle: { fontSize: 17, fontFamily: FONT_DISPLAY, color: COLORS.textCoffee, flex: 1 },
  centerFill: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  errorText: { fontSize: 13, fontFamily: FONT_BODY, color: COLORS.textMuted, textAlign: 'center' },
  emptyText: { fontSize: 13, fontFamily: FONT_BODY, color: COLORS.textMuted },
  retryBtn: { backgroundColor: COLORS.coffee, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 10 },
  retryBtnText: { fontSize: 12.5, fontFamily: FONT_BODY_BOLD, color: '#FFFFFF' },
  listContent: { padding: 16, gap: 12, flexGrow: 1 },
  card: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.kraftBorder,
    borderRadius: 14,
    padding: 14,
    gap: 4,
  },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  doctorName: { fontSize: 15, fontFamily: FONT_DISPLAY, color: COLORS.textCoffee, flex: 1 },
  badges: { flexDirection: 'row', gap: 6 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  badgeVerified: { backgroundColor: COLORS.sageTintBadgeBg },
  badgeInactive: { backgroundColor: COLORS.accentRedTintBg },
  badgeText: { fontSize: 9, fontFamily: FONT_BODY_BOLD, letterSpacing: 0.4 },
  badgeTextVerified: { color: COLORS.sageTintText },
  badgeTextInactive: { color: COLORS.accentRedTintText },
  specialization: { fontSize: 12.5, fontFamily: FONT_BODY_BOLD, color: COLORS.brandGold },
  cardBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.kraftBorder,
    borderStyle: 'dashed',
  },
  feeText: { fontSize: 11.5, fontFamily: FONT_BODY, color: COLORS.textMuted },
});
