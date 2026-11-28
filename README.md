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

Files are matched to rows by KTV ID (the number in the filename, e.g.
`60110007`) or by filename. Files with no matching row are listed; re-run
with `--add` to append them as new rows. With no `ktvid.json` at all, it
builds one from the folder scan.

Needs ffmpeg: `ffmpeg.exe` next to the script, or imageio-ffmpeg in this
Python, or ffmpeg on PATH. (KTVOCR already finds ffmpeg the same way, so
if KTVOCR works, this should too.)
