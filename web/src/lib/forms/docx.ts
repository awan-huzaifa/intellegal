/**
 * Tiny helpers for writing Word (WordprocessingML) XML by hand.
 * Sizes: font size in points; indents/widths in twips (1 inch = 1440).
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import JSZip from "jszip";

export const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export type RunStyle = { b?: boolean; i?: boolean; u?: boolean; size?: number; sup?: boolean };
export type Run = string | ({ text: string } & RunStyle) | { tab: true };

const FONT = '<w:rFonts w:ascii="Arial" w:eastAsia="Arial" w:hAnsi="Arial" w:cs="Arial"/>';

function runXml(r: Run, base: RunStyle = {}): string {
  if (typeof r === "object" && "tab" in r) return `<w:r><w:rPr>${FONT}</w:rPr><w:tab/></w:r>`;
  const { text, ...own } = typeof r === "string" ? { text: r } : r;
  const pick = <K extends keyof RunStyle>(k: K) => own[k] ?? base[k];
  const size = pick("size") ?? 12;
  // Order matters: Word/LibreOffice expect rFonts, b, i, sz, szCs, u, vertAlign (in that order).
  const rPr = [FONT, pick("b") && "<w:b/>", pick("i") && "<w:i/>",
    `<w:sz w:val="${size * 2}"/><w:szCs w:val="${size * 2}"/>`, pick("u") && '<w:u w:val="single"/>',
    pick("sup") && '<w:vertAlign w:val="superscript"/>'].filter(Boolean).join("");
  // Keep line breaks typed in a value (e.g. a multi-line address).
  return text.split("\n").map((line, i) =>
    `<w:r><w:rPr>${rPr}</w:rPr>${i ? "<w:br/>" : ""}<w:t xml:space="preserve">${esc(line)}</w:t></w:r>`).join("");
}

export type ParaOpts = {
  align?: "left" | "right" | "center" | "both";
  left?: number; right?: number; hanging?: number; firstLine?: number;
  after?: number; // space after, in points
  line?: number;  // line spacing, e.g. 1.15 (default single)
  tabs?: number[]; // left tab stops (twips)
  keepNext?: boolean;
} & RunStyle;

export function p(runs: Run[] | string = [], o: ParaOpts = {}): string {
  const list = typeof runs === "string" ? [runs] : runs;
  const ind = [o.left && `w:left="${o.left}"`, o.right && `w:right="${o.right}"`,
    o.hanging && `w:hanging="${o.hanging}"`, o.firstLine && `w:firstLine="${o.firstLine}"`].filter(Boolean).join(" ");
  const pPr = [
    o.keepNext && "<w:keepNext/>",
    o.tabs?.length && `<w:tabs>${o.tabs.map((t) => `<w:tab w:val="left" w:pos="${t}"/>`).join("")}</w:tabs>`,
    `<w:spacing w:before="0" w:after="${(o.after ?? 0) * 20}" w:line="${Math.round((o.line ?? 1) * 240)}" w:lineRule="auto"/>`,
    ind && `<w:ind ${ind}/>`,
    o.align && `<w:jc w:val="${o.align}"/>`,
    `<w:rPr>${FONT}<w:sz w:val="${(o.size ?? 12) * 2}"/></w:rPr>`,
  ].filter(Boolean).join("");
  const { b, i, u, size } = o;
  return `<w:p><w:pPr>${pPr}</w:pPr>${list.map((r) => runXml(r, { b, i, u, size })).join("")}</w:p>`;
}

export const blank = (n = 1, o: ParaOpts = {}) => Array.from({ length: n }, () => p([], o)).join("");

type Cell = { width: number; content: string; border?: boolean; vAlign?: "top" | "center" | "bottom" };

/** Borderless table (optionally with boxed cells). Widths in twips. */
export function table(rows: Cell[][], o: { align?: "left" | "center" | "right"; indent?: number } = {}): string {
  const widths = rows[0].map((c) => c.width);
  const none = ["top", "left", "bottom", "right", "insideH", "insideV"]
    .map((s) => `<w:${s} w:val="nil"/>`).join("");
  const box = ["top", "left", "bottom", "right"].map((s) => `<w:${s} w:val="single" w:sz="12" w:space="0" w:color="000000"/>`).join("");
  const tblPr = `<w:tblPr><w:tblW w:w="${widths.reduce((a, b) => a + b, 0)}" w:type="dxa"/>${
    o.align && o.align !== "left" ? `<w:jc w:val="${o.align}"/>` : ""}${o.indent ? `<w:tblInd w:w="${o.indent}" w:type="dxa"/>` : ""
  }<w:tblBorders>${none}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="60" w:type="dxa"/><w:right w:w="60" w:type="dxa"/></w:tblCellMar></w:tblPr>`;
  const grid = `<w:tblGrid>${widths.map((w) => `<w:gridCol w:w="${w}"/>`).join("")}</w:tblGrid>`;
  const body = rows.map((r) => `<w:tr>${r.map((c) =>
    `<w:tc><w:tcPr><w:tcW w:w="${c.width}" w:type="dxa"/>${c.border ? `<w:tcBorders>${box}</w:tcBorders>` : ""}${
      c.vAlign ? `<w:vAlign w:val="${c.vAlign}"/>` : ""}</w:tcPr>${c.content || p()}</w:tc>`).join("")}</w:tr>`).join("");
  return `<w:tbl>${tblPr}${grid}${body}</w:tbl>`;
}

/** A picture placed in the text (inline). Size in inches. `rId` must be passed to buildDocx's `images`. */
export function inlineImage(rId: string, wIn: number, hIn: number, name = "image"): string {
  const cx = Math.round(wIn * 914400), cy = Math.round(hIn * 914400);
  const id = Math.floor(Math.random() * 1e6) + 100;
  return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:docPr id="${id}" name="${esc(name)}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="0" name="${esc(name)}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rId}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
}

