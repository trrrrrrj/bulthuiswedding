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
 */
const TAB = 'RSVPs';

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

function doPost(e) {
  const p = (e && e.parameter) || {};

  // Spam trap: the hidden "website" field is only ever filled in by bots.
  if (p.website) return ContentService.createTextOutput('ok');

  const row = FIELDS.map(([key]) => clean_(p[key]));
  const name = row[0], email = row[1], attending = row[2];
  if (!name || !email || (attending !== 'Yes' && attending !== 'No')) {
    return ContentService.createTextOutput('missing fields');
  }
  if (attending === 'No') row[3] = '0';

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    sheet_().appendRow([new Date()].concat(row));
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
