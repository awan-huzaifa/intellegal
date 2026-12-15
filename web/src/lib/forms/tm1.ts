/**
 * Form TM-1 (new trademark application).
 * Page 1: covering letter to the Registrar, on the firm's letterhead.
 * Page 2: the TM-1 application itself, on plain paper.
 * Page 3: the representation sheet (applicant details and the device), on plain paper.
 */
import { blank, buildDocx, imagePara, inlineImage, p, pictureSize, table, templateFile, type Picture } from "./docx";

/** Trademark fields that must be filled before Form TM-1 can be created. */
const TM1_REQUIRED = [
  ["client_code", "Client code"], ["class", "Class"], ["filing_date", "Filing date"], ["goods", "Goods"], ["use_since", "Use since"],
] as const;

/** Names of the required fields still empty on this trademark (empty list = ready). */
export function tm1Missing(tm: Partial<Record<(typeof TM1_REQUIRED)[number][0], unknown>>): string[] {
  return TM1_REQUIRED.filter(([k]) => tm[k] == null || String(tm[k]).trim() === "").map(([, label]) => label);
}

/** Advocates who sign the letter (shown as a dropdown). */
export const ADVOCATES = ["Hamood-ur-Rub Jaffry", "Mustafa R. Jaffry", "Rabigh-ur-Rub Jaffry"];

export type Tm1Data = {
  seq: number;          // 1st, 2nd… form filed on the same date -> "01", "02"
  ourRef: string;       // TM/<year>/<1000 + serial no.>
  date: string;         // filing date, YYYY-MM-DD
  client: string;
  nationality: string;  // adjective, e.g. "Chinese"
  entity: "company" | "national";
  address: string;
  mark: string;
  cls: string;
  advocate: string;
  gpa: boolean;         // include the General Power of Authority sentence + "Copy of GPA" enclosure
  goods: string;
  useSince: string;     // year the mark has been in use in Pakistan since
  colours: string | null; // colours claimed; null = no colour claim (the line is left out)
};

/** "December 10, 2026" */
export function longDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
}

/** "a Chinese company", "an Indian national" */
export function describe(nationality: string, entity: Tm1Data["entity"]): string {
  const n = nationality.trim();
  const article = /^[aeiou]/i.test(n) ? "an" : "a";
  return n ? `${article} ${n} ${entity}` : `a ${entity}`;
}

/** Country (as stored in Clients) -> adjective used in the letter. Anything unknown is used as typed. */
const ADJECTIVES: Record<string, string> = {
  pakistan: "Pakistani", pakistani: "Pakistani", china: "Chinese", india: "Indian", malaysia: "Malaysian",
  "hong kong": "Hong Kong", italy: "Italian", germany: "German", france: "French", korea: "Korean",
  "u.k.": "British", uk: "British", "u.s.a.": "American", usa: "American", "u.a.e": "Emirati", "u.a.e.": "Emirati",
  uae: "Emirati", canada: "Canadian", canadian: "Canadian",
};
export function nationalityAdjective(stored: string | null | undefined): string {
  const s = (stored ?? "").trim();
  return ADJECTIVES[s.toLowerCase()] ?? s;
}

const SEQ_IMAGE = "rIdSeq";
const DEVICE_IMAGE = "rIdDevice";
const W = 9749; // text width on the letterhead page (A4 minus its 0.5" left and 1" right margins), in twips

