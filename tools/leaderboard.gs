/**
 * Race to the Altar leaderboard: paste this into a Google Sheet's Apps Script
 * (Extensions → Apps Script) and deploy it as a web app. Setup steps are in
 * tools/README.md.
 *
 * Scores land in a sheet tab named "Scores": Time | Name | Score | Level.
 * To remove a rude name or a fake score, delete its row in the Sheet.
 */
const TAB = 'Scores';
const MAX_SCORE = 15000;   // a perfect run is well under this
const TOP = 10;

function sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(TAB);
  if (!sh) {
    sh = ss.insertSheet(TAB);
    sh.appendRow(['Time', 'Name', 'Score', 'Level']);
    sh.setFrozenRows(1);
  }
  return sh;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// Best score per name, highest first.
function top_() {
  const rows = sheet_().getDataRange().getValues().slice(1);
  const best = {};
  for (const [, name, score, level] of rows) {
    const n = String(name).trim(), s = Number(score);
    if (!n || !isFinite(s)) continue;
    const k = n.toLowerCase();
    if (!best[k] || s > best[k].score) best[k] = { name: n, score: s, level: Number(level) || 1 };
  }
  return Object.values(best).sort((a, b) => b.score - a.score).slice(0, TOP);
}

function doGet() {
  return json_({ ok: true, top: top_() });
}

function doPost(e) {
  let d;
  try { d = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: 'bad request' }); }

  // Letters (any language), numbers, spaces and a little punctuation; 16 characters max.
  const name = String(d.name || '').replace(/[^\p{L}\p{N} &'.!-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16);
  const score = Math.floor(Number(d.score));
  const level = Math.floor(Number(d.level));
  if (!name) return json_({ ok: false, error: 'name' });
  if (!isFinite(score) || score <= 0 || score > MAX_SCORE) return json_({ ok: false, error: 'score' });
  if (!(level >= 1 && level <= 6)) return json_({ ok: false, error: 'level' });

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    // The leading ' keeps Sheets from reading a name as a number or formula.
    sheet_().appendRow([new Date(), "'" + name, score, level]);
  } finally {
    lock.releaseLock();
  }
  return json_({ ok: true, top: top_() });
}
