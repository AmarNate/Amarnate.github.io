"""Writes functions.md from the lines in the checks.   python3 tools/write_functions.py"""
import pathlib, sys
HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE)); sys.argv = ["x"]
import check_functions as c, check_kept_work as k, check_hands as h
o="# The Scribe · the function list\n\nOne line per control: what is pressed and what it has to do. Written out by `tools/check_functions.py`, which uses every line and\nproves its result; a control with no line fails, and so does a line whose control has gone.\n\n"
o+="Run: `python3 tools/get_sounds.py` once, then `check_functions.py phone`, `check_functions.py pc`, `check_kept_work.py`, `check_hands.py`,\n`check_song.py`, `check_look.py`, one after the other, never side by side.\n\n| What is used | Where | Needs his hands |\n| --- | --- | --- |\n"
for n,cov,only,view,sel,f,hands in c.LINES: o+=f"| {n.replace('|','/')} | {'PC' if only=='pc' else 'phone' if only=='phone' else 'both'} | {hands or ''} |\n"
o+="\n## Your work kept (`check_kept_work.py`)\n\n"+"".join(f"- {n}\n" for n,f in k.LINES)+"\n## Under fingers, and what is heard after (`check_hands.py`)\n\n"+"".join(f"- {n}\n" for n,f in h.LINES)
o+="\n## The files (`check_files.py`)\n\nEach file missing or from another version, cut short, dropped, hanging or late; starting that breaks halfway; an add-on's own\nstylesheet; opened from the disk; kept on the device for when there is no network. Takes about seven minutes.\n\n## The beat, the voice, the parts (`check_song.py`)\n\nThe tempo found in what was played; a voice tuned, moved, slid in time, cut and looped; parts and every way between them.\n\n## The look (`check_look.py`)\n\nThe rules of DESIGN.md that can be measured, on every screen: phone, phone sideways, home screen, computer.\n"
open(HERE / 'functions.md', 'w').write(o.replace("Your work kept","His work kept"))
