#!/usr/bin/env python3
"""Idempotent Brandkin library import.

Reads the adsboard index CSV and the richer ads.json catalogue.

  python3 scripts/import.py --dry-run
  python3 scripts/import.py --write-json data/library.json
  python3 scripts/import.py --database postgresql:///brandkin --write-json data/library.json
  python3 scripts/import.py --database "$DATABASE_URL" --media ./creatives

Media upload (optional):
  --media DIR looks up each storage key (the filename) in DIR.
  With SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (or --supabase-url / --supabase-key)
  the file is upserted to Storage bucket "ads". Otherwise it is copied to data/media
  so the local app can serve it. Secrets are read from the environment, never printed.
"""

from __future__ import annotations

import argparse
import csv
import json
import mimetypes
import os
import re
import shutil
import sys
import urllib.error
import urllib.request
from collections import Counter
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_CSV = ROOT / "data" / "sources" / "adsboard-inspirace-index.csv"
DEFAULT_JSON = ROOT / "data" / "sources" / "ads.json"
LINK_RE = re.compile(r"/ads/(linkedin|meta)-(.+)-([0-9a-f]{6,})$", re.I)

ORIGIN_ADSBOARD = "adsboard_export"
ORIGIN_LINKEDIN = "linkedin_ad_library"
TODAY = "2026-12-04"

PLATFORMS = {"linkedin": "LinkedIn", "meta": "Meta"}
IMAGE_EXT = {"jpg", "jpeg", "png", "webp"}
VIDEO_EXT = {"mp4", "webm", "mov"}


def clean(value):
    if value is None:
        return None
    if isinstance(value, str):
        text = value.strip()
        return text or None
    return value


def as_int(value):
    text = clean(value)
    if text is None:
        return None
    try:
        return int(text)
    except (TypeError, ValueError):
        return None


def parse_link(url: str):
    match = LINK_RE.search((url or "").strip())
    if match:
        return match.group(1).lower(), match.group(2)
    tail = (url or "").rstrip("/").split("/")[-1]
    parts = tail.split("-")
    if len(parts) >= 3 and parts[0].lower() in PLATFORMS:
        return parts[0].lower(), "-".join(parts[1:-1])
    if len(parts) >= 2 and parts[0].lower() in PLATFORMS:
        return parts[0].lower(), parts[1]
    return "other", None


def media_from_name(filename: str):
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    if ext in VIDEO_EXT:
        return "video", "video"
    if ext == "gif":
        return "single image", "gif"
    if ext in IMAGE_EXT:
        return "single image", "image"
    return "other", None


def blank_ad(ad_id: str) -> dict:
    return {
        "id": ad_id,
        "source": "",
        "sourceOrigin": "unknown",
        "sourceUrl": None,
        "adPlatformUrl": None,
        "linkedinAdId": None,
        "platformAdId": None,
        "sourceFile": None,
        "storageKey": None,
        "rightsNote": None,
        "trainingAllowed": False,
        "company": "",
        "platform": "other",
        "format": "other",
        "mediaType": None,
        "width": None,
        "height": None,
        "durationS": None,
        "archetypeNo": None,
        "archetypeConfidence": None,
        "secondaryArchetype": None,
        "hook": None,
        "introText": None,
        "cta": None,
        "ocrText": None,
        "visualDescription": None,
        "visualElements": None,
        "industry": None,
        "notes": None,
        "hookType": None,
        "hookType2": None,
        "offerType": None,
        "funnelStage": None,
        "layout": None,
        "backgroundStyle": None,
        "typographyStyle": None,
        "textDensity": None,
        "ctaType": None,
        "industryCode": None,
        "advertiserStage": None,
        "videoStyle": None,
        "aspectRatio": None,
        "personaTags": [],
        "proofTags": [],
        "visualTags": [],
        "colorTags": [],
        "toneTags": [],
        "qualityFlags": [],
        "paletteHex": [],
        "firstSeen": None,
        "lastSeen": None,
        "runDays": None,
        "verifiedVisually": False,
        "qualityScore": None,
        "reviewStatus": "untagged",
        "taggedBy": None,
        "variantOf": None,
        "dateAdded": TODAY,
        "mediaAvailable": False,
    }


