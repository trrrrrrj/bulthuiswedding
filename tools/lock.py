"""Lock (encrypt) private/site.html into index.html, or unlock it back.

  python3 tools/lock.py lock     # after editing private/site.html
  python3 tools/lock.py unlock   # recreate private/site.html from index.html

Photos the page uses as src="photos/name.webp" are read from private/photos/ and
packed inside the locked page, so they never sit in the public repo. Unlocking
puts them back.

Asks for the guest password each time; it is never saved to a file.
Needs the `cryptography` package (see tools/README.md).
"""
import sys, re, json, os, base64, getpass
from pathlib import Path
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

ROOT = Path(__file__).resolve().parent.parent
GATE, SRC = ROOT / "index.html", ROOT / "private" / "site.html"
PAT = re.compile(r'(<script id="payload" type="application/json">)(.*?)(</script>)', re.S)
ITER = 300000

def key(pw, salt, it):
    return PBKDF2HMAC(hashes.SHA256(), 32, salt, it).derive(pw.strip().lower().encode())

# Comments match first so example filenames inside them are left alone.
PHOTO = re.compile(r'<!--.*?-->|src="photos/([\w.-]+)\.(webp|jpg|png)"', re.S)
PACKED = re.compile(r'src="data:image/(webp|jpeg|png);name=([\w.-]+);base64,([^"]+)"')

def pack(html):
    def one(m):
        if not m[1]: return m[0]
        kind = "jpeg" if m[2] == "jpg" else m[2]
        data = base64.b64encode((SRC.parent / "photos" / f"{m[1]}.{m[2]}").read_bytes()).decode()
        return f'src="data:image/{kind};name={m[1]};base64,{data}"'
    return PHOTO.sub(one, html)

def unpack(html):
    def one(m):
        ext = "jpg" if m[1] == "jpeg" else m[1]
        out = SRC.parent / "photos" / f"{m[2]}.{ext}"
        out.parent.mkdir(exist_ok=True)
        out.write_bytes(base64.b64decode(m[3]))
        return f'src="photos/{out.name}"'
    return PACKED.sub(one, html)

def lock(pw):
    salt, iv = os.urandom(16), os.urandom(12)
    ct = AESGCM(key(pw, salt, ITER)).encrypt(iv, pack(SRC.read_text(encoding="utf-8")).encode(), None)
    b = lambda x: base64.b64encode(x).decode()
    payload = json.dumps({"v": 1, "iter": ITER, "salt": b(salt), "iv": b(iv), "ct": b(ct)}, separators=(",", ":"))
    GATE.write_text(PAT.sub(lambda m: m.group(1) + payload + m.group(3), GATE.read_text(), count=1))
    print("Locked private/site.html into index.html")

def unlock(pw):
    P = json.loads(PAT.search(GATE.read_text()).group(2))
    d = base64.b64decode
    SRC.parent.mkdir(exist_ok=True)
    html = AESGCM(key(pw, d(P["salt"]), P["iter"])).decrypt(d(P["iv"]), d(P["ct"]), None).decode()
    SRC.write_text(unpack(html), encoding="utf-8")
    print("Unlocked index.html into private/site.html")

if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else ""
    if cmd not in ("lock", "unlock"):
        sys.exit(__doc__)
    pw = os.environ.get("SITE_PASSWORD") or getpass.getpass("Guest password: ")
    if cmd == "lock" and not os.environ.get("SITE_PASSWORD") and getpass.getpass("Again: ") != pw:
        sys.exit("Passwords didn't match.")
    (lock if cmd == "lock" else unlock)(pw)
