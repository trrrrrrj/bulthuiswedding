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

# Race to the Altar leaderboard

`race-to-the-altar.html` is public (not locked). Its leaderboard lives in a
Google Sheet you own; `tools/leaderboard.gs` is the script that runs it.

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
5. Copy the **Web app URL** (ends in `/exec`) and paste it into
   `race-to-the-altar.html` as `const BOARD_URL='...'`.

The "Scores" tab appears with the first posted score.

Moderating: delete a row in the "Scores" tab to remove a name or score.
The board shows the top 10 scores; the same name can appear more than once.

If you change `leaderboard.gs` later, use **Deploy → Manage deployments →
Edit → Version: New version** so the URL stays the same.
