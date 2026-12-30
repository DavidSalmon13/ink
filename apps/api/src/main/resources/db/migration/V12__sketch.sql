-- V12: sketches (sketch-api, sketch-library epic). One flash sketch: a title, one optional image, free-text
-- tags/notes, and a status. A synced entity (device uuid, soft delete, optimistic version) written through
-- VersionedWrites. The stored status is only 'available' or 'reserved'; 'done' is never stored — a sketch is
-- done, computed on read, when a live completed tattoo references it (tattoo.sketch_id), reusing the tattoo
-- "completed" rule. A reserved sketch must name the client it is held for (and only a reserved one may).
-- The image upload/attach/replace flow is the sketch-photo slice; only the nullable column lives here.

create table sketch (
    id                      uuid        primary key,
    title                   text        not null check (char_length(title) <= 120),
    image_attachment_id     uuid        references attachment (id),
    status                  text        not null default 'available' check (status in ('available', 'reserved')),
    reserved_for_client_id  uuid        references client (id),
    tags                    text,
    notes                   text,
    created_at              timestamptz not null default now(),
    updated_at              timestamptz not null default now(),
    deleted_at              timestamptz,
    version                 bigint      not null default 0,
    constraint sketch_reserved_has_client check (
        (status = 'reserved' and reserved_for_client_id is not null)
        or (status <> 'reserved' and reserved_for_client_id is null)
    )
);

create index sketch_status on sketch (status);
create index sketch_reserved_for_client on sketch (reserved_for_client_id);

-- Close the references the earlier epics deferred "until the Sketch epic adds the table": give
-- tattoo.sketch_id and quote_item.sketch_id real foreign keys. The sketch table is new (empty), so any
-- pre-existing non-null sketch_id is necessarily an orphan — null it out first so the constraint validates.
-- on delete set null is defensive only: sketches soft-delete and are never hard-deleted.
update tattoo set sketch_id = null
    where sketch_id is not null and sketch_id not in (select id from sketch);
alter table tattoo add constraint tattoo_sketch_fk
    foreign key (sketch_id) references sketch (id) on delete set null;

update quote_item set sketch_id = null
    where sketch_id is not null and sketch_id not in (select id from sketch);
alter table quote_item add constraint quote_item_sketch_fk
    foreign key (sketch_id) references sketch (id) on delete set null;