def from_csv(row: dict) -> dict:
    number = int(row["number"])
    filename = row["filename"].strip()
    platform_raw, platform_ad_id = parse_link(row["adsboard_link"])
    fmt, media = media_from_name(filename)
    platform = PLATFORMS.get(platform_raw, "other")
    ad = blank_ad(f"ab-{number:04d}")
    ad.update(
        {
            "source": "adsboard export",
            "sourceOrigin": ORIGIN_ADSBOARD,
            "sourceUrl": row["adsboard_link"].strip(),
            "platformAdId": platform_ad_id,
            "linkedinAdId": platform_ad_id if platform == "LinkedIn" else None,
            "sourceFile": filename,
            "storageKey": filename,
            "rightsNote": "Reference creative. Rights stay with the advertiser. Indexed from a private adsboard export; the file itself is uploaded separately to the ads bucket.",
            "trainingAllowed": False,
            "company": row["brand"].strip(),
            "platform": platform,
            "format": fmt,
            "mediaType": media,
            "reviewStatus": "untagged",
            "verifiedVisually": False,
            "dateAdded": TODAY,
        }
    )
    return ad


def linkedin_storage_key(raw: dict) -> str | None:
    """Map a LinkedIn Ad Library record to the object key in bucket ads.

    Prefer an explicit sidecar map (data/sources/linkedin-media-map.json), then
    thumbnail_path (archive/li-<id>.jpg -> linkedin/li-<id>.jpg).
    """
    ad_id = clean(raw.get("id"))
    map_path = ROOT / "data" / "sources" / "linkedin-media-map.json"
    if not hasattr(linkedin_storage_key, "_map"):
        payload = {}
        if map_path.is_file():
            payload = json.loads(map_path.read_text(encoding="utf-8"))
        mapped = payload.get("mapped") if isinstance(payload, dict) else None
        linkedin_storage_key._map = mapped if isinstance(mapped, dict) else {}
    if ad_id and ad_id in linkedin_storage_key._map:
        return linkedin_storage_key._map[ad_id]
    thumb = clean(raw.get("thumbnail_path"))
    if thumb:
        name = Path(thumb).name
        if name.lower().startswith("li-"):
            return f"linkedin/{name}"
    return None


def from_library_json(raw: dict) -> dict:
    ad = blank_ad(str(raw["id"]))
    secondary = as_int(raw.get("secondary_archetype"))
    fmt = clean(raw.get("format")) or "other"
    media = {
        "single image": "image",
        "carousel": "image",
        "video": "video",
        "document": "document",
        "text": "text",
    }.get(fmt)
    ad.update(
        {
            "source": clean(raw.get("source")) or "linkedin ad library",
            "sourceOrigin": ORIGIN_LINKEDIN,
            "sourceUrl": clean(raw.get("source_url")),
            "adPlatformUrl": clean(raw.get("ad_platform_url")),
            "linkedinAdId": clean(raw.get("linkedin_ad_id")),
            "platformAdId": clean(raw.get("linkedin_ad_id")),
            "sourceFile": clean(raw.get("thumbnail_path")),
            "storageKey": linkedin_storage_key(raw),
            "mediaAvailable": bool(linkedin_storage_key(raw)),
            "rightsNote": "LinkedIn Ad Library reference. Rights stay with the advertiser.",
            "trainingAllowed": False,
            "company": clean(raw.get("company")) or "Unknown",
            "platform": clean(raw.get("platform")) or "LinkedIn",
            "format": fmt,
            "mediaType": media,
            "archetypeNo": as_int(raw.get("archetype_no")),
            "archetypeConfidence": clean(raw.get("archetype_confidence")),
            "secondaryArchetype": secondary,
            "hook": clean(raw.get("hook")),
            "introText": clean(raw.get("intro_text")),
            "cta": clean(raw.get("cta")),
            "visualElements": clean(raw.get("visual_elements")),
            "industry": clean(raw.get("industry")),
            "notes": clean(raw.get("notes")),
            "verifiedVisually": bool(raw.get("verified_visually")),
            "reviewStatus": "needs_review",
            "taggedBy": "human",
            "dateAdded": clean(raw.get("date_added")) or TODAY,
        }
    )
    return ad


