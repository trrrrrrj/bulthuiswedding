/**
 * RSVPs for the wedding site: paste this into a Google Sheet's Apps Script
 * (Extensions → Apps Script) and deploy it as a web app.
 * Setup steps are in tools/README.md.
 *
 * Use a NEW Sheet for this, not the leaderboard one: this Sheet holds guests'
 * emails, so keep it private.
 *
 * Each RSVP lands as one row in a tab named "RSVPs". If someone RSVPs twice,
 * both rows are kept; the newer row is their latest answer.
 *
 * A second tab, "Guest list", is rebuilt after every RSVP. It shows each
 * person's latest answer once, with headcount and dinner totals at the top.
 * Don't type in that tab, because your changes would be overwritten. To fix
 * or remove a reply, edit the "RSVPs" tab, then run updateGuestList.
 */
const TAB = 'RSVPs';
const LIST_TAB = 'Guest list';

// Email you (the Sheet's owner) each time an RSVP comes in. Set to false to turn off.
const NOTIFY = true;

// Form field → column heading, in column order.
const FIELDS = [
  ['name', 'Name'],
  ['email', 'Email'],
  ['attending', 'Attending'],
  ['partySize', 'Party size'],
  ['guestNames', 'Guest names'],
  ['meal', 'Dinner'],
  ['dietary', 'Dietary needs'],
  ['song', 'Song request'],
  ['note', 'Note'],
];
const MAX_LEN = 500;

function sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(TAB);
  if (!sh) {
    sh = ss.insertSheet(TAB);
    sh.appendRow(['Received'].concat(FIELDS.map(f => f[1])));
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, FIELDS.length + 1).setFontWeight('bold');
  }
  return sh;
}

// Trim, cap the length, and stop text that starts with = + - @ from running as a formula.
function clean_(v) {
  let s = String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, MAX_LEN);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

// Rebuild the "Guest list" tab from the "RSVPs" tab. You can also run this by hand.
function updateGuestList() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const col = key => FIELDS.findIndex(f => f[0] === key) + 1; // column 0 is Received
  const NAME = col('name'), EMAIL = col('email'), ATT = col('attending'), SIZE = col('partySize'), MEAL = col('meal');

  // Same name and email = same person. Later rows replace earlier ones.
  const latest = {};
  sheet_().getDataRange().getValues().slice(1).forEach(r => {
    if (!String(r[NAME]).trim()) return;
    latest[[r[NAME], r[EMAIL]].join('|').toLowerCase()] = r;
  });
  const byName = (a, b) => String(a[NAME]).localeCompare(String(b[NAME]));
  const all = Object.keys(latest).map(k => latest[k]);
  const yes = all.filter(r => r[ATT] === 'Yes').sort(byName);
  const no = all.filter(r => r[ATT] !== 'Yes').sort(byName);

  const guests = r => Number(r[SIZE]) || 1;
  const meals = {};
  yes.forEach(r => { const m = r[MEAL] || 'No choice yet'; meals[m] = (meals[m] || 0) + guests(r); });

  const width = FIELDS.length + 1;
  const pad = a => a.concat(Array(width - a.length).fill(''));
  const top = [
    ['Guests coming', yes.reduce((n, r) => n + guests(r), 0)],
    ['Replies: yes', yes.length],
    ['Replies: no', no.length],
    ['', ''],
    ['Dinner', 'Guests'],
  ].concat(Object.keys(meals).sort().map(m => [m, meals[m]]), [['', '']]).map(pad);
  const head = ['Received'].concat(FIELDS.map(f => f[1]));
  // Clean the text again: reading a cell drops the mark that stops it running as a formula.
  const people = yes.concat(no).map(r => r.map((v, i) => i === 0 || i === SIZE ? v : clean_(v)));

  const sh = ss.getSheetByName(LIST_TAB) || ss.insertSheet(LIST_TAB, 0);
  sh.clear();
  const rows = top.concat([head], people);
  sh.getRange(1, 1, rows.length, width).setValues(rows);
  sh.getRange(1, 1, 1, 2).setFontWeight('bold');
  sh.getRange(5, 1, 1, 2).setFontWeight('bold');
  sh.getRange(top.length + 1, 1, 1, width).setFontWeight('bold');
}

function doPost(e) {
  const p = (e && e.parameter) || {};

  // Spam trap: the hidden "website" field is only ever filled in by bots.
  if (p.website) return ContentService.createTextOutput('ok');

  const row = FIELDS.map(([key]) => clean_(p[key]));
  const name = row[0], email = row[1], attending = row[2];
  if (!name || !email || (attending !== 'Yes' && attending !== 'No')) {
    return ContentService.createTextOutput('missing fields');
  }
  row[3] = attending === 'No' ? 0 : Math.min(6, Math.max(1, Math.floor(Number(row[3])) || 1));

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    sheet_().appendRow([new Date()].concat(row));
    // The RSVP is already saved; trouble with the list shouldn't lose it.
    try { updateGuestList(); } catch (err) { console.error('Guest list failed: ' + err); }
  } finally {
    lock.releaseLock();
  }

  if (NOTIFY) {
    try {
      const lines = FIELDS.map(([, label], i) => label + ': ' + (row[i] || '—'));
      MailApp.sendEmail(
        Session.getEffectiveUser().getEmail(),
        'RSVP: ' + name + ' — ' + (attending === 'Yes' ? 'attending (' + row[3] + ')' : 'not attending'),
        lines.join('\n') + '\n\nAll RSVPs: ' + SpreadsheetApp.getActiveSpreadsheet().getUrl()
      );
    } catch (err) {
      // The RSVP is already saved; a failed email shouldn't lose it.
      console.error('Notify failed: ' + err);
    }
  }

  return ContentService.createTextOutput('ok');
}

// Opening the web-app URL in a browser shows this, so you can check it's live.
function doGet() {
  return ContentService.createTextOutput('RSVP endpoint is running.');
}
