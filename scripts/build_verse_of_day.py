#!/usr/bin/env python3
"""Writes src/data/verseOfDay.ts: the 365 verses shown on the home page, one per day of the year.

Edit THEMES below (add, remove or reorder verses), then run from the repo root:
    python3 scripts/build_verse_of_day.py

Verses are interleaved across themes so a month is not all Psalms. Text comes from the bundled
public/bibles/<TRANSLATION> files, so the home page needs no network request. Every reference is
checked against those files; missing ones are reported and skipped.
"""
import json
import os
import re

TRANSLATION = "BSB"
ROOT = os.path.join(os.path.dirname(__file__), "..")

# Each theme is a list of "BOOK chapter:verse" (book codes as in src/data/books.ts).
THEMES = {
    "Trust and peace": """
PSA 23:1 PSA 46:10 PSA 56:3 PSA 62:1 PSA 91:1 PSA 94:19 PSA 121:1 PSA 121:2 PSA 121:7 PSA 4:8 PSA 16:8 PSA 27:1
PSA 37:5 PSA 55:22 PSA 62:5 PSA 118:6 PSA 125:2 PSA 143:8 ISA 26:3 ISA 41:10 ISA 41:13 ISA 43:2 ISA 30:15 JHN 14:27
JHN 16:33 PHP 4:6 PHP 4:7 1PE 5:7 PRO 3:5 PRO 3:6 PRO 16:3 JER 17:7 JER 29:11 NAM 1:7 DEU 31:6 DEU 31:8 JOS 1:9
2TH 3:3 MAT 6:34 MAT 11:28 MAT 14:27 PSA 3:3 PSA 20:7 PSA 34:4 PSA 112:7 ISA 12:2 ISA 40:29 PSA 73:26 PSA 9:10 PSA 18:2
PSA 28:7 PSA 31:24 PSA 33:20 PSA 34:8 PSA 37:7 PSA 40:1 PSA 46:1 PSA 61:2 PSA 84:11 PSA 138:8 PSA 145:18 PSA 147:3
""",
    "God's love and grace": """
JHN 3:16 JHN 3:17 JHN 15:9 JHN 15:13 ROM 5:8 ROM 8:38 ROM 8:39 1JN 4:8 1JN 4:9 1JN 4:16 1JN 4:19 1JN 3:1 EPH 2:8 EPH 2:9
EPH 2:10 EPH 3:17 ROM 8:1 ROM 8:31 ROM 8:37 ROM 5:1 ROM 5:5 TIT 3:5 2CO 12:9 2CO 5:17 LAM 3:22 LAM 3:23 PSA 103:8
PSA 103:12 PSA 136:1 PSA 86:5 PSA 107:1 PSA 145:8 JER 31:3 ZEP 3:17 ISA 54:10 ISA 43:1 ISA 49:15 NUM 6:24 NUM 6:25 NUM 6:26
EXO 34:6 PSA 36:5 PSA 100:5 PSA 117:2 MIC 7:18 ROM 6:23 1JN 1:9 1JN 5:14 PSA 25:6 PSA 33:5 PSA 63:3 PSA 89:1 PSA 130:7
""",
    "Wisdom for daily life": """
PRO 1:7 PRO 4:23 PRO 10:12 PRO 11:25 PRO 12:25 PRO 15:1 PRO 16:9 PRO 16:24 PRO 17:17 PRO 17:22 PRO 18:10 PRO 18:24
PRO 19:21 PRO 22:6 PRO 27:17 PRO 31:25 PRO 13:20 PRO 3:13 PRO 3:27 PRO 4:7 PRO 14:29 PRO 15:22 PRO 16:18 PRO 21:23
PRO 22:1 PRO 24:16 PRO 25:11 PRO 28:13 PRO 29:25 PRO 12:18 PRO 14:23 PRO 16:32 PRO 19:11 ECC 3:1 ECC 3:11 ECC 4:9
ECC 4:12 ECC 9:10 ECC 12:13 JAS 1:5 JAS 1:19 JAS 1:22 JAS 3:17 JAS 4:8 JAS 4:10 JAS 5:16 PSA 90:12 PSA 111:10 PSA 119:105
PSA 119:11 PSA 119:130 PSA 1:1 PSA 1:2 PSA 1:3 COL 3:23 COL 4:6 EPH 4:29 EPH 4:32
""",
    "Hope and strength": """
ISA 40:31 ISA 40:28 ISA 43:19 ISA 55:8 ISA 55:9 ISA 55:11 ISA 58:11 ISA 61:1 JER 29:12 JER 29:13 JER 33:3 ROM 8:28 ROM 8:18
ROM 12:12 ROM 15:13 ROM 15:4 PHP 4:13 PHP 4:19 PHP 1:6 PHP 3:14 2CO 4:16 2CO 4:18 2CO 5:7 HEB 11:1 HEB 11:6 HEB 12:1
HEB 12:2 HEB 10:23 HEB 13:5 HEB 13:6 HEB 13:8 1PE 5:10 1PE 1:3 PSA 27:14 PSA 30:5 PSA 42:11 PSA 31:24 PSA 130:5 PSA 33:22
PSA 71:14 PSA 119:114 LAM 3:25 HAB 3:19 HAB 3:18 MIC 7:7 ZEC 4:6 NEH 8:10 1CH 16:11 2CH 15:7 2CH 20:15 EXO 14:14
EXO 15:2 EXO 33:14 DEU 33:27 GAL 6:9 2TI 1:7 1CO 15:58 1CO 16:13 EPH 6:10 JOB 19:25 JOB 23:10 JOB 42:2
""",
    "Jesus' words": """
MAT 5:3 MAT 5:4 MAT 5:5 MAT 5:6 MAT 5:7 MAT 5:8 MAT 5:9 MAT 5:14 MAT 5:16 MAT 5:44 MAT 6:6 MAT 6:21 MAT 6:33 MAT 7:7
MAT 7:12 MAT 11:29 MAT 11:30 MAT 18:20 MAT 19:26 MAT 22:37 MAT 22:39 MAT 28:19 MAT 28:20 MAT 17:20 MAT 10:31 MAT 21:22
MAT 24:35 MAT 25:40 MAT 6:14 MAT 6:19 MAT 6:20 MAT 6:25 MAT 7:24 MRK 9:23 MRK 10:27 MRK 10:45 MRK 11:24 MRK 12:30 MRK 12:31
MRK 16:15 LUK 6:31 LUK 6:36 LUK 6:37 LUK 6:38 LUK 10:27 LUK 11:9 LUK 12:7 LUK 12:34 LUK 15:7 LUK 18:27 LUK 19:10 LUK 1:37
LUK 2:10 LUK 2:11 JHN 1:12 JHN 4:24 JHN 6:35 JHN 8:12 JHN 8:32 JHN 10:10 JHN 10:11 JHN 10:27 JHN 11:25 JHN 13:34 JHN 13:35
JHN 14:1 JHN 14:6 JHN 14:15 JHN 15:5 JHN 15:12 JHN 17:3 JHN 20:31 JHN 1:1 JHN 1:5 JHN 1:14
""",
    "Living out faith": """
ROM 12:1 ROM 12:2 ROM 12:9 ROM 12:18 ROM 12:21 ROM 13:10 ROM 10:9 ROM 10:17 ROM 1:16 ROM 3:23 1CO 13:4 1CO 13:7 1CO 13:13
1CO 10:13 1CO 15:57 1CO 2:9 2CO 9:7 2CO 9:8 2CO 3:17 GAL 2:20 GAL 5:1 GAL 5:22 GAL 5:23 GAL 6:2 EPH 4:2 EPH 5:2 EPH 6:11
PHP 2:3 PHP 2:5 PHP 4:4 PHP 4:8 PHP 4:11 COL 3:12 COL 3:13 COL 3:14 COL 3:15 COL 3:16 COL 3:17 1TH 5:11 1TH 5:16 1TH 5:17
1TH 5:18 1TI 4:12 1TI 6:12 2TI 2:15 2TI 3:16 2TI 4:7 HEB 4:12 HEB 4:16 HEB 10:24 HEB 12:14 JAS 1:2 JAS 1:12 JAS 1:17
1PE 2:9 1PE 3:15 1PE 4:8 1PE 5:6 2PE 3:9 2PE 3:18 1JN 3:18 1JN 4:7 1JN 4:18 1JN 5:4 3JN 1:4 JUD 1:24 ACT 1:8
ACT 4:12 ACT 17:28 ACT 20:35 ACT 16:31
""",
    "Praise and creation": """
GEN 1:1 GEN 1:27 GEN 1:31 GEN 2:24 GEN 8:22 GEN 9:13 GEN 12:2 GEN 28:15 GEN 50:20 GEN 18:14 PSA 8:3 PSA 8:4 PSA 19:1
PSA 19:14 PSA 24:1 PSA 29:11 PSA 33:4 PSA 34:1 PSA 63:1 PSA 66:1 PSA 92:1 PSA 95:1 PSA 96:1 PSA 100:1 PSA 100:4 PSA 103:1
PSA 103:2 PSA 118:24 PSA 139:14 PSA 139:23 PSA 150:6 PSA 148:3 PSA 65:11 PSA 104:24 PSA 104:33 PSA 145:3 PSA 147:5
1CH 16:29 1CH 16:34 1CH 29:11 REV 1:8 REV 3:20 REV 21:4 REV 21:5 REV 22:13 REV 4:11 REV 7:17 ISA 6:8 ISA 9:6 ISA 53:5
ISA 64:8 ISA 25:1 JOB 12:10 JOB 1:21 NEH 9:6 NUM 23:19 EXO 3:14 EXO 20:12 DEU 6:4 DEU 6:5 DEU 7:9 DEU 8:3 DEU 10:12
JOS 24:15 JOS 1:8 RUT 1:16 1SA 16:7 1SA 17:47 1SA 12:24 2SA 22:31 1KI 8:56 2CH 7:14 EZR 7:10 EST 4:14 LEV 19:18
DEU 4:29 DEU 30:19 JDG 6:12 PSA 25:4 PSA 32:8 PSA 51:10 PSA 37:4 PSA 37:23 PSA 119:50 PSA 127:1 PSA 133:1 PSA 122:1
MIC 6:8 AMO 5:24 HOS 10:12 JOL 2:28 MAL 3:6 ZEC 9:9 EZK 36:26 DAN 12:3 JER 1:5 JER 17:8 JER 32:27 ISA 30:21 ISA 32:17
ISA 40:8 ISA 53:6 ISA 55:6 ISA 12:3 ISA 9:2 PSA 16:11 PSA 23:4 PSA 23:6 PSA 27:4 PSA 34:18 PSA 42:1 PSA 46:2 PSA 57:1
PSA 84:10 PSA 90:1 PSA 91:2 PSA 91:11 PSA 107:8 PSA 126:3 PSA 136:26 PSA 139:1 PSA 145:9 PSA 149:4
""",
}


