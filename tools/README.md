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
