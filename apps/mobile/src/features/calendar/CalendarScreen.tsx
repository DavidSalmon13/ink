import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Appointment } from '@/api/appointments';
import { AppointmentEditorProvider, useAppointmentEditor } from '@/features/appointments';
import { useClient } from '@/features/clients';
import { useQuote } from '@/features/quotes/useClientQuotes';
import { Num, Text, useTheme } from '@/theme';
import {
  Button,
  EmptyState,
  ErrorState,
  IconButton,
  LoadingState,
  SegmentedControl,
  type Segment,
} from '@/ui';
import { formatHomeDate, formatMonthYear } from '@/ui/hebrewDate';

import {
  addIsraelMonths,
  formatIsraelTime,
  isSameIsraelDay,
  israelDayKey,
  israelDayNumber,
  ISRAEL_WEEKDAY_SHORT,
  minutesFromTimelineStart,
  monthGridCells,
  nowMinutesFromTimelineStart,
  TIMELINE_END_HOUR,
  TIMELINE_START_HOUR,
  weekDays,
} from './calendarDates';
import { useClientNames, useWeekAppointments } from './useCalendar';

/** Shown while the clients roster is still loading, or when an appointment's client can't be found. */
const UNKNOWN_CLIENT = 'לקוח/ה';

/** iPad widths and up show the week grid + sidebar (`Calendar.ipad.html`); iPhone shows the day timeline. Matches the Clients tab's split. */
const WIDE_MIN_WIDTH = 768;

/** The iPhone day/week toggle (`Calendar.html` `.seg`). Only "יום" has a mockup; "שבוע" is inert here (AC7). */
const VIEW_MODES: readonly Segment<'day' | 'week'>[] = [
  { value: 'day', label: 'יום' },
  { value: 'week', label: 'שבוע' },
];

/** The iPad day/week/month toggle (`Calendar.ipad.html` `.seg`). Only "שבוע" has a mockup; the rest are inert (AC7). */
const WEEK_VIEW_MODES: readonly Segment<'day' | 'week' | 'month'>[] = [
  { value: 'day', label: 'יום' },
  { value: 'week', label: 'שבוע' },
  { value: 'month', label: 'חודש' },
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

/**
 * Calendar.ipad.html metrics tokens.json doesn't carry: the hour gutter (`.hh` 56px rows → `layout.hourHeight`,
 * lifted 7px), the week-grid appointment inset (`.wk .appt` 4px both edges, who 13px / what 12px), the
 * now-line (2px bar starting past the gutter, 10px head) and the mini-month cell (`.mm` 6px vertical, pill).
 */
const weekMetrics = {
  hourLabelWidth: 44,
  hourLabelLift: 7,
  hourLabelFontSize: 12,
  apptInset: 4,
  apptRadius: 6,
  apptMinHeight: 22,
  whoFontSize: 13,
  whatFontSize: 12,
  nowLineHeight: 2,
  nowLineHeadSize: 10,
  miniCellPaddingV: 6,
  miniHeaderFontSize: 12,
  todayTimeWidth: 52,
  todaySubtitleFontSize: 13,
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

/** The 09:00…19:00 hour labels both timelines draw. */
function timelineHours(): number[] {
  return Array.from(
    { length: TIMELINE_END_HOUR - TIMELINE_START_HOUR + 1 },
    (_, i) => TIMELINE_START_HOUR + i,
  );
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
  const { openEdit } = useAppointmentEditor();
  const cancelled = appointment.status === 'cancelled';
  const top = Math.max(0, minutesFromTimelineStart(appointment.startAt) * pxPerMinute);
  const height = Math.max(calendarMetrics.apptMinHeight, appointment.durationMinutes * pxPerMinute);
  const time = formatIsraelTime(appointment.startAt);

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => openEdit(appointment)}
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
  const hours = timelineHours();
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

/** Props shared by the iPhone day view and the iPad week view — the one week query and the selection. */
interface CalendarViewProps {
  selectedDay: Date;
  setSelectedDay: (day: Date) => void;
  query: ReturnType<typeof useWeekAppointments>;
  names: ReturnType<typeof useClientNames>;
  refreshing: boolean;
  onRefresh: () => void;
}

/**
 * The iPhone day view from `Calendar.html`: a month header, an inert day/week toggle, the Sunday-start
 * week strip, and the 09:00–19:00 timeline of the selected day with its appointments, cancelled styling
 * and the now-line. Pull-to-refresh keeps it fresh (AC5); creating and the "שבוע" mode are inert (AC7).
 */
function DayView({ selectedDay, setSelectedDay, query, names, refreshing, onRefresh }: CalendarViewProps) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { openCreate } = useAppointmentEditor();
  const days = weekDays(selectedDay);
  const { refetch } = query;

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
        <Button small icon="plus" label="תור חדש" onPress={() => openCreate(selectedDay)} />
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
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {timeline}
      </ScrollView>
    </View>
  );
}

