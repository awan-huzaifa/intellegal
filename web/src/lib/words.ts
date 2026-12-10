// Words that describe the mark's form, not its name: never treated as "common words".
const FORM_WORDS = new Set(["logo", "device", "label", "word", "mark", "with", "the", "of", "and", "&"]);

/** Words of a mark, lowercased, without "(Logo)"-style notes. Shared by the picker and the server. */
export function wordsOf(mark: string | null | undefined): string[] {
  return (mark ?? "")
    .replace(/\([^)]*\)/g, " ")
    .toLowerCase()
    .split(/[^\p{L}\p{N}&']+/u)
    .filter((w) => w.length >= 2 && !FORM_WORDS.has(w));
}

/** Words both marks contain. */
export function sharedWords(a: string | null | undefined, b: string | null | undefined): string[] {
  const wb = new Set(wordsOf(b));
  return [...new Set(wordsOf(a).filter((w) => wb.has(w)))];
}
