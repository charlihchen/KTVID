# KTVID
Scan Karaoke music files to log its file size, file extension, last frame time, song title, singer, language, category etc. into database.

The reason to create the repo is to help KTVOCR to have another way of identifing the Karaoke music file, not just by 
- The OCR few video frame to get the song tile, singer
- Listening music to recognize song by Song Tag(AKA. Metadata) or Song ID(AKA. Spotify track ID, YouTube video ID, or ACRCloud fingerprint hash)
- Or others music tag database

Why not just create a Karaoke song's ID database as concrete json list like "ktvid.json" for KTVOCR as reference point since its guess "right" rate is so poor.

Here is the idea of KTV song ID format:

| KTV song | File size(KB) | File extension | last frame time | Song title | Singer | Singer 2 | Singer 3 | Language | Category | Category2 | Category3 |
|----------|-----------|----------------|-----------------|------------|--------|----------|----------|----------|----------|-----------|-----------|
| 孫悅+邰正宵-好人好夢(迴音經典)-國語-合唱.mkv | 131,011 | .mkv | 04:08 | 好人好夢 | 孫悅 | 邰正宵 |  | 國語 | 合唱 | 迴音經典 |  |
| 郁可唯-去有風的地方(左伴右唱)-國語-女歌星.mpg | 68,646 | .mpg | 03:48 | 去有風的地方 | 郁可唯 |  |  | 國語 | 女歌星 | 簡體中文 |  |
| 林強-愛情研究院.DAT | 51,150 | .DAT | 04:55 | 愛情研究院 | 林強 |  |  | 台語 | 男歌星 |  |  |
| Alphaville-Forever Young(唱唱練歌房)-英語-外國團體.mkv | 48,890 | .mkv | 03:41 | Forever Young | Alphaville |  |  | 英語 | 外國團體 | 唱唱練歌房 | bilibili |

## Fill in durations with ffmpeg (`ktvid_durations.py`)

The web app reads file size in the browser but often cannot read the
duration of `.mkv` / `.mpg` / `.DAT` files. This helper runs on your own
PC, where ffmpeg can read every container, and fills the gaps in the same
`ktvid.json` file. It never changes a duration that is already filled in,
and it saves a `ktvid.json.bak` backup before writing.

Workflow:

1. In the KTVID web app, Export `ktvid.json` (or start with no file).
2. Run (Windows, from the repo folder):
   `py -3.11 ktvid_durations.py <karaoke_folder> [ktvid.json]`
   Or double-click `ktvid_durations.bat`, or drag a karaoke folder onto it.
   It asks for the folder if you do not give one.
3. Import the updated `ktvid.json` back into the web app (merge mode).

Files are matched to rows by KTV ID (the filename stem, e.g.
`60110007`) or by filename. Files with no matching row are listed; re-run
with `--add` to append them as new rows. With no `ktvid.json` at all, it
builds one from the folder scan. A few older `.mpg` files carry no
duration ffmpeg can read from the header (it reports `Duration: N/A`);
the helper then decodes the file fully to measure it, which takes a
few seconds per file.

Needs ffmpeg: `ffmpeg.exe` next to the script, or imageio-ffmpeg in this
Python, or ffmpeg on PATH. (KTVOCR already finds ffmpeg the same way, so
if KTVOCR works, this should too.)

### Fixing .mpg files with no duration

A few older `.mpg` files report `Duration: N/A` (`no PTS found at end
of file`) and no tool can read their length from the header. The helper
above already measures those by decoding, so their durations land in
`ktvid.json` anyway. If you want the files themselves fixed,
`fix_mpg_durations.py` remuxes them to `.mkv` (streams copied, no
re-encode, no quality loss):

  `py -3.11 fix_mpg_durations.py <karaoke_folder> [--dry-run]`

It probes every `.mpg` under the folder, remuxes only the ones with no
duration, skips files that already have a `.mkv` next to them, and never
touches the original `.mpg`. Play a remuxed `.mkv` to confirm it before
deleting any original — and note a remuxed file is a new file for KTVID
(new extension), so drop it into the app as a new row.

## Web app

Two ways to use the same app:

- **Hosted app** — the KTVID app in Muse (no install, opens in the
  browser; entries are saved in the app).
- **Standalone app (`index.html`)** — double-click it to open in
  Chrome/Edge on any machine, or serve the repo with GitHub Pages.
  Same features; entries are saved in that browser's localStorage.
  Nothing is uploaded anywhere in either version.

### How to use it

1. **Drop** karaoke files, or a whole folder, anywhere on the page (or
   use Choose files / Choose folder). Each file becomes one row: KTV ID,
   filename, file size (KB), extension, duration, and the song info
   parsed out of the filename (see below). A file is a duplicate when its
   filename and file size both match a row — dropping it twice adds no
   new row (it only fills in any fields that are still blank, e.g. a
   title the parser can now read). The same filename with a different size is a different file
   and gets its own row. A file whose row already exists without a size
   (e.g. from a CSV import) gets its size and duration filled in instead.
2. **Edit** any field right in the table (KTV ID, duration, title,
   singers, language, categories). Filename and file size are facts from
   the file and are not editable. Rows missing a duration or a title are
   flagged. Use the search box to find a song.
3. **Import ktvid.json** — merges into the library: new rows are added,
   and existing rows get their still-blank fields filled in. Filled
   fields are never overwritten. Re-importing is safe (importing the same
   file twice changes nothing the second time).
4. **Import master CSV** — imports a reviewed KTVOCR CSV (e.g.
   `國語_cleaned_20261027.csv`): `title_final`, `singer_final`,
   `singer2_final` and `language_final` fill the song fields for the
   matching file (matched by filename or KTV ID). This is how you seed
   the song info for thousands of videos without typing it.