function page1(d: Tm1Data): string {
  const date = longDate(d.date);
  const who = describe(d.nationality, d.entity);
  const applicant = [{ text: d.client, i: true }, `, ${who}, having business address at: ${d.address}`];

  // Registrar on the left, the numbered circle in the middle, our refs on the right.
  const side = 3700;
  const header = table([[
    {
      width: side, vAlign: "top",
      content: p("The Registrar of Trademarks") + p("The Trademarks Registry") + p([{ text: "Karachi", u: true }]),
    },
    {
      width: W - 2 * side, vAlign: "center",
      // Number in a blue circle (a picture, so it looks the same in Word, the preview and the PDF).
      content: d.seq <= 99
        ? imagePara(inlineImage(SEQ_IMAGE, 0.81, 0.8, `Form ${String(d.seq).padStart(2, "0")}`), { align: "center" })
        : p([{ text: String(d.seq), b: true, size: 24 }], { align: "center" }),
    },
    {
      width: side, vAlign: "top",
      content:
        p(`Our ref: ${d.ourRef}`, { align: "right" }) +
        p("Your ref:", { align: "right" }) +
        p([`Date: ${date}`], { align: "right" }),
    },
  ]]);

  // Body text gets slightly more room between lines; the facts table a little space under each row.
  const roomy = { line: 1.15 };
  const row = (label: string, value: Parameters<typeof p>[0], bold = false) => [
    { width: 1842, content: p(label, { ...roomy, after: 3 }) },
    { width: 300, content: p(":", { align: "center", ...roomy, after: 3 }) },
    { width: 6100, content: p(typeof value === "string" && bold ? [{ text: value, b: true }] : value, { align: "both", ...roomy, after: 3 }) },
  ];
  const facts = table([
    row("TRADEMARK", d.mark, true),
    row("CLASS", d.cls),
    row("APPLICANT", applicant),
  ], { align: "center" });

  const sign = { align: "center" as const };

  return [
    p([], { after: 18 }), // space between the letterhead and the letter
    header,
    blank(),
    p("Dear Sir,", { left: 90 }),
    blank(),
    // "Re:" in its own column so the three lines below start exactly under each other; the block sits mid-page.
    table([[
      { width: 900, content: p([{ text: "Re:", i: true }]) },
      {
        width: 5000,
        content:
          p([{ text: d.client, i: true }], { after: 4 }) +
          p([{ text: `New Trademark Application in class ${d.cls}`, i: true }], { after: 4 }) +
          p([{ text: `Filed: ${date}`, i: true, u: true }]),
      },
    ]], { align: "center" }),
    blank(),
    p(["On behalf of our client, ", ...applicant,
      ", we submit herewith a request on Form TM-1 in triplicate together with six representations and the required fee in respect of the registration of the following Trademark: -"],
      { align: "both", firstLine: 720, ...roomy }),
    blank(),
    facts,
    blank(),
    d.gpa ? p("A copy of the General Power of Authority executed in our favour empowering us to act on behalf of the Applicant is submitted herewith.", { align: "both", firstLine: 720, ...roomy }) + blank() : "",
    p("Please let us have the filing receipt at your very earliest convenience.", { align: "both", firstLine: 720 }),
    blank(),
    // Signature block: lines centred on each other, the block's right edge in line with the text's right edge.
    table([[{
      width: 3600,
      content: p("Yours faithfully,", sign) + blank(4) + p(d.advocate, sign) + p("Advocate for the applicant", sign),
    }]], { align: "right" }),
    blank(2),
    // "Encl.:" in its own column so every enclosure starts exactly under the first one.
    table([[
      { width: 1300, content: p("Encl.:") },
      {
        width: W - 1300,
        content: [
          "Form TM-1 (in Triplicate)",
          "Representations (6)",
          ...(d.gpa ? ["Copy of GPA"] : []),
          "Official Fee Rs. 3000/-.",
        ].map((t) => p(t)).join(""),
      },
    ]]),
  ].join("");
}

/** "10" -> "th", "1" -> "st", "22" -> "nd" */
function ordinal(n: number): string {
  if (n % 100 >= 11 && n % 100 <= 13) return "th";
  return ["th", "st", "nd", "rd"][n % 10] ?? "th";
}

/** Text typed over several lines, as one line (for use inside a sentence). */
const oneLine = (s: string, sep = ", ") =>
  s.split("\n").map((l) => l.trim().replace(/,+$/, "")).filter(Boolean).join(sep);

const W2 = 9029; // text width on page 2 (A4 with 1" left and right margins), in twips
const FIRM_ADDRESS = "Intellegal (SMC – Private) Limited\nAdvocates & Attorneys\nA – 123, Block 2,\nGulistan-e-Jauhar\nKarachi – Pakistan";

