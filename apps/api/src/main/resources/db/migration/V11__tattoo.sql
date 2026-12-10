-- V11: tattoos (tattoo-api, completed-tattoos epic). One completed or planned tattoo for a client. A synced
-- entity (device uuid, soft delete, optimistic version) written through VersionedWrites. A tattoo is either
-- appointment-linked (auto-created per quote item, or one for a no-quote booking) or manual (hand-entered with
-- its own completed_at) — never both. "Done" is computed, never stored: an appointment-linked tattoo is done
-- when its appointment is scheduled and has passed; a manual tattoo is done when completed_at is set.
-- quote_item_id and sketch_id are nullable with no FK (mutable/absent children, matched logically) — the
-- quote_item.sketch_id precedent. Photos are the tattoo-photo slice; only the nullable column lives here.

create table tattoo (
    id                   uuid        primary key,
    client_id            uuid        not null references client (id),
    appointment_id       uuid        references appointment (id),
    quote_item_id        uuid,
    sketch_id            uuid,
    description          text        not null check (char_length(description) <= 200),
    body_placement       text,
    actual_minutes       integer     check (actual_minutes > 0),
    photo_attachment_id  uuid        references attachment (id),
    completed_at         timestamptz,
    created_at           timestamptz not null default now(),
    updated_at           timestamptz not null default now(),
    deleted_at           timestamptz,
    version              bigint      not null default 0,
    constraint tattoo_linked_or_manual
        check (appointment_id is not null or completed_at is not null),
    constraint tattoo_not_both
        check (not (appointment_id is not null and completed_at is not null))
);

create index tattoo_client on tattoo (client_id);
create index tattoo_appointment on tattoo (appointment_id);
