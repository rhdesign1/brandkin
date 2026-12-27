import assert from "node:assert/strict";
import { isoDate, linkedinSlug, mapFormat, normalizeItem, searchTerm } from "./apify";
import { confirmedCompetitors } from "./import";
import { fromCompany } from "./match";
import { metaLibraryUrl, normalizeMetaItem } from "./meta";
import { ownHandles } from "./own";
import { mainPageId, runDaysOf, shouldSync } from "./store";
import { cleanDescription, fallbackStructure, readStructure } from "./structure";
import { competitorLimit } from "./types";

// Formats as LinkedIn names them.
assert.equal(mapFormat("Single Image Ad"), "single_image");
assert.equal(mapFormat("Video Ad"), "video");
assert.equal(mapFormat("Carousel Ad"), "carousel");
assert.equal(mapFormat("Document Ad"), "document");
assert.equal(mapFormat("Message Ad"), "text");
assert.equal(mapFormat("Job Ad"), "other");

assert.equal(isoDate("Apr 23, 2026"), "2026-04-23");
assert.equal(isoDate("Sep 3, 2026"), "2026-09-03");
assert.equal(isoDate("2026-01-05T00:00:00Z"), "2026-01-05");
assert.equal(isoDate(""), null);
assert.equal(isoDate("soon"), null);

assert.equal(linkedinSlug("https://www.linkedin.com/company/Front-App/"), "front-app");
assert.equal(linkedinSlug("frontapp"), "frontapp");
assert.equal(linkedinSlug("front.com"), null);
assert.equal(searchTerm({ name: "Front", linkedinSlug: "frontapp", domain: null }), "frontapp");
assert.equal(searchTerm({ name: "Front", linkedinSlug: null, domain: "front.com" }), "Front");

const item = normalizeItem({
  ad_id: "1279725554",
  detail_url: "https://www.linkedin.com/ad-library/detail/1279725554",
  advertiser: "Example Corp",
  format: "Single Image Ad",
  headline: "Grow your pipeline",
  body_preview: "Short copy",
  body: "Full copy",
  image_urls: ["https://media.licdn.com/a.jpg"],
  video_urls: [],
  ran_from: "Apr 23, 2026",
  ran_to: "Apr 30, 2026",
  days_running: 8,
  is_active: false,
  impressions_display: "30k-50k",
  impressions_by_country: [{ country: "France", share: "100%" }, { nope: 1 }],
  targeting_segments: ["Targeting includes English"],
  has_details: true,
});
assert.ok(item);
assert.equal(item.platformAdId, "1279725554");
assert.equal(item.format, "single_image");
assert.equal(item.mediaType, "image");
assert.equal(item.introText, "Full copy");
assert.equal(item.firstSeen, "2026-04-23");
assert.equal(item.runDays, 8);
assert.deepEqual(item.impressionsByCountry, [{ country: "France", share: "100%" }]);
assert.equal(normalizeItem({ advertiser: "No id" }), null);
assert.equal(normalizeItem({ detail_url: "https://www.linkedin.com/ad-library/detail/42" })?.platformAdId, "42");
assert.equal(normalizeItem({ ad_id: "7", format: "Carousel Ad", carousel_images: [{ image_url: "https://x/c.jpg" }] })?.mediaType, "carousel");

// Run length: the provider's figure first, then the dates, both ends counted.
assert.equal(runDaysOf({ runDays: 3, firstSeen: null, lastSeen: null }), 3);
assert.equal(runDaysOf({ runDays: null, firstSeen: "2026-04-01", lastSeen: "2026-04-10" }), 10);
assert.equal(runDaysOf({ runDays: null, firstSeen: "2026-04-01", lastSeen: null }, new Date("2026-04-01T12:00:00Z")), 1);
assert.equal(runDaysOf({ runDays: null, firstSeen: null, lastSeen: null }), null);

const now = Date.parse("2026-12-20T12:00:00Z");
assert.equal(shouldSync({ last_synced_at: null, sync_status: "idle" }, false, now), true);
assert.equal(shouldSync({ last_synced_at: null, sync_status: "syncing" }, true, now), false);
assert.equal(shouldSync({ last_synced_at: "2026-12-19T00:00:00Z", sync_status: "ok" }, false, now), false);
assert.equal(shouldSync({ last_synced_at: "2026-12-19T00:00:00Z", sync_status: "ok" }, true, now), true);
assert.equal(shouldSync({ last_synced_at: "2026-12-20T00:00:00Z", sync_status: "ok" }, true, now), false);
assert.equal(shouldSync({ last_synced_at: "2026-12-10T00:00:00Z", sync_status: "ok" }, false, now), true);

// Remix structure: codes from the taxonomy only, and no wording, numbers or brand in the description.
const ad = { company: "Acme", headline: "Close books three days faster", introText: "Finance teams use Acme to close the books faster every month" };
const read = readStructure({ archetypeNo: 3, hookType: "stat_number", layout: "not_a_layout", visualDescription: "Large headline over a muted product screenshot." }, ad);
assert.equal(read.archetypeNo, 3);
assert.equal(read.hookType, "stat_number");
assert.equal(read.layout, null);
assert.equal(read.visualDescription, "Large headline over a muted product screenshot.");
assert.equal(readStructure({ archetypeNo: 99 }, ad).archetypeNo, null);
assert.equal(cleanDescription("Acme logo on a dark field", ad), null);
assert.equal(cleanDescription("Shows 3 charts", ad), null);
assert.equal(cleanDescription("A photo, then close the books faster every month", ad), null);
assert.equal(fallbackStructure({ format: "document", headline: "Why do teams churn?", introText: null }).hookType, "question");

