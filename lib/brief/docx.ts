import { inflateRawSync } from "node:zlib";

/*
 * The text of a Word file, read without a library: a .docx is a zip, and its words are in word/document.xml. Headings
 * come out as lines that start with # or ##, a table's row as its cells with " | " between them, so that a brief laid
 * out as a table ("Caption | …") reads the same as one written as lines ("Caption: …").
 */

const EOCD = 0x06054b50;
const CENTRAL = 0x02014b50;
const LOCAL = 0x04034b50;

/** One file out of a zip, or null when it is not there or the archive cannot be read. Stored and deflated files only. */
export function unzipFile(bytes: Uint8Array, name: string): Buffer | null {
  const zip = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  // The end record is in the last 64 KB at most (its comment is that long at most).
  let end = -1;
  for (let at = zip.length - 22; at >= Math.max(0, zip.length - 65_557); at -= 1) {
    if (zip.readUInt32LE(at) === EOCD) { end = at; break; }
  }
  if (end < 0) return null;
  const count = zip.readUInt16LE(end + 10);
  let at = zip.readUInt32LE(end + 16);
  for (let index = 0; index < count && at + 46 <= zip.length; index += 1) {
    if (zip.readUInt32LE(at) !== CENTRAL) return null;
    const method = zip.readUInt16LE(at + 10);
    const packed = zip.readUInt32LE(at + 20);
    const size = zip.readUInt32LE(at + 24);
    const nameLength = zip.readUInt16LE(at + 28);
    const extraLength = zip.readUInt16LE(at + 30);
    const commentLength = zip.readUInt16LE(at + 32);
    const local = zip.readUInt32LE(at + 42);
    const entry = zip.toString("utf8", at + 46, at + 46 + nameLength);
    if (entry === name) {
      if (local + 30 > zip.length || zip.readUInt32LE(local) !== LOCAL) return null;
      const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
      const data = zip.subarray(start, start + packed);
      // A file that says it unpacks to more than 40 MB is not a brief.
      if (size > 40_000_000) return null;
      try {
        return method === 0 ? Buffer.from(data) : method === 8 ? inflateRawSync(data, { maxOutputLength: 40_000_000 }) : null;
      } catch {
        return null;
      }
    }
    at += 46 + nameLength + extraLength + commentLength;
  }
  return null;
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
function decode(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code: string) => {
    if (code[0] === "#") {
      const point = code[1].toLowerCase() === "x" ? Number.parseInt(code.slice(2), 16) : Number.parseInt(code.slice(1), 10);
      return Number.isFinite(point) && point > 0 && point < 0x110000 ? String.fromCodePoint(point) : "";
    }
    return ENTITIES[code.toLowerCase()] ?? whole;
  });
}

/** The words of one paragraph: its runs of text, with a tab or a line break where Word has one. */
function paragraphText(xml: string): string {
  let text = "";
  for (const match of xml.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>|<w:tab\s*\/>|<w:br\s*\/>|<w:cr\s*\/>/g)) {
    text += match[1] !== undefined ? decode(match[1]) : match[0].startsWith("<w:tab") ? "\t" : "\n";
  }
  return text.replace(/[ \t]+\n/g, "\n").trim();
}

function headingMark(xml: string): string {
  const style = xml.match(/<w:pStyle\s+w:val="([^"]+)"/)?.[1] ?? "";
  if (/^(title|heading\s*1|nadpis\s*1)$/i.test(style)) return "# ";
  if (/^(heading\s*[2-9]|nadpis\s*[2-9]|subtitle)$/i.test(style)) return "## ";
  return "";
}

/** The text of the document's body, in its order. Empty when the file is not a Word file. */
export function docxText(bytes: Uint8Array): string {
  const xml = unzipFile(bytes, "word/document.xml")?.toString("utf8");
  if (!xml) return "";
  const body = xml.slice(Math.max(0, xml.indexOf("<w:body")));
  const lines: string[] = [];
  // Tables and the paragraphs between them, in the order they stand. A table inside a table is read as part of its cell.
  const blocks = /<w:tbl>[\s\S]*?<\/w:tbl>|<w:p[ >][\s\S]*?<\/w:p>/g;
  for (const block of body.matchAll(blocks)) {
    const piece = block[0];
    if (piece.startsWith("<w:tbl>")) {
      for (const row of piece.matchAll(/<w:tr[ >][\s\S]*?<\/w:tr>/g)) {
        const cells = [...row[0].matchAll(/<w:tc>[\s\S]*?<\/w:tc>/g)].map((cell) => [...cell[0].matchAll(/<w:p[ >][\s\S]*?<\/w:p>/g)].map((p) => paragraphText(p[0])).filter(Boolean).join(" "));
        if (cells.some(Boolean)) lines.push(cells.join(" | "));
      }
      lines.push("");
      continue;
    }
    const text = paragraphText(piece);
    if (text) lines.push(headingMark(piece) + text);
  }
  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}
