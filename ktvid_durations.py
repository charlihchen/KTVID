#!/usr/bin/env python3
"""Fill in missing durations (and file sizes) in ktvid.json using ffmpeg.

The KTVID web app reads file size in the browser, but browsers often
cannot read the duration of .mkv / .mpg / .DAT karaoke files. This helper
runs on your own PC, where ffmpeg can read every container, and fills
the gaps in the same ktvid.json file.

Workflow:
  1. In the KTVID web app, Export ktvid.json (or start with no file).
  2. Run:  py -3.11 ktvid_durations.py <karaoke_folder> [ktvid.json]
     Or double-click ktvid_durations.bat, or drag a folder onto it.
  3. Import the updated ktvid.json back into the web app (merge mode).

Matching: each file is matched to a ktvid.json row by KTV ID (the number
in the filename, e.g. 60110007) or by filename. Rows that already have a
duration are left alone. Files with no matching row are listed at the
end; re-run with --add to append them as new rows.

Needs ffmpeg: ffmpeg.exe next to this script, or imageio-ffmpeg in this
Python, or ffmpeg on PATH. (The KTVOCR app already finds ffmpeg the same
way, so if KTVOCR works, this should too.)
"""

import json
import os
import re
import shutil
import subprocess
import sys

VIDEO_EXTS = {
    ".mkv", ".mpg", ".mpeg", ".dat", ".mp4", ".avi", ".ts", ".m2ts",
    ".wmv", ".flv", ".webm", ".mov",
}

# Logical field -> key names that may appear in ktvid.json, in order.
# The helper uses whichever key the file already uses, so it never
# renames your columns. A missing field is created with the first name.
FIELD_CANDIDATES = {
    "ktv_id": ["ktv_id", "ktvId", "KTV ID", "id", "song_id"],
    "filename": ["filename", "file", "KTV song", "ktv_song", "name"],
    "size_kb": ["size_kb", "sizeKB", "file_size_kb", "size (KB)",
                "File size(KB)"],
    "extension": ["extension", "ext", "file_extension", "File extension"],
    "duration": ["duration", "last_frame_time", "lastFrameTime",
                 "last frame time", "last_frame", "length"],
    "title": ["title", "song_title", "Song title"],
    "singer": ["singer", "singer1", "Singer"],
    "singer2": ["singer2", "singer_2", "Singer 2"],
    "singer3": ["singer3", "singer_3", "Singer 3"],
    "language": ["language", "Language"],
    "category": ["category", "Category"],
    "category2": ["category2", "category_2", "Category2"],
    "category3": ["category3", "category_3", "Category3"],
}


def find_ffmpeg():
    """Locate an ffmpeg executable. Returns the path, or None."""
    here = os.path.dirname(os.path.abspath(__file__))
    exe = "ffmpeg.exe" if os.name == "nt" else "ffmpeg"
    next_to_script = os.path.join(here, exe)
    if os.path.isfile(next_to_script):
        return next_to_script
    try:
        import imageio_ffmpeg
        bundled = imageio_ffmpeg.get_ffmpeg_exe()
        if bundled and os.path.isfile(bundled):
            return bundled
    except Exception:
        pass
    return shutil.which("ffmpeg")


def media_duration(ffmpeg, path):
    """Duration of a media file in seconds, via ``ffmpeg -i``.

    Uses ffmpeg itself (not ffprobe) because the static ffmpeg
    bundled with imageio-ffmpeg ships no ffprobe binary.
    Returns None when the duration cannot be read.
    """
    try:
        proc = subprocess.run(
            [ffmpeg, "-i", path],
            capture_output=True,
            text=True,
            # ffmpeg prints the input filename (often Chinese) in its
            # stderr. On Traditional Chinese Windows that text is not
            # valid in the cp1252 codec Python picks by default, and the
            # decode raises UnicodeDecodeError, killing the duration read
            # (seen 2026-11-28 on "Au-is-雨過之後(國語-男歌星).mpg").
            # Replace undecodable bytes instead: the "Duration:" line
            # itself is pure ASCII and always survives.
            errors="replace",
            creationflags=(
                subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0
            ),
        )
    except (FileNotFoundError, OSError):
        return None
    match = re.search(r"Duration: (\d+):(\d+):([\d.]+)", proc.stderr or "")
    if match:
        hours, minutes, seconds = match.groups()
        return int(hours) * 3600 + int(minutes) * 60 + float(seconds)
    # Some .mpg files (older MPEG-1/2 karaoke rips) carry no duration
    # ffmpeg can read from the header: the probe prints "Duration: N/A".
    # The file itself is usually fine, so decode it fully and take the
    # last time= stamp as the length. Slower (a few seconds per file),
    # so this only runs for files the quick probe could not read
    # (seen 2026-11-28 on 14 .mpg files, mostly 江蕙).
    return _decode_duration(ffmpeg, path)


