import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Appointment } from '@/api/appointments';
import { Num, Text, useTheme } from '@/theme';
import { Button, EmptyState, ErrorState, LoadingState, SegmentedControl, type Segment } from '@/ui';
import { formatHomeDate, formatMonthYear } from '@/ui/hebrewDate';

import {
  formatIsraelTime,
  isSameIsraelDay,
  israelDayKey,
  israelDayNumber,
  ISRAEL_WEEKDAY_SHORT,
  minutesFromTimelineStart,
  nowMinutesFromTimelineStart,
  TIMELINE_END_HOUR,
  TIMELINE_START_HOUR,
  weekDays,
} from './calendarDates';
import { useClientNames, useWeekAppointments } from './useCalendar';

/** Shown while the clients roster is still loading, or when an appointment's client can't be found. */
const UNKNOWN_CLIENT = 'לקוח/ה';

/** The day/week toggle (`Calendar.html` `.seg`). Only "יום" has a mockup; "שבוע" is inert here (AC7). */
const VIEW_MODES: readonly Segment<'day' | 'week'>[] = [
  { value: 'day', label: 'יום' },
  { value: 'week', label: 'שבוע' },
];

/**
 * Calendar.html metrics that tokens.json doesn't carry (feature-local, like `clients`' `listMetrics`):
 * the week strip (`.wd` 64px, 12px radius, 5px dot), the hour label gutter (`.h` 44px wide, lifted 8px
 * onto its line), the appointment block inset (`.appt` starts 58px in, 6px radius, 3px accent edge) and
 * the now-line (`.nowline` 2px, its 10px head). The timeline draws 09:00–19:00 at `layout.hourHeight`/hour.
 */
const calendarMetrics = {
  weekCellMinHeight: 64,
  weekCellRadius: 12,
  weekCellGap: 4,
  dotSize: 5,
  hourLabelWidth: 44,
  hourLabelLift: 8,
  hourLabelFontSize: 12,
  apptInsetStart: 58,
  apptRadius: 6,
  apptAccentWidth: 3,
  apptMinHeight: 34,
  nowLineHeight: 2,
  nowLineHeadSize: 10,
} as const;

/** "N תורים" / "תור אחד" / "אין תורים" — the count beside the day label. */
export function appointmentCountLabel(count: number): string {
  if (count <= 0) return 'אין תורים';
  if (count === 1) return 'תור אחד';
  return `${count} תורים`;
}

/** Appointments of one Israel day, in start order (the week query filtered to the selected cell). */
function appointmentsOfDay(all: Appointment[], day: Date): Appointment[] {
  const key = israelDayKey(day.toISOString());
  return all
    .filter((a) => israelDayKey(a.startAt) === key)
    .sort((a, b) => a.startAt.localeCompare(b.startAt));
}

/** The Israel-day keys in the week that carry at least one appointment (drives the strip dots, AC6). */
function daysWithAppointments(all: Appointment[]): Set<string> {
  return new Set(all.map((a) => israelDayKey(a.startAt)));
}

interface AppointmentBlockProps {
  appointment: Appointment;
  /** The client's name, already resolved from the id (falls back to `UNKNOWN_CLIENT`). */
  clientName: string;
  pxPerMinute: number;
}

/**
 * One positioned appointment on the timeline (`.appt`). Scheduled: tinted block with an accent edge,
 * name · time, then the description. Cancelled (AC3): dashed, struck-through, and labelled in words
 * ("בוטל — לא נכלל בהכנסות") — never conveyed by color alone. Tapping is inert here (AC7; wiring is
 * `appointment-editor`'s).
 */
function AppointmentBlock({ appointment, clientName, pxPerMinute }: AppointmentBlockProps) {
  const t = useTheme();
  const cancelled = appointment.status === 'cancelled';
  const top = Math.max(0, minutesFromTimelineStart(appointment.startAt) * pxPerMinute);
  const height = Math.max(calendarMetrics.apptMinHeight, appointment.durationMinutes * pxPerMinute);
  const time = formatIsraelTime(appointment.startAt);

  return (
    <Pressable
      accessibilityRole="button"
      // Present but inert here; the editor wires the tap in a later spec (AC7).
      style={{
        position: 'absolute',
        start: calendarMetrics.apptInsetStart,
        end: t.spacing.screenPadding,
        top,
        height,
        overflow: 'hidden',
        paddingVertical: t.spacing.xs + 1,
        paddingHorizontal: t.spacing.sm + 2,
        borderRadius: calendarMetrics.apptRadius,
        borderStartWidth: calendarMetrics.apptAccentWidth,
        borderStartColor: cancelled ? t.colors.borderStrong : t.colors.primary,
        backgroundColor: cancelled ? 'transparent' : t.colors.primaryTint,
        ...(cancelled && {
          borderTopWidth: t.borderWidth.hairline,
          borderBottomWidth: t.borderWidth.hairline,
          borderEndWidth: t.borderWidth.hairline,
          borderColor: t.colors.borderStrong,
          borderStyle: 'dashed',
        }),
      }}
    >
      <Text variant="caption" numberOfLines={1} style={{ writingDirection: 'rtl' }}>
        <Text
          variant="caption"
          color={cancelled ? 'textMuted' : 'text'}
          style={{ fontWeight: '700', textDecorationLine: cancelled ? 'line-through' : 'none' }}
        >
          {clientName}
        </Text>
        <Text variant="caption" color="textMuted">
          {' · '}
          <Num variant="caption" color="textMuted">
            {time}
          </Num>
        </Text>
      </Text>
      <Text variant="caption" color="textMuted" numberOfLines={1} style={{ writingDirection: 'rtl' }}>
        {cancelled ? 'בוטל — לא נכלל בהכנסות' : appointment.description}
      </Text>
    </Pressable>
  );
}

