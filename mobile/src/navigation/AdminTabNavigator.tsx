import React from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Stethoscope, User } from 'lucide-react-native';
import { StyleSheet } from 'react-native';
import { COLORS } from '../theme/colors';
import AdminDoctorsListScreen from '../screens/admin/AdminDoctorsListScreen';
import AdminDoctorDetailScreen from '../screens/admin/AdminDoctorDetailScreen';
import AdminProfileScreen from '../screens/admin/AdminProfileScreen';

const Tab = createBottomTabNavigator();
const DoctorsStack = createNativeStackNavigator();

// The "Doctors" tab is its own list -> detail stack, since drilling into a
// doctor needs to push a screen on top without losing the tab bar underneath
// — same nested-stack-inside-a-tab pattern React Navigation expects.
function AdminDoctorsStack() {
  return (
    <DoctorsStack.Navigator screenOptions={{ headerShown: false }}>
      <DoctorsStack.Screen name="AdminDoctorsList" component={AdminDoctorsListScreen} />
      <DoctorsStack.Screen name="AdminDoctorDetail" component={AdminDoctorDetailScreen} />
    </DoctorsStack.Navigator>
  );
}

const TAB_BAR_CONTENT_HEIGHT = 48;
const TAB_BAR_TOP_PADDING = 8;

// An admin account's mobile shell — mirrors DoctorTabNavigator's structure
// (bottom tabs, same tab bar styling) so it feels like one consistent app,
// not a bare stack. Scoped to doctor management for now (the "Doctors" slice
// of the web admin console, AdminDoctorsPage.tsx) — not the full admin suite.
export default function AdminTabNavigator() {
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, 8);
  const tabBarHeight = TAB_BAR_CONTENT_HEIGHT + TAB_BAR_TOP_PADDING + bottomInset;

  return (
    <Tab.Navigator
      initialRouteName="Doctors"
      screenOptions={{
        headerShown: false,
        tabBarStyle: [styles.tabBar, { height: tabBarHeight, paddingBottom: bottomInset }],
        tabBarActiveTintColor: COLORS.coffee,
        tabBarInactiveTintColor: COLORS.textLight,
        tabBarLabelStyle: styles.tabLabel,
      }}
    >
      <Tab.Screen
        name="Doctors"
        component={AdminDoctorsStack}
        options={{
          tabBarLabel: 'Doctors',
          tabBarIcon: ({ color, focused }) => (
            <Stethoscope size={20} color={color} strokeWidth={focused ? 2.5 : 1.8} />
          ),
        }}
      />
      <Tab.Screen
        name="AdminProfile"
        component={AdminProfileScreen}
        options={{
          tabBarLabel: 'Profile',
          tabBarIcon: ({ color, focused }) => (
            <User size={20} color={color} strokeWidth={focused ? 2.5 : 1.8} />
          ),
        }}
      />
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: COLORS.card,
    borderTopWidth: 1,
    borderTopColor: COLORS.kraftBorder,
    paddingTop: TAB_BAR_TOP_PADDING,
    shadowColor: COLORS.textCoffee,
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 8,
  },
  tabLabel: { fontSize: 10, fontWeight: '700', marginTop: 2 },
});
