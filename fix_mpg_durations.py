#!/usr/bin/env python3
"""Remux .mpg files whose duration ffmpeg cannot read to .mkv.

Some older MPEG-1/2 karaoke rips have no timestamps at the end of the
file, so ``ffmpeg -i`` reports "Duration: N/A" ("no PTS found at end of
file, duration not set") and no tool can read their length from the
header. The streams themselves are fine.

Remuxing the streams -- no re-encode, no quality loss -- into Matroska
gives the file a real duration: the MKV muxer writes it from the
timestamps it reads. ``-fflags +genpts`` fills in the packets that have
no timestamp at all; without it the copy fails with "Can't write packet
with unknown timestamp".

Usage (Windows, from the repo folder):
  py -3.11 fix_mpg_durations.py <karaoke_folder> [--dry-run]

- Scans <folder> recursively for .mpg files and probes each one.
- A file whose probe reports "Duration: N/A" is remuxed to .mkv next
  to the original (same name, .mkv extension).
- Skips files that already have a .mkv next to them, and files whose
  probe already reports a duration.
- Never touches, moves or deletes the original .mpg. A failed remux
  deletes the partial .mkv and reports the file as failed.
- --dry-run only lists the files that would be remuxed.

Needs ffmpeg: ffmpeg.exe next to this script, or imageio-ffmpeg in
this Python, or ffmpeg on PATH.
"""

import os
import re
import shutil
import subprocess
import sys

try:
    import imageio_ffmpeg
except ImportError:  # imageio-ffmpeg is optional.
    imageio_ffmpeg = None


def find_ffmpeg():
    """Locate ffmpeg.exe: next to this script, imageio-ffmpeg, or PATH."""
    here = os.path.dirname(os.path.abspath(__file__))
    for name in ("ffmpeg.exe", "ffmpeg"):
        cand = os.path.join(here, name)
        if os.path.isfile(cand):
            return cand
    if imageio_ffmpeg is not None:
        try:
            return imageio_ffmpeg.get_ffmpeg_exe()
        except Exception:
            pass
    return shutil.which("ffmpeg")


def run_ffmpeg(ffmpeg, args):
    """Run ffmpeg, returning its stderr as text (never raises)."""
    try:
        proc = subprocess.run(
            [ffmpeg] + args,
            capture_output=True,
            text=True,
            # ffmpeg prints the input filename (often Chinese) in its
            # stderr. On Traditional Chinese Windows that text is not
            # valid in the cp1252 codec Python picks by default, and the
            # decode raises UnicodeDecodeError. Replace undecodable bytes
            # instead: the "Duration:" line itself is pure ASCII.
            errors="replace",
            creationflags=(
                subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0
            ),
        )
        return proc.returncode, proc.stderr or ""
    except (FileNotFoundError, OSError):
        return None, ""


DURATION_RE = re.compile(r"Duration: (\d+):(\d+):([\d.]+)")


def probe_duration(ffmpeg, path):
    """Duration string (HH:MM:SS) from a probe, or None if unreadable."""
    _rc, err = run_ffmpeg(ffmpeg, ["-i", path])
    match = DURATION_RE.search(err)
    return match.group(0) if match else None


def remux(ffmpeg, src, dst):
    """Copy the streams into an .mkv; True only if it worked and the
    result reports a duration."""
    rc, _err = run_ffmpeg(
        ffmpeg, ["-fflags", "+genpts", "-i", src, "-c", "copy", dst])
    if rc != 0 or not os.path.isfile(dst) or os.path.getsize(dst) == 0:
        return False
    return probe_duration(ffmpeg, dst) is not None


def main(argv):
    args = [a for a in argv[1:] if not a.startswith("-")]
    dry_run = "--dry-run" in argv[1:]

    folder = args[0] if args else ""
    while not folder or not os.path.isdir(folder):
        if args:
            print("Folder not found: %s" % folder)
        folder = input(
            "Karaoke folder (e.g. K:\\KTV\\): ").strip().strip('"')
        if not folder:
            print("No folder given, stopping.")
            return 1

    ffmpeg = find_ffmpeg()
    if not ffmpeg:
        print("FFmpeg was not found.")
        print("Put ffmpeg.exe next to this script, or install it with:")
        print("  py -3.11 -m pip install imageio-ffmpeg")
        print("or make sure ffmpeg is on PATH, then run again.")
        return 1
    print("Using ffmpeg: %s" % ffmpeg)
    if dry_run:
        print("Dry run: listing files that need remuxing, changing nothing.")

    scanned = fixed = skipped = failed = 0
    for root, _dirs, files in os.walk(folder):
        for name in files:
            if os.path.splitext(name)[1].lower() != ".mpg":
                continue
            scanned += 1
            src = os.path.join(root, name)
            dst = os.path.splitext(src)[0] + ".mkv"
            if os.path.isfile(dst):
                skipped += 1
                continue
            if probe_duration(ffmpeg, src) is not None:
                continue
            print("  no duration: %s" % name)
            if dry_run:
                fixed += 1
                continue
            if remux(ffmpeg, src, dst):
                print("    -> fixed: %s" % os.path.basename(dst))
                fixed += 1
            else:
                if os.path.isfile(dst):
                    try:
                        os.remove(dst)
                    except OSError:
                        pass
                print("    -> FAILED: %s" % name)
                failed += 1

    print("\nDone: scanned %d .mpg file(s), remuxed %d, skipped %d "
          "(already .mkv), failed %d."
          % (scanned, fixed, skipped, failed))
    if not dry_run and fixed:
        print("Original .mpg files were left untouched. Play a remuxed "
              ".mkv to confirm it before deleting any original.")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