def load_records(csv_path: Path, json_path: Path):
    csv_ads = []
    unparsed = []
    with csv_path.open(newline="", encoding="utf-8") as handle:
        for row in csv.DictReader(handle):
            ad = from_csv(row)
            if not ad["platformAdId"]:
                unparsed.append(row["adsboard_link"])
            csv_ads.append(ad)

    library = [from_library_json(raw) for raw in json.loads(json_path.read_text(encoding="utf-8"))]
    by_linkedin = {
        ad["platformAdId"]: ad
        for ad in csv_ads
        if ad["platform"] == "LinkedIn" and ad["platformAdId"]
    }
    merged = 0
    for ad in library:
        match = by_linkedin.get(ad["linkedinAdId"] or "")
        if not match:
            continue
        ad["storageKey"] = match["storageKey"]
        ad["sourceFile"] = match["sourceFile"]
        ad["mediaType"] = match["mediaType"] or ad["mediaType"]
        if not ad["sourceUrl"]:
            ad["sourceUrl"] = match["sourceUrl"]
        csv_ads = [row for row in csv_ads if row["id"] != match["id"]]
        merged += 1

    ads = csv_ads + library
    ads.sort(key=lambda item: item["id"])
    return ads, unparsed, merged


def summarize(ads, unparsed, merged):
    platforms = Counter(ad["platform"] for ad in ads)
    origins = Counter(ad["sourceOrigin"] for ad in ads)
    media = Counter(ad["mediaType"] or "unknown" for ad in ads)
    reviews = Counter(ad["reviewStatus"] for ad in ads)
    print(f"records: {len(ads)}")
    print(f"merged with ads.json by LinkedIn id: {merged}")
    print(f"platforms: {dict(platforms)}")
    print(f"source_origin: {dict(origins)}")
    print(f"media: {dict(media)}")
    print(f"review_status: {dict(reviews)}")
    print(f"training_allowed true: {sum(1 for ad in ads if ad['trainingAllowed'])}")
    print(f"with archetype: {sum(1 for ad in ads if ad['archetypeNo'])}")
    print(f"unparsed links: {len(unparsed)}")
    for link in unparsed[:5]:
        print(f"  {link}")
    print("sample:")
    for ad in ads[:3]:
        print(f"  {ad['id']} {ad['company']} {ad['platform']} {ad['format']} {ad['storageKey']} {ad['platformAdId']}")


def write_json(path: Path, ads):
    path.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "generatedAt": date.today().isoformat(),
        "note": "Generated by scripts/import.py. Facet tags are empty except fields present in ads.json.",
        "ads": ads,
    }
    path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"wrote {path} ({path.stat().st_size} bytes)")


