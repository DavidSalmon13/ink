-- V10: price התאמה אישית (custom_adaptation) by design-work time (calculator-quotes, PR #103).
-- Applied migrations are never edited: Flyway checksums them on startup, and an edited V3/V7 crashed the
-- production deploy. This migration carries the change V3/V7 were edited to make.

-- Design-work minutes for a custom_adaptation item (priced at Settings.design_hourly_rate_agorot); null for
-- the other sources. Price only — never affects the appointment duration.
alter table quote_item
    add column design_minutes integer check (design_minutes >= 0);

-- custom_adaptation is now priced by design_minutes × design_hourly_rate, so its flat designFee is 0.
-- original_design drops to 10000 agorot, but only if the owner hasn't changed it from the old 20000 default.
update settings
set estimate_tables = jsonb_set(
        jsonb_set(estimate_tables, '{designFee,custom_adaptation}', '0'),
        '{designFee,original_design}',
        case when estimate_tables #>> '{designFee,original_design}' = '20000'
             then '10000'::jsonb
             else estimate_tables #> '{designFee,original_design}' end),
    updated_at = now(),
    version = version + 1
where estimate_tables ? 'designFee';
