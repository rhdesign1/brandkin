import assert from "node:assert/strict";
import { deflateSync } from "node:zlib";
import { hdrReason, wideReason } from "./hdr";

function png(chunks: { type: string; data: Buffer }[]): Buffer {
  const parts: Uint8Array[] = [Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])];
  for (const chunk of chunks) {
    const type = Buffer.from(chunk.type);
    const length = Buffer.alloc(4);
    length.writeUInt32BE(chunk.data.length);
    parts.push(length, type, chunk.data, Buffer.alloc(4));
  }
  return Buffer.concat(parts);
}

const srgb = png([{ type: "cICP", data: Buffer.from([1, 13, 0, 1]) }, { type: "IEND", data: Buffer.alloc(0) }]);
const pq = png([{ type: "cICP", data: Buffer.from([9, 16, 0, 1]) }, { type: "IEND", data: Buffer.alloc(0) }]);
const hlg = png([{ type: "cICP", data: Buffer.from([9, 18, 0, 1]) }, { type: "IEND", data: Buffer.alloc(0) }]);
assert.equal(hdrReason(srgb, "plain.png"), null);
assert.equal(hdrReason(pq, "pq.png"), "png cICP PQ");
assert.equal(hdrReason(hlg, "hlg.png"), "png cICP HLG");

const profile = deflateSync(Buffer.from("display profile Rec.2100 PQ"));
const icc = png([{
  type: "iCCP",
  data: Buffer.concat([Buffer.from("hdr\0\0"), profile]),
}, { type: "IEND", data: Buffer.alloc(0) }]);
assert.equal(hdrReason(icc, "profile.png"), "icc HDR");

const plainJpeg = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
assert.equal(hdrReason(plainJpeg, "plain.jpg"), null);
const gainPayload = Buffer.from("http://ns.adobe.com/hdrgm/");
const gainLength = Buffer.alloc(2);
gainLength.writeUInt16BE(2 + gainPayload.length);
const gain = Buffer.concat([
  Buffer.from([0xff, 0xd8, 0xff, 0xe1]),
  gainLength,
  gainPayload,
  Buffer.from([0xff, 0xd9]),
]);
assert.equal(hdrReason(gain, "gain.jpg"), "jpeg HDR gain map");
const mpf = Buffer.concat([
  Buffer.from([0xff, 0xd8, 0xff, 0xe2, 0x00, 0x08]),
  Buffer.from("MPF\0ok"),
  Buffer.from([0xff, 0xd9]),
]);
assert.equal(hdrReason(mpf, "ultra.jpg"), "jpeg MPF gain map");

const mp4 = Buffer.concat([
  Buffer.from("....ftypisom"),
  Buffer.from("colrnclx"),
  Buffer.from([0x00, 0x09, 0x00, 0x10, 0x00, 0x09]),
]);
assert.equal(hdrReason(mp4, "spot.mp4"), "nclx PQ");
const sdrMp4 = Buffer.concat([
  Buffer.from("....ftypisom"),
  Buffer.from("colrnclx"),
  Buffer.from([0x00, 0x01, 0x00, 0x01, 0x00, 0x01]),
]);
assert.equal(hdrReason(sdrMp4, "sdr.mp4"), null);
assert.equal(hdrReason(Buffer.from("moov smpte2084"), "clip.mp4"), "video PQ");

const ihdr = Buffer.alloc(13);
ihdr[8] = 16;
const deep = png([{ type: "IHDR", data: ihdr }, { type: "IEND", data: Buffer.alloc(0) }]);
assert.equal(hdrReason(deep, "deep.png"), null);
assert.equal(wideReason(deep, "deep.png"), "png 16-bit");

const p3 = png([{
  type: "iCCP",
  data: Buffer.concat([Buffer.from("p3\0\0"), deflateSync(Buffer.from("display profile Display P3"))]),
}, { type: "IEND", data: Buffer.alloc(0) }]);
assert.equal(hdrReason(p3, "p3.png"), null);
assert.equal(wideReason(p3, "p3.png"), "icc Display P3");
assert.equal(wideReason(srgb, "plain.png"), null);

const adobeProfile = Buffer.concat([Buffer.from("ICC_PROFILE\0\x01\x01Adobe RGB (1998)")]);
const adobeLength = Buffer.alloc(2);
adobeLength.writeUInt16BE(2 + adobeProfile.length);
const adobe = Buffer.concat([
  Buffer.from([0xff, 0xd8, 0xff, 0xe2]),
  adobeLength,
  adobeProfile,
  Buffer.from([0xff, 0xd9]),
]);
assert.equal(wideReason(adobe, "adobe.jpg"), "icc Adobe RGB");
assert.equal(hdrReason(adobe, "adobe.jpg"), null);

console.log("hdr tests ok");
