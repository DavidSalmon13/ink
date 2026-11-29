-- V9: appointments (appointment-api). One booked visit for a client, optionally linked to a saved quote
-- (a walk-in has none). A synced entity (device uuid, soft delete, optimistic version) written through
-- VersionedWrites. "Passed" is computed — status = 'scheduled' and start_at + duration < now — and never
-- stored. Money is integer agorot. quote_id is a nullable FK to quote; there is no tattoo table or FK here:
-- the appointment-driven Tattoo rows are the completed-tattoos epic's concern.

create table appointment (
    id                  uuid        primary key,
    client_id           uuid        not null references client (id),
    quote_id            uuid        references quote (id),
    start_at            timestamptz not null,
    duration_minutes    integer     not null check (duration_minutes > 0),
    agreed_price_agorot bigint      not null check (agreed_price_agorot >= 0),
    description         text        not null check (char_length(description) <= 200),
    status              text        not null default 'scheduled'
                            check (status in ('scheduled', 'cancelled')),
    notes               text        check (char_length(notes) <= 2000),
    created_at          timestamptz not null default now(),
    updated_at          timestamptz not null default now(),
    deleted_at          timestamptz,
    version             bigint      not null default 0
);

create index appointment_client on appointment (client_id);
create index appointment_start_at on appointment (start_at);
