#!/usr/bin/env python3
"""Build the bundled dictionary file for Chinese Brain.

Inputs (downloaded into .cache/ on first run):
  - CC-CEDICT (MDBG), CC BY-SA 4.0
  - MOE Revised Mandarin Dictionary (教育部重編國語辭典修訂本) via g0v/moedict-data,
    CC BY-ND 3.0 TW. Used, unchanged, for its pinyin (Taiwan standard readings), which
    readings it marks as only a 又音/讀音 of another, and which words it labels as
    used in mainland China (大陸地區…). No MOE wording is copied into the output.
  - wordfreq (Zipf frequencies, CC BY-SA 4.0) and pypinyin (MIT; its everyday reading of
    a word decides between CC-CEDICT entries), installed with pip
  - data-src/tocfl.tsv (TOCFL levels, from LingLook, GPL-3.0)
  - data-src/dict-overrides.tsv (hand-checked fixes rules can't decide)

The dictionary is Taiwan-first: every reading is the Taiwan one, the entry shown first is the
everyday reading, and definitions don't talk about "Taiwan pronunciation" or label Taiwan
senses "(Tw)" (Taiwan is the default); words only used in mainland China say so instead.

Output: static/data/dict.tsv.gz, one entry per line, a headword's entries together, the
main one first:
  trad  simp  pinyin  tw_pinyin  defs  zipf  tocfl
  pinyin / tw_pinyin are numbered ("xing1 qi1"); tw_pinyin is empty when the
  Taiwan reading is the same. zipf is Zipf*10 as an integer (0 when unknown).

Usage: python3 scripts/build_data.py [--report FILE]   (needs: pip install wordfreq pypinyin)
"""
import collections
import gzip
import io
import json
import lzma
import math
import os
import re
import sys
import unicodedata
import urllib.request
import zipfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from american import definition as american  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, ".cache")
OUT = os.path.join(ROOT, "static", "data", "dict.tsv.gz")
OVERRIDES = os.path.join(ROOT, "data-src", "dict-overrides.tsv")

CEDICT_URL = "https://www.mdbg.net/chinese/export/cedict/cedict_1_0_ts_utf-8_mdbg.zip"
MOE_URL = "https://raw.githubusercontent.com/g0v/moedict-data/master/dict-revised.json.xz"


def fetch(url, name):
    os.makedirs(CACHE, exist_ok=True)
    path = os.path.join(CACHE, name)
    if not os.path.exists(path):
        print("downloading", url, file=sys.stderr)
        with urllib.request.urlopen(url, timeout=120) as r, open(path, "wb") as f:
            f.write(r.read())
    return path


TONE_MARKS = {
    "ā": ("a", 1), "á": ("a", 2), "ǎ": ("a", 3), "à": ("a", 4),
    "ē": ("e", 1), "é": ("e", 2), "ě": ("e", 3), "è": ("e", 4),
    "ī": ("i", 1), "í": ("i", 2), "ǐ": ("i", 3), "ì": ("i", 4),
    "ō": ("o", 1), "ó": ("o", 2), "ǒ": ("o", 3), "ò": ("o", 4),
    "ū": ("u", 1), "ú": ("u", 2), "ǔ": ("u", 3), "ù": ("u", 4),
    "ǖ": ("u:", 1), "ǘ": ("u:", 2), "ǚ": ("u:", 3), "ǜ": ("u:", 4), "ü": ("u:", 0),
    "ê": ("e", 0), "ề": ("e", 4), "ế": ("e", 2),
}


def marked_to_numbered(syl):
    """'xīng' -> 'xing1', 'de' -> 'de5'."""
    tone = 5
    out = []
    for ch in unicodedata.normalize("NFC", syl):
        if ch in TONE_MARKS:
            base, t = TONE_MARKS[ch]
            out.append(base)
            if t:
                tone = t
        else:
            out.append(ch)
    s = "".join(out).lower()
    if not re.fullmatch(r"[a-z:]+", s):
        return None
    return s + str(tone)