interface DayTimelineProps {
  appointments: Appointment[];
  /** `clientId → name`; undefined while the roster loads (blocks then show the fallback). */
  names: Map<string, string> | undefined;
  /** Show the now-line — true only when the selected day is today (AC4). */
  showNow: boolean;
}

/** The 09:00–19:00 hour grid with positioned appointments and, on today, the now-line (`.timeline`). */
function DayTimeline({ appointments, names, showNow }: DayTimelineProps) {
  const t = useTheme();
  const pxPerMinute = t.layout.hourHeight / 60;
  const hours = Array.from(
    { length: TIMELINE_END_HOUR - TIMELINE_START_HOUR + 1 },
    (_, i) => TIMELINE_START_HOUR + i,
  );
  const spanMinutes = (TIMELINE_END_HOUR - TIMELINE_START_HOUR) * 60;
  const nowMinutes = nowMinutesFromTimelineStart();
  const nowVisible = showNow && nowMinutes >= 0 && nowMinutes <= spanMinutes;

  return (
    <View
      style={{
        position: 'relative',
        marginTop: t.spacing.sm,
        paddingEnd: t.spacing.screenPadding,
        paddingStart: t.spacing.sm,
      }}
    >
      {hours.map((hour) => (
        <View
          key={hour}
          style={{
            height: t.layout.hourHeight,
            borderTopWidth: t.borderWidth.hairline,
            borderTopColor: t.colors.border,
          }}
        >
          <Num
            variant="caption"
            color="textMuted"
            style={{
              width: calendarMetrics.hourLabelWidth,
              // Num is LTR, so "09:00" left-aligns toward the timeline (the end/inner side in this RTL row).
              paddingEnd: t.spacing.xs + 2,
              fontSize: calendarMetrics.hourLabelFontSize,
              transform: [{ translateY: -calendarMetrics.hourLabelLift }],
              backgroundColor: t.colors.bg,
            }}
          >
            {`${String(hour).padStart(2, '0')}:00`}
          </Num>
        </View>
      ))}
      {appointments.map((a) => (
        <AppointmentBlock
          key={a.id}
          appointment={a}
          clientName={names?.get(a.clientId) ?? UNKNOWN_CLIENT}
          pxPerMinute={pxPerMinute}
        />
      ))}
      {nowVisible ? (
        <View
          accessibilityLabel={`עכשיו ${formatIsraelTime(new Date().toISOString())}`}
          style={{
            position: 'absolute',
            start: calendarMetrics.hourLabelWidth + t.spacing.sm,
            end: 0,
            top: nowMinutes * pxPerMinute,
            height: calendarMetrics.nowLineHeight,
            backgroundColor: t.colors.danger,
          }}
        >
          <View
            style={{
              position: 'absolute',
              start: -calendarMetrics.nowLineHeadSize / 2,
              top: -(calendarMetrics.nowLineHeadSize - calendarMetrics.nowLineHeight) / 2,
              width: calendarMetrics.nowLineHeadSize,
              height: calendarMetrics.nowLineHeadSize,
              borderRadius: t.radii.pill,
              backgroundColor: t.colors.danger,
            }}
          />
        </View>
      ) : null}
    </View>
  );
}

interface WeekStripProps {
  days: Date[];
  selectedDay: Date;
  daysWithDots: Set<string>;
  onSelect: (day: Date) => void;
}

