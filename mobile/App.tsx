import React, { useEffect, useCallback } from 'react';
import { StatusBar, View, Text, TouchableOpacity, AppState, ActivityIndicator, Animated, Easing, StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { Image } from 'expo-image';
import { Sentry, isSentryEnabled } from './src/services/sentry';
import { FONT_DISPLAY, FONT_BODY, FONT_BODY_BOLD } from './src/theme/typography';
import { useAuthStore } from './src/store/authStore';
import { fetchCurrentUser } from './src/api/auth';
import { useFeatureFlagStore } from './src/store/featureFlagStore';
import { useNetworkStore } from './src/store/networkStore';
import { prefetchTabData } from './src/services/tabPrefetch';
import { syncPushTokenWithBackend, addNotificationResponseListener } from './src/services/pushNotifications';
import AuthScreen from './src/screens/AuthScreen';
import TabNavigator from './src/navigation/TabNavigator';
import DoctorTabNavigator from './src/navigation/DoctorTabNavigator';
import AdminTabNavigator from './src/navigation/AdminTabNavigator';
import { getCustomerTabScreenName } from './src/navigation/customerTabTarget';
import OrderDetailScreen from './src/screens/OrderDetailScreen';
import ChatbotScreen from './src/screens/ChatbotScreen';
import VideoCallScreen from './src/screens/VideoCallScreen';
import MealPlannerScreen from './src/screens/MealPlannerScreen';
import DoctorConsultationDetailScreen from './src/screens/doctor/DoctorConsultationDetailScreen';
import DoctorVerificationScreen from './src/screens/doctor/DoctorVerificationScreen';
import SupportScreen from './src/screens/SupportScreen';
import SupportTicketScreen from './src/screens/SupportTicketScreen';
import PrivacyPolicyScreen from './src/screens/PrivacyPolicyScreen';
import TermsScreen from './src/screens/TermsScreen';
import OfflineBanner from './src/components/OfflineBanner';
import { PhoneVerificationGate } from './src/components/PhoneVerificationGate';
import { COLORS } from './src/theme/colors';
import { FONT_ASSETS } from './src/theme/typography';

const Stack = createNativeStackNavigator();
export const navigationRef = createNavigationContainerRef();

// Keep the native logo visible until its React counterpart has rendered.
void SplashScreen.preventAutoHideAsync().catch(() => {});

const LOGO_SIZE = 194;
const LAUNCH_BACKGROUND = '#FEFEFE';

function CrossFadeIn({ ready, children }: { ready: boolean; children: React.ReactNode }) {
  const opacity = React.useRef(new Animated.Value(1)).current;
  const [gone, setGone] = React.useState(false);
  const [logoReady, setLogoReady] = React.useState(false);
  const [contentLaidOut, setContentLaidOut] = React.useState(false);

  useEffect(() => {
    if (!logoReady) return;
    void SplashScreen.hideAsync().catch(() => {});
  }, [logoReady]);

  useEffect(() => {
    if (!ready || !logoReady || !contentLaidOut) return;
    // Layout confirms a screen is underneath the overlay. Start on the next
    // frame without waiting for unrelated navigation or background work.
    const frame = requestAnimationFrame(() => {
      Animated.timing(opacity, {
        toValue: 0,
        duration: 350,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
        isInteraction: false,
      }).start(({ finished }) => {
        if (finished) setGone(true);
      });
    });
    return () => {
      cancelAnimationFrame(frame);
      opacity.stopAnimation();
    };
  }, [ready, logoReady, contentLaidOut, opacity]);

  return (
    <View style={{ flex: 1, backgroundColor: LAUNCH_BACKGROUND }}>
      {ready && (
        <View
          style={{ flex: 1 }}
          onLayout={() => setContentLaidOut(true)}
          accessibilityElementsHidden={!gone}
          importantForAccessibility={gone ? 'auto' : 'no-hide-descendants'}
        >
          {children}
        </View>
      )}
      {!gone && (
        <Animated.View
          style={[StyleSheet.absoluteFill, { opacity, backgroundColor: LAUNCH_BACKGROUND, alignItems: 'center', justifyContent: 'center' }]}
          accessibilityLabel="Loading Hearth & One"
          accessibilityRole="progressbar"
        >
          <Image
            source={require('./assets/launch-logo.png')}
            style={{ width: LOGO_SIZE, height: LOGO_SIZE }}
            contentFit="contain"
            transition={0}
            onLoadEnd={() => setLogoReady(true)}
          />
          <ActivityIndicator
            size="small"
            color={COLORS.brandGold}
            accessible={false}
            style={{ position: 'absolute', top: '50%', marginTop: LOGO_SIZE / 2 + 24, alignSelf: 'center' }}
          />
        </Animated.View>
      )}
    </View>
  );
}

function App() {
  const { user, isGuest, isHydrated, hydrateAuth, updateUser } = useAuthStore();
  const fetchFlags = useFeatureFlagStore((state) => state.fetchFlags);
  const hydrateFlags = useFeatureFlagStore((state) => state.hydrateFlags);
  const initNetwork = useNetworkStore((state) => state.init);
  const [fontsLoaded, fontError] = useFonts(FONT_ASSETS);
  const ready = isHydrated && (fontsLoaded || !!fontError);

  useEffect(() => {
    hydrateAuth();
    hydrateFlags();
    fetchFlags();
  }, [hydrateAuth, hydrateFlags, fetchFlags]);

  // The signed-in profile is cached locally (AsyncStorage) so the app opens
  // instantly, but that means changes made elsewhere -- the website, an
  // admin action -- never reach the app on their own. Re-pull /auth/me once
  // we know who's signed in, and again every time the app comes back to the
  // foreground, so it stays in sync without needing a logout/login.
  const refreshUser = useCallback(async () => {
    if (!user) return;
    try {
      const freshUser = await fetchCurrentUser();
      await updateUser(freshUser);
    } catch {
      // Offline or a transient API error -- keep showing the cached profile.
    }
  }, [user, updateUser]);

  useEffect(() => {
    if (!isHydrated || !user) return;
    refreshUser();
  }, [isHydrated, user?.id]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        refreshUser();
        // Feature flags otherwise only load once at cold start, so an admin
        // toggling one while the app is merely backgrounded (not force-quit)
        // never reaches it -- the stale "Coming soon" card, say, keeps
        // showing until the app happens to be fully relaunched.
        fetchFlags();
      }
    });
    return () => subscription.remove();
  }, [refreshUser, fetchFlags]);

  useEffect(() => {
    const unsubscribe = initNetwork();
    return unsubscribe;
  }, [initNetwork]);

  // Warm each bottom-tab's initial data as soon as we know who's using the
  // app, so the first tap into Shop/Orders/Pets/Consult usually finds data
  // already sitting in cache instead of starting its fetch at that moment.
  useEffect(() => {
    if (!isHydrated) return;
    if (!user && !isGuest) return;
    prefetchTabData(!!user);
  }, [isHydrated, user, isGuest]);

  // Push notifications only make sense for a real signed-in account (a
  // guest session has no server-side identity to attach a device token to).
  // syncPushTokenWithBackend() itself no-ops quietly on a simulator or
  // before EAS is linked, so this is always safe to call.
  useEffect(() => {
    if (!isHydrated || !user) return;
    syncPushTokenWithBackend();
  }, [isHydrated, user]);

  // Handles a user tapping a delivered notification (app backgrounded or
  // killed), routing by the same `link` values create_notification() sends
  // on the backend (order_service.py, consultation_service.py,
  // vaccination_service.py, support_service.py, notification_tasks.py).
  // Matched the same way the in-app notification list already does it
  // (NotificationModal.tsx's handleItemPress), so a tapped push and a
  // tapped in-app row land in the same place. "/doctor" and
  // "/doctor/dashboard" are only ever sent to a doctor's own user_id, so
  // they're always safe to send to the doctor tab set's Queue screen —
  // a pet-parent account never receives those links.
  useEffect(() => {
    return addNotificationResponseListener((link) => {
      if (!navigationRef.isReady()) return;
      const path = (link || '').toLowerCase();

      // navigationRef has no route-param typing of its own (unlike a screen's
      // local `navigation` prop), so a nested { screen } navigate needs the
      // call itself loosened rather than its arguments individually.
      const navigate = navigationRef.navigate as (name: string, params?: object) => void;

      // A link that points at one specific record ends in its numeric id --
      // e.g. "/orders/42" or "/doctor/consultations/17" -- so it can jump
      // straight to that record's detail screen instead of just the tab
      // that lists everything.
      const idMatch = path.match(/\/(\d+)\/?$/);
      const id = idMatch ? Number(idMatch[1]) : undefined;

      if (path.startsWith('/support')) {
        navigate('Support');
      } else if (path.includes('/doctor/consultations') && id) {
        navigate('DoctorConsultationDetail', { consultationId: id });
      } else if (path.includes('doctor')) {
        navigate('MainTabs', { screen: 'Queue' });
      } else if (path.includes('consult') || path.includes('vet')) {
        navigate(getCustomerTabScreenName(user?.role), {
          screen: 'Consult',
          params: id ? { consultationId: id } : undefined,
        });
      } else if (path.startsWith('/orders') && id) {
        navigate('OrderDetail', { orderId: id });
      } else if (path.includes('order')) {
        navigate('MainTabs', { screen: 'OrdersTab' });
      } else if (path.includes('pet')) {
        // Vaccination reminders carry petId/tab as a querystring, e.g.
        // "/pets/app?petId=42&tab=vaccinations" -- PetsScreen already knows
        // how to open that exact pet's Vaccinations panel via openPetId/
        // openVaccinations route params, so forward them instead of just
        // landing on the generic Pets tab.
        const queryIndex = link.indexOf('?');
        const query = queryIndex >= 0 ? link.slice(queryIndex + 1) : '';
        const linkParams = new URLSearchParams(query);
        const linkedPetId = linkParams.get('petId');
        navigate('MainTabs', {
          screen: 'Pets',
          params: linkedPetId
            ? {
                openPetId: Number(linkedPetId),
                openVaccinations: linkParams.get('tab') === 'vaccinations',
              }
            : undefined,
        });
      } else if (path.includes('shop') || path.includes('kitchen')) {
        navigate('MainTabs', { screen: 'Shop' });
      }
    });
  }, [user?.role]);

  return (
    <SafeAreaProvider>
      <CrossFadeIn ready={ready}>
        {!user && !isGuest ? (
          <>
            <OfflineBanner />
            <AuthScreen />
          </>
        ) : (
          <>
            <OfflineBanner />
            <PhoneVerificationGate />
            <NavigationContainer ref={navigationRef}>
              <StatusBar barStyle="dark-content" backgroundColor={COLORS.canvas} />
              <Stack.Navigator
                screenOptions={{
                  headerShown: false,
                  animation: 'slide_from_right',
                }}
              >
                {/* A doctor or admin account gets an entirely separate shell —
                    none of the pet-parent tabs (Home/Kitchen/Cart/Pets) apply
                    to them. Decided once here, from the role the login
                    response already returns, rather than threading a role
                    check through every pet-parent screen. */}
                <Stack.Screen
                  name="MainTabs"
                  component={
                    user?.role === 'doctor'
                      ? DoctorTabNavigator
                      : user?.role === 'admin'
                      ? AdminTabNavigator
                      : TabNavigator
                  }
                />
                {/* A doctor/admin can still reach the full customer app (Shop,
                    Pets, Consultations, Cart) — matching web, where their
                    panel is additional rather than exclusive. Reached via
                    "Browse Shop & Pets" in their own Profile tab; they get
                    back via "Back to Doctor/Admin Panel" in this screen's
                    own Profile tab (ProfileScreen.tsx), which just pops this
                    pushed screen off the stack. */}
                {(user?.role === 'doctor' || user?.role === 'admin') && (
                  <Stack.Screen name="CustomerApp" component={TabNavigator} />
                )}
                <Stack.Screen name="OrderDetail" component={OrderDetailScreen} />
                <Stack.Screen name="Chatbot" component={ChatbotScreen} />
                <Stack.Screen name="MealPlanner" component={MealPlannerScreen} />
                <Stack.Screen name="DoctorConsultationDetail" component={DoctorConsultationDetailScreen} />
                <Stack.Screen name="DoctorVerification" component={DoctorVerificationScreen} />
                <Stack.Screen name="Support" component={SupportScreen} />
                <Stack.Screen name="SupportTicket" component={SupportTicketScreen} />
                <Stack.Screen name="PrivacyPolicy" component={PrivacyPolicyScreen} />
                <Stack.Screen name="Terms" component={TermsScreen} />
                <Stack.Screen
                  name="VideoCall"
                  component={VideoCallScreen}
                  options={{ gestureEnabled: false }}
                />
              </Stack.Navigator>
            </NavigationContainer>
          </>
        )}
      </CrossFadeIn>
    </SafeAreaProvider>
  );
}

