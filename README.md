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