/** Paragraph holding only an inline picture. */
export const imagePara = (imageXml: string, o: ParaOpts = {}) => p([], o).replace("</w:p>", `${imageXml}</w:p>`);

/** A file from web/templates (e.g. "seq/01.png"). */
export const templateFile = (rel: string) => readFile(path.join(process.cwd(), "templates", rel));

export type Picture = { data: Buffer; ext: "png" | "jpg" };

/** One part of the document that starts on a new page: on the firm's letterhead, or on plain paper. */
export type Section = {
  body: string;
  letterhead: boolean;
  /** Plain-paper margins in twips (the letterhead keeps its own). */
  margins?: { top: number; right: number; bottom: number; left: number };
};

const W_NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const CT = "application/vnd.openxmlformats-officedocument.wordprocessingml";

/**
 * Build a Word file from sections. The firm's letterhead.docx is the base: letterhead sections keep its
 * header, footer, page size and margins; plain sections get an empty header/footer (so they don't inherit it).
 * `images` are pictures used by the body, keyed by the rId their inlineImage uses.
 */
export async function buildDocx(sections: Section[], images: Record<string, Picture> = {}): Promise<Buffer> {
  const file = await readFile(path.join(process.cwd(), "templates", "letterhead.docx"));
  const zip = await JSZip.loadAsync(file);
  const doc = await zip.file("word/document.xml")!.async("string");
  const start = doc.indexOf("<w:body>") + "<w:body>".length;
  const sectAt = doc.lastIndexOf("<w:sectPr");
  const sectEnd = doc.indexOf("</w:sectPr>", sectAt) + "</w:sectPr>".length;
  if (start < 8 || sectAt < 0 || sectEnd < sectAt) throw new Error("Letterhead template is not a valid Word document.");
  const letterheadSect = doc.slice(sectAt, sectEnd);

  const relsPath = "word/_rels/document.xml.rels";
  let rels = await zip.file(relsPath)!.async("string");
  let types = await zip.file("[Content_Types].xml")!.async("string");
  const addRel = (id: string, type: string, target: string) => {
    rels = rels.replace("</Relationships>", `<Relationship Id="${id}" Type="${REL}/${type}" Target="${target}"/></Relationships>`);
  };

  // Plain sections: page size from the letterhead, own margins, and empty header/footer parts.
  let plainSect = "";
  if (sections.some((s) => !s.letterhead)) {
    zip.file("word/header-plain.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:hdr ${W_NS}><w:p/></w:hdr>`);
    zip.file("word/footer-plain.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr ${W_NS}><w:p/></w:ftr>`);
    addRel("rIdPlainHeader", "header", "header-plain.xml");
    addRel("rIdPlainFooter", "footer", "footer-plain.xml");
    types = types.replace("</Types>",
      `<Override PartName="/word/header-plain.xml" ContentType="${CT}.header+xml"/>` +
      `<Override PartName="/word/footer-plain.xml" ContentType="${CT}.footer+xml"/></Types>`);
  }
  const pgSz = /<w:pgSz[^>]*\/>/.exec(letterheadSect)?.[0] ?? '<w:pgSz w:w="11909" w:h="16834"/>';
  const sectFor = (s: Section) => {
    if (s.letterhead) return letterheadSect;
    const m = s.margins ?? { top: 1440, right: 1440, bottom: 1440, left: 1440 };
    plainSect = `<w:sectPr><w:headerReference w:type="default" r:id="rIdPlainHeader"/><w:footerReference w:type="default" r:id="rIdPlainFooter"/>${pgSz}` +
      `<w:pgMar w:top="${m.top}" w:right="${m.right}" w:bottom="${m.bottom}" w:left="${m.left}" w:header="720" w:footer="720" w:gutter="0"/>` +
      `<w:cols w:space="720"/><w:docGrid w:linePitch="360"/></w:sectPr>`;
    return plainSect;
  };

  // Every section but the last ends with a tiny paragraph carrying its settings (Word's section break);
  // the last section's settings close the body.
  const body = sections.map((s, i) => i < sections.length - 1
    ? `${s.body}<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/>${sectFor(s)}</w:pPr></w:p>`
    : s.body + sectFor(s)).join("");
  zip.file("word/document.xml", doc.slice(0, start) + body + doc.slice(sectEnd));

  for (const [id, pic] of Object.entries(images)) {
    zip.file(`word/media/body-${id}.${pic.ext}`, pic.data);
    addRel(id, "image", `media/body-${id}.${pic.ext}`);
  }
  if (Object.values(images).some((p) => p.ext === "jpg") && !/Extension="jpg"/i.test(types)) {
    types = types.replace("</Types>", '<Default Extension="jpg" ContentType="image/jpeg"/></Types>');
  }
  zip.file(relsPath, rels);
  zip.file("[Content_Types].xml", types);
  return zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
}

/** Width and height in pixels of a PNG or JPEG (null if it can't be read). */
export function pictureSize(pic: Picture): { w: number; h: number } | null {
  const b = pic.data;
  if (pic.ext === "png") return b.length > 24 ? { w: b.readUInt32BE(16), h: b.readUInt32BE(20) } : null;
  // JPEG: walk the markers to the frame header (SOF0-SOF15, except DHT/JPG/DAC).
  for (let i = 2; i + 9 < b.length;) {
    if (b[i] !== 0xff) { i++; continue; }
    const marker = b[i + 1];
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return { w: b.readUInt16BE(i + 7), h: b.readUInt16BE(i + 5) };
    }
    i += 2 + b.readUInt16BE(i + 2);
  }
  return null;
}
