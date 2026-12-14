import React, { useCallback, useRef, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity, Linking } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { ArrowLeft, ShieldCheck, CheckCircle2, XCircle, Clock, ExternalLink } from 'lucide-react-native';
import { COLORS } from '../../theme/colors';
import { FONT_DISPLAY, FONT_BODY, FONT_BODY_BOLD, LEDGER_MONO } from '../../theme/typography';
import { getMyApplicationStatus, DoctorApplicationResponse } from '../../api/doctor';

function DocRow({ label, url }: { label: string; url: string | null }) {
  return (
    <View style={styles.docRow}>
      <Text style={styles.docLabel}>{label}</Text>
      {url ? (
        <TouchableOpacity
          onPress={() => Linking.openURL(url)}
          style={styles.docLink}
          accessibilityRole="link"
          accessibilityLabel={`View ${label}`}
        >
          <Text style={styles.docLinkText}>View File</Text>
          <ExternalLink size={12} color={COLORS.sageIcon} />
        </TouchableOpacity>
      ) : (
        <Text style={styles.docMissing}>Missing</Text>
      )}
    </View>
  );
}

export default function DoctorVerificationScreen({ navigation }: any) {
  const [application, setApplication] = useState<DoctorApplicationResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [checkedOnce, setCheckedOnce] = useState(false);

  const lastFetchedRef = useRef(0);
  const load = useCallback(async () => {
    if (Date.now() - lastFetchedRef.current < 12000) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await getMyApplicationStatus();
      setApplication(data);
      lastFetchedRef.current = Date.now();
    } finally {
      setLoading(false);
      setCheckedOnce(true);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const statusUpper = (application?.status || '').toUpperCase();

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation?.goBack()}
          style={styles.backBtn}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <ArrowLeft size={20} color={COLORS.textCoffee} />
        </TouchableOpacity>
        <View style={styles.headerIconCircle}>
          <ShieldCheck size={18} color={COLORS.brandGold} />
        </View>
        <Text style={styles.headerTitle}>Verification</Text>
      </View>

      {loading && !checkedOnce ? (
        <View style={styles.centerFill}>
          <ActivityIndicator size="large" color={COLORS.coffee} />
        </View>
      ) : !application ? (
        <View style={styles.centerFill}>
          <CheckCircle2 size={44} color={COLORS.sageIcon} strokeWidth={1.4} />
          <Text style={styles.clearTitle}>Verification Logs Clear</Text>
          <Text style={styles.clearBody}>
            You were directly registered or verified by the system administrator. All credentials and
            tele-consultation access are active.
          </Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View style={styles.statusCard}>
            <Text style={styles.statusCardLabel}>Verification Decision</Text>
            {statusUpper === 'APPROVED' ? (
              <View style={styles.statusRow}>
                <CheckCircle2 size={18} color={COLORS.sageIcon} />
                <Text style={[styles.statusText, { color: COLORS.sageIcon }]}>Approved & Active</Text>
              </View>
            ) : statusUpper === 'REJECTED' ? (
              <View style={styles.statusRow}>
                <XCircle size={18} color={COLORS.accentRedTintText} />
                <Text style={[styles.statusText, { color: COLORS.accentRedTintText }]}>Rejected</Text>
              </View>
            ) : (
              <View style={styles.statusRow}>
                <Clock size={18} color={COLORS.brandGold} />
                <Text style={[styles.statusText, { color: COLORS.brandGold }]}>Pending Review</Text>
              </View>
            )}
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Credentials Checklist</Text>
            <DocRow label="Aadhaar Card Record" url={application.aadhaar_card_url} />
            <DocRow label="PAN Card Record" url={application.pan_card_url} />
            <DocRow label="Medical Certificate" url={application.medical_certificate_url} />
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>License Details</Text>
            <View style={styles.docRow}>
              <Text style={styles.docLabel}>License Number</Text>
              <Text style={styles.licenseValue}>{application.license_number}</Text>
            </View>
            <View style={styles.docRow}>
              <Text style={styles.docLabel}>Submitted</Text>
              <Text style={styles.licenseValue}>
                {new Date(application.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
              </Text>
            </View>
          </View>
        </ScrollView>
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
  backBtn: { padding: 8, borderRadius: 8, backgroundColor: COLORS.cardAlt, marginRight: 2 },
  centerFill: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 10 },
  clearTitle: { fontSize: 16, fontFamily: FONT_DISPLAY, color: COLORS.textCoffee, marginTop: 6 },
  clearBody: { fontSize: 12.5, fontFamily: FONT_BODY, color: COLORS.textMuted, textAlign: 'center', lineHeight: 18 },
  scrollContent: { padding: 16, gap: 14, paddingBottom: 40 },
  statusCard: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.kraftBorder,
    borderRadius: 16,
    padding: 16,
    gap: 8,
  },
  statusCardLabel: { fontSize: 10, fontFamily: FONT_BODY_BOLD, color: COLORS.textMuted, textTransform: 'uppercase' },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  statusText: { fontSize: 15, fontFamily: FONT_DISPLAY },
  card: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.kraftBorder,
    borderRadius: 16,
    padding: 16,
    gap: 10,
  },
  cardTitle: { fontSize: 13, fontFamily: FONT_BODY_BOLD, color: COLORS.textCoffee, textTransform: 'uppercase', marginBottom: 2 },
  docRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.kraftBorder,
    borderStyle: 'dashed',
  },
  docLabel: { fontSize: 12, fontFamily: FONT_BODY_BOLD, color: COLORS.textCoffee },
  docLink: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  docLinkText: { fontSize: 11.5, fontFamily: FONT_BODY_BOLD, color: COLORS.sageIcon, textDecorationLine: 'underline' },
  docMissing: { fontSize: 11.5, fontFamily: FONT_BODY_BOLD, color: COLORS.accentRedTintText },
  licenseValue: { fontSize: 12, fontFamily: LEDGER_MONO, color: COLORS.textCoffee },
});
