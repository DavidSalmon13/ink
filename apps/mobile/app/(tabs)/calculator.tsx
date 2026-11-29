import { useLocalSearchParams, useNavigation } from 'expo-router';
import { useEffect } from 'react';

import { CalculatorScreen } from '@/features/calculator';

/**
 * The Calculator tab (calculator-preview spec, replacing app-shell's placeholder). An optional `quoteId` route
 * param reopens that saved quote to edit it (client-quotes AC3); without it, a fresh calculator. Coming back to
 * the Calculator tab from another tab drops the param, so the tab leads to a fresh calculator after a reopen.
 * Tapping the tab while already on it does nothing, so unsaved edits to a reopened quote aren't thrown away.
 */
export default function CalculatorTab() {
  const { quoteId } = useLocalSearchParams<{ quoteId?: string }>();
  const navigation = useNavigation();

  useEffect(() => {
    if (!quoteId) return undefined;
    // A reopened quote (quoteId param) must not linger: once the user leaves the Calculator tab, drop the
    // param so returning to it (via the top nav, which navigates with the router and emits no tabPress)
    // lands on a fresh calculator. Uses the screen's own navigation.setParams, which targets this screen.
    return navigation.addListener('blur', () => {
      navigation.setParams({ quoteId: undefined } as never);
    });
  }, [navigation, quoteId]);

  return <CalculatorScreen quoteId={quoteId} />;
}