# ---------------------------------------------------------------------------- MOE

NUM = "一二三四五六七八九十"
# "(一)之又音。" — this reading is only an alternative (又音) or the literary reading (讀音) of
# another one. 語音 (the colloquial reading, 們 men vs mén) is left alone: it is what people say.
SECONDARY = re.compile(r"^(?:\(([一二三四五六七八九十])\)|[㈠-㈩])?\s*之(又音|讀音)。?$")
MAINLAND = re.compile(r"^(?:特指|今)?大陸地區")
SEE = re.compile(r"參見「([^」]{1,8})」條")


class Moe:
    """Per word: the MOE readings, which of them only stand in for another, and mainland-only words."""

    def __init__(self, data):
        self.readings = {}  # word -> [numbered]
        self.primary = {}  # (word, numbered) -> the reading it is a 又音/讀音 of
        self.ndefs = {}  # (word, numbered) -> number of senses
        self.mainland = {}  # word -> Taiwan word ("" when none is named)
        self.colloquial = set()  # (word, numbered) MOE gives as the 語音 of another reading
        self.pointer = set()  # (word, numbered) whose senses only point elsewhere (參見「咧咧」條)
        for e in data:
            title = e.get("title", "")
            if "{" in title:
                continue
            hs = []
            for h in e.get("heteronyms", []):
                p = h.get("pinyin")
                if not p:
                    continue
                # Drop punctuation inside phrases, keep syllables only.
                sylls = [s for s in re.split(r"[\s，；、,·\-]+", re.sub(r"（[^）]*）|\([^)]*\)", "", p)) if s]
                nums = [marked_to_numbered(s) for s in sylls]
                if not nums or any(n is None for n in nums):
                    continue
                hs.append((" ".join(nums), [d.get("def", "") for d in h.get("definitions", [])]))
            if not hs:
                continue
            self.readings[title] = [r for r, _ in hs]
            for r, defs in hs:
                self.ndefs[(title, r)] = self.ndefs.get((title, r), 0) + len(defs)
            # The heteronyms' order in the data isn't MOE's numbering, so "(一)之又音" is matched by
            # sound: the main reading of the same syllables (期 qī -> qí), else the one with most senses.
            second = {r: SECONDARY.match(defs[0].strip()) for r, defs in hs if defs and all(SECONDARY.match(d.strip()) for d in defs)}
            for r, defs in hs:
                if any(re.match(r"^(?:\([一二三四五六七八九十]\)|[㈠-㈩])?[\s\d、]*(?:之|的)語音", d.strip()) for d in defs[:1]):
                    self.colloquial.add((title, r))
            mains = [x for x, _ in hs if x not in second]
            for r, defs in hs:
                if defs and all(d.startswith("參見") for d in defs):
                    self.pointer.add((title, r))
            for r, m in second.items():
                cands = [x for x in mains if len(x.split()) == len(r.split())]
                # Closest in sound (稱 chèn -> chèng, not chēng), then the one with most senses.
                pick = min(cands, key=lambda x: (distance(toneless(x), toneless(r)), x[-1] != r[-1], -self.ndefs[(title, x)]), default=None)
                if pick and pick != r:
                    self.primary[(title, r)] = pick
            defs = [d for _, dd in hs for d in dd]
            if defs and all(MAINLAND.match(d) for d in defs):
                tw = ""
                for d in defs:
                    m = SEE.search(d) or re.fullmatch(r"大陸地區(?:指|稱|用語，指)([一-鿿]{2,5})。", d)
                    if m:
                        tw = m.group(1)
                        break
                self.mainland[title] = tw

    def main(self, word, numbered):
        """The reading MOE gives as standard when `numbered` is only its 又音/讀音."""
        return self.primary.get((word, numbered), numbered)


def load_moe():
    path = fetch(MOE_URL, "dict-revised.json.xz")
    with lzma.open(path, "rt", encoding="utf-8") as f:
        return Moe(json.load(f))