interface WeekAppointmentBlockProps {
  appointment: Appointment;
  clientName: string;
  pxPerMinute: number;
}

/** One positioned appointment inside a week-grid column (`.wk .appt`): tighter than the day block, 4px inset, cancelled → "בוטל" (AC3). */
function WeekAppointmentBlock({ appointment, clientName, pxPerMinute }: WeekAppointmentBlockProps) {
  const t = useTheme();
  const { openEdit } = useAppointmentEditor();
  const cancelled = appointment.status === 'cancelled';
  const top = Math.max(0, minutesFromTimelineStart(appointment.startAt) * pxPerMinute);
  const height = Math.max(weekMetrics.apptMinHeight, appointment.durationMinutes * pxPerMinute);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${clientName} ${formatIsraelTime(appointment.startAt)}`}
      onPress={() => openEdit(appointment)}
      style={{
        position: 'absolute',
        start: weekMetrics.apptInset,
        end: weekMetrics.apptInset,
        top,
        height,
        overflow: 'hidden',
        paddingVertical: t.spacing.xxs,
        paddingHorizontal: t.spacing.xs + 2,
        borderRadius: weekMetrics.apptRadius,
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
      <Text
        variant="caption"
        color={cancelled ? 'textMuted' : 'text'}
        numberOfLines={1}
        style={{
          fontWeight: '700',
          fontSize: weekMetrics.whoFontSize,
          writingDirection: 'rtl',
          textDecorationLine: cancelled ? 'line-through' : 'none',
        }}
      >
        {clientName}
      </Text>
      <Text
        variant="caption"
        color="textMuted"
        numberOfLines={1}
        style={{ fontSize: weekMetrics.whatFontSize, writingDirection: 'rtl' }}
      >
        {cancelled ? 'בוטל' : appointment.description}
      </Text>
    </Pressable>
  );
}

interface WeekGridProps {
  days: Date[];
  appointments: Appointment[];
  names: Map<string, string> | undefined;
  /** Show the now-line — true only when the displayed week contains today (AC4). */
  weekHasToday: boolean;
}

/** The 7-column 09:00–19:00 week grid (`.wk`): day headers, hour gutter, positioned appointments, now-line. */
function WeekGrid({ days, appointments, names, weekHasToday }: WeekGridProps) {
  const t = useTheme();
  const now = new Date();
  const pxPerMinute = t.layout.hourHeight / 60;
  const hours = timelineHours();
  const spanMinutes = (TIMELINE_END_HOUR - TIMELINE_START_HOUR) * 60;
  const nowMinutes = nowMinutesFromTimelineStart(now);
  const nowVisible = weekHasToday && nowMinutes >= 0 && nowMinutes <= spanMinutes;

  return (
    <View>
      {/* Day headers (`.ch`): today's column gets the primary pill. */}
      <View style={{ flexDirection: 'row' }}>
        <View style={{ width: weekMetrics.hourLabelWidth }} />
        {days.map((day, i) => {
          const today = isSameIsraelDay(day, now);
          return (
            <View
              key={israelDayKey(day.toISOString())}
              accessibilityRole="header"
              style={{
                flex: 1,
                alignItems: 'center',
                gap: t.spacing.xxs,
                paddingVertical: t.spacing.xs,
                borderBottomWidth: t.borderWidth.hairline,
                borderBottomColor: t.colors.border,
              }}
            >
              <Text variant="caption" color={today ? 'primary' : 'textMuted'}>
                {ISRAEL_WEEKDAY_SHORT[i]}
              </Text>
              <Num
                variant="headline"
                color={today ? 'onPrimary' : 'text'}
                style={
                  today
                    ? {
                        backgroundColor: t.colors.primary,
                        borderRadius: t.radii.pill,
                        paddingVertical: 2,
                        paddingHorizontal: t.spacing.sm,
                        overflow: 'hidden',
                      }
                    : undefined
                }
              >
                {israelDayNumber(day)}
              </Num>
            </View>
          );
        })}
      </View>

      {/* Grid body: hour gutter + 7 day columns, with the now-line laid over them. */}
      <View style={{ flexDirection: 'row', position: 'relative' }}>
        <View style={{ width: weekMetrics.hourLabelWidth }}>
          {hours.map((hour) => (
            <View key={hour} style={{ height: t.layout.hourHeight }}>
              <Num
                variant="caption"
                color="textMuted"
                style={{
                  fontSize: weekMetrics.hourLabelFontSize,
                  textAlign: 'end',
                  paddingEnd: t.spacing.sm,
                  transform: [{ translateY: -weekMetrics.hourLabelLift }],
                }}
              >
                {`${String(hour).padStart(2, '0')}:00`}
              </Num>
            </View>
          ))}
        </View>

        {days.map((day) => {
          const today = isSameIsraelDay(day, now);
          const dayAppointments = appointmentsOfDay(appointments, day);
          return (
            <View
              key={israelDayKey(day.toISOString())}
              style={{
                flex: 1,
                position: 'relative',
                borderStartWidth: t.borderWidth.hairline,
                borderStartColor: t.colors.border,
                backgroundColor: today ? t.colors.primaryTint : 'transparent',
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
                />
              ))}
              {dayAppointments.map((a) => (
                <WeekAppointmentBlock
                  key={a.id}
                  appointment={a}
                  clientName={names?.get(a.clientId) ?? UNKNOWN_CLIENT}
                  pxPerMinute={pxPerMinute}
                />
              ))}
            </View>
          );
        })}

        {nowVisible ? (
          <View
            accessibilityLabel={`עכשיו ${formatIsraelTime(now.toISOString())}`}
            style={{
              position: 'absolute',
              start: weekMetrics.hourLabelWidth,
              end: 0,
              top: nowMinutes * pxPerMinute,
              height: weekMetrics.nowLineHeight,
              backgroundColor: t.colors.danger,
            }}
          >
            <View
              style={{
                position: 'absolute',
                start: -weekMetrics.nowLineHeadSize / 2,
                top: -(weekMetrics.nowLineHeadSize - weekMetrics.nowLineHeight) / 2,
                width: weekMetrics.nowLineHeadSize,
                height: weekMetrics.nowLineHeadSize,
                borderRadius: t.radii.pill,
                backgroundColor: t.colors.danger,
              }}
            />
          </View>
        ) : null}
      </View>
    </View>
  );
}

interface MiniMonthProps {
  /** Any instant in the month to display. */
  month: Date;
  selectedDay: Date;
  onSelect: (day: Date) => void;
}

/** The sidebar mini-month (`.minimonth`): pure calendar math, highlighting the selected day and its week (AC6). */
function MiniMonth({ month, selectedDay, onSelect }: MiniMonthProps) {
  const t = useTheme();
  const cells = monthGridCells(month);
  const weekKeys = new Set(weekDays(selectedDay).map((d) => israelDayKey(d.toISOString())));

  return (
    <View
      accessibilityRole="grid"
      accessibilityLabel={formatMonthYear(month.toISOString())}
      style={{ marginTop: t.spacing.sm }}
    >
      <View style={{ flexDirection: 'row' }}>
        {ISRAEL_WEEKDAY_SHORT.map((label) => (
          <Text
            key={label}
            variant="caption"
            color="textMuted"
            style={{ flex: 1, textAlign: 'center', fontSize: weekMetrics.miniHeaderFontSize }}
          >
            {label}
          </Text>
        ))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {cells.map((day, i) => {
          if (!day) {
            return <View key={`blank-${i}`} style={{ width: `${100 / 7}%` }} />;
          }
          const key = israelDayKey(day.toISOString());
          const selected = isSameIsraelDay(day, selectedDay);
          const inWeek = weekKeys.has(key);
          return (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={String(israelDayNumber(day))}
              onPress={() => onSelect(day)}
              style={{
                width: `${100 / 7}%`,
                alignItems: 'center',
                paddingVertical: weekMetrics.miniCellPaddingV,
                borderRadius: t.radii.pill,
                backgroundColor: selected
                  ? t.colors.primary
                  : inWeek
                    ? t.colors.primaryTint
                    : 'transparent',
              }}
            >
              <Num variant="callout" color={selected ? 'onPrimary' : 'text'} style={{ fontWeight: selected ? '700' : '400' }}>
                {israelDayNumber(day)}
              </Num>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** The sidebar "היום" list (`.rows`): today's appointments by start time, or a muted empty line (AC5). */
function TodayList({ appointments, names }: { appointments: Appointment[]; names: Map<string, string> | undefined }) {
  const t = useTheme();
  if (appointments.length === 0) {
    return (
      <Text variant="body" color="textMuted" style={{ paddingVertical: t.spacing.xs }}>
        אין תורים היום
      </Text>
    );
  }
  return (
    <View>
      {appointments.map((a) => (
        <View
          key={a.id}
          style={{
            flexDirection: 'row',
            alignItems: 'flex-start',
            gap: t.spacing.sm,
            paddingVertical: t.spacing.xs,
          }}
        >
          <Num variant="body" style={{ width: weekMetrics.todayTimeWidth, fontWeight: '700' }}>
            {formatIsraelTime(a.startAt)}
          </Num>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text variant="body" numberOfLines={1} style={{ fontWeight: '600', writingDirection: 'rtl' }}>
              {names?.get(a.clientId) ?? UNKNOWN_CLIENT}
            </Text>
            <Text
              variant="caption"
              color="textMuted"
              numberOfLines={1}
              style={{ fontSize: weekMetrics.todaySubtitleFontSize, writingDirection: 'rtl' }}
            >
              {a.status === 'cancelled' ? 'בוטל' : a.description}
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
}

/**
 * The iPad week view from `Calendar.ipad.html`: a navigation sidebar (title, inert "תור חדש", month
 * prev/next, mini-month, "היום" list) beside the 7-column week grid with the now-line and the inert
 * day/week/month toggle. The same week query backs the grid and the "היום" list; creating and the
 * un-mocked toggle modes are inert (AC7).
 */
function WeekView({ selectedDay, setSelectedDay, query, names, refreshing, onRefresh }: CalendarViewProps) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { refetch } = query;
  const { openCreate } = useAppointmentEditor();
  const [monthCursor, setMonthCursor] = useState(selectedDay);

  const days = weekDays(selectedDay);
  const weekHasToday = days.some((d) => isSameIsraelDay(d, new Date()));
  const todayAppointments = query.data ? appointmentsOfDay(query.data, new Date()) : [];

  const onSelectDay = useCallback(
    (day: Date) => {
      setSelectedDay(day);
      setMonthCursor(day);
    },
    [setSelectedDay],
  );

  let grid = null;
  if (query.data === undefined) {
    grid = query.isError ? (
      <ErrorState title="לא הצלחנו לטעון את היומן" onRetry={() => void refetch()} />
    ) : (
      <LoadingState />
    );
  } else {
    grid = <WeekGrid days={days} appointments={query.data} names={names.data} weekHasToday={weekHasToday} />;
  }

  return (
    <View style={{ flex: 1, flexDirection: 'row', backgroundColor: t.colors.bg, paddingTop: insets.top }}>
      {/* `.side` — navigation sidebar. */}
      <ScrollView
        style={{
          width: 300,
          borderEndWidth: t.borderWidth.hairline,
          borderEndColor: t.colors.border,
          backgroundColor: t.colors.surface,
        }}
        contentContainerStyle={{
          paddingHorizontal: t.spacing.xl,
          paddingTop: t.spacing.sm,
          paddingBottom: insets.bottom + t.spacing.lg,
        }}
      >
        <Text variant="title1" accessibilityRole="header">
          יומן
        </Text>
        <Button
          block
          icon="plus"
          label="תור חדש"
          onPress={() => openCreate(selectedDay)}
          style={{ marginTop: t.spacing.md }}
        />

        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginTop: t.spacing.lg,
          }}
        >
          <Text variant="headline">{formatMonthYear(monthCursor.toISOString())}</Text>
          <View style={{ flexDirection: 'row' }}>
            <IconButton
              icon="chevron"
              accessibilityLabel="חודש קודם"
              onPress={() => setMonthCursor((c) => addIsraelMonths(c, -1))}
              style={{ transform: [{ scaleX: -1 }] }}
            />
            <IconButton
              icon="chevron"
              accessibilityLabel="חודש הבא"
              onPress={() => setMonthCursor((c) => addIsraelMonths(c, 1))}
            />
          </View>
        </View>

        <MiniMonth month={monthCursor} selectedDay={selectedDay} onSelect={onSelectDay} />

        <Text variant="headline" style={{ marginTop: t.spacing.lg }}>
          היום
        </Text>
        {query.data ? <TodayList appointments={todayAppointments} names={names.data} /> : null}
      </ScrollView>

      {/* `.main` — week grid with the day/week/month toggle. */}
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingHorizontal: t.spacing.lg,
          paddingTop: t.spacing.sm,
          paddingBottom: insets.bottom + t.spacing.lg,
        }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: t.spacing.sm,
          }}
        >
          <Text variant="title2" accessibilityRole="header">
            <Num variant="title2">{`${israelDayNumber(days[0])}–${israelDayNumber(days[6])}`}</Num>
            {` ב${formatMonthYear(days[0].toISOString())}`}
          </Text>
          {/* Rendered per the mockup; only "שבוע" has a design, so changing the mode is inert (AC7). */}
          <SegmentedControl
            accessibilityLabel="תצוגת יומן"
            segments={WEEK_VIEW_MODES}
            value="week"
            onChange={() => {}}
            style={{ width: 220 }}
          />
        </View>
        {grid}
      </ScrollView>
    </View>
  );
}

/**
 * The יומן tab's read-only calendar (calendar-view). iPhone shows the single-day timeline from
 * `Calendar.html`; iPad (width ≥ 768) shows the week grid + sidebar from `Calendar.ipad.html`, following
 * the repo's iPhone/iPad split (as the Clients tab does). One week-range query backs both platforms;
 * pull-to-refresh and tab-focus refetch keep it fresh (AC5). Creating appointments and the un-mocked
 * toggle modes are inert here (AC7).
 */
export function CalendarScreen({ quoteId }: { quoteId?: string }) {
  const { width } = useWindowDimensions();
  const wide = width >= WIDE_MIN_WIDTH;
  const [selectedDay, setSelectedDay] = useState(() => new Date());
  const query = useWeekAppointments(selectedDay);
  const names = useClientNames();
  const { refetch } = query;
  const refetchNames = names.refetch;

  // The first focus is the mount, which already fetches; later focuses pick up other-device changes.
  const focusedOnce = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (focusedOnce.current) void refetch();
      focusedOnce.current = true;
    }, [refetch]),
  );

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([refetch(), refetchNames()]);
    } finally {
      setRefreshing(false);
    }
  }, [refetch, refetchNames]);

  const shared: CalendarViewProps = {
    selectedDay,
    setSelectedDay,
    query,
    names,
    refreshing,
    onRefresh: () => void onRefresh(),
  };

  return (
    <AppointmentEditorProvider>
      {quoteId ? <BookFromQuoteGate quoteId={quoteId} /> : null}
      {wide ? <WeekView {...shared} /> : <DayView {...shared} />}
    </AppointmentEditorProvider>
  );
}

/**
 * The "קביעת תור" entry point (book-from-quote AC6): a `quoteId` route param (set by the client card's quote
 * row) fetches the quote, then its client, and opens the editor pre-filled once. Split in two so `useClient`
 * only runs with a real id (never fired before the quote — and its clientId — load). Renders nothing itself.
 */
function BookFromQuoteGate({ quoteId }: { quoteId: string }) {
  const quote = useQuote(quoteId);
  if (!quote.data) return null;
  return <QuoteBookingOpener quote={quote.data} />;
}

function QuoteBookingOpener({ quote }: { quote: NonNullable<ReturnType<typeof useQuote>['data']> }) {
  const { openCreate } = useAppointmentEditor();
  const client = useClient(quote.clientId);
  const opened = useRef(false);

  useEffect(() => {
    if (opened.current || !client.data) return;
    opened.current = true;
    openCreate(new Date(), { quote, client: client.data });
  }, [client.data, quote, openCreate]);

  return null;
}