5. **Export ktvid.json** — downloads the whole library as `ktvid.json`
   (one list, one row per song). That file is the reference KTVOCR reads.
6. **Export ktvid.csv** — downloads the same library as a spreadsheet
   (UTF-8 with BOM, so Chinese shows correctly in Excel). Open it in
   Excel to sort, filter, or fix titles, then re-import it with **Import
   master CSV** — it fills in the still-blank fields you fixed.

### How filenames are parsed

- **KTV ID**: the filename without its extension
  (`60110007.mkv` → `60110007`, `5566-世界最美的風景.mkv` →
  `5566-世界最美的風景`). The leading digits of a renamed file are
  the singer (`5566`, `1931`) or a year (`2023`, `2024`), not a song
  number — so they are not the ID; every `5566` song would otherwise
  share the same `5566`.
- **Numeric singers**: a singer that looks like a number (`5566-世界最美的風景`)
  is kept as the singer, not mistaken for a KTV ID — the title after the
  `-` is still read.
- **No-dash names**: when the singer runs straight into the title with no
  `-` (`1931女子偶像組合盛夏星空`), the app splits after a group name
  (`組合`, `大合唱`, `合唱團`, `樂團`, …) or after a singer already in
  your library. A singer the app has never seen (e.g. the band `1976`)
  needs one manual edit — after that, later files by the same singer
  split on their own.
- **Renamed files** (`singer-title-language-category.ext`): the trailing
  `-<language>-<category>` is read as language + category; a singer
  joined with `+` or `&` splits into singer / singer 2.
- **Theme notes**: a theme or source — `歌曲比賽`, `民謠`, `過新年`,
  `電影歌曲`, `兒歌`, `Christmas`, `泳裝`, `MTV`, `KTV`, `DIY KTV` —
  goes to Category 2, read from a trailing `-<language>-<theme>`,
  `-<theme>-<language>`, a bare `-<theme>`, or a `(...)` note, e.g.
  `歌手-歌名-國語-電影歌曲.mkv`, `歌手-歌名-MTV.mkv`, or
  `歌手-歌名(MTV)-國語.mkv`. A bare number file with a theme
  (`60111270-民謠.mkv`) takes the number as its title. A lowercase
  `christmas` is written back as `Christmas`. Re-importing also heals old rows: a theme stored in
  Category moves to Category 2, and a theme stuck on the end of a title
  peels off into Category 2.
- **Trailing language**: a filename that ends in just `-<language>`
  (`183 Club-完美情人-國語`) reads the language into Language instead
  of leaving it stuck on the title; `-<language>-<digits>`
  (`24味-照做-粵語-538941`) reads the language and puts the number in
  Category 2. Aliases are normalised: `臺語` → `台語`, `日文` → `日語`,
  `英文` → `英語`, `韓文` → `韓語`. A file named `<number>-<language>`
  (`60110000-國語`) has no singer — the number becomes the title.
- **Parentheses**: a note like `(迴音經典)`, `(瑞影)` or `(DVD)` goes to
  Category 2. A note that is a language–category pair, e.g.
  `(國語-男歌星)`, splits into Language `國語` + Category `男歌星`;
  a lone `(國語)` becomes Language. A note never overwrites a language
  or category the filename already supplied.
- **Duration**: read in the browser for `.mp4` / `.mov` / `.webm` only.
  `.mkv` / `.mpg` / `.DAT` durations stay blank here — fill them with
  `ktvid_durations.py` (above), then re-import the JSON.

### A note on dropping folders

Dropping a folder reads its sub-folders too (the app walks the folder
tree). If a folder drop ever reads nothing in your browser — some
browsers do not expose a dropped folder's contents when the page is
opened as a local file — use **Choose folder** instead: it reads the
whole folder including sub-folders. The log at the bottom of the page
says how many files each drop found, which tells you which case you hit.

## ktvid.json format

A JSON list; one object per song. Field names:

| Field | Meaning |
|---|---|
| `ktv_id` | KTV ID (the filename without its extension) |
| `filename` | File name, e.g. `60110007.mkv` |
| `size_kb` | File size in KB |
| `extension` | `.mkv`, `.mpg`, `.DAT`, … |
| `duration` | Last frame time, `MM:SS` (e.g. `04:08`) |
| `title` | Song title |
| `singer`, `singer2`, `singer3` | Singers (duet: singer + singer 2) |
| `language` | 英語 / 國語 / 日語 / 韓語 / 台語 / 粵語 / 客語 |
| `category` | 男歌星 / 女歌星 / 團體 / 合唱 / 外國男 / 外國女 / 外國團體 |
| `category2`, `category3` | Extra notes (e.g. `迴音經典`, `唱唱練歌房`, `民謠`, `歌曲比賽`etc.) |

Example:

```json
[
  {
    "ktv_id": "60110007",
    "filename": "孫悅+邰正宵-好人好夢(迴音經典)-國語-合唱.mkv",
    "size_kb": 131011,
    "extension": ".mkv",
    "duration": "04:08",
    "title": "好人好夢",
    "singer": "孫悅",
    "singer2": "邰正宵",
    "singer3": "",
    "language": "國語",
    "category": "合唱",
    "category2": "迴音經典",
    "category3": ""
  }
]
```

## Workflow (putting it together)

1. Drop a karaoke folder into the web app (names parsed, sizes filled).
2. Import the reviewed KTVOCR master CSV to fill titles/singers by ID.
3. Export `ktvid.json`.
4. Run `ktvid_durations.py` on the folder to fill `.mkv` / `.mpg` /
   `.DAT` durations, then import the updated JSON back (merge mode).
5. The finished `ktvid.json` is the reference KTVOCR uses when guessing
   a video's title and singer (KTVOCR-side lookup is a separate step).