SNAKE = {
    "sourceOrigin": "source_origin",
    "sourceUrl": "source_url",
    "adPlatformUrl": "ad_platform_url",
    "linkedinAdId": "linkedin_ad_id",
    "platformAdId": "platform_ad_id",
    "sourceFile": "source_file",
    "storageKey": "storage_key",
    "rightsNote": "rights_note",
    "trainingAllowed": "training_allowed",
    "mediaType": "media_type",
    "durationS": "duration_s",
    "archetypeNo": "archetype_no",
    "archetypeConfidence": "archetype_confidence",
    "secondaryArchetype": "secondary_archetype",
    "introText": "intro_text",
    "ocrText": "ocr_text",
    "visualDescription": "visual_description",
    "visualElements": "visual_elements",
    "hookType": "hook_type",
    "hookType2": "hook_type_2",
    "offerType": "offer_type",
    "funnelStage": "funnel_stage",
    "backgroundStyle": "background_style",
    "typographyStyle": "typography_style",
    "textDensity": "text_density",
    "ctaType": "cta_type",
    "industryCode": "industry_code",
    "advertiserStage": "advertiser_stage",
    "videoStyle": "video_style",
    "aspectRatio": "aspect_ratio",
    "personaTags": "persona_tags",
    "proofTags": "proof_tags",
    "visualTags": "visual_tags",
    "colorTags": "color_tags",
    "toneTags": "tone_tags",
    "qualityFlags": "quality_flags",
    "paletteHex": "palette_hex",
    "firstSeen": "first_seen",
    "lastSeen": "last_seen",
    "verifiedVisually": "verified_visually",
    "qualityScore": "quality_score",
    "reviewStatus": "review_status",
    "taggedBy": "tagged_by",
    "variantOf": "variant_of",
    "dateAdded": "date_added",
    "mediaAvailable": "media_available",
}

DIRECT = [
    "id", "source", "company", "platform", "format", "hook", "cta", "industry", "notes",
    "layout", "width", "height",
]


def upsert_database(dsn: str, ads):
    import psycopg

    columns = DIRECT + list(SNAKE.values())
    camel_for = {snake: camel for camel, snake in SNAKE.items()}
    for name in DIRECT:
        camel_for[name] = name

    array_cols = {
        "persona_tags", "proof_tags", "visual_tags", "color_tags", "tone_tags",
        "quality_flags", "palette_hex",
    }
    keep_if_empty = array_cols | {
        "hook_type", "hook_type_2", "offer_type", "funnel_stage", "layout", "background_style",
        "typography_style", "text_density", "cta_type", "industry_code", "advertiser_stage",
        "video_style", "aspect_ratio", "hook", "intro_text", "cta", "ocr_text",
        "visual_description", "visual_elements", "industry", "notes", "archetype_no",
        "archetype_confidence", "secondary_archetype", "quality_score", "width", "height",
        "duration_s", "first_seen", "last_seen", "variant_of", "tagged_by",
    }

    with psycopg.connect(dsn) as conn:
        with conn.cursor() as cur:
            names = sorted({ad["company"] for ad in ads})
            cur.executemany(
                """
                insert into advertisers (name) values (%s)
                on conflict (name) do nothing
                """,
                [(name,) for name in names],
            )
            cur.execute("select id, name from advertisers")
            advertiser_ids = {name: ad_id for ad_id, name in cur.fetchall()}

            assignments = []
            for column in columns:
                if column == "id":
                    continue
                if column in keep_if_empty:
                    if column in array_cols:
                        assignments.append(
                            f"{column} = case when cardinality(excluded.{column}) = 0 then ads.{column} else excluded.{column} end"
                        )
                    else:
                        assignments.append(f"{column} = coalesce(excluded.{column}, ads.{column})")
                elif column == "review_status":
                    assignments.append(
                        """review_status = case
                          when ads.review_status in ('reviewed', 'needs_review', 'auto_tagged')
                               and excluded.review_status = 'untagged'
                          then ads.review_status
                          else excluded.review_status
                        end"""
                    )
                elif column == "training_allowed":
                    assignments.append("training_allowed = ads.training_allowed or excluded.training_allowed")
                elif column == "media_available":
                    assignments.append("media_available = ads.media_available or excluded.media_available")
                else:
                    assignments.append(f"{column} = excluded.{column}")
            assignments.append("advertiser_id = excluded.advertiser_id")

            sql = f"""
                insert into ads ({", ".join(columns)}, advertiser_id)
                values ({", ".join(["%s"] * (len(columns) + 1))})
                on conflict (id) do update set
                  {", ".join(assignments)}
            """
            rows = []
            for ad in ads:
                values = [ad[camel_for[column]] for column in columns]
                values.append(advertiser_ids[ad["company"]])
                rows.append(tuple(values))
            cur.executemany(sql, rows)
        conn.commit()
    print(f"upserted {len(ads)} ads into {dsn.split('@')[-1]}")


