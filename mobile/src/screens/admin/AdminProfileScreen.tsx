import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LogOut, ShieldCheck, ArrowLeftRight } from 'lucide-react-native';
import { COLORS } from '../../theme/colors';
import { FONT_DISPLAY, FONT_BODY, FONT_BODY_BOLD } from '../../theme/typography';
import { useAuthStore } from '../../store/authStore';

export default function AdminProfileScreen({ navigation }: any) {
  const { user, logout } = useAuthStore();

  const handleLogout = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: () => logout() },
    ]);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <View style={styles.headerIconCircle}>
          <ShieldCheck size={18} color={COLORS.brandGold} />
        </View>
        <Text style={styles.headerTitle}>Admin Profile</Text>
      </View>

      <View style={styles.content}>
        <View style={styles.identityCard}>
          <Text style={styles.adminName}>{user?.first_name || ''} {user?.last_name || ''}</Text>
          <Text style={styles.adminEmail}>{user?.email}</Text>
          <View style={styles.roleBadge}>
            <Text style={styles.roleBadgeText}>ADMINISTRATOR</Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.switchAppBtn}
          onPress={() => navigation?.navigate('CustomerApp')}
          accessibilityRole="button"
          accessibilityLabel="Browse shop and pets as a customer"
        >
          <ArrowLeftRight size={15} color={COLORS.coffee} />
          <Text style={styles.switchAppBtnText}>Browse Shop & Pets</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.logoutBtn}
          onPress={handleLogout}
          accessibilityRole="button"
          accessibilityLabel="Sign out"
        >
          <LogOut size={15} color={COLORS.ctaBrown} />
          <Text style={styles.logoutBtnText}>Sign Out</Text>
        </TouchableOpacity>
      </View>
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
  content: { padding: 16, gap: 16 },
  identityCard: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.kraftBorder,
    borderRadius: 16,
    padding: 16,
    gap: 4,
  },
  adminName: { fontSize: 18, fontFamily: FONT_DISPLAY, color: COLORS.textCoffee },
  adminEmail: { fontSize: 12.5, fontFamily: FONT_BODY, color: COLORS.textMuted },
  roleBadge: { backgroundColor: COLORS.navyTintBadgeBg, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, alignSelf: 'flex-start', marginTop: 8 },
  roleBadgeText: { fontSize: 9.5, fontFamily: FONT_BODY_BOLD, color: COLORS.navyTintText, letterSpacing: 0.5 },
  switchAppBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: COLORS.coffee,
    borderRadius: 12,
    paddingVertical: 12,
  },
  switchAppBtnText: { fontSize: 12.5, fontFamily: FONT_BODY_BOLD, color: COLORS.coffee },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: COLORS.ctaBrown,
    borderRadius: 12,
    paddingVertical: 12,
  },
  logoutBtnText: { fontSize: 12.5, fontFamily: FONT_BODY_BOLD, color: COLORS.ctaBrown },
});
