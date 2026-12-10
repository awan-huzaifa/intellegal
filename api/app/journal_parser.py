"""Parse a Pakistan IPO Trade Marks Journal PDF into structured entries."""
import bisect
import re
from dataclasses import dataclass, field
from datetime import date

import pymupdf

ENTRY_START = "Advertised under section"
HEADER_RE = re.compile(r"^\s*THE TRADE MARKS JOURNAL \(No\.\s*(\d+)\s+([A-Z]+)\s+(\d{1,2}),\s*(\d{4})\)\s*\d*\s*$", re.M)
PUB_DATE_RE = re.compile(r"Date of Publication:\s*(\d{1,2})-(\d{1,2})-(\d{4})")
# Section headings that end the "Applications Accepted and Advertised" part
SECTION_END_RE = re.compile(r"^\s*(CORRIGENDUM|ERRATA|RECTIFICATION|RENEWALS?|REGISTERED TRADE MARKS)\s*$", re.M)

# Class numbers at the start of each goods section, e.g. "9 Navigational ... . 12 Automobiles"
GOODS_CLASS_RE = re.compile(r"(?:^|[.;]\s+)(\d{1,2})\s+(?=[A-Za-z])")

MONTHS = {m: i for i, m in enumerate(
    ["JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE", "JULY",
     "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER"], 1)}

FIELD_RES = {
    "application_no": re.compile(r"Application No:\s*(\d+)"),
    "mark": re.compile(r"Title\s*(.*?)\s*Class:", re.S),
    "class": re.compile(r"Class:\s*(\d{1,2})"),
    "goods": re.compile(r"Goods or services:\s*(.*?)\s*Name and address\s*of Applicant:", re.S),
    "applicant": re.compile(r"of Applicant:\s*(.*?)\s*Date of filing:", re.S),
    "filing_date": re.compile(r"Date of filing:\s*(\d{1,2})/(\d{1,2})/(\d{4})"),
    "agent": re.compile(r"Agent.s name\s*And address:\s*(.*?)\s*(?:Description of limitations|$)", re.S),
    "disclaimer": re.compile(r"disclaimers\s*imposed:\s*(.*)$", re.S),
}


@dataclass
class JournalMeta:
    journal_no: int | None = None
    journal_date: date | None = None
    publication_date: date | None = None
    page_count: int = 0

    @property
    def opposition_deadline(self) -> date | None:
        d = self.journal_date
        if not d:
            return None
        m = d.month + 2
        y = d.year + (m - 1) // 12
        m = (m - 1) % 12 + 1
        return date(y, m, min(d.day, 28))  # safe day for any month


@dataclass
class JournalEntry:
    application_no: str
    mark: str | None
    cls: int | None
    goods: str | None = None
    applicant: str | None = None
    filing_date: date | None = None
    agent: str | None = None
    disclaimer: str | None = None
    page_no: int | None = None
    classes: list[int] = field(default_factory=list)
    raw: str = field(default="", repr=False)


def _clean(s: str | None) -> str | None:
    if s is None:
        return None
    s = " ".join(s.split())
    return s or None


def parse_journal(path: str) -> tuple[JournalMeta, list[JournalEntry], list[str]]:
    """Return (meta, entries, problems). `problems` lists blocks that could not be parsed."""
    doc = pymupdf.open(path)
    meta = JournalMeta(page_count=doc.page_count)

    pages, starts, pos = [], [], 0
    for page in doc:
        t = page.get_text()
        starts.append(pos)
        pages.append(t)
        pos += len(t) + 1
    full = "\n".join(pages)

    if m := HEADER_RE.search(full):
        meta.journal_no = int(m[1])
        if m[2] in MONTHS:
            meta.journal_date = date(int(m[4]), MONTHS[m[2]], int(m[3]))
    if m := PUB_DATE_RE.search(full):
        meta.publication_date = date(int(m[3]), int(m[2]), int(m[1]))

    full = HEADER_RE.sub("", full.replace("’", "'"))  # remove running page headers
    # header removal shifts offsets slightly; recompute page starts on the cleaned text
    starts, pos = [], 0
    for t in pages:
        starts.append(pos)
        pos += len(HEADER_RE.sub("", t.replace("’", "'"))) + 1

    entries, problems = [], []
    idx = [m.start() for m in re.finditer(re.escape(ENTRY_START), full)]
    for i, s in enumerate(idx):
        e = idx[i + 1] if i + 1 < len(idx) else len(full)
        block = full[s:e]
        if sec := SECTION_END_RE.search(block):
            block = block[: sec.start()]

        got = {k: r.search(block) for k, r in FIELD_RES.items()}
        if not got["application_no"]:
            problems.append(_clean(block[:300]) or "")
            continue
        fd = got["filing_date"]
        try:
            filing = date(int(fd[3]), int(fd[2]), int(fd[1])) if fd else None
        except ValueError:
            filing = None
        cls = int(got["class"][1]) if got["class"] else None
        goods = _clean(got["goods"][1]) if got["goods"] else None
        classes = {int(c) for c in GOODS_CLASS_RE.findall(goods or "") if 1 <= int(c) <= 45}
        if cls:
            classes.add(cls)
        entries.append(JournalEntry(
            application_no=got["application_no"][1],
            mark=_clean(got["mark"][1]) if got["mark"] else None,
            cls=cls,
            classes=sorted(classes),
            goods=goods,
            applicant=_clean(got["applicant"][1]) if got["applicant"] else None,
            filing_date=filing,
            agent=_clean(got["agent"][1]) if got["agent"] else None,
            disclaimer=_clean(got["disclaimer"][1]) if got["disclaimer"] else None,
            page_no=bisect.bisect_right(starts, s),
            raw=block,
        ))
    return meta, entries, problems
