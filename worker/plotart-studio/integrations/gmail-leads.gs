/**
 * PlotArt · Gmail → Studio Commercial (migration 0032). Runs in the founder's own Google account (script.google.com).
 *
 * What it does: every 10 minutes it sends the messages in threads labelled "PlotArt Lead" to PlotArt Studio, which records
 * each message once on the lead for that thread or sender (creating the lead when there is none). The thread is then
 * relabelled "PlotArt Lead/In Studio", so later replies in that thread are picked up on the next run as long as the thread
 * keeps either label. Nothing is sent to anyone; Gmail itself is not changed except for the two labels.
 *
 * Authentication (29 Nov 2026): no token, password or secret exists. Each call carries the founder's own Google
 * identity token (ScriptApp.getIdentityToken(), signed by Google, valid about an hour); Studio checks Google's signature,
 * that it is colin@plotnua.ie, and that it was issued to this Apps Script project (its OAuth client id, which is not a
 * secret). Nothing can be copied out of a log and reused elsewhere.
 *
 * Setup (once, about three minutes):
 *   1. script.google.com → New project → paste this file. Project Settings → tick "Show appsscript.json"; replace it with
 *      the manifest at the end of this file (it adds the openid and email scopes the identity token needs).
 *   2. Run setup() and allow access when Google asks (Gmail, sending requests, and your email address).
 *   3. Run showAudience(). It logs this project's client id (not a secret). Paste it as "google_aud" when approving the
 *      "Commercial capture configuration" step lead_capture_google in GitHub. That is the only value you ever copy.
 *   4. In Gmail, label a reply "PlotArt Lead" (or add a filter that labels replies to your outreach subjects).
 */
const LABEL = 'PlotArt Lead', DONE = 'PlotArt Lead/In Studio', BATCH = 40, BODY_MAX = 6000;

const STUDIO_CAPTURE_URL = 'https://plotart-enquiry.colin-a41.workers.dev/v1/lead-capture';

function setup() {
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('STUDIO_URL')) props.setProperty('STUDIO_URL', STUDIO_CAPTURE_URL);
  GmailApp.getUserLabelByName(LABEL) || GmailApp.createLabel(LABEL);
  GmailApp.getUserLabelByName(DONE) || GmailApp.createLabel(DONE);
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'sync').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('sync').timeBased().everyMinutes(10).create();
  sync();
}

/* Logs this project's OAuth client id (the identity token's audience). It is an identifier, not a secret. */
function showAudience() {
  const p = ScriptApp.getIdentityToken().split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
  const body = JSON.parse(Utilities.newBlob(Utilities.base64Decode(p + '==='.slice((p.length + 3) % 4))).getDataAsString());
  console.log('google_aud for GitHub: ' + body.aud + '   (signed in as ' + body.email + ')');
}

function sync() {
  const url = PropertiesService.getScriptProperties().getProperty('STUDIO_URL') || STUDIO_CAPTURE_URL;
  const token = ScriptApp.getIdentityToken();   // Google-signed, short-lived; no stored secret
  if (!token) throw new Error('No Google identity token: check the openid and email scopes in appsscript.json');
  const sent = PropertiesService.getUserProperties();   // message ids already accepted by Studio (Studio also refuses duplicates)
  const done = GmailApp.getUserLabelByName(DONE) || GmailApp.createLabel(DONE);
  const threads = GmailApp.search(`label:"${LABEL}" OR (label:"${DONE}" newer_than:30d)`, 0, 50);
  let batch = [], tagged = [];
  const flush = () => {
    if (!batch.length) return;
    const r = UrlFetchApp.fetch(url, { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { Authorization: 'Bearer ' + token }, payload: JSON.stringify({ messages: batch }) });
    if (r.getResponseCode() !== 200) throw new Error('Studio refused the batch: ' + r.getResponseCode() + ' ' + r.getContentText().slice(0, 200));
    batch.forEach(m => sent.setProperty('m_' + m.message_id, '1'));
    batch = [];
  };
  threads.forEach(th => {
    th.getMessages().forEach(m => {
      const id = m.getId();
      if (sent.getProperty('m_' + id) || m.isDraft()) return;
      const from = m.getFrom(), mine = /@plotnua\.ie>?$/i.test(from);
      batch.push({ message_id: id, thread_id: th.getId(), date: m.getDate().toISOString(), from: from, to: m.getTo(),
        subject: m.getSubject(), direction: mine ? 'out' : 'in', body: stripQuoted(m.getPlainBody()).slice(0, BODY_MAX) });
      if (batch.length >= BATCH) flush();
    });
    tagged.push(th);
  });
  flush();
  tagged.forEach(th => { th.addLabel(done); const l = GmailApp.getUserLabelByName(LABEL); if (l) th.removeLabel(l); });
}

/* Keep only the new part of a reply: drop the quoted history ("On … wrote:" and lines starting with ">"). */
function stripQuoted(text) {
  const lines = String(text || '').split(/\r?\n/), out = [];
  for (const line of lines) {
    if (/^On .+wrote:\s*$/.test(line) || /^-{2,}\s*Original Message\s*-{2,}/i.test(line) || /^From: .+/.test(line) && out.length > 3) break;
    if (/^\s*>/.test(line)) continue;
    out.push(line);
  }
  return out.join('\n').trim();
}

/* appsscript.json (Project Settings → Show "appsscript.json"):
{
  "timeZone": "Europe/Dublin",
  "exceptionLogging": "STACKDRIVER",
  "runtimeVersion": "V8",
  "oauthScopes": [
    "https://www.googleapis.com/auth/gmail.modify",
    "https://www.googleapis.com/auth/gmail.labels",
    "https://www.googleapis.com/auth/script.external_request",
    "https://www.googleapis.com/auth/script.scriptapp",
    "https://www.googleapis.com/auth/userinfo.email",
    "openid"
  ]
}
*/
