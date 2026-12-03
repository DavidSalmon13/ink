import { useLocalSearchParams, useNavigation } from 'expo-router';
import { useEffect } from 'react';

import { CalendarScreen } from '@/features/calendar';

/**
 * The יומן tab — the read-only calendar (calendar-view). iPhone day view / iPad week view. An optional
 * `quoteId` route param (set by the client card's "קביעת תור" action) opens the appointment editor pre-filled
 * from that saved quote (book-from-quote AC6). Mirrors the Calculator tab's reopen-a-quote param handling:
 * leaving the tab drops the param, so returning via the tab bar lands on a plain calendar, and a booking isn't
 * reopened by accident.
 */
export default function CalendarTab() {
  const { quoteId } = useLocalSearchParams<{ quoteId?: string }>();
  const navigation = useNavigation();

  useEffect(() => {
    if (!quoteId) return undefined;
    return navigation.addListener('blur', () => {
      navigation.setParams({ quoteId: undefined } as never);
    });
  }, [navigation, quoteId]);

  return <CalendarScreen quoteId={quoteId} />;
}
