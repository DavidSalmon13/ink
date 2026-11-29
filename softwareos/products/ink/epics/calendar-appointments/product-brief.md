# Calendar & Appointments — Product Brief

> Epic: epic.md · Product: ../../mission.md

## Goals

Aya needs one place to see what's booked and to schedule, reschedule and cancel appointments. Today a
saved quote is a dead end — there's no way to turn it into a booking. This epic connects the quote she
already builds to a dated appointment, and makes that appointment the single source of truth that later
feeds completed tattoos, the work gallery and the monthly income number. Because income is defined as
"הכנסות לפי תורים שהסתיימו" (income from appointments that have passed), getting appointment dates,
prices and cancellations right is what makes every money figure in the app correct.

## User Stories

- As Aya, I can see my upcoming and past appointments in a calendar/agenda view, so I know what my
  schedule looks like at a glance.
- As Aya, I can create a new appointment from a center-screen modal — pick the client, set the date and
  time, duration, agreed price and a description — so a booking takes a few taps.
- As Aya, I can book an appointment directly from a saved quote, with the description, price and
  duration pre-filled from the quote and still editable, so I don't re-type what I already priced.
- As Aya, I can book one large piece as several appointments (sessions) from the same quote, so
  multi-session work is scheduled naturally.
- As Aya, I can edit an appointment to postpone it to a new date/time, so rescheduling is one action.
- As Aya, I can cancel an appointment, and the records linked to it (the auto-created tattoo, the
  client card, the month's income) update so nothing stale is left behind.
- As Aya, I never see a cancelled or still-upcoming appointment counted as income or shown as a done
  tattoo — only appointments that have actually passed count.

## Success Criteria

- An appointment can be created, edited (including moved to a new date), and cancelled, and the change
  is reflected everywhere it's linked (client card, the auto-created tattoo, the computed income).
- Booking from a saved quote pre-fills description, price and duration from the quote; the values remain
  editable and saving does not alter the original quote.
- One quote can be booked as several appointments.
- "Completed / passed" is computed in Asia/Jerusalem — an appointment flips to passed exactly at
  `startAt + duration`, with no stored "completed" flag that could go stale.
- Cancelled appointments are excluded from income and never surface a done tattoo.
- The calendar view, new/edit modal and quote entry point match their cited `design/pages/*.html`.

## Out of Scope

- The completed-tattoos records surface, one-photo-per-tattoo upload and the work gallery — this epic
  writes the Tattoo rows automatically, but viewing/managing them is the next epic.
- The monthly income chart, expenses and PDF report (the My Data epic).
- Reminders, notifications, or any WhatsApp/calendar-sync integration (not in the MVP).
- Recurring appointments and availability/working-hours management.