// A crash inside any screen (a bad render, a null-access bug, anything
// synchronous) previously had nothing catching it — the whole app just
// died with no recovery UI. This is the one boundary at the very top, so
// any such crash lands here instead of taking down the entire session;
// Sentry.ErrorBoundary reports it (a no-op if Sentry was never initialized)
// and resetError() lets the user retry without force-closing the app.
function CrashFallback({ resetError }: { resetError: () => void }) {
  return (
    <SafeAreaProvider>
      <View
        style={{
          flex: 1,
          backgroundColor: '#F9F6F0',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 32,
          gap: 12,
        }}
      >
        <Text style={{ fontSize: 20, fontFamily: FONT_DISPLAY, color: '#362820', textAlign: 'center' }}>
          Something went wrong
        </Text>
        <Text style={{ fontSize: 13, fontFamily: FONT_BODY, color: '#6B5D52', textAlign: 'center', maxWidth: 300 }}>
          Scooby's Kitchen ran into an unexpected error. This has been reported — try again below.
        </Text>
        <TouchableOpacity
          onPress={resetError}
          style={{ marginTop: 12, backgroundColor: '#3F5E4D', paddingVertical: 12, paddingHorizontal: 28, borderRadius: 12 }}
          accessibilityRole="button"
          accessibilityLabel="Try again"
        >
          <Text style={{ fontSize: 13, fontFamily: FONT_BODY_BOLD, color: '#FFFFFF' }}>Try Again</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaProvider>
  );
}

function AppWithBoundary() {
  return (
    <Sentry.ErrorBoundary fallback={({ resetError }) => <CrashFallback resetError={resetError} />}>
      <App />
    </Sentry.ErrorBoundary>
  );
}

// sentry.ts skips Sentry.init() entirely when no DSN is configured (e.g.
// local dev), but Sentry.wrap() used to run unconditionally here regardless
// — wrapping the app in a profiler that tries to report an app-start span
// to a client that was never initialized, which is exactly the "Sentry.wrap
// was called before Sentry.init" warning on every single app start.
export default isSentryEnabled ? Sentry.wrap(AppWithBoundary) : AppWithBoundary;