def upload_media(ads, media_dir: Path, supabase_url: str | None, service_key: str | None, dry_run: bool):
    found = 0
    missing = 0
    uploaded = 0
    local_dir = ROOT / "data" / "media"
    if not dry_run and not supabase_url:
        local_dir.mkdir(parents=True, exist_ok=True)
    for ad in ads:
        key = ad.get("storageKey")
        if not key:
            continue
        path = media_dir / key
        if not path.is_file():
            missing += 1
            continue
        found += 1
        if dry_run:
            continue
        if supabase_url and service_key:
            content_type = mimetypes.guess_type(key)[0] or "application/octet-stream"
            url = supabase_url.rstrip("/") + "/storage/v1/object/ads/" + urllib.request.quote(key)
            data = path.read_bytes()
            request = urllib.request.Request(
                url,
                data=data,
                method="POST",
                headers={
                    "Authorization": f"Bearer {service_key}",
                    "Content-Type": content_type,
                    "x-upsert": "true",
                },
            )
            try:
                with urllib.request.urlopen(request) as response:
                    response.read()
            except urllib.error.HTTPError as error:
                detail = error.read().decode("utf-8", "replace")[:300]
                raise SystemExit(f"storage upload failed for {key}: {error.code} {detail}") from error
            uploaded += 1
        else:
            target = local_dir / key
            if not target.exists() or target.stat().st_size != path.stat().st_size:
                shutil.copy2(path, target)
            uploaded += 1
        ad["mediaAvailable"] = True
    print(f"media found: {found}, missing: {missing}, uploaded: {uploaded}")


def main():
    parser = argparse.ArgumentParser(description="Import Brandkin ad records")
    parser.add_argument("--csv", type=Path, default=DEFAULT_CSV)
    parser.add_argument("--ads-json", type=Path, default=DEFAULT_JSON)
    parser.add_argument("--dry-run", action="store_true", help="Print the plan and write nothing")
    parser.add_argument("--write-json", type=Path, help="Write the app seed, e.g. data/library.json")
    parser.add_argument("--database", help="Postgres connection string. Defaults to DATABASE_URL when set and --database is passed as empty.")
    parser.add_argument("--media", type=Path, help="Local folder of creative files named like the CSV filename")
    parser.add_argument("--supabase-url", default=os.environ.get("SUPABASE_URL") or os.environ.get("NEXT_PUBLIC_SUPABASE_URL"))
    parser.add_argument("--supabase-key", default=os.environ.get("SUPABASE_SERVICE_ROLE_KEY"))
    args = parser.parse_args()

    if not args.csv.is_file():
        raise SystemExit(f"CSV not found: {args.csv}")
    if not args.ads_json.is_file():
        raise SystemExit(f"ads.json not found: {args.ads_json}")

    ads, unparsed, merged = load_records(args.csv, args.ads_json)
    summarize(ads, unparsed, merged)

    database = args.database
    if database == "":
        database = os.environ.get("DATABASE_URL")

    if args.dry_run and not args.write_json and not database and not args.media:
        print("dry-run: no files written")
        return

    if args.media:
        upload_media(
            ads,
            args.media,
            args.supabase_url,
            args.supabase_key,
            dry_run=args.dry_run and not args.write_json,
        )

    if args.dry_run and not args.write_json and not database:
        print("dry-run: no files written")
        return

    if args.write_json and not args.dry_run:
        write_json(args.write_json, ads)
    elif args.write_json and args.dry_run:
        print(f"dry-run: would write {len(ads)} ads to {args.write_json}")

    if database and not args.dry_run:
        upsert_database(database, ads)
    elif database and args.dry_run:
        print("dry-run: would upsert into the database")


if __name__ == "__main__":
    try:
        main()
    except BrokenPipeError:
        sys.exit(0)
