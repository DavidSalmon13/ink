import { Tabs } from 'expo-router/js-tabs';
import { View } from 'react-native';

import { TopNav, navItems } from '@/ui';

/**
 * Placeholder screens reached from Home (AC11). They live in the tab group so the nav stays visible,
 * but TopNav only draws the five `navItems`, so they never appear as destinations.
 */
const hiddenScreens = ['settings', 'gallery', 'marketing'] as const;

/**
 * The five-destination shell (AC9): Home + four feature tabs. Navigation is a single persistent bar
 * pinned to the top (TopNav); the navigator's own bottom bar is hidden so there's no duplicate.
 */
export default function TabsLayout() {
  return (
    <View style={{ flex: 1 }}>
      <TopNav />
      <Tabs tabBar={() => null} screenOptions={{ headerShown: false }}>
        {navItems.map((tab) => (
          <Tabs.Screen key={tab.name} name={tab.name} options={{ title: tab.label }} />
        ))}
        {hiddenScreens.map((name) => (
          <Tabs.Screen key={name} name={name} />
        ))}
      </Tabs>
    </View>
  );
}
