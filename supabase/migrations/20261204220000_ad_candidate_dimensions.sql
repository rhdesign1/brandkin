-- Pixel size of the candidate creative, so the inbox can reserve the real
-- aspect ratio and flag panoramas without waiting for the image to decode.
alter table public.ad_candidates add column if not exists width integer;
alter table public.ad_candidates add column if not exists height integer;