/** The Sunday-start week strip (`.week`): each cell highlights when selected and dots a busy day (AC6). */
function WeekStrip({ days, selectedDay, daysWithDots, onSelect }: WeekStripProps) {
  const t = useTheme();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel="ימי השבוע"
      style={{
        flexDirection: 'row',
        gap: calendarMetrics.weekCellGap,
        paddingHorizontal: t.spacing.screenPadding,
      }}
    >
      {days.map((day, i) => {
        const selected = isSameIsraelDay(day, selectedDay);
        const hasDot = daysWithDots.has(israelDayKey(day.toISOString()));
        return (
          <Pressable
            key={israelDayKey(day.toISOString())}
            accessibilityRole="radio"
            accessibilityState={{ selected, checked: selected }}
            accessibilityLabel={`${ISRAEL_WEEKDAY_SHORT[i]} ${israelDayNumber(day)}`}
            onPress={() => onSelect(day)}
            style={{
              flex: 1,
              minHeight: calendarMetrics.weekCellMinHeight,
              alignItems: 'center',
              justifyContent: 'center',
              gap: t.spacing.xxs + 1,
              paddingVertical: t.spacing.xs + 2,
              borderRadius: calendarMetrics.weekCellRadius,
              backgroundColor: selected ? t.colors.primary : 'transparent',
            }}
          >
            <Text
              variant="caption"
              color={selected ? 'onPrimary' : 'textMuted'}
              style={{ fontWeight: '400' }}
            >
              {ISRAEL_WEEKDAY_SHORT[i]}
            </Text>
            <Num variant="title2" color={selected ? 'onPrimary' : 'text'}>
              {israelDayNumber(day)}
            </Num>
            <View
              style={{
                width: calendarMetrics.dotSize,
                height: calendarMetrics.dotSize,
                borderRadius: t.radii.pill,
                backgroundColor: hasDot ? (selected ? t.colors.onPrimary : t.colors.primary) : 'transparent',
              }}
            />
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * The יומן tab's read-only calendar (calendar-view). iPhone shows the single-day timeline from
 * `Calendar.html`: a month header, an inert day/week toggle, the Sunday-start week strip, and the
 * 09:00–19:00 timeline of the selected day with its appointments, cancelled styling and the now-line.
 * One week-range query backs the strip dots and the day list; pull-to-refresh and tab-focus refetch keep
 * it fresh (AC5). Creating appointments and the un-mocked toggle modes are inert here (AC7).
 */
export function CalendarScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [selectedDay, setSelectedDay] = useState(() => new Date());
  const days = weekDays(selectedDay);
  const query = useWeekAppointments(selectedDay);
  const names = useClientNames();
  const { refetch } = query;

  // The first focus is the mount, which already fetches; later focuses pick up other-device changes.
  const focusedOnce = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (focusedOnce.current) void refetch();
      focusedOnce.current = true;
    }, [refetch]),
  );

  const refetchNames = names.refetch;
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([refetch(), refetchNames()]);
    } finally {
      setRefreshing(false);
    }
  }, [refetch, refetchNames]);

  const dayAppointments = query.data ? appointmentsOfDay(query.data, selectedDay) : [];
  const dots = query.data ? daysWithAppointments(query.data) : new Set<string>();
  const isToday = isSameIsraelDay(selectedDay, new Date());

  let timeline = null;
  if (query.data === undefined) {
    timeline = query.isError ? (
      <ErrorState title="לא הצלחנו לטעון את היומן" onRetry={() => void refetch()} />
    ) : (
      <LoadingState />
    );
  } else if (dayAppointments.length === 0) {
    timeline = <EmptyState title="אין תורים ביום זה" art={false} />;
  } else {
    timeline = <DayTimeline appointments={dayAppointments} names={names.data} showNow={isToday} />;
  }

  return (
    <View style={{ flex: 1, backgroundColor: t.colors.bg, paddingTop: t.spacing.xs }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: t.spacing.sm,
          paddingTop: t.spacing.xs,
          paddingBottom: t.spacing.md,
          paddingHorizontal: t.spacing.screenPadding,
        }}
      >
        <View>
          <Text variant="overline" color="textMuted" style={{ fontWeight: '700' }}>
            יומן
          </Text>
          <Text variant="title1" accessibilityRole="header">
            {formatMonthYear(selectedDay.toISOString())}
          </Text>
        </View>
        {/* Inert until appointment-editor wires the create flow (AC7). */}
        <Button small icon="plus" label="תור חדש" />
      </View>

      {/* Rendered per the mockup; "שבוע" has no design yet, so changing the mode is inert (AC7). */}
      <SegmentedControl
        accessibilityLabel="תצוגת יומן"
        segments={VIEW_MODES}
        value="day"
        onChange={() => {}}
        style={{ marginHorizontal: t.spacing.screenPadding, marginBottom: t.spacing.sm + 2 }}
      />

      <WeekStrip days={days} selectedDay={selectedDay} daysWithDots={dots} onSelect={setSelectedDay} />

      <Text
        variant="headline"
        style={{ paddingHorizontal: t.spacing.screenPadding, marginTop: t.spacing.md }}
      >
        {formatHomeDate(selectedDay)}
        <Text variant="body" color="textMuted">
          {query.data ? ' · ' : ''}
          {query.data ? (
            dayAppointments.length > 0 ? (
              <>
                <Num variant="body" color="textMuted">
                  {dayAppointments.length}
                </Num>{' '}
                תורים
              </>
            ) : (
              'אין תורים'
            )
          ) : (
            ''
          )}
        </Text>
      </Text>

      <ScrollView
        contentContainerStyle={{
          paddingTop: t.spacing.sm,
          paddingBottom: insets.bottom + t.spacing.lg,
          ...(query.data === undefined || dayAppointments.length === 0
            ? { paddingHorizontal: t.spacing.screenPadding }
            : {}),
        }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} />}
      >
        {timeline}
      </ScrollView>
    </View>
  );
}