def _decode_duration(ffmpeg, path):
    """Duration by fully decoding the file; None if that fails too."""
    try:
        proc = subprocess.run(
            [ffmpeg, "-i", path, "-f", "null", "-"],
            capture_output=True,
            text=True,
            errors="replace",
            creationflags=(
                subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0
            ),
        )
    except (FileNotFoundError, OSError):
        return None
    times = re.findall(r"time=(\d+):(\d+):([\d.]+)", proc.stderr or "")
    if not times:
        return None
    hours, minutes, seconds = times[-1]
    return int(hours) * 3600 + int(minutes) * 60 + float(seconds)


def fmt_duration(seconds):
    """Seconds -> 'MM:SS' (or 'HH:MM:SS' for 1h+), like the README."""
    total = int(round(seconds))
    hours, rem = divmod(total, 3600)
    minutes, secs = divmod(rem, 60)
    if hours:
        return "%d:%02d:%02d" % (hours, minutes, secs)
    return "%02d:%02d" % (minutes, secs)


def parse_ktv_id(filename):
    """KTV ID from a filename: the stem (without extension).

    For a pure-number file (60110007.mkv) this is the number itself.
    For a renamed file the whole stem identifies it -- the leading
    digits of a name like 5566-... or 1931... are the singer, not a
    song number, so they must not be the ID.
    """
    return os.path.splitext(filename)[0]


def detect_keys(records):
    """Map each logical field to the key the JSON file actually uses."""
    present = set()
    for row in records:
        if isinstance(row, dict):
            present.update(row.keys())
    keys = {}
    for logical, candidates in FIELD_CANDIDATES.items():
        for cand in candidates:
            if cand in present:
                keys[logical] = cand
                break
        else:
            keys[logical] = candidates[0]
    return keys


def is_blank(value):
    return value is None or (isinstance(value, str) and not value.strip())


def scan_folder(folder):
    """All karaoke video files under folder, recursively."""
    found = []
    for root, _dirs, files in os.walk(folder):
        for name in files:
            if os.path.splitext(name)[1].lower() in VIDEO_EXTS:
                found.append(os.path.join(root, name))
    return sorted(found)


