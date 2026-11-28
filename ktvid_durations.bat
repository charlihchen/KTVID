@echo off
REM Fill in missing durations in ktvid.json using ffmpeg.
REM Usage: drag a karaoke folder onto this file, or double-click it
REM and type the folder when asked.
REM   ktvid_durations.bat [karaoke_folder] [ktvid.json] [--add]
py -3.11 "%~dp0ktvid_durations.py" %*
pause
