import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { formatIsraelTime } from '@/features/calendar/calendarDates';
import { useClientNames } from '@/features/calendar/useCalendar';
import { Num, Text, useTheme } from '@/theme';
import { Button, EmptyState, Row, Rows } from '@/ui';

import { useUpcomingAppointments } from './useUpcomingAppointments';

/** Neutral stand-in while the client roster loads or when a client isn't found — never blocks the row. */
const NAME_FALLBACK = 'לקוח';

/**
 * The Home "התורים הקרובים · היום" list (home-upcoming AC2–AC4): the next upcoming appointments as rows in a
 * card, matching `design/pages/Home.html` — a 56-wide time + duration column, a primary accent bar, the client
 * name and the appointment description, and a forward chevron. Each row taps through to the calendar. When
 * nothing is upcoming it shows the empty state. Client names are joined on-device from the shared Clients cache.
 */
export function UpcomingAppointments() {
  const t = useTheme();
  const router = useRouter();
  const { data: appointments = [] } = useUpcomingAppointments();
  const { data: names } = useClientNames();

  if (appointments.length === 0) {
    return (
      <EmptyState
        style={{ marginHorizontal: t.spacing.screenPadding }}
        title="אין תורים קרובים"
        action={<Button small icon="plus" label="תור חדש" onPress={() => router.navigate('/calendar')} />}
      />
    );
  }

  return (
    <Rows style={{ marginHorizontal: t.spacing.screenPadding }}>
      {appointments.map((a) => {
        const name = names?.get(a.clientId) ?? NAME_FALLBACK;
        return (
          <Row
            key={a.id}
            chevron
            accessibilityLabel={`תור: ${name}, ${formatIsraelTime(a.startAt)}`}
            onPress={() => router.navigate('/calendar')}
          >
            <View style={{ width: 56, gap: t.spacing.xxs }}>
              <Num variant="headline">{formatIsraelTime(a.startAt)}</Num>
              <Text variant="caption" color="textMuted">
                <Num variant="caption" color="textMuted">
                  {a.durationMinutes}
                </Num>{' '}
                דק׳
              </Text>
            </View>
            <View
              style={{ width: 3, alignSelf: 'stretch', borderRadius: 2, backgroundColor: t.colors.primary }}
            />
            <View style={{ flex: 1, gap: t.spacing.xxs }}>
              <Text variant="headline" numberOfLines={1}>
                {name}
              </Text>
              <Text variant="callout" color="textMuted" numberOfLines={1}>
                {a.description}
              </Text>
            </View>
          </Row>
        );
      })}
    </Rows>
  );
}
