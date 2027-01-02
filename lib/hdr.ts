import { inflateSync } from "node:zlib";

const PQ = 16;
const HLG = 18;

function textOf(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("latin1");
}

function transferLabel(transfer: number): string | null {
  if (transfer === PQ) return "PQ";
  if (transfer === HLG) return "HLG";
  return null;
}

/** colr/nclx transfer 16 (PQ) or 18 (HLG), used by AVIF, HEIC, and MP4. */
function nclxHdr(bytes: Uint8Array): string | null {
  for (let i = 0; i < bytes.length - 12; i += 1) {
    if (
      bytes[i] !== 0x63 || bytes[i + 1] !== 0x6f || bytes[i + 2] !== 0x6c || bytes[i + 3] !== 0x72 ||
      bytes[i + 4] !== 0x6e || bytes[i + 5] !== 0x63 || bytes[i + 6] !== 0x6c || bytes[i + 7] !== 0x78
    ) continue;
    const transfer = (bytes[i + 10] << 8) | bytes[i + 11];
    const kind = transferLabel(transfer);
    if (kind) return `nclx ${kind}`;
  }
  return null;
}

function pngHdr(bytes: Uint8Array): string | null {
  if (bytes.length < 8 || bytes[0] !== 0x89 || bytes[1] !== 0x50) return null;
  let offset = 8;
  while (offset + 8 <= bytes.length) {
    const length = ((bytes[offset] << 24) | (bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | bytes[offset + 3]) >>> 0;
    const type = textOf(bytes.subarray(offset + 4, offset + 8));
    const data = bytes.subarray(offset + 8, offset + 8 + length);
    if (type === "cICP" && data.length >= 2) {
      const kind = transferLabel(data[1]);
      if (kind) return `png cICP ${kind}`;
    }
    if (type === "iCCP") {
      const split = data.indexOf(0);
      if (split >= 0 && split + 2 < data.length) {
        try {
          const profile = inflateSync(data.subarray(split + 2));
          const reason = iccHdr(profile);
          if (reason) return reason;
        } catch {
          // A broken profile is not evidence of HDR.
        }
      }
    }
    if (type === "IEND") break;
    offset += 12 + length;
  }
  return null;
}

function iccHdr(profile: Uint8Array): string | null {
  const text = textOf(profile);
  if (/BT\.?2100|Rec\.?\s*2100|smpte2084|arib-std-b67/i.test(text)) return "icc HDR";
  if (/display\s*p3/i.test(text) && /\bPQ\b|smpte2084/i.test(text)) return "icc Display P3 PQ";
  return null;
}

/** Wide-gamut profile that is not HDR. Display P3 PQ stays an HDR reason. */
function iccWide(profile: Uint8Array): string | null {
  if (iccHdr(profile)) return null;
  const text = textOf(profile);
  if (/display\s*p3|dci-?p3/i.test(text)) return "icc Display P3";
  if (/adobe\s*rgb/i.test(text)) return "icc Adobe RGB";
  if (/prophoto|romm\s*rgb/i.test(text)) return "icc ProPhoto";
  if (/rec\.?\s*2020|bt\.?\s*2020/i.test(text)) return "icc Rec.2020";
  return null;
}

function pngWide(bytes: Uint8Array): string | null {
  if (bytes.length < 26 || bytes[0] !== 0x89 || bytes[1] !== 0x50) return null;
  const reasons: string[] = [];
  let offset = 8;
  while (offset + 8 <= bytes.length) {
    const length = ((bytes[offset] << 24) | (bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | bytes[offset + 3]) >>> 0;
    const type = textOf(bytes.subarray(offset + 4, offset + 8));
    const data = bytes.subarray(offset + 8, offset + 8 + length);
    if (type === "IHDR" && data.length >= 9 && data[8] === 16) reasons.push("png 16-bit");
    if (type === "iCCP") {
      const split = data.indexOf(0);
      if (split >= 0 && split + 2 < data.length) {
        try {
          const wide = iccWide(inflateSync(data.subarray(split + 2)));
          if (wide) reasons.push(wide);
        } catch {
          // A broken profile is not evidence of a wide gamut.
        }
      }
    }
    if (type === "IEND") break;
    offset += 12 + length;
  }
  return reasons.length ? reasons.join("; ") : null;
}

function jpegWide(bytes: Uint8Array): string | null {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  const parts: Uint8Array[] = [];
  let offset = 2;
  while (offset + 4 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    const marker = bytes[offset + 1];
    if (marker === 0xd9 || marker === 0xda) break;
    if (marker === 0x00 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2;
      continue;
    }
    const length = (bytes[offset + 2] << 8) | bytes[offset + 3];
    if (length < 2 || offset + 2 + length > bytes.length) break;
    const payload = bytes.subarray(offset + 4, offset + 2 + length);
    if (marker === 0xe2 && textOf(payload.subarray(0, 11)) === "ICC_PROFILE") parts.push(payload.subarray(14));
    offset += 2 + length;
  }
  if (!parts.length) return null;
  const size = parts.reduce((sum, part) => sum + part.length, 0);
  const profile = new Uint8Array(size);
  let cursor = 0;
  for (const part of parts) {
    profile.set(part, cursor);
    cursor += part.length;
  }
  return iccWide(profile);
}

function jpegHdr(bytes: Uint8Array): string | null {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  let offset = 2;
  while (offset + 4 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    const marker = bytes[offset + 1];
    if (marker === 0xd9 || marker === 0xda) break;
    if (marker === 0x00 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2;
      continue;
    }
    const length = (bytes[offset + 2] << 8) | bytes[offset + 3];
    if (length < 2 || offset + 2 + length > bytes.length) break;
    const payload = bytes.subarray(offset + 4, offset + 2 + length);
    if (marker === 0xe2 && payload.length >= 4 && textOf(payload.subarray(0, 4)) === "MPF\u0000") return "jpeg MPF gain map";
    const app = textOf(payload);
    if (app.includes("hdrgm") || app.includes("HDRGainMap") || app.includes("apdi")) return "jpeg HDR gain map";
    offset += 2 + length;
  }
  return null;
}

/** Why this file is HDR, or null when it should stay in the gallery. */
export function hdrReason(bytes: Uint8Array, name = ""): string | null {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  if (ext === "png" || (bytes[0] === 0x89 && bytes[1] === 0x50)) {
    const png = pngHdr(bytes);
    if (png) return png;
  }
  if (ext === "jpg" || ext === "jpeg" || (bytes[0] === 0xff && bytes[1] === 0xd8)) {
    const jpeg = jpegHdr(bytes);
    if (jpeg) return jpeg;
  }
  const video = ext === "mp4" || ext === "mov" || ext === "m4v" || ext === "webm" || ext === "avif" || ext === "heic" || ext === "heif";
  if (video || bytes.length > 12) {
    const nclx = nclxHdr(bytes);
    if (nclx && (video || textOf(bytes.subarray(4, 12)).includes("ftyp"))) return nclx;
  }
  if (ext === "mp4" || ext === "mov" || ext === "m4v" || ext === "webm") {
    const text = textOf(bytes);
    if (text.includes("smpte2084")) return "video PQ";
    if (text.includes("arib-std-b67")) return "video HLG";
  }
  return null;
}

/** Display P3 / other wide-gamut ICC, or a 16-bit PNG. Null when the file is HDR or ordinary. */
export function wideReason(bytes: Uint8Array, name = ""): string | null {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  if (ext === "png" || (bytes[0] === 0x89 && bytes[1] === 0x50)) return pngWide(bytes);
  if (ext === "jpg" || ext === "jpeg" || (bytes[0] === 0xff && bytes[1] === 0xd8)) return jpegWide(bytes);
  return null;
}
