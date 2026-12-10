"""Similarity matching between client trademarks and journal entries.

Each pair gets three scores (0-100); the final score is the highest:
  - spelling:  edit-distance similarity, word order ignored
  - sound:     same comparison on phonetic codes (Double Metaphone after
               Urdu/English transliteration rules) -> catches Zain/Zayn, Quick/Kwik
  - contained: one mark's words appear inside the other (Tara / Tara Girl),
               with generic words ignored, discounted by 10%
"""
import re
from dataclasses import dataclass

import numpy as np
from metaphone import doublemetaphone
from rapidfuzz import fuzz, process
from rapidfuzz.distance import Levenshtein

THRESHOLD = 75
CONTAINED_DISCOUNT = 0.9
MIN_CONTAINED_LEN = 4  # shared words shorter than this (e.g. "al", "pk") don't count as containment

DIGITS = {"0": "zero", "1": "one", "2": "two", "3": "three", "4": "four", "5": "five",
          "6": "six", "7": "seven", "8": "eight", "9": "nine"}

# Words describing the mark's form, not the mark itself ("Logo + XCMG")
FORM_WORDS = {"logo", "device", "label", "monogram", "with", "word", "mark"}

# Company-form and goods-descriptive words, ignored for every score when the mark has other
# words ("AFT Pharmaceuticals" vs "SALVUS PHARMACEUTICALS", "Moon Electronics" vs "Harum Electronics")
CORPORATE_WORDS = {
    "pvt", "ltd", "limited", "private", "company", "co", "inc", "llc", "corporation", "corp",
    "group", "international", "industries", "trading", "traders", "enterprises", "pharma",
    "pharmaceuticals", "pharmaceutical", "products", "brands", "brand", "services", "solutions",
    "electronics", "cosmetics", "cosmetic", "seeds", "seed", "spices", "foods", "food", "beverages",
    "garments", "textiles", "textile", "mills", "motors", "automobiles", "automobile", "oils",
    "chemicals", "engineering", "technologies", "technology", "systems", "labs", "laboratories",
    # common descriptive words for goods/services
    "cola", "shop", "beauty", "cream", "filters", "filter", "fashion", "foundation", "gents",
    "ladies", "color", "colour", "hair", "makeup", "tea", "rice", "oil", "water", "juice", "spice",
    "bakers", "bakery", "sweets", "restaurant", "kitchen", "clinic", "hospital", "school", "academy",
    "travel", "tours", "estate", "builders", "developers", "autos", "auto", "parts", "mobile",
}

# Common/laudatory words that shouldn't trigger a "contained" match on their own
GENERIC_WORDS = FORM_WORDS | CORPORATE_WORDS | {
    "the", "and", "of", "for", "by", "al", "el", "pakistan", "pak", "original", "collection",
    "foods", "food", "store", "mart", "new", "online", "super", "power", "best", "premium", "gold",
    "golden", "royal", "star", "king", "fresh", "pure", "classic", "special", "smart", "plus", "pro",
    "care", "life", "world", "city", "home", "style", "express", "max", "prime", "global",
}

CONTAINED_WORD_SIM = 0.85  # a word counts as "present" if it is at least this similar to a word in the other mark

# Transliteration / spelling-variant rules applied before phonetic coding (order matters)
SOUND_RULES = [(re.compile(p), r) for p, r in [
    (r"ph", "f"), (r"ck", "k"), (r"qu", "kw"), (r"q", "k"), (r"c(?=[aou]|$|[^eiy])", "k"),
    (r"x", "ks"), (r"z+", "z"), (r"w", "v"), (r"kh", "k"), (r"gh", "g"),
    (r"ee|ea|ie", "i"), (r"oo|ou", "u"), (r"aa", "a"), (r"y(?=[^aeiou]|$)", "i"),
    (r"(.)\1", r"\1"),
]]

# Related classes (both directions). Edit with the client's input.
RELATED_CLASSES = [
    {3, 5, 21}, {3, 44}, {5, 10, 44}, {29, 30, 31, 32, 43}, {32, 33}, {30, 35},
    {9, 38, 42}, {9, 28}, {14, 18, 25, 26}, {7, 12}, {11, 21}, {16, 41}, {36, 35},
]


def _letters(s: str, expand_digits: bool) -> list[str]:
    s = re.sub(r"\([^)]*\)", " ", (s or "").lower())  # drop "(Logo)", "(Word Mark)", "(INDIA)"
    if expand_digits:
        s = re.sub(r"\d", lambda m: " " + DIGITS[m[0]] + " ", s)
    s = re.sub(r"[^a-z ]", " ", s)
    return [w for w in s.split() if w not in FORM_WORDS]


def normalize(s: str) -> str:
    words = _letters(s, expand_digits=True)
    core = [w for w in words if w not in CORPORATE_WORDS]
    # keep the descriptive words if stripping them leaves almost nothing ("N-Gents" must not become "N")
    return " ".join(core if len("".join(core)) >= 3 else words)


def phonetic_spelling(word: str) -> str:
    for pat, rep in SOUND_RULES:
        word = pat.sub(rep, word)
    return word