# ---------------------------------------------------------------------------- readings

CEDICT_RE = re.compile(r"^(\S+) (\S+) \[([^\]]*)\] /(.*)/\s*$")


def spaced(p):
    """'da4xia4' -> 'da4 xia4' (CC-CEDICT notes sometimes run syllables together)."""
    return re.sub(r"(?<=[1-5])(?=[a-zA-Z])", " ", p.replace("-", " ")).strip()


def fits(cedict, moe):
    """Same tones, syllable by syllable, a neutral tone matching any (那裡 na4 li5 ~ nà lǐ, not nǎ lǐ)."""
    a, b = cedict.split(), moe.split()
    return len(a) == len(b) and all(x == y or (x.endswith("5") and x[:-1] == y[:-1]) for x, y in zip(a, b))


def distance(a, b):
    """Edit distance between two toneless readings."""
    d = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        prev, d[0] = d[0], i
        for j, cb in enumerate(b, 1):
            prev, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, prev + (ca != cb))
    return d[-1]


def toneless(p):
    return re.sub(r"[1-5]", "", p.lower()).replace("v", "u:")


def taiwan_reading(trad, pinyin, defs, moe):
    """Return a numbered Taiwan pinyin if it differs from the CEDICT one."""
    m = re.search(r"(?:^|/)Taiwan pr\. \[([^\]]+)\]", defs)
    cands = moe.readings.get(trad, [])
    pl = pinyin.lower()
    if cands:
        tl = toneless(pl)
        same_sylls = [c for c in cands if toneless(c) == tl]
        if same_sylls:
            if pl in same_sylls:
                # 期 qī is only MOE's 又音 of qí, 血 xuè the 讀音 of xiě: Taiwan says the main one.
                main = moe.main(trad, pl)
                return main if main != pl else ""
            # Readings MOE gives only as a 又音/讀音 of another don't count.
            same_sylls = list(dict.fromkeys(moe.main(trad, c) for c in same_sylls))
            if len(same_sylls) == 1:
                return same_sylls[0]
            # Several (好處 hao3 chu5: MOE hǎochǔ and hǎochù): decided in main(), once the
            # word's other entries are known.
            return "~" + "|".join(same_sylls)
        if m:
            return spaced(m.group(1).lower())
        # Different syllables (e.g. 垃圾 la1 ji1 vs le4 se4). Only trust the MOE
        # reading when the word has a single MOE reading and CEDICT has no other
        # entry that already matches it; that check happens in main().
        if len(cands) == 1 and len(cands[0].split()) == len(pl.split()):
            return "?" + cands[0]
        return ""
    if m:
        return spaced(m.group(1).lower())
    return ""


# ---------------------------------------------------------------------------- definitions

PR_KINDS = r"(?:Taiwan|also|colloquial|Beijing|ancient|old|often|commonly|Tw)"
# A whole sense that is only a pronunciation note: "Taiwan pr. [pang2], [bang1]", "also pr. [sha4]".
PR_SENSE = re.compile(r"^\(?" + PR_KINDS + r" pr\. .*$")
# A note inside a sense: "(Taiwan pr. [han4])", "(colloquial pr. [nei4])", "; Taiwan pr. [an1]".
PR_NOTE = re.compile(r"\s*\(" + PR_KINDS + r" pr\. \[([^\]]+)\][^)]*\)|[;,]?\s*\b" + PR_KINDS + r" pr\. \[[^\]]+\](?:\s*or \[[^\]]+\])?")
TW_NOTE = re.compile(r"\(Taiwan pr\. \[([^\]]+)\]")
# "(Tw)", "(Taiwan)", "(HK, Tw)", "(Tw, HK)": Taiwan is the default here.
TW_LABEL = re.compile(r"\((?:HK, |Tw, )?(?:Tw|Taiwan)(?:, HK|, PRC)?\)\s*")
TW_TAG = re.compile(r"\((?:HK, |Tw, )?(?:Tw|Taiwan)(?:, HK|, PRC)?\)")


