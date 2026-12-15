import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { ADVOCATES, buildTm1, tm1Missing, type Tm1Data } from "@/lib/forms/tm1";
import type { Picture } from "@/lib/forms/docx";

const FORM = "TM-1";
const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });
const DEVICE_PATH = /^[0-9a-f-]{36}\.(png|jpg|webp)$/i; // same rule as saving a trademark

/** The trademark's uploaded device as PNG/JPEG for Word, or null (no device, or it couldn't be read). */
async function loadDevice(supabase: Awaited<ReturnType<typeof createClient>>, device: string | null): Promise<Picture | null> {
  if (!device || !DEVICE_PATH.test(device)) return null; // some old records hold a description here, not a picture
  const { data: blob } = await supabase.storage.from("devices").download(device);
  if (!blob) return null;
  const data = Buffer.from(await blob.arrayBuffer());
  const ext = device.split(".").pop()!.toLowerCase();
  if (ext === "png" || ext === "jpg") return { data, ext };
  try {
    // WebP: older Word versions can't show it, so convert to PNG.
    const sharp = (await import("sharp")).default;
    return { data: await sharp(data).png().toBuffer(), ext: "png" };
  } catch {
    return null;
  }
}

/** Generate Form TM-1 for one trademark as a Word file. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return fail("Unknown trademark.", 404);

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return fail("Please sign in again.", 401);

  const { data: tm } = await supabase.from("trademarks").select("id, serial_no, mark, device, client_code, class, filing_date, goods, use_since").eq("id", id).maybeSingle();
  if (!tm) return fail("Unknown trademark.", 404);
  const missing = tm1Missing(tm);
  if (missing.length) return fail(`Fill in and save these on the trademark first: ${missing.join(", ")}.`);
  if (tm.serial_no == null) return fail("This trademark has no serial no. Add one first (it's used for “Our ref”).");

  const f = await req.formData();
  const get = (k: string) => String(f.get(k) ?? "").trim();
  const date = get("date");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return fail("Choose a valid filing date.");
  const entity = get("entity") === "national" ? "national" : "company";
  const advocate = get("advocate");
  if (!ADVOCATES.includes(advocate)) return fail("Choose the advocate.");

  const values = {
    client: get("client"),
    nationality: get("nationality"),
    address: String(f.get("address") ?? "").trim(),
    mark: get("mark"),
    cls: get("class"),
  };
  if (!values.client) return fail("Client name is required.");
  if (!values.address) return fail("Business address is required.");
  if (!values.mark) return fail("Trademark is required.");
  if (!values.cls) return fail("Class is required.");

  const goods = String(f.get("goods") ?? "").trim();
  if (!goods) return fail("Goods are required (they go in the application on page 2).");
  const useSince = get("use_since");
  if (!/^\d{4}$/.test(useSince)) return fail("Use since is required: the year the mark has been used in Pakistan, e.g. 2019.");
  const colours = f.get("colour_claim") === "on" ? get("colours") : null;
  if (colours === "") return fail("Enter the colours claimed, or untick the colour claim.");

  const ourRef = `TM/${date.slice(0, 4)}/${1000 + tm.serial_no}`;
  const gpa = f.get("gpa") === "on";
  const preview = f.get("mode") === "preview"; // preview: build the file but don't save or use up a number
  const record = { ...values, entity, advocate, gpa, goods, useSince, colours };

  // Number among forms filed on this date: keep this trademark's number if it already has one, else the next free one.
  let seq: number | null = null;
  const { data: mine, error: readErr } = await supabase.from("form_filings").select("id, seq")
    .eq("form", FORM).eq("trademark_id", id).eq("filing_date", date).maybeSingle();
  if (readErr) return fail(/form_filings/.test(readErr.message) ? "Run supabase/form_filings.sql first." : readErr.message, 500);

  if (preview) {
    const { data: last } = await supabase.from("form_filings").select("seq")
      .eq("form", FORM).eq("filing_date", date).order("seq", { ascending: false }).limit(1);
    seq = mine?.seq ?? (last?.[0]?.seq ?? 0) + 1;
  } else if (mine) {
    seq = mine.seq;
    await supabase.from("form_filings").update({ our_ref: ourRef, data: record, updated_at: new Date().toISOString() }).eq("id", mine.id);
  } else {
    for (let attempt = 0; attempt < 3 && seq == null; attempt++) {
      const { data: last } = await supabase.from("form_filings").select("seq")
        .eq("form", FORM).eq("filing_date", date).order("seq", { ascending: false }).limit(1);
      const next = (last?.[0]?.seq ?? 0) + 1;
      const { error } = await supabase.from("form_filings")
        .insert({ form: FORM, trademark_id: id, filing_date: date, seq: next, our_ref: ourRef, data: record });
      if (!error) seq = next;
      else if (error.code !== "23505") return fail(error.message, 500); // 23505 = someone took that number just now; try again
    }
  }
  if (seq == null) return fail("Couldn't assign a number for this date. Please try again.", 500);

  const data: Tm1Data = { seq, ourRef, date, ...values, entity, advocate, gpa, goods, useSince, colours };
  const file = await buildTm1(data, await loadDevice(supabase, tm.device));
  // "TM-01-XXXXXX" is fixed text: the user replaces the X's by hand. Characters Windows (or the header) can't hold become spaces.
  const clean = (v: string) => v.replace(/[\\/:*?"<>|]|[^\x20-\x7e]/g, " ").replace(/\s+/g, " ").trim();
  const name = `TM-01-XXXXXX-${clean(values.client)}-${clean(values.mark)}.docx`;

  return new NextResponse(new Uint8Array(file), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "Content-Disposition": `attachment; filename="${name}"`,
      "X-Form-Seq": String(seq),
    },
  });
}
