import { usePathname, useRouter, type Href } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { componentMetrics as m, fontFace, useTheme } from '@/theme';

import { Icon, type IconName } from './Icon';

/**
 * The five destinations in Home.html order (בית first). With forced RTL the first item sits on the right,
 * matching the mockup. `name` is the route under app/(tabs)/; `href` is how we navigate to it.
 */
export const navItems = [
  { name: 'index', label: 'בית', icon: 'home', href: '/' },
  { name: 'calculator', label: 'מחשבון', icon: 'calculator', href: '/calculator' },
  { name: 'sketches', label: 'סקיצות', icon: 'sketches', href: '/sketches' },
  { name: 'clients', label: 'לקוחות', icon: 'clients', href: '/clients' },
  { name: 'calendar', label: 'יומן', icon: 'calendar', href: '/calendar' },
] as const satisfies readonly { name: string; label: string; icon: IconName; href: Href }[];

export type NavName = (typeof navItems)[number]['name'];

/**
 * The app's single, persistent navigation bar, pinned to the top of the (tabs) shell so it stays visible
 * on every tab (replacing the old bottom tab bar and Home's duplicate action tiles). The active item —
 * matched by pathname — is primary and bold.
 */
export function TopNav() {
  const t = useTheme();
  const c = t.colors;
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const pathname = usePathname();

  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel="ניווט ראשי"
      style={{
        flexDirection: 'row',
        justifyContent: 'space-around',
        paddingTop: insets.top + m.tabBar.padding,
        paddingHorizontal: m.tabBar.padding,
        paddingBottom: m.tabBar.padding,
        backgroundColor: c.surface,
        borderBottomWidth: t.borderWidth.hairline,
        borderBottomColor: c.border,
        zIndex: t.zIndex.tabBar,
      }}
    >
      {navItems.map((item) => {
        const focused = pathname === item.href;
        const color = focused ? c.primary : c.textMuted;

        return (
          <Pressable
            key={item.name}
            accessibilityRole="tab"
            accessibilityLabel={item.label}
            accessibilityState={{ selected: focused }}
            onPress={() => {
              if (!focused) router.navigate(item.href);
            }}
            style={{
              alignItems: 'center',
              gap: m.tabBar.itemGap,
              minWidth: m.tabBar.itemMinWidth,
              minHeight: t.touch.minTarget,
            }}
          >
            <Icon name={item.icon} size={m.tabBar.iconSize} tint={color} />
            <Text style={{ fontFamily: fontFace(focused ? '700' : '500'), fontSize: m.tabBar.fontSize, color }}>
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