def clean_sense(d):
    """A sense without pronunciation notes and Taiwan labels ("" when nothing is left)."""
    if PR_SENSE.match(d):
        return ""
    d = PR_NOTE.sub("", d)
    d = TW_LABEL.sub("", d)
    d = re.sub(r"\bTaiwan variant of\b", "variant of", d)
    d = re.sub(r"\(PRC\)", "(mainland China)", d).replace("(PRC equivalent:", "(mainland China equivalent:")
    d = re.sub(r"\s{2,}", " ", d).strip()
    return "" if d in ("", "()") else d


def is_tw_sense(d):
    return bool(TW_TAG.search(d))


TW_WORDS = os.path.join(ROOT, "site", "src", "cbp", "taiwan-words.ts")


def write_taiwan_words(words):
    """The definitions no longer say "(Tw)", so Plus's lane rule (engine.ts brainEntry) reads this list instead."""
    with open(TW_WORDS, "w", encoding="utf-8") as f:
        f.write("// Written by scripts/build_data.py: words with a sense CC-CEDICT labels as Taiwan's (the shipped\n")
        f.write("// dictionary drops those labels). Plus puts these in its Taiwan lane. Don't edit by hand.\n")
        f.write("export const TAIWAN_WORDS = new Set(" + json.dumps(" ".join(sorted(words)), ensure_ascii=False) + ".split(' '));\n")


# ---------------------------------------------------------------------------- overrides

def load_overrides():
    """data-src/dict-overrides.tsv: op, word, reading, value (tab-separated; # comments)."""
    ov = collections.defaultdict(list)
    if not os.path.exists(OVERRIDES):
        return ov
    with open(OVERRIDES, encoding="utf-8") as f:
        for n, line in enumerate(f, 1):
            line = line.split("#", 1)[0].rstrip()
            if not line.strip():
                continue
            parts = [p.strip() for p in line.split("\t")]
            parts += [""] * (4 - len(parts))
            op, word, reading, value = parts[:4]
            if op not in ("main", "tw", "defs", "drop", "front", "mainland"):
                sys.exit(f"{OVERRIDES}:{n}: unknown op {op!r}")
            ov[op].append((word, reading.lower(), value))
    return ov


# ---------------------------------------------------------------------------- main reading

LOW_VALUE = re.compile(r"^(old )?variant of|^see |^surname |^used in |^\(old\)|^archaic ", re.I)
POINTER = re.compile(r"^(old )?variant of|^see |^(also written|same as) ", re.I)
DATED = re.compile(r"^\((archaic|classical|literary|old|dated|old usage)\)", re.I)


def everyday(word):
    """pypinyin's reading of a word (numbered, CEDICT style), its guess at the everyday one."""
    from pypinyin import Style, pinyin
    out = pinyin(word, style=Style.TONE3, neutral_tone_with_five=True, heteronym=False, errors=lambda x: ["?"] * len(x))
    return " ".join(x[0] for x in out).replace("v", "u:").lower()


def reading(e):
    return (e[3] or e[2]).lower()


def order_entries(word, es, main_override, moe):
    """A headword's entries, the one to show first at the front."""
    pp = everyday(word) if len([e for e in es if not e[2][:1].isupper()]) > 1 else ""

    def key(ie):
        i, e = ie
        d = e[4]
        pen = 0
        if e[2][:1].isupper():
            pen += 4  # proper noun
        if LOW_VALUE.search(d[0]):
            pen += 8
        if all(POINTER.search(x) for x in d):
            pen += 8
        if DATED.search(d[0]):
            pen += 2
        forced = 0 if main_override and main_override in (reading(e), e[2].lower()) else 1
        # pypinyin reads the mainland way: compare with CC-CEDICT's reading, not the Taiwan one.
        common = 0 if pp and (e[2].lower() == pp or reading(e) == pp) else 1
        # Then the word's MOE reading with the most senses (惡心 ěxin 2, èxīn 1); not for single
        # characters, where old senses pile up (那 nuó 5, nà 2).
        senses = -moe.ndefs.get((word, reading(e)), 0) if len(word) > 1 else 0
        return (forced, pen, common, senses, -len(d) if len(word) == 1 else 0, i)

    return [e for _, e in sorted(enumerate(es), key=key)]


