# Site map

Every page of https://mybible.space/. Made by `node scripts/build_sitemap.mjs` on 2026-12-18; run it again after adding a page or a book.

```
/                                   Home: greeting, verse of the day, Read and Community tabs
├── /community/                     Community: verses readers shared
├── /tools/                         Free everyday tools (pre-built and indexed)
│   └── /tools/{TOOL}/              Word counter, unit converter, percentage, tip, password, age and countdown tools
├── /books/                         Bible: Old and New Testament book list
│   └── /books/{BOOK}/              Chapter grid for one book (66 pages, pre-built)
│       └── /read/{BOOK}/{CH}/      A chapter (1189 pages, pre-built with the text)
│           └── /read/{BOOK}/{CH}/{VERSE}   Same chapter, opened at a verse
├── /settings/                      Text size, light/dark, first name, account (not indexed)
├── /signin/                        Sign in (not indexed)
├── /signup/                        Create an account (not indexed)
└── /reset/?email=…                 Forgot password (not indexed)
```

Old `#/read/JHN/3` links still work: the app moves them to `/read/JHN/3`.

## Search engines

`npm run build` pre-builds a real HTML page for every book and chapter, with its own title, description, canonical address,
link-preview tags and the Bible text, then writes `sitemap.xml` (every indexable page) and `robots.txt`. The canonical
address is `SITE_URL` (default https://mybible.space/), so copies on other hosts (such as GitHub Pages) are not counted twice.

## Bible

### Old Testament (39 books, 929 chapters)

| Book | Chapters | Chapter list | Chapter 1 |
| --- | ---: | --- | --- |
| Genesis | 50 | [/books/GEN/](https://mybible.space/books/GEN/) | [/read/GEN/1/](https://mybible.space/read/GEN/1/) |
| Exodus | 40 | [/books/EXO/](https://mybible.space/books/EXO/) | [/read/EXO/1/](https://mybible.space/read/EXO/1/) |
| Leviticus | 27 | [/books/LEV/](https://mybible.space/books/LEV/) | [/read/LEV/1/](https://mybible.space/read/LEV/1/) |
| Numbers | 36 | [/books/NUM/](https://mybible.space/books/NUM/) | [/read/NUM/1/](https://mybible.space/read/NUM/1/) |
| Deuteronomy | 34 | [/books/DEU/](https://mybible.space/books/DEU/) | [/read/DEU/1/](https://mybible.space/read/DEU/1/) |
| Joshua | 24 | [/books/JOS/](https://mybible.space/books/JOS/) | [/read/JOS/1/](https://mybible.space/read/JOS/1/) |
| Judges | 21 | [/books/JDG/](https://mybible.space/books/JDG/) | [/read/JDG/1/](https://mybible.space/read/JDG/1/) |
| Ruth | 4 | [/books/RUT/](https://mybible.space/books/RUT/) | [/read/RUT/1/](https://mybible.space/read/RUT/1/) |
| 1 Samuel | 31 | [/books/1SA/](https://mybible.space/books/1SA/) | [/read/1SA/1/](https://mybible.space/read/1SA/1/) |
| 2 Samuel | 24 | [/books/2SA/](https://mybible.space/books/2SA/) | [/read/2SA/1/](https://mybible.space/read/2SA/1/) |
| 1 Kings | 22 | [/books/1KI/](https://mybible.space/books/1KI/) | [/read/1KI/1/](https://mybible.space/read/1KI/1/) |
| 2 Kings | 25 | [/books/2KI/](https://mybible.space/books/2KI/) | [/read/2KI/1/](https://mybible.space/read/2KI/1/) |
| 1 Chronicles | 29 | [/books/1CH/](https://mybible.space/books/1CH/) | [/read/1CH/1/](https://mybible.space/read/1CH/1/) |
| 2 Chronicles | 36 | [/books/2CH/](https://mybible.space/books/2CH/) | [/read/2CH/1/](https://mybible.space/read/2CH/1/) |
| Ezra | 10 | [/books/EZR/](https://mybible.space/books/EZR/) | [/read/EZR/1/](https://mybible.space/read/EZR/1/) |
| Nehemiah | 13 | [/books/NEH/](https://mybible.space/books/NEH/) | [/read/NEH/1/](https://mybible.space/read/NEH/1/) |
| Esther | 10 | [/books/EST/](https://mybible.space/books/EST/) | [/read/EST/1/](https://mybible.space/read/EST/1/) |
| Job | 42 | [/books/JOB/](https://mybible.space/books/JOB/) | [/read/JOB/1/](https://mybible.space/read/JOB/1/) |
| Psalms | 150 | [/books/PSA/](https://mybible.space/books/PSA/) | [/read/PSA/1/](https://mybible.space/read/PSA/1/) |
| Proverbs | 31 | [/books/PRO/](https://mybible.space/books/PRO/) | [/read/PRO/1/](https://mybible.space/read/PRO/1/) |
| Ecclesiastes | 12 | [/books/ECC/](https://mybible.space/books/ECC/) | [/read/ECC/1/](https://mybible.space/read/ECC/1/) |
| Song of Solomon | 8 | [/books/SNG/](https://mybible.space/books/SNG/) | [/read/SNG/1/](https://mybible.space/read/SNG/1/) |
| Isaiah | 66 | [/books/ISA/](https://mybible.space/books/ISA/) | [/read/ISA/1/](https://mybible.space/read/ISA/1/) |
| Jeremiah | 52 | [/books/JER/](https://mybible.space/books/JER/) | [/read/JER/1/](https://mybible.space/read/JER/1/) |
| Lamentations | 5 | [/books/LAM/](https://mybible.space/books/LAM/) | [/read/LAM/1/](https://mybible.space/read/LAM/1/) |
| Ezekiel | 48 | [/books/EZK/](https://mybible.space/books/EZK/) | [/read/EZK/1/](https://mybible.space/read/EZK/1/) |
| Daniel | 12 | [/books/DAN/](https://mybible.space/books/DAN/) | [/read/DAN/1/](https://mybible.space/read/DAN/1/) |
| Hosea | 14 | [/books/HOS/](https://mybible.space/books/HOS/) | [/read/HOS/1/](https://mybible.space/read/HOS/1/) |
| Joel | 3 | [/books/JOL/](https://mybible.space/books/JOL/) | [/read/JOL/1/](https://mybible.space/read/JOL/1/) |
| Amos | 9 | [/books/AMO/](https://mybible.space/books/AMO/) | [/read/AMO/1/](https://mybible.space/read/AMO/1/) |
| Obadiah | 1 | [/books/OBA/](https://mybible.space/books/OBA/) | [/read/OBA/1/](https://mybible.space/read/OBA/1/) |
| Jonah | 4 | [/books/JON/](https://mybible.space/books/JON/) | [/read/JON/1/](https://mybible.space/read/JON/1/) |
| Micah | 7 | [/books/MIC/](https://mybible.space/books/MIC/) | [/read/MIC/1/](https://mybible.space/read/MIC/1/) |
| Nahum | 3 | [/books/NAM/](https://mybible.space/books/NAM/) | [/read/NAM/1/](https://mybible.space/read/NAM/1/) |
| Habakkuk | 3 | [/books/HAB/](https://mybible.space/books/HAB/) | [/read/HAB/1/](https://mybible.space/read/HAB/1/) |
| Zephaniah | 3 | [/books/ZEP/](https://mybible.space/books/ZEP/) | [/read/ZEP/1/](https://mybible.space/read/ZEP/1/) |
| Haggai | 2 | [/books/HAG/](https://mybible.space/books/HAG/) | [/read/HAG/1/](https://mybible.space/read/HAG/1/) |
| Zechariah | 14 | [/books/ZEC/](https://mybible.space/books/ZEC/) | [/read/ZEC/1/](https://mybible.space/read/ZEC/1/) |
| Malachi | 4 | [/books/MAL/](https://mybible.space/books/MAL/) | [/read/MAL/1/](https://mybible.space/read/MAL/1/) |

### New Testament (27 books, 260 chapters)

| Book | Chapters | Chapter list | Chapter 1 |
| --- | ---: | --- | --- |
| Matthew | 28 | [/books/MAT/](https://mybible.space/books/MAT/) | [/read/MAT/1/](https://mybible.space/read/MAT/1/) |
| Mark | 16 | [/books/MRK/](https://mybible.space/books/MRK/) | [/read/MRK/1/](https://mybible.space/read/MRK/1/) |
| Luke | 24 | [/books/LUK/](https://mybible.space/books/LUK/) | [/read/LUK/1/](https://mybible.space/read/LUK/1/) |
| John | 21 | [/books/JHN/](https://mybible.space/books/JHN/) | [/read/JHN/1/](https://mybible.space/read/JHN/1/) |
| Acts | 28 | [/books/ACT/](https://mybible.space/books/ACT/) | [/read/ACT/1/](https://mybible.space/read/ACT/1/) |
| Romans | 16 | [/books/ROM/](https://mybible.space/books/ROM/) | [/read/ROM/1/](https://mybible.space/read/ROM/1/) |
| 1 Corinthians | 16 | [/books/1CO/](https://mybible.space/books/1CO/) | [/read/1CO/1/](https://mybible.space/read/1CO/1/) |
| 2 Corinthians | 13 | [/books/2CO/](https://mybible.space/books/2CO/) | [/read/2CO/1/](https://mybible.space/read/2CO/1/) |
| Galatians | 6 | [/books/GAL/](https://mybible.space/books/GAL/) | [/read/GAL/1/](https://mybible.space/read/GAL/1/) |
| Ephesians | 6 | [/books/EPH/](https://mybible.space/books/EPH/) | [/read/EPH/1/](https://mybible.space/read/EPH/1/) |
| Philippians | 4 | [/books/PHP/](https://mybible.space/books/PHP/) | [/read/PHP/1/](https://mybible.space/read/PHP/1/) |
| Colossians | 4 | [/books/COL/](https://mybible.space/books/COL/) | [/read/COL/1/](https://mybible.space/read/COL/1/) |
| 1 Thessalonians | 5 | [/books/1TH/](https://mybible.space/books/1TH/) | [/read/1TH/1/](https://mybible.space/read/1TH/1/) |
| 2 Thessalonians | 3 | [/books/2TH/](https://mybible.space/books/2TH/) | [/read/2TH/1/](https://mybible.space/read/2TH/1/) |
| 1 Timothy | 6 | [/books/1TI/](https://mybible.space/books/1TI/) | [/read/1TI/1/](https://mybible.space/read/1TI/1/) |
| 2 Timothy | 4 | [/books/2TI/](https://mybible.space/books/2TI/) | [/read/2TI/1/](https://mybible.space/read/2TI/1/) |
| Titus | 3 | [/books/TIT/](https://mybible.space/books/TIT/) | [/read/TIT/1/](https://mybible.space/read/TIT/1/) |
| Philemon | 1 | [/books/PHM/](https://mybible.space/books/PHM/) | [/read/PHM/1/](https://mybible.space/read/PHM/1/) |
| Hebrews | 13 | [/books/HEB/](https://mybible.space/books/HEB/) | [/read/HEB/1/](https://mybible.space/read/HEB/1/) |
| James | 5 | [/books/JAS/](https://mybible.space/books/JAS/) | [/read/JAS/1/](https://mybible.space/read/JAS/1/) |
| 1 Peter | 5 | [/books/1PE/](https://mybible.space/books/1PE/) | [/read/1PE/1/](https://mybible.space/read/1PE/1/) |
| 2 Peter | 3 | [/books/2PE/](https://mybible.space/books/2PE/) | [/read/2PE/1/](https://mybible.space/read/2PE/1/) |
| 1 John | 5 | [/books/1JN/](https://mybible.space/books/1JN/) | [/read/1JN/1/](https://mybible.space/read/1JN/1/) |
| 2 John | 1 | [/books/2JN/](https://mybible.space/books/2JN/) | [/read/2JN/1/](https://mybible.space/read/2JN/1/) |
| 3 John | 1 | [/books/3JN/](https://mybible.space/books/3JN/) | [/read/3JN/1/](https://mybible.space/read/3JN/1/) |
| Jude | 1 | [/books/JUD/](https://mybible.space/books/JUD/) | [/read/JUD/1/](https://mybible.space/read/JUD/1/) |
| Revelation | 22 | [/books/REV/](https://mybible.space/books/REV/) | [/read/REV/1/](https://mybible.space/read/REV/1/) |