assert.equal(competitorLimit("trial"), 3);
assert.equal(competitorLimit("pro"), 10);
assert.equal(competitorLimit("admin"), 12);

// Onboarding hands the radar only the competitors the person kept, closest first.
assert.deepEqual(
  confirmedCompetitors({
    business: {
      competitors: [
        { name: " Gong ", domain: "Gong.io", reason: "", state: "confirmed", origin: "suggested", libraryAds: 0 },
        { name: "Clari", domain: "clari.com", reason: "", state: "rejected", origin: "suggested", libraryAds: 0 },
        { name: "Outreach", domain: "", reason: "", state: "confirmed", origin: "added", libraryAds: 0 },
      ],
    },
  } as unknown as Parameters<typeof confirmedCompetitors>[0]),
  [{ name: "Gong", domain: "gong.io" }, { name: "Outreach", domain: null }],
);
assert.deepEqual(confirmedCompetitors(null), []);


// Keyword runs keep the company's own ads: its name, a short form of it, or a link to its domain.
const adBy = (advertiserName: string, introText: string | null = null) => ({ advertiserName, advertiserUrl: null, payerName: null, introText, headline: null });
assert.equal(fromCompany(adBy("Cue"), { name: "Cuedesk", domain: "cuedesk.com" }), true);
assert.equal(fromCompany(adBy("HubSpot"), { name: "Hubspot", domain: null }), true);
assert.equal(fromCompany(adBy("Acme Agency", "We help teams on cuedesk.com"), { name: "Cuedesk", domain: "cuedesk.com" }), true);
assert.equal(fromCompany(adBy("Zendesk"), { name: "Cuedesk", domain: "cuedesk.com" }), false);
assert.equal(fromCompany(adBy("Cu"), { name: "Cuedesk", domain: null }), false);

// Meta: a name search first, the company's page once known.
assert.match(metaLibraryUrl({ name: "Intercom", metaPageId: null }), /q=Intercom&search_type=keyword_exact_phrase/);
assert.match(metaLibraryUrl({ name: "Intercom", metaPageId: "123" }), /search_type=page&view_all_page_id=123/);

const metaImage = normalizeMetaItem({
  ad_archive_id: "998877",
  page_id: "4455",
  page_name: "Intercom",
  is_active: true,
  start_date: 1765152000,
  impressions_with_index: { impressions_text: "1K-5K" },
  snapshot: {
    display_format: "IMAGE",
    body: { text: "Resolve tickets <br/>faster" },
    title: "Meet Fin",
    cta_text: "Learn more",
    link_url: "https://www.intercom.com/fin",
    images: [{ original_image_url: "https://scontent.example/fin.jpg" }],
  },
});
assert.ok(metaImage);
assert.equal(metaImage.platform, "meta");
assert.equal(metaImage.format, "single_image");
assert.equal(metaImage.mediaType, "image");
assert.equal(metaImage.introText, "Resolve tickets \nfaster");
assert.equal(metaImage.headline, "Meet Fin");
assert.equal(metaImage.firstSeen, "2025-12-08");
assert.equal(metaImage.lastSeen, null);
assert.equal(metaImage.advertiserId, "4455");
assert.equal(metaImage.impressions, "1K-5K");
assert.equal(metaImage.adLibraryUrl, "https://www.facebook.com/ads/library/?id=998877");

const metaVideo = normalizeMetaItem({ ad_archive_id: 5, page_name: "Intercom", is_active: false, end_date: 1765238400, snapshot: { display_format: "VIDEO", videos: [{ video_hd_url: "https://video.example/a.mp4", video_preview_image_url: "https://img.example/a.jpg" }] } });
assert.equal(metaVideo?.format, "video");
assert.equal(metaVideo?.imageUrl, "https://img.example/a.jpg");
assert.equal(metaVideo?.lastSeen, "2025-12-09");
const metaCarousel = normalizeMetaItem({ ad_archive_id: "6", snapshot: { display_format: "DCO", body: { text: "{{product.brand}}" }, cards: [{ original_image_url: "https://img.example/1.jpg", title: "One" }, { original_image_url: "https://img.example/2.jpg" }] } });
assert.equal(metaCarousel?.format, "carousel");
assert.equal(metaCarousel?.introText, null);
assert.equal(metaCarousel?.headline, "One");
assert.equal(normalizeMetaItem({ error: "blocked" }), null);
assert.equal(mainPageId([{ advertiserId: "1" }, { advertiserId: "2" }, { advertiserId: "2" }, { advertiserId: null }]), "2");

console.log("radar ok");

// The brand's own pages, as its links under Brand > Ads give them: the LinkedIn company and the Facebook page id.
{
  assert.deepEqual(ownHandles([
    "https://drive.google.com/drive/folders/abc",
    "https://www.facebook.com/ads/library/?active_status=all&ad_type=all&country=ALL&view_all_page_id=104512345678901&search_type=page",
    "https://www.linkedin.com/company/Cuedesk/posts/",
  ]), { linkedinSlug: "cuedesk", metaPageId: "104512345678901" });
  // A search in the Ad Library names no page, and a personal profile is not a company.
  assert.deepEqual(ownHandles(["https://www.facebook.com/ads/library/?q=cue&search_type=keyword_unordered", "https://www.linkedin.com/in/someone"]), { linkedinSlug: null, metaPageId: null });
}