# ---------------------------------------------------------------------------- build

XREF = re.compile(r"([^\s\[|,;(/]+)(?:\|([^\s\[,;/]+))?\[([a-zA-Z0-9:, ]+)\]")


def main():
    report = None
    if "--report" in sys.argv:
        report = open(sys.argv[sys.argv.index("--report") + 1], "w", encoding="utf-8")
    try:
        from wordfreq import get_frequency_dict
        import pypinyin  # noqa: F401
    except ImportError:
        sys.exit("pip install wordfreq pypinyin")
    freq = get_frequency_dict("zh", "best")

    tocfl = {}
    with open(os.path.join(ROOT, "data-src", "tocfl.tsv"), encoding="utf-8") as f:
        for line in f:
            if line.startswith("#") or not line.strip():
                continue
            w, lvl = line.rstrip("\n").split("\t")
            tocfl.setdefault(w, int(lvl))

    moe = load_moe()
    print("MOE words:", len(moe.readings), file=sys.stderr)
    ov = load_overrides()

    zpath = fetch(CEDICT_URL, "cedict.zip")
    with zipfile.ZipFile(zpath) as z:
        text = z.read("cedict_ts.u8").decode("utf-8")

    stats = collections.Counter()
    entries = []
    by_trad = {}
    for line in text.splitlines():
        if line.startswith("#"):
            continue
        m = CEDICT_RE.match(line)
        if not m:
            continue
        trad, simp, pinyin, defs = m.groups()
        tw = taiwan_reading(trad, pinyin, defs, moe)
        f = freq.get(simp, 0.0)
        zipf = int(round((math.log10(f) + 9) * 10)) if f > 0 else 0
        e = [trad, simp, pinyin, tw, defs.split("/"), zipf, tocfl.get(trad, 0)]
        entries.append(e)
        by_trad.setdefault(trad, []).append(e)

    # Resolve the uncertain "different syllables" readings: keep the MOE reading
    # only if no sibling entry of the same word already has it.
    for e in entries:
        if e[3].startswith("?"):
            cand = e[3][1:]
            if any(s[2].lower() == cand or s[3] == cand for s in by_trad[e[0]] if s is not e):
                e[3] = ""
            else:
                e[3] = cand
                stats["tw_syllables"] += 1
        elif e[3].startswith("~"):
            # A reading another entry of the word already has is that entry's; of the rest, the
            # one with clearly more senses in MOE (好處 hǎochù 6 vs hǎochǔ 2).
            taken = {x for s in by_trad[e[0]] if s is not e for x in (s[2].lower(), s[3])}
            left = [c for c in e[3][1:].split("|") if c not in taken and fits(e[2].lower(), c) and (e[0], c) not in moe.pointer]
            n = sorted(((moe.ndefs.get((e[0], c), 0), c) for c in left), reverse=True)
            if len(n) == 1 or (len(n) > 1 and n[0][0] > n[1][0]):
                e[3] = n[0][1]
                stats["tw_ambiguous_resolved"] += 1
            else:
                e[3] = ""
        if e[3] == e[2].lower():
            e[3] = ""

    # Senses CC-CEDICT says are read another way in Taiwan move to that reading
    # (多 "how" -> duó, 會 "a moment" -> huǐ), when MOE has it as a reading of its own.
    for trad, es in list(by_trad.items()):
        for e in list(es):
            keep = []
            for d in e[4]:
                m = TW_NOTE.search(d)
                if not m or PR_SENSE.match(d):
                    keep.append(d)
                    continue
                target = spaced(m.group(1).lower())
                moe_ok = (target in moe.readings.get(trad, []) and moe.main(trad, target) == target
                          and (trad, target) not in moe.colloquial)
                if not moe_ok and trad in moe.readings:
                    keep.append(d)  # MOE disagrees (和 hàn is only a colloquial reading): note just goes
                    continue
                if len(target.split()) != len(e[2].split()) or target == reading(e):
                    keep.append(d)
                    continue
                stats["sense_moved"] += 1
                home = next((x for x in es if reading(x) == target), None)
                if home is None:
                    home = [e[0], e[1], target, "", [], e[5], e[6]]
                    es.insert(es.index(e) + 1, home)
                    entries.append(home)
                home[4].append(d)
            e[4] = keep

    # Definitions: no pronunciation notes, no Taiwan labels; Taiwan senses first where reviewed.
    front = {w for w, _, _ in ov["front"]}
    tw_words = set()  # words with a sense CC-CEDICT marks as Taiwan's: Plus files them in its Taiwan lane
    for e in entries:
        # "(in data tables) row; (Tw) column": the Taiwan item is a sense of its own.
        e[4] = [x for d in e[4] for x in re.split(r";\s*(?=\((?:HK, )?Tw[,)])", d)]
        before = list(e[4])
        tw_first = []
        rest = []
        for d in e[4]:
            c = clean_sense(d)
            if not c:
                continue
            (tw_first if (e[0] in front and is_tw_sense(d)) else rest).append(c)
        e[4] = list(dict.fromkeys(tw_first + rest))
        if any(re.search(r"\bpr\. \[", d) and not re.search(r"Tai-lo pr\.", d) for d in before):
            stats["pr_note_entries"] += 1
        if any(is_tw_sense(d) for d in before):
            stats["tw_label_entries"] += 1
            tw_words.add(e[0])

    # Hand-checked fixes.
    def pick(word, rd):
        """The word's entries read `rd`, a proper noun (兆 Zhao4, the surname) only if nothing else is."""
        hit = [e for e in by_trad.get(word, []) if rd in (reading(e), e[2].lower())]
        return [e for e in hit if not e[2][:1].isupper()] or hit

    for word, rd, value in ov["tw"]:
        hit = [e for e in by_trad.get(word, []) if e[2].lower() == rd]
        if not hit:
            sys.exit(f"override tw: no entry {word} [{rd}]")
        for e in hit:
            e[3] = "" if value.lower() == rd else value.lower()
    for word, rd, value in ov["defs"]:
        hit = pick(word, rd)
        if not hit:
            sys.exit(f"override defs: no entry {word} [{rd}]")
        hit[0][4] = value.split("/")
        for e in hit[1:]:
            e[4] = []
    for word, rd, _ in ov["drop"]:
        hit = pick(word, rd)
        if not hit:
            sys.exit(f"override drop: no entry {word} [{rd}]")
        for e in hit:
            e[4] = []

    # Two entries now read the same (血 xuè became xiě, beside CC-CEDICT's "xiě: see 血[xue4]"):
    # pointers to the headword itself go, and an entry left empty goes.
    for trad, es in by_trad.items():
        if len(es) < 2:
            continue
        for e in es:
            # Only a pointer to this very form: one to another simplified form (餘|余 from 馀) stays.
            selfref = [d for d in e[4] if re.match(r"^(see|variant of|old variant of|colloquial pr\. of|also written) " + re.escape(trad) + r"(?:\|" + re.escape(e[1]) + r")?\[", d)]
            if selfref:
                e[4] = [d for d in e[4] if d not in selfref]
                stats["self_pointer_removed"] += 1
                if report:
                    report.write(f"selfref\t{trad}\t{reading(e)}\t{'/'.join(selfref)}\t{'/'.join(e[4])}\n")
    dropped = sum(1 for e in entries if not e[4])
    stats["entries_dropped"] = dropped
    entries = [e for e in entries if e[4]]
    by_trad = {}
    for e in entries:
        by_trad.setdefault(e[0], []).append(e)

    # Cross-references read the Taiwan way too: "see 星期[xing1 qi1]" -> [xing1 qi2].
    def fix_ref(m):
        t, s, p = m.group(1), m.group(2), m.group(3)
        if "," in p:
            return m.group(0)
        hit = [e for e in by_trad.get(t, []) if e[2].lower() == p.lower()]
        if len(hit) == 1 and hit[0][3]:
            new = hit[0][3]
            if p[:1].isupper():
                new = new[:1].upper() + new[1:]
            stats["xref_reading_fixed"] += 1
            return f"{t}{'|' + s if s else ''}[{new}]"
        return m.group(0)

    for e in entries:
        e[4] = [XREF.sub(fix_ref, d) for d in e[4]]

    # Mainland-only words say so, with the Taiwan word. MOE's 大陸地區 list is taken only where it
    # names the Taiwan word (軟件 -> 軟體): many of its others (高鐵, 冰淇淋, 熱點) are Taiwan's too now.
    label = {w: (v or moe.mainland.get(w, "")) for w, _, v in ov["mainland"]}
    for w, tw in moe.mainland.items():
        if w in by_trad and tw in by_trad and tw != w:
            label.setdefault(w, tw)
    for w, tw in label.items():
        for e in by_trad.get(w, []):
            if e[2][:1].isupper() or e[4][0].startswith("(mainland China)"):
                continue
            e[4][0] = "(mainland China) " + re.sub(r"^\((PRC|mainland China)\)\s*", "", e[4][0])
            if tw and tw != w and tw in by_trad and not any(tw in d for d in e[4]):
                tr = by_trad[tw][0]
                e[4].append(f"Taiwan: {tw}|{tr[1]}[{reading(tr)}]" if tr[1] != tw else f"Taiwan: {tw}[{reading(tr)}]")
            stats["mainland_labeled"] += 1

    # The everyday reading first.
    mains = {w: r for w, r, _ in ov["main"]}
    for w, r in mains.items():
        if not any(r in (reading(e), e[2].lower()) for e in by_trad.get(w, [])):
            sys.exit(f"override main: no entry {w} [{r}]")
    out = []
    seen = set()
    for e in entries:
        if e[0] in seen:
            continue
        seen.add(e[0])
        es = by_trad[e[0]]
        if len(es) > 1:
            ordered = order_entries(e[0], es, mains.get(e[0]), moe)
            if e[0] in mains and ordered[0][2][:1].isupper():
                # Chosen as the everyday sense (佛 Fó, Buddha): not a name, so it isn't ranked like one.
                ordered[0][2] = ordered[0][2][:1].lower() + ordered[0][2][1:]
            if ordered[0] is not es[0]:
                stats["main_changed"] += 1
                if report:
                    report.write(f"main\t{e[0]}\t{reading(es[0])}\t{reading(ordered[0])}\t{e[5]}\n")
            es = ordered
        out.extend(es)

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    buf = io.StringIO()
    buf.write("# CC-CEDICT (MDBG, CC BY-SA 4.0); Taiwan readings: MOE 重編國語辭典修訂本 (CC BY-ND 3.0 TW); frequency: wordfreq (CC BY-SA 4.0); TOCFL levels via LingLook\n")
    for e in out:
        defs = american("/".join(e[4]).replace("\t", " "))  # American spelling in the definitions
        buf.write("\t".join(str(x) for x in [e[0], e[1], e[2], e[3], defs, e[5], e[6]]) + "\n")
    with gzip.open(OUT, "wb", compresslevel=9) as f:
        f.write(buf.getvalue().encode("utf-8"))
    write_taiwan_words(tw_words)
    tw_n = sum(1 for e in out if e[3])
    print(f"{len(out)} entries, {tw_n} with a Taiwan reading; " + ", ".join(f"{k} {v}" for k, v in sorted(stats.items()))
          + f"; {os.path.getsize(OUT)/1e6:.2f} MB -> {OUT}", file=sys.stderr)


if __name__ == "__main__":
    main()