def sound_codes(norm: str) -> tuple[str, str]:
    """(metaphone codes, phonetic spelling). Metaphone drops vowels, so it's too coarse alone."""
    words = [phonetic_spelling(w) for w in norm.split()]
    return " ".join(doublemetaphone(w)[0] or w for w in words), " ".join(words)


def contained_key(raw: str) -> str:
    # digits are not expanded here, so "U10" doesn't become the word "zero"
    return " ".join(phonetic_spelling(w) for w in _letters(raw, expand_digits=False)
                    if w not in GENERIC_WORDS)


def contained_score(a_key: str, b_key: str) -> float:
    """100 when every distinctive word of one mark is present in the other ("Tara" in "Tara Girl").

    Each word's presence is its best similarity to a word of the other mark; the score is the
    weakest word's presence. The smaller mark must still have MIN_CONTAINED_LEN letters, so a
    lone initial like "N" doesn't count as contained in everything.
    """
    a, b = a_key.split(), b_key.split()
    if not a or not b:
        return 0.0
    best = 0.0
    for small, big in ((a, b), (b, a)):
        if sum(len(w) for w in small) < MIN_CONTAINED_LEN or len(small) >= len(big) + 1:
            continue
        presence = min(max(Levenshtein.normalized_similarity(w, x) for x in big) for w in small)
        if presence >= CONTAINED_WORD_SIM:
            best = max(best, presence * 100)
    return best


def class_relation(client_cls: int | None, entry_classes: list[int]) -> str:
    if client_cls is None or not entry_classes:
        return "other"
    if client_cls in entry_classes:
        return "same"
    for group in RELATED_CLASSES:
        if client_cls in group and group.intersection(entry_classes):
            return "related"
    return "other"


@dataclass
class Match:
    trademark_idx: int
    entry_idx: int
    score: int
    spelling_score: int
    sound_score: int
    contained_score: int
    reason: str
    class_relation: str


def _prep(marks: list[str]):
    norm = [normalize(m) for m in marks]
    codes = [sound_codes(n) for n in norm]
    return {
        "norm": norm,
        "flat": [n.replace(" ", "") for n in norm],
        "meta": [c[0] for c in codes],
        "meta_flat": [c[0].replace(" ", "") for c in codes],
        "phon": [c[1] for c in codes],
        "phon_flat": [c[1].replace(" ", "") for c in codes],
        "contained": [contained_key(m) for m in marks],
    }


def find_matches(client_marks: list[str], client_classes: list[int | None],
                 entry_marks: list[str | None], entry_classes: list[list[int]],
                 threshold: int = THRESHOLD) -> list[Match]:
    """Compare every client mark with every journal mark; return pairs scoring >= threshold."""
    entry_ok = [i for i, m in enumerate(entry_marks) if m and normalize(m)]
    a = _prep(client_marks)
    b = _prep([entry_marks[i] for i in entry_ok])

    def cd(scorer, key, scale=1.0, **kw):
        return process.cdist(a[key], b[key], scorer=scorer, workers=-1, dtype=np.float32, **kw) * scale

    spelling = np.maximum(cd(Levenshtein.normalized_similarity, "flat", 100),
                          cd(fuzz.token_sort_ratio, "norm"))
    # Sound = average of consonant-skeleton match (metaphone) and vowel-aware phonetic spelling
    meta = np.maximum(cd(Levenshtein.normalized_similarity, "meta_flat", 100),
                      cd(fuzz.token_sort_ratio, "meta"))
    phon = np.maximum(cd(Levenshtein.normalized_similarity, "phon_flat", 100),
                      cd(fuzz.token_sort_ratio, "phon"))
    sound = (meta + phon) / 2
    del meta, phon
    # Containment: cheap token_set prefilter, then the strict all-words check on candidates only
    candidates = cd(fuzz.token_set_ratio, "contained") >= THRESHOLD
    contained = np.zeros_like(spelling)
    for i, j in zip(*np.nonzero(candidates)):
        contained[i, j] = contained_score(a["contained"][i], b["contained"][j]) * CONTAINED_DISCOUNT

    # Empty strings (e.g. a mark made only of generic words) must not match anything
    for side, axis in ((a, 0), (b, 1)):
        for key, mat in (("flat", spelling), ("phon_flat", sound)):
            empty = np.array([not v for v in side[key]])
            if empty.any():
                if axis == 0:
                    mat[empty, :] = 0
                else:
                    mat[:, empty] = 0

    final = np.maximum(np.maximum(spelling, sound), contained)
    out = []
    for i, j in zip(*np.nonzero(final >= threshold)):
        scores = {"spelling": spelling[i, j], "sound": sound[i, j], "contained": contained[i, j]}
        reason = max(scores, key=scores.get)
        ej = entry_ok[j]
        out.append(Match(
            trademark_idx=int(i), entry_idx=ej, score=int(round(final[i, j])),
            spelling_score=int(round(spelling[i, j])), sound_score=int(round(sound[i, j])),
            contained_score=int(round(contained[i, j])), reason=reason,
            class_relation=class_relation(client_classes[i], entry_classes[ej]),
        ))
    return out