# Psalm titles ("For the choirmaster. A Psalm of David.") are part of verse 1 in the source text.
TITLE = re.compile(
    r"^(For the choirmaster|According to|With stringed|A Psalm|A psalm|A Song|A song|Of |A Maskil|A Miktam|A Prayer|A Shiggaion|A Davidic)[^.]*\.\s+"
)


def strip_psalm_title(text: str) -> str:
    while True:
        m = TITLE.match(text)
        if not m or len(text) == m.end():
            return text
        text = text[m.end():]


def main() -> None:
    texts = {}
    for name in sorted(os.listdir(os.path.join(ROOT, "public", "bibles", TRANSLATION))):
        if name.endswith(".json") and name != "books.json":
            with open(os.path.join(ROOT, "public", "bibles", TRANSLATION, name), encoding="utf-8") as fh:
                texts[name[:-5]] = json.load(fh)

    queues = []
    seen = set()
    for theme, raw in THEMES.items():
        q = []
        tokens = raw.split()
        for i in range(0, len(tokens), 2):
            ref = f"{tokens[i]} {tokens[i + 1]}"
            if ref in seen:
                continue
            seen.add(ref)
            book, cv = ref.split(" ")
            c, v = (int(x) for x in cv.split(":"))
            try:
                text = texts[book][c - 1][v - 1].strip()
            except (KeyError, IndexError):
                text = ""
            if book == "PSA":
                text = strip_psalm_title(text)
            if not text:
                print(f"skipping {ref}: not in {TRANSLATION}")
                continue
            if text[0].islower():
                print(f"skipping {ref}: starts mid-sentence")
                continue
            q.append((book, c, v, text))
        queues.append(q)

    # Round-robin across themes so neighbouring days differ in tone.
    out = []
    while any(queues) and len(out) < 365:
        for q in queues:
            if q and len(out) < 365:
                out.append(q.pop(0))
    if len(out) < 365:
        raise SystemExit(f"only {len(out)} verses; add more to THEMES")
    leftover = sum(len(q) for q in queues)

    lines = [
        "// Generated by scripts/build_verse_of_day.py. Edit the script, not this file.",
        f"// Text: {TRANSLATION} (public domain). Day 1 of the year is index 0.",
        "export interface DailyVerse {",
        "  book: string;",
        "  chapter: number;",
        "  verse: number;",
        "  text: string;",
        "}",
        "",
        "export const VERSE_OF_DAY: DailyVerse[] = [",
    ]
    for b, c, v, t in out:
        lines.append(f"  {{ book: {json.dumps(b)}, chapter: {c}, verse: {v}, text: {json.dumps(t, ensure_ascii=False)} }},")
    lines.append("];")
    with open(os.path.join(ROOT, "src", "data", "verseOfDay.ts"), "w", encoding="utf-8") as fh:
        fh.write("\n".join(lines) + "\n")
    with open(os.path.join(ROOT, "public", "verse-of-day.json"), "w", encoding="utf-8") as fh:
        json.dump(
            [{"book": b, "chapter": c, "verse": v, "text": t} for b, c, v, t in out],
            fh,
            ensure_ascii=False,
            separators=(",", ":"),
        )
        fh.write("\n")
    print(f"wrote {len(out)} verses ({leftover} spare)")


if __name__ == "__main__":
    main()
