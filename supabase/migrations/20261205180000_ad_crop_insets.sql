-- Pixels of a uniform solid border baked into the creative. The detail card
-- trims these so the file's own padding is not shown as a frame.

alter table public.ads
  add column if not exists crop_top integer not null default 0,
  add column if not exists crop_right integer not null default 0,
  add column if not exists crop_bottom integer not null default 0,
  add column if not exists crop_left integer not null default 0;

alter table public.ad_candidates
  add column if not exists crop_top integer not null default 0,
  add column if not exists crop_right integer not null default 0,
  add column if not exists crop_bottom integer not null default 0,
  add column if not exists crop_left integer not null default 0;

alter table public.ads
  drop constraint if exists ads_crop_nonnegative,
  add constraint ads_crop_nonnegative check (
    crop_top >= 0 and crop_right >= 0 and crop_bottom >= 0 and crop_left >= 0
  );

alter table public.ad_candidates
  drop constraint if exists ad_candidates_crop_nonnegative,
  add constraint ad_candidates_crop_nonnegative check (
    crop_top >= 0 and crop_right >= 0 and crop_bottom >= 0 and crop_left >= 0
  );