def main(argv):
    args = [a for a in argv[1:] if not a.startswith("-")]
    add_missing = "--add" in argv[1:]

    folder = args[0] if args else ""
    while not folder or not os.path.isdir(folder):
        if args:
            print("Folder not found: %s" % folder)
        folder = input(
            "Karaoke folder (e.g. K:\\111\\): ").strip().strip('"')
        if not folder:
            print("No folder given, stopping.")
            return 1

    json_path = args[1] if len(args) > 1 else ""
    if not json_path:
        for cand in (os.path.join(os.getcwd(), "ktvid.json"),
                     os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                  "ktvid.json")):
            if os.path.isfile(cand):
                json_path = cand
                break
        else:
            json_path = os.path.join(os.getcwd(), "ktvid.json")

    ffmpeg = find_ffmpeg()
    if not ffmpeg:
        print("FFmpeg was not found.")
        print("Put ffmpeg.exe next to this script, or install it with:")
        print("  py -3.11 -m pip install imageio-ffmpeg")
        print("or make sure ffmpeg is on PATH, then run again.")
        return 1
    print("Using ffmpeg: %s" % ffmpeg)

    # Load ktvid.json (a list of rows; a dict of id->row also works).
    data, is_dict = [], False
    json_existed = os.path.isfile(json_path)
    if json_existed:
        with open(json_path, encoding="utf-8-sig") as f:
            raw = json.load(f)
        if isinstance(raw, dict):
            data, is_dict = list(raw.values()), True
        elif isinstance(raw, list):
            data = raw
        else:
            print("ktvid.json is not a list of rows; stopping.")
            return 1
        print("Loaded %d rows from %s" % (len(data), json_path))
    else:
        print("No ktvid.json found at %s; one will be created from the "
              "folder scan." % json_path)
        # Fresh file: every scanned file becomes a new row.
        add_missing = True

    keys = detect_keys(data)
    id_key, fn_key = keys["ktv_id"], keys["filename"]
    dur_key, size_key, ext_key = (keys["duration"], keys["size_kb"],
                                 keys["extension"])

    # Index rows by KTV ID and by filename (lowercase) for matching.
    by_id, by_name = {}, {}
    for row in data:
        if not isinstance(row, dict):
            continue
        rid = row.get(id_key)
        if rid not in (None, ""):
            by_id.setdefault(str(rid).strip(), row)
        fn = row.get(fn_key)
        if fn:
            by_name.setdefault(str(fn).strip().lower(), row)

    files = scan_folder(folder)
    print("Found %d karaoke files under %s" % (len(files), folder))
    filled_dur = filled_size = already = unreadable = fixed_id = 0
    unmatched = []
    new_rows = []

    for path in files:
        name = os.path.basename(path)
        stem = os.path.splitext(name)[0]
        row = by_name.get(name.lower())
        if row is None:
            ktv_id = parse_ktv_id(name)
            row = by_id.get(ktv_id) if ktv_id else None
        if row is None:
            unmatched.append(path)
            continue
        # KTV ID is derived from the filename: heal a row stored under
        # the old digits-only rule (e.g. "5566") to the full stem.
        if row.get(id_key) != stem:
            row[id_key] = stem
            fixed_id += 1
        size_kb = os.path.getsize(path) // 1024
        if is_blank(row.get(size_key)):
            row[size_key] = size_kb
            filled_size += 1
        if is_blank(row.get(ext_key)):
            row[ext_key] = os.path.splitext(name)[1]
        if is_blank(row.get(dur_key)):
            seconds = media_duration(ffmpeg, path)
            if seconds is None:
                unreadable += 1
                print("  could not read duration: %s" % name)
            else:
                row[dur_key] = fmt_duration(seconds)
                filled_dur += 1
        else:
            already += 1

    if unmatched:
        print("\n%d file(s) have no row in ktvid.json:" % len(unmatched))
        for path in unmatched[:20]:
            print("  %s" % os.path.basename(path))
        if len(unmatched) > 20:
            print("  ... and %d more" % (len(unmatched) - 20))
        if add_missing:
            for path in unmatched:
                name = os.path.basename(path)
                seconds = media_duration(ffmpeg, path)
                new_rows.append({
                    id_key: parse_ktv_id(name),
                    fn_key: name,
                    size_key: os.path.getsize(path) // 1024,
                    ext_key: os.path.splitext(name)[1],
                    dur_key: fmt_duration(seconds) if seconds is not None else "",
                })
            data.extend(new_rows)
            print("Added %d new row(s)." % len(new_rows))

    # Write back (backup first). Keep the file's own shape (list/dict).
    if os.path.isfile(json_path):
        shutil.copy2(json_path, json_path + ".bak")
        print("Backup saved to %s.bak" % json_path)
    if is_dict:
        out = {str(row.get(id_key, "")): row for row in data}
    else:
        out = data
    with open(json_path, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=2)
        f.write("\n")

    still_blank = sum(1 for row in data
                      if isinstance(row, dict) and is_blank(row.get(dur_key)))
    print("\nDone: durations filled %d, sizes filled %d, already had "
          "duration %d, unreadable %d, KTV IDs fixed %d, rows still "
          "missing duration %d."
          % (filled_dur, filled_size, already, unreadable, fixed_id,
             still_blank))
    print("Updated file: %s" % json_path)
    print("Next: import it back into the KTVID web app (merge mode).")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