/** Page 2: the application form. `device` = picture size in inches, or null to print the mark's name instead. */
function page2(d: Tm1Data, device: { w: number; h: number } | null): string {
  const [year, month, day] = d.date.split("-").map(Number);
  const monthName = new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString("en-US", { month: "long", timeZone: "UTC" });
  const goods = oneLine(d.goods, " ").replace(/[\s.;,]+$/, "");
  const right = { align: "right" as const };
  const sp = { line: 1.15 }; // small extra space between lines below the device

  return [
    p("FORM TM-1"),
    blank(),
    p("TRADEMARKS ORDINANCE, 2001", { align: "center" }),
    blank(),
    p("Application for registration of Trademark for goods or services\nand to register a domain name under section 22(1), section 84(2); Rule 12", { align: "center" }),
    blank(),
    device
      ? imagePara(inlineImage(DEVICE_IMAGE, device.w, device.h, "Device"), { align: "center" })
      : p([{ text: d.mark, b: true }], { align: "center" }),
    blank(1, sp),
    p(`Application is hereby made for registration in the Register of the accompanying Trademark in class ${d.cls} in respect of ${goods} ` +
      `in the name(s) of ${d.client}, ${describe(d.nationality, d.entity)}, having business address at: ${oneLine(d.address)}, ` +
      `who claims to be the proprietor thereof and by whom the said mark is in use in Pakistan since ${d.useSince} in respect of the said goods.`,
      { align: "both", ...sp }),
    blank(1, sp),
    // Colour claim (optional): label, then the colours in bold underline; long lists wrap under the colours.
    d.colours
      ? table([[
          { width: 6500, content: p("If colour is claimed, indicate here and state the colour(s):", sp) },
          { width: W2 - 6500, content: p([{ text: d.colours, b: true, u: true }], sp) },
        ]]) + blank(1, sp)
      : "",
    p("Address for service in Pakistan to which all correspondence should be sent is:", sp),
    blank(1, sp),
    p(FIRM_ADDRESS, { align: "center", ...sp }),
    blank(1, sp),
    p(["Dated this ", String(day), { text: ordinal(day), sup: true }, ` day of ${monthName} ${year}.`], sp),
    blank(1, sp),
    p([{ text: d.client, i: true }], { ...right, ...sp }),
    p("through their authorized agents", { ...right, ...sp }),
    blank(3, sp),
    p("_________________________", { ...right, ...sp }),
    p(d.advocate, { ...right, ...sp }),
    p("Advocate for the applicants", { ...right, ...sp }),
    p("of Intellegal (SMC – Private) Limited", { ...right, ...sp }),
    blank(1, sp),
    p("To,", sp),
    p("The Registrar of Trademarks,\nTrademarks Registry,\nKarachi.", { left: 900, ...sp }),
  ].join("");
}

/** Page 3: representation sheet: applicant details as "label : value" rows, then the device (larger) centred below. */
function page3(d: Tm1Data, device: { w: number; h: number } | null): string {
  const sp = { line: 1.15, after: 12 }; // small space between lines, and between rows
  const row = (label: string, value: Parameters<typeof p>[0]) => [
    { width: 3180, content: p(label, sp) },
    { width: 280, content: p(":", sp) },
    { width: 5440, content: p(value, { ...sp, align: "both" }) },
  ];
  const client = d.client.replace(/\.+$/, "");
  return [
    p([], { after: 54 }), // the block starts about an inch down the page
    table([
      row("Name of the applicant", [{ text: `${client}.`, i: true }]),
      row("Address", oneLine(d.address)),
      row("Specification of Goods", oneLine(d.goods, " ").replace(/[\s.;,]+$/, "")),
      row("Class", d.cls),
      row("User", `Since ${d.useSince}`),
    ], { align: "center" }),
    blank(2),
    device
      ? imagePara(inlineImage(DEVICE_IMAGE, device.w, device.h, "Device"), { align: "center" })
      : p([{ text: d.mark, b: true }], { align: "center" }),
  ].join("");
}

/** Largest size (inches) that fits a box of maxW x maxH inches, keeping the picture's shape. */
function deviceSize(pic: Picture, maxW: number, maxH: number): { w: number; h: number } | null {
  const px = pictureSize(pic);
  if (!px || !px.w || !px.h) return null;
  const scale = Math.min(maxW / px.w, maxH / px.h);
  return { w: px.w * scale, h: px.h * scale };
}

const PLAIN = { top: 1080, right: 1440, bottom: 1080, left: 1440 }; // pages 2-3 margins, in twips

/** `device`: the trademark's uploaded device as PNG/JPEG, or null if there isn't one. */
export async function buildTm1(d: Tm1Data, device: Picture | null = null): Promise<Buffer> {
  const images: Record<string, Picture> = {};
  if (d.seq <= 99) images[SEQ_IMAGE] = { data: await templateFile(`seq/${String(d.seq).padStart(2, "0")}.png`), ext: "png" };
  const size = device && deviceSize(device, 1.8, 1.35);   // page 2
  const big = device && deviceSize(device, 2.4, 1.75);    // page 3
  if (device && size) images[DEVICE_IMAGE] = device;

  return buildDocx([
    { body: page1(d), letterhead: true },
    { body: page2(d, size || null), letterhead: false, margins: PLAIN },
    { body: page3(d, big || null), letterhead: false, margins: PLAIN },
  ], images);
}
