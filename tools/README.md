# Editing the site

The real site lives in `private/site.html`. That folder is **not** committed
(the GitHub repo is public); `index.html` holds an encrypted copy behind the
password page.

One-time setup:

    python3 -m venv .venv && .venv/bin/pip install cryptography

Edit, then lock:

    .venv/bin/python tools/lock.py lock

If `private/site.html` is missing (new computer), recreate it:

    .venv/bin/python tools/lock.py unlock

# Leaderboards (Race to the Altar and the puzzle)

`race-to-the-altar.html` and `puzzle.html` are public (not locked). Their
leaderboards live in one Google Sheet you own; `tools/leaderboard.gs` is the
script that runs both.

One-time setup:

1. Create a new Google Sheet (any name, e.g. "Race to the Altar scores").
2. In the Sheet: **Extensions → Apps Script**. Delete what's there, paste in
   all of `tools/leaderboard.gs`, and click Save.
3. Click **Deploy → New deployment**. Click the gear next to "Select type"
   and pick **Web app**. Set:
   - Execute as: **Me**
   - Who has access: **Anyone**
4. Click **Deploy** and allow the permissions Google asks for (it needs to
   edit this one Sheet).
5. Copy the **Web app URL** (ends in `/exec`) and paste it into both
   `race-to-the-altar.html` and `puzzle.html` as `BOARD_URL`.

The "Scores" tab (race) and "Puzzle" tab appear with the first posted entry.

Moderating: delete a row in the "Scores" or "Puzzle" tab to remove a name or
score. The race board shows the top 10 scores; the puzzle board shows the 10
fastest times for each level (level 1 is 12 pieces, level 2 is 24, level 3
is 48). The race board can list the same name more than once; the puzzle
board lists each person once, with their fastest time (names match ignoring
capitals and extra spaces). Every time is still saved in the Sheet. Puzzle rows with an
empty Level are from before levels existed and don't show on any level.

If you change `leaderboard.gs` later, use **Deploy → Manage deployments →
Edit → Version: New version** so the URL stays the same.
