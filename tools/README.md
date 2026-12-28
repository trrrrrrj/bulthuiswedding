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

## Blanks still to fill in

Everything here is in `private/site.html`. Until it's filled in, guests see a
"coming soon" line or nothing at all, never an empty template.

In `CONFIG`, near the bottom: `rsvpUrl` (see RSVPs below), `rsvpBy`,
`contactEmail` and the `registry` links.

In the page itself (search for the heading): the venue's street address, the
hotel block, and the answers about kids and parking.

## Photos

The gallery's photos live in `private/photos/`. Locking packs them inside the
encrypted page, so only guests with the password can see them; unlocking puts
the files back. Keep each one around 1200 pixels on its long side and under
about 150 KB, because the password page has to download them all.

(The three puzzle photos in `img/` are public, like the puzzle itself.)

## Wedding party

The section has four cards for each side and is hidden from guests until a card
is ready. Open `bulthuiswedding.com/?preview=party` to see the whole template.
To finish a card, edit it in `private/site.html` and delete the word
`data-todo` from it.

## The map

The illustrated map in Things to Do is drawn in the page itself. Its pins come
from the `PLACES` list near the bottom of `private/site.html`: edit the words
there, or copy an entry and change `x` and `y` to add a place. `url` is the page
its Website button opens. If a place
changes, update the written list under the map too.

The choose-your-own-adventure story is the `SCENES` list right below it. Each
scene is one place, with the words guests read and the choices that lead on. To
add a place to the story, give it a pin in `PLACES` first.

## Shared art and fonts

`img/share.jpg` is the preview people see when the link is
texted. Fonts are in `fonts/`, so no page loads them from another company.

## Michigan scoreboard

`scores.html` is public, like the games. It reads scores straight from ESPN's
free feed, which ESPN doesn't officially support: if scores stop loading one
day, the feed has probably changed. To add or remove a team, edit the lists at
the top of its script.

# RSVPs

The RSVP form sends each reply to a Google Sheet you own; `tools/rsvp.gs` is
the script that saves them. Until `rsvpUrl` is filled in, guests see "RSVPs
open soon" instead of the form. To try the form before then, open
`bulthuiswedding.com/?preview=rsvp`; it saves nothing.

One-time setup:

1. Create a **new** Google Sheet (e.g. "Wedding RSVPs"). Don't reuse the
   leaderboard Sheet: this one holds guests' emails, so keep it private.
2. In the Sheet: **Extensions → Apps Script**. Delete what's there, paste in
   all of `tools/rsvp.gs`, and click Save.
3. Click **Deploy → New deployment**. Click the gear next to "Select type"
   and pick **Web app**. Set:
   - Execute as: **Me**
   - Who has access: **Anyone**
4. Click **Deploy** and allow the permissions Google asks for (edit this
   Sheet, and send email as you for the new-RSVP notifications).
5. Copy the **Web app URL** (ends in `/exec`). Opening it in a browser should
   say "RSVP endpoint is running."
6. In `private/site.html`, paste it into `CONFIG` as `rsvpUrl`, then lock:

       .venv/bin/python tools/lock.py lock

7. Test it: send an RSVP on the live site and check that a row appears in
   the "RSVPs" tab and the "Guest list" tab (both are created with the first
   reply). Then delete the test row from "RSVPs", and in Apps Script pick
   `updateGuestList` and click **Run** to refresh the list.

"Guest list" shows each person's latest answer once, with the headcount and
dinner totals at the top. It's rebuilt after every RSVP, so don't type in it.
If a party picks one dinner, it counts for everyone in that party; for "Mixed",
read their note.

Each RSVP emails you a summary. To turn that off, set `NOTIFY = false` in the
script and redeploy. If a guest RSVPs twice, both rows are kept and the newer
one is their latest answer.

If you change `rsvp.gs` later, use **Deploy → Manage deployments → Edit →
Version: New version** so the URL stays the same.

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
is 48). Both boards list each person once: the race board with their
highest score, the puzzle board with their fastest time (names match ignoring
capitals and extra spaces). Every entry is still saved in the Sheet. Puzzle rows with an
empty Level are from before levels existed and don't show on any level.

If you change `leaderboard.gs` later, use **Deploy → Manage deployments →
Edit → Version: New version** so the URL stays the same.
