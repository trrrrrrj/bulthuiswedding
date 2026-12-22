/**
 * Leaderboards for Race to the Altar and the puzzle: paste this into a Google
 * Sheet's Apps Script (Extensions → Apps Script) and deploy it as a web app.
 * Setup steps are in tools/README.md.
 *
 * Race scores land in a sheet tab named "Scores":  Time | Name | Score | Level.
 * Puzzle times land in a tab named "Puzzle":       Time | Name | Seconds | Pieces | Level.
 * Each puzzle level has its own piece count (LEVEL_PIECES). Rows from before levels existed have
 * no Level; they don't show on any level's board.
 * To remove a rude name or a fake score, delete its row in the Sheet.
 * Both list the top 10, each person once: the race board with their highest score, the puzzle
 * board with their fastest time (names match ignoring case and spaces). Every entry stays in the Sheet.
 */
const TOP = 10;

// Race to the Altar
const RACE_TAB = 'Scores';
const MAX_SCORE = 15000;   // a perfect run is well under this

// Puzzle
const PUZZLE_TAB = 'Puzzle';
const LEVEL_PIECES = [12, 24, 48];  // level 1, 2, 3
const OLD_SIZES = [12, 24, 54];     // sizes from before levels existed
const MAX_SECONDS = 24 * 60 * 60;

function sheet_(tab, header) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(tab);
  if (!sh) {
    sh = ss.insertSheet(tab);
    sh.appendRow(header);
    sh.setFrozenRows(1);
  }
  return sh;
}
const raceSheet_ = () => sheet_(RACE_TAB, ['Time', 'Name', 'Score', 'Level']);
function puzzleSheet_() {
  const sh = sheet_(PUZZLE_TAB, ['Time', 'Name', 'Seconds', 'Pieces', 'Level']);
  if (sh.getLastColumn() < 5) sh.getRange(1, 5).setValue('Level'); // tab made before levels existed
  return sh;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// Letters (any language), numbers, spaces and a little punctuation; 16 characters max.
function cleanName_(s) {
  return String(s || '').replace(/[^\p{L}\p{N} &'.!-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16);
}

// Keeps each person's first entry in an already-sorted list (best first), then the top 10.
// Names match ignoring capitals and extra spaces.
function onePerName_(sorted) {
  const seen = {};
  return sorted.filter(e => {
    const key = e.name.toLowerCase().replace(/\s+/g, ' ');
    if (seen[key]) return false;
    return (seen[key] = true);
  }).slice(0, TOP);
}

// Race: top scores, highest first. Each person appears once, with their highest score.
function raceTop_() {
  const rows = raceSheet_().getDataRange().getValues().slice(1);
  const all = [];
  for (const [, name, score, level] of rows) {
    const n = String(name).trim(), s = Number(score);
    if (!n || !isFinite(s)) continue;
    all.push({ name: n, score: s, level: Number(level) || 1 });
  }
  return onePerName_(all.sort((a, b) => b.score - a.score));
}

// Puzzle: fastest times for one level (or, when level is 0, for one size across every level),
// quickest first. Each person appears once, with their best time.
function puzzleTop_(pieces, level) {
  const rows = puzzleSheet_().getDataRange().getValues().slice(1);
  const all = [];
  for (const [, name, secs, size, lvl] of rows) {
    const n = String(name).trim(), s = Number(secs), l = Number(lvl) || 0;
    if (!n || !isFinite(s) || s <= 0 || Number(size) !== pieces || (level && l !== level)) continue;
    all.push({ name: n, seconds: s, pieces, level: l });
  }
  return onePerName_(all.sort((a, b) => a.seconds - b.seconds));
}

// A size some level or older page used, or 0.
function puzzleSize_(v) {
  const n = Math.floor(Number(v));
  return LEVEL_PIECES.indexOf(n) >= 0 || OLD_SIZES.indexOf(n) >= 0 ? n : 0;
}

// 1 to LEVEL_PIECES.length, or 0 when missing or not a level.
function puzzleLevel_(v) {
  const n = Math.floor(Number(v));
  return n >= 1 && n <= LEVEL_PIECES.length ? n : 0;
}

function append_(sh, row) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    sh.appendRow(row);
  } finally {
    lock.releaseLock();
  }
}

function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.game === 'puzzle') {
    if (p.level) {
      const level = puzzleLevel_(p.level);
      if (!level) return json_({ ok: false, error: 'level' });
      return json_({ ok: true, top: puzzleTop_(LEVEL_PIECES[level - 1], level) });
    }
    // No level asked for: one size across every level (the wedding site's board asks this way).
    const pieces = puzzleSize_(p.pieces);
    if (!pieces) return json_({ ok: false, error: 'pieces' });
    return json_({ ok: true, top: puzzleTop_(pieces, 0) });
  }
  return json_({ ok: true, top: raceTop_() });
}

function doPost(e) {
  let d;
  try { d = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: 'bad request' }); }

  const name = cleanName_(d.name);
  if (!name) return json_({ ok: false, error: 'name' });

  if (d.game === 'puzzle') {
    const level = puzzleLevel_(d.level);
    if (!level) return json_({ ok: false, error: 'level' });
    const pieces = LEVEL_PIECES[level - 1];
    if (Math.floor(Number(d.pieces)) !== pieces) return json_({ ok: false, error: 'pieces' });
    const seconds = Math.round(Number(d.seconds) * 100) / 100;
    // Faster than one second a piece isn't a real solve.
    if (!isFinite(seconds) || seconds < pieces || seconds > MAX_SECONDS) return json_({ ok: false, error: 'seconds' });
    // The leading ' keeps Sheets from reading a name as a number or formula.
    append_(puzzleSheet_(), [new Date(), "'" + name, seconds, pieces, level]);
    return json_({ ok: true, top: puzzleTop_(pieces, level) });
  }

  const score = Math.floor(Number(d.score));
  const level = Math.floor(Number(d.level));
  if (!isFinite(score) || score <= 0 || score > MAX_SCORE) return json_({ ok: false, error: 'score' });
  if (!(level >= 1 && level <= 6)) return json_({ ok: false, error: 'level' });
  append_(raceSheet_(), [new Date(), "'" + name, score, level]);
  return json_({ ok: true, top: raceTop_() });
}
