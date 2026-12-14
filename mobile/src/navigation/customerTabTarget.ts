// A doctor/admin account's root "MainTabs" screen is their own panel
// (DoctorTabNavigator / AdminTabNavigator), not the pet-parent TabNavigator --
// see App.tsx. When one of them reaches the real customer app (Shop, Cart,
// Pets, Consult, Kitchen...) via "Browse Shop & Pets", it's pushed as a
// separate root screen named "CustomerApp" instead. Any `navigate('MainTabs',
// { screen: X })` call meant to land inside that customer app must target
// "CustomerApp" for a doctor/admin, or it bounces them back to their own
// panel instead -- this picks the right target screen name for the current
// role.
export function getCustomerTabScreenName(role: string | undefined): 'MainTabs' | 'CustomerApp' {
  return role === 'doctor' || role === 'admin' ? 'CustomerApp' : 'MainTabs';
}
