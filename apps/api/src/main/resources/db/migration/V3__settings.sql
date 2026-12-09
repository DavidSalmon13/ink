-- V3: the studio's single Settings row (api-conventions), seeded with the data-model.md defaults.
-- Money is integer agorot (≥ 0). estimate_tables and calibration_points are editable JSON.

create table settings (
    id                         uuid        primary key default gen_random_uuid(),
    -- Exactly one row: the unique index on a constant-true column rejects a second insert.
    singleton                  boolean     not null default true check (singleton),
    minimum_price_agorot       integer     not null check (minimum_price_agorot >= 0),
    minimum_minutes            integer     not null check (minimum_minutes >= 0),
    hourly_rate_agorot         integer     not null check (hourly_rate_agorot >= 0),
    design_hourly_rate_agorot  integer     not null check (design_hourly_rate_agorot >= 0),
    needle_opening_cost_agorot integer     not null check (needle_opening_cost_agorot >= 0),
    extra_needle_cost_agorot   integer     not null check (extra_needle_cost_agorot >= 0),
    estimate_tables            jsonb       not null,
    calibration_points         jsonb       not null,
    auto_lock_seconds          integer     not null check (auto_lock_seconds >= 0),
    timezone                   text        not null,
    created_at                 timestamptz not null default now(),
    updated_at                 timestamptz not null default now(),
    deleted_at                 timestamptz,
    version                    bigint      not null default 0
);

create unique index settings_singleton on settings (singleton);

insert into settings (
    minimum_price_agorot, minimum_minutes, hourly_rate_agorot, design_hourly_rate_agorot,
    needle_opening_cost_agorot, extra_needle_cost_agorot, estimate_tables, calibration_points,
    auto_lock_seconds, timezone
) values (
    35000, 30, 33000, 20000,
    7000, 5000,
    -- Additive time estimate: minutes = roundUpTo5(max(15, sizeBase + detailAdd + shadingAdd + placementAdd)).
    -- Size, detail, shading and placement each ADD minutes; design affects price only, never time.
    -- designFee is a flat per-source fee in agorot (ready_sketch 0, original_design 10000); custom_adaptation
    -- is priced by the item's design-work minutes at design_hourly_rate_agorot instead, so its designFee is 0.
    '{
       "sizeBaseMinutes": {"XS": 40, "S": 55, "M": 75, "L": 110, "XL": 160},
       "detail":          {"minimal": 0, "medium": 20, "detailed": 45, "complex": 75},
       "shading":         {"none": 0, "light": 15, "full": 40},
       "placement":       {"easy": 0, "medium": 15, "hard": 30},
       "designFee":       {"ready_sketch": 0, "custom_adaptation": 0, "original_design": 10000}
     }',
    '[
       {"label": "arm", "minutes": 180},
       {"label": "back", "minutes": 180},
       {"label": "cherry", "minutes": 80},
       {"label": "figure with book", "minutes": 120},
       {"label": "rose", "minutes": 60},
       {"label": "deer", "minutes": 120}
     ]',
    0, 'Asia/Jerusalem'
);
