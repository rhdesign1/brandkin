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
