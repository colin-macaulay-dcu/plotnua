/* PlotArt Studio · artist app (Phase 2). No framework, no tracking, no browser storage of content: every change is
   saved to the Studio immediately and confirmed on screen ("Saved"). */
(() => {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const E = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  const app = $('#app'), toast = $('#saved');
  let ME = null, WORKS = [];
  const LIVE_DOMAIN = 'https://plotnua.ie/plotart/artists/';
  const AV = { available: 'Available', reserved: 'Reserved', sold: 'Sold', not_for_sale: 'Not for sale' };
  const MEDIUM = { painting: 'Painting', drawing: 'Drawing', works_on_paper: 'Works on paper', printmaking: 'Printmaking', photography: 'Photography',
    sculpture: 'Sculpture', ceramics_craft: 'Ceramics and craft', textiles: 'Textiles', mixed_media: 'Mixed media', digital_new_media: 'Digital and new media', other: 'Something else' };

  function say(msg, bad = false) {
    toast.textContent = msg; toast.classList.toggle('bad', bad); toast.classList.add('on');
    clearTimeout(say.t); say.t = setTimeout(() => toast.classList.remove('on'), bad ? 5200 : 1800);
  }
  async function api(method, path, body, raw) {
    const opt = { method, headers: { 'X-Studio': '1' }, credentials: 'same-origin' };
    if (raw) { opt.body = raw; } else if (body !== undefined) { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(body); }
    let r;
    try { r = await fetch(path, opt); } catch { throw new Error('No connection. Your last saved change is safe; try again in a moment.'); }
    const j = await r.json().catch(() => ({}));
    if (r.status === 401) { location.reload(); throw new Error('Please sign in again.'); }
    if (!r.ok || j.ok === false) { const e = new Error(j.error || (j.problems ? j.problems.join(' · ') : 'That didn’t work.')); e.data = j; e.status = r.status; throw e; }
    return j;
  }
  let afterRefresh = null;   // the open view may update itself (e.g. an artwork's "still needed" line) after each save
  const refresh = async () => { ME = await api('GET', '/api/me'); WORKS = (await api('GET', '/api/artworks')).works; if (afterRefresh) afterRefresh(); };

  /* ------------------------------------------------------------- submission checklist (PLOTART-STUDIO-SUBMISSION-002)
     The server sends each outstanding item with where it belongs; here it becomes a grouped list of links that open
     the right page and focus the missing field. The rules themselves live on the server and are unchanged. */
  const NEED = { title: 'title', medium: 'medium', size: 'size', ai: 'the AI question', ai_note: 'AI note', main_photo: 'main photograph',
    photo_alt: 'photograph description', photographer: 'who took the photograph', photo_credit: 'photographer’s name', photo_blocked: 'a new photograph' };
  const PHOTO = ['photo_alt', 'photographer', 'photo_credit'];
  const onlyPhoto = i => i.needs.every(c => PHOTO.includes(c));
  const workNeeds = i => onlyPhoto(i) ? 'photograph details' : i.needs.map(c => NEED[c]).join(', ');
  const fixHref = i => i.area === 'agreement' ? '#/agreement' : i.area === 'profile' ? `#/profile?fix=${i.field}` : i.area === 'works' ? '#/works?fix=add'
    : i.area === 'work' ? `#/work/${i.work_id}?fix=${i.field}${i.image_id ? '&img=' + i.image_id : ''}` : '#/submit';
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  function checklistHTML(list, { openWorks = false } = {}) {
    const prof = list.filter(i => i.area === 'profile'), wk = list.filter(i => i.area === 'work'), add = list.find(i => i.area === 'works'), agr = list.find(i => i.area === 'agreement');
    const link = (href, label, extra = '') => `<li><a class="st-ck-link" href="${href}"><span>${label}</span>${extra}<span class="st-ck-go" aria-hidden="true">→</span></a></li>`;
    const allPhoto = wk.length && wk.every(onlyPhoto);
    return `<div class="st-ck">
      ${agr ? `<div class="st-ck-g"><h4 class="st-ck-h">Agreement</h4><ul class="st-ck-l">${link(fixHref(agr), E(agr.text))}</ul></div>` : ''}
      ${prof.length ? `<div class="st-ck-g"><h4 class="st-ck-h">Profile</h4><ul class="st-ck-l">${prof.map(i => link(fixHref(i), E(i.text))).join('')}</ul></div>` : ''}
      ${add || wk.length ? `<div class="st-ck-g"><h4 class="st-ck-h">Artworks</h4>
        ${add ? `<ul class="st-ck-l">${link(fixHref(add), 'Add your first artwork')}</ul>` : ''}
        ${wk.length ? `<details class="st-ck-d"${openWorks || wk.length <= 3 ? ' open' : ''}><summary><span>${plural(wk.length, 'artwork needs', 'artworks need')} ${allPhoto ? 'photograph details' : 'details'}</span><span class="st-ck-n" aria-hidden="true">${wk.length}</span></summary>
          <ul class="st-ck-l">${wk.map(i => link(fixHref(i), E(i.title || 'Untitled artwork'), `<small>${E(workNeeds(i))}</small>`)).join('')}</ul></details>` : ''}</div>` : ''}
    </div>`;
  }
  // Open the page an item points to, then bring the missing field into view, focus it and mark it briefly.
  function focusFix(fix, img) {
    const sel = { photo_alt: `#alt-${img}`, photographer: `[name="photographer-${img}"]`, photo_credit: `#cr-${img}`, photo_blocked: '#mdrop input',
      main_photo: '#mdrop input', title: '#f-title', medium: '#f-medium', size: '#f-h_cm', ai: '[name=ai_involvement]', ai_note: '#f-ai_note',
      display_name: '#f-display_name', bio: '#f-bio', statement: '#f-bio', portrait_alt: '#f-palt', location: '#loc-country', add: '[data-act=add]' }[fix];
    const el = sel && app.querySelector(sel);
    if (!el) return;
    const d = el.closest('details'); if (d) d.open = true;
    if (fix === 'photo_credit') { const box = el.closest('[data-credit]'); if (box) box.hidden = false; }
    const zone = el.closest('.st-f, .st-req-group, .st-drop') || el;
    zone.classList.remove('st-fix'); void zone.offsetWidth; zone.classList.add('st-fix');
    zone.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    el.focus({ preventScroll: true });
  }
  const live = w => w.in_version;

  /* ------------------------------------------------------------- views */
  // saved changes that are in no submission: while a submission is pending, only what changed since it
  const notSubmitted = s => s.state === 'in_review' && s.since_submission ? s.since_submission.length : s.unsubmitted.length;
  const STATE = {
    draft: ['Not published yet', 'Add your profile and your works, preview your gallery, then submit it. Nothing is public until we have reviewed it together.'],
    in_review: ['Submitted for review', 'Thank you. PlotArt checks every gallery and change before it goes live; until it’s approved your public gallery stays as it is, and then it’s published automatically. There’s nothing else you need to do. You can keep editing, and submit again to include anything new.'],
    changes_requested: ['A few changes, please', 'We’ve looked at your submission. Make the changes below, then submit again.'],
    approved: ['Approved', 'Your gallery is approved and is being published.'],
    publishing: ['Approved: publishing', 'Your approved changes are being published to plotnua.ie.'],
    live: ['Live on plotnua.ie', 'Your gallery is public. Availability (sold, reserved) and the order of your works update straight away. Other changes are saved here and reach your gallery after you submit them and PlotArt approves.'],
  };
  function dashboard() {
    const s = ME.status, a = ME.artist, [title, text] = STATE[s.state];
    const n = s.counts.works;
    const left = s.checklist.length;
    const pendingTier = s.tier === 'light' ? 'a quick check' : 'a review';
    app.innerHTML = `
      <p class="st-muted">Welcome${a.display_name ? ', ' + E(a.display_name.split(' ')[0]) : ''}</p>
      <h1 class="st-h1">Your gallery</h1>
      ${agreementCard(s)}
      <section class="st-card"><div class="st-status" data-s="${s.state}"><span class="st-dot" aria-hidden="true"></span><div>
        <h2>${E(title)}</h2><p class="st-muted" style="margin:0">${E(text)}</p>
        ${s.state === 'changes_requested' && s.last_decision?.founder_message ? `<p class="st-msg">${E(s.last_decision.founder_message)}</p>` : ''}
        ${s.state === 'live' ? `<p class="st-muted" style="margin:10px 0 0">Address: <a href="${LIVE_DOMAIN}${E(a.slug)}/" rel="noopener">plotnua.ie/plotart/artists/${E(a.slug)}/</a></p>` : ''}
        ${s.queue.some(q => q.kind === 'instant') ? `<p class="st-muted" style="margin:10px 0 0">Availability and order updates are on their way to your live gallery.</p>` : ''}
        ${notSubmitted(s) && (s.live_version || s.state === 'in_review') ? `<p class="st-pending" style="margin:10px 0 0"><b>${plural(notSubmitted(s), 'saved change', 'saved changes')} not submitted yet.</b> ${s.state === 'in_review' ? 'Made since your submission, so not part of what PlotArt is checking. Submit again to include them.' : 'They’re saved in your Studio but aren’t on your public gallery until you submit them and PlotArt approves.'}</p>` : ''}
      </div></div>
      <div class="st-actions">
        <a class="st-btn" href="/preview/" target="_blank" rel="noopener">Preview with saved changes</a>
        ${notSubmitted(s) ? `<a class="st-btn st-btn--solid" href="#/submit">${s.state === 'in_review' ? 'Submit again' : 'Review and submit'} (${notSubmitted(s)})</a>` : ''}
      </div></section>

      <section class="st-card"><h3>Help people discover local artists</h3>
        <p class="st-muted" style="margin:0">Add or check where you’re based. Your county can help collectors find artists near them and helps PlotArt create county features for local audiences and media. You choose whether it is shown publicly; PlotArt never shows your address.</p>
        <div class="st-actions"><a class="st-btn" href="#/profile?fix=location">Add or check your county</a></div></section>

      <section class="st-card"><h3>Your works</h3>
        <p class="st-muted" style="margin:0">${n ? `${n} ${n === 1 ? 'work' : 'works'} in your gallery` : 'No works yet'}. Start with one artwork and add more whenever you wish${a.founding ? ': as a Founding Artist you have space for at least 10 at a time' : ''}.</p>
        <div class="st-actions"><a class="st-btn" href="#/works">Your works</a><button class="st-btn" data-act="add">Add an artwork</button></div></section>

      <section class="st-card" aria-labelledby="ck-h"><div class="st-ck-top"><h3 id="ck-h">Your gallery checklist</h3>${left ? `<span class="st-ck-count">${plural(left, 'detail', 'details')} to complete</span>` : ''}</div>
        ${left ? `<p class="st-muted st-ck-intro">Complete these to submit your gallery. Each one opens the right place.</p>${checklistHTML(s.checklist)}`
          : `<ul class="st-list ok"><li>Everything needed is in place${s.unsubmitted.length ? `: submit your changes for ${pendingTier}` : ''}.</li></ul>`}
      </section>
      <section class="st-card st-os" id="os-card" aria-labelledby="os-h" hidden></section>
      <section class="st-card st-yg" id="yg-card" aria-labelledby="yg-h" hidden></section>
      <section class="st-card st-rn" id="rn-card" aria-labelledby="rn-h" hidden></section>
      ${ME.opportunities === 'confirm' ? `<section class="st-card st-opp-ask" id="opp-confirm-home" aria-labelledby="opp-cf-h"><p class="st-muted" style="margin:0">Loading…</p></section>` : ''}
      ${ME.opportunities === 'unanswered' ? `<section class="st-card st-opp-ask" aria-labelledby="opp-ask-h"><h3 id="opp-ask-h">Opportunities &amp; delivery</h3>
        <p class="st-muted" style="margin:0">Let us know which future opportunities you’d like to hear about and how your work could travel. It takes a couple of minutes and doesn’t commit you to anything.</p>
        <div class="st-actions"><a class="st-btn st-btn--small" href="#/opportunities">Add your preferences</a></div></section>` : ''}`;
    $('[data-act=add]', app)?.addEventListener('click', addWork);
    onlineSalesCard($('#os-card', app));
    galleriesCard($('#yg-card', app));
    rentalCard($('#rn-card', app));
    const cf = $('#opp-confirm-home', app);
    if (cf) api('GET', '/api/opportunities').then(d => oppConfirm(cf, d, () => dashboard())).catch(() => { cf.remove(); });
  }

  /* ------------------------------------------------------------- Your galleries (Phase C, Track C, 25 Nov 2026)
     Contemporary, Spaces and Being. The artist accepts or declines PlotArt's invitations, asks to join a gallery PlotArt has
     opened, accepts or proposes works for a gallery they belong to, and answers image-use requests. Every decision is the
     artist's own and can be undone; nothing here changes their own gallery, prices, agreements or Contemporary position.
     Shown only once the three-gallery records are installed; on any error the card simply stays hidden. */
  /* Business rental (Option A, 29 Nov 2026): one standing permission per work, and a one-tap answer for each placement.
     Everything else (price, size, images, the amounts) is already in PlotArt. Hidden when there is nothing to show. */
  async function rentalCard(box) {
    if (!box) return;
    let d; try { d = await api('GET', '/api/rental'); } catch { return; }
    if (!box.isConnected || !d.installed || (!d.works.length && !d.requests.length)) return;
    const eur = c => '€' + (c / 100).toLocaleString('en-IE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const draw = () => {
      box.hidden = false;
      box.innerHTML = `<h3 id="rn-h">Business rental</h3>
        <p class="st-muted" style="margin:0">Businesses rent original work for six months at 4% of its price a month: <b>3% to you</b>, 1% to PlotArt. Your work stays for sale, the business pays transport, installation and insurance, and you approve each placement before anything moves. <a href="https://plotnua.ie/plotart/art-for-hire/" target="_blank" rel="noopener">Terms (${E(d.terms)})</a></p>
        ${d.requests.length ? `<ul class="st-yg-works" style="margin-top:12px">${d.requests.map(r => `<li><div><p class="st-work-t" style="margin:0">${E(r.artwork_title)} · ${E(r.business)}${r.location ? ', ' + E(r.location) : ''}</p><p class="st-work-s" style="margin:2px 0 0">Six months · ${eur(r.artist_monthly_cents)} a month to you</p></div>
          <div class="st-row"><button class="st-btn st-btn--small st-btn--solid" data-rq="approve" data-id="${r.id}">Approve</button><button class="st-btn st-btn--small" data-rq="decline" data-id="${r.id}">Decline</button></div></li>`).join('')}</ul>` : ''}
        ${d.works.length ? `<p class="st-muted" style="margin:14px 0 6px">Works PlotArt may offer to businesses. Untick a work to stop future offers; current placements are unaffected.</p>
          <ul class="st-yg-works">${d.works.map(w => `<li><label class="st-row" style="gap:10px;align-items:center"><input type="checkbox" data-rw="${w.id}"${w.approved ? ' checked' : ''}><span>${E(w.title)} <span class="st-muted">· ${eur(w.artist_monthly_cents)} a month to you</span></span></label></li>`).join('')}</ul>
          <div class="st-actions"><button class="st-btn st-btn--small" data-rall>Approve all</button><button class="st-btn st-btn--small st-btn--solid" data-rsave>Save</button></div>` : ''}`;
    };
    draw();
    box.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b) return;
      try {
        if (b.dataset.rall !== undefined) { box.querySelectorAll('[data-rw]').forEach(i => i.checked = true); return; }
        if (b.dataset.rsave !== undefined) {
          const ap = [], wd = []; box.querySelectorAll('[data-rw]').forEach(i => { const w = d.works.find(x => x.id === i.dataset.rw); if (i.checked && !w.approved) ap.push(w.id); if (!i.checked && w.approved) wd.push(w.id); });
          if (!ap.length && !wd.length) { say('Nothing has changed'); return; }
          b.disabled = true; d = await api('PUT', '/api/rental', { approve: ap, withdraw: wd }); draw(); say('Saved'); return;
        }
        if (b.dataset.rq) { b.disabled = true; d = await api('POST', `/api/rental/requests/${b.dataset.id}/${b.dataset.rq}`); draw(); say(b.dataset.rq === 'approve' ? 'Approved' : 'Declined'); }
      } catch (err) { say(err.message, true); b.disabled = false; }
    });
  }
  async function galleriesCard(box) {
    if (!box || !ME.galleries_available) return;
    let d; try { d = await api('GET', '/api/galleries'); } catch { return; }
    if (!box.isConnected) return;
    const T = { contemporary: 'Contemporary', spaces: 'Spaces', being: 'Being', everyday: 'Everyday' };
    const SC = { homepage_feature: 'a homepage feature', promotional_campaign: 'a promotional campaign', social_media: 'social media', editorial_feature: 'an editorial feature', video_feature: 'a video feature' };
    const shown = WORKS.filter(w => !w.archived), title = id => (WORKS.find(w => w.id === id) || {}).title || 'An artwork';
    const pl = (g, id) => d.placements.find(p => p.gallery_id === g && p.artwork_id === id);
    const shut = new Set();   // works lists the artist has folded away (kept across redraws)
    const btn = (label, data, solid) => `<button class="st-btn st-btn--small${solid ? ' st-btn--solid' : ''}" ${data}>${label}</button>`;
    function workRows(g) {
      return `<ul class="st-yg-works">${shown.map(w => { const p = pl(g, w.id), s = p ? p.state : null;
        const [txt, acts] = s === 'live' ? ['In ' + T[g], btn('Take it out', `data-pw="withdraw" data-g="${g}" data-w="${w.id}"`)]
          : s === 'founder_approved' ? ['PlotArt would like to include it', btn('Accept', `data-pw="accept" data-g="${g}" data-w="${w.id}"`, 1) + btn('Decline', `data-pw="decline" data-g="${g}" data-w="${w.id}"`)]
          : s === 'artist_accepted' || s === 'proposed' ? ['Suggested by you · with PlotArt', btn('Withdraw', `data-pw="withdraw" data-g="${g}" data-w="${w.id}"`)]
          : s === 'refused' ? ['Not included this time', '']
          : ['Not in ' + T[g], btn('Suggest it', `data-pw="propose" data-g="${g}" data-w="${w.id}"`)];
        return `<li><div><p class="st-work-t" style="margin:0">${E(w.title || 'Untitled')}</p><p class="st-work-s" style="margin:2px 0 0">${txt}</p></div><div class="st-row">${acts}</div></li>`; }).join('')}</ul>`;
    }
    const link = (label, href, solid) => `<a class="st-btn st-btn--small${solid ? ' st-btn--solid' : ''}" href="${href}">${label}</a>`;
    function gallery(m) {
      const g = m.gallery_id, open = d.status[g] === 'open';
      let line = '', acts = '';
      // Everyday (founder review of PR 222): joining needs the artist's express acceptance of the identified text their
      // agreement requires; the card links to the page that shows it in full
      const ev = g === 'everyday' && d.everyday, r3 = ev && ev.required === 'PA-GAA-2026-12-R3';
      if (ev && m.state === 'founder_approved' && !ev.accepted) {
        line = 'PlotArt would like to show your work in Everyday, its gallery for animals, still life, familiar objects, boats and scenes of ordinary life. '
          + (r3 ? 'Your Artist Agreement names Everyday: once you accept it, your gallery can appear there.' : 'Joining is your choice. Read and accept the short Everyday text for your agreement first; your agreement, terms and own gallery don’t change otherwise.');
        acts = (r3 ? link('Read your agreement', '#/agreement', 1) : link('Read and accept', '#/everyday', 1)) + btn('Decline', `data-ga="decline" data-g="${g}"`);
      } else if (ev && !['live', 'founder_approved', 'artist_accepted', 'proposed', 'refused'].includes(m.state) && open && !ev.accepted) {
        line = r3 ? 'Everyday is open. Accept your Artist Agreement, which names Everyday, and you can ask to join.' : 'Everyday is open. To ask to join, first read and accept the short Everyday text for your agreement.';
        acts = r3 ? link('Read your agreement', '#/agreement') : link('Ask to join', '#/everyday?then=request');
      } else if (g === 'contemporary') line = m.state === 'live' ? 'Your gallery is part of Contemporary.' : 'Not part of Contemporary at the moment. Please get in touch if you’d like to discuss it.';
      else if (m.state === 'live') { line = `You’re a member of ${T[g]}.${open ? '' : ' It hasn’t opened to visitors yet.'}`; acts = btn('Leave…', `data-ga="withdraw" data-g="${g}"`); }
      else if (m.state === 'founder_approved') { line = g === 'everyday'
        ? 'PlotArt would like to show your work in Everyday, its gallery for animals, still life, familiar objects, boats and scenes of ordinary life. Joining is your choice and you can leave at any time; your agreement, your terms and your own gallery don’t change.'
        : `PlotArt has invited you to join ${T[g]}. Joining is optional and you can leave at any time; your own gallery doesn’t change.`; acts = btn('Accept', `data-ga="accept" data-g="${g}"`, 1) + btn('Decline', `data-ga="decline" data-g="${g}"`); }
      else if (m.state === 'artist_accepted' || m.state === 'proposed') { line = 'You’ve asked to join. PlotArt will look at it.'; acts = btn('Withdraw request', `data-ga="withdraw" data-g="${g}"`); }
      else if (m.state === 'refused') line = 'PlotArt hasn’t included your work in this gallery for now. Please get in touch if your work has changed.';
      else if (open) { line = `You can ask to join ${T[g]}.`; acts = btn('Ask to join', `data-ga="request" data-g="${g}"`); }
      else return '';
      const works = g !== 'contemporary' && m.state === 'live' && shown.length;
      return `<li class="st-yg-g"><div class="st-yg-top"><h4>${T[g]}</h4><div class="st-row">${acts}</div></div><p class="st-muted">${line}</p>
        ${works ? `<details data-gw="${g}"${shut.has(g) ? '' : ' open'}><summary class="st-muted" style="cursor:pointer;margin-top:8px">Your works in ${T[g]}</summary>${workRows(g)}</details>` : ''}</li>`;
    }
    function draw() {
      const reqs = d.requests.filter(r => r.status === 'open'), yes = d.answers.filter(a => a.answer === 'yes' && !d.answers.some(b => b.answer === 'no' && b.request_id === a.request_id && b.created_at > a.created_at));
      const items = d.galleries.map(gallery).filter(Boolean);
      if (!items.length && !reqs.length && !yes.length) { box.hidden = true; return; }
      box.hidden = false;
      box.innerHTML = `<h3 id="yg-h">Your galleries</h3><p class="st-muted" style="margin:0">PlotArt has ${d.status.everyday ? 'four galleries: Contemporary, Spaces, Being and Everyday' : 'three galleries: Contemporary, Spaces and Being'}. Your own gallery page stays the same whichever you belong to.</p>
        <ul class="st-yg-list">${items.join('')}</ul>
        ${reqs.map(r => `<div class="st-yg-req"><p><b>May PlotArt use ${plural(JSON.parse(r.artwork_ids).length, 'image', 'images')} for ${SC[r.scope] || 'a feature'}?</b></p>
          <p class="st-muted">${JSON.parse(r.artwork_ids).map(id => E(title(id))).join(', ')} · ${E(r.purpose)} · ${E(r.channels)}${r.valid_until ? ' · until ' + E(r.valid_until) : ''}</p>
          <p class="st-muted" style="font-size:13.5px">This is optional and only for this use. If you say no, or don’t answer, nothing changes.</p>
          <div class="st-row">${btn('Yes, for this use', `data-iu="yes" data-id="${r.id}"`, 1)}${btn('No', `data-iu="no" data-id="${r.id}"`)}</div></div>`).join('')}
        ${yes.length ? `<details data-perms style="margin-top:12px"><summary class="st-muted" style="cursor:pointer">Permissions you’ve given (${yes.length})</summary><ul class="st-yg-works">${yes.map(a => `<li><div><p class="st-work-t" style="margin:0">${E(SC[a.scope] || a.scope)}</p><p class="st-work-s" style="margin:2px 0 0">${JSON.parse(a.artwork_ids).map(id => E(title(id))).join(', ')} · ${E(a.purpose)}</p></div><div class="st-row">${btn('Withdraw', `data-iw="${a.id}"`)}</div></li>`).join('')}</ul></details>` : ''}`;
    }
    async function go(path, body, ok) { try { await api('POST', path, body); d = await api('GET', '/api/galleries'); say(ok); } catch (e) { say(e.message, true); try { d = await api('GET', '/api/galleries'); } catch {} } draw(); }
    box.addEventListener('toggle', e => { const g = e.target.dataset && e.target.dataset.gw; if (g) e.target.open ? shut.delete(g) : shut.add(g); }, true);
    box.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      const g = b.dataset.g;
      if (b.dataset.ga) {
        const a = b.dataset.ga;
        if (a === 'withdraw' && !confirm(`Leave ${T[g]}? Your works there leave it too. Your own gallery doesn’t change.`)) return;
        return go(`/api/galleries/${g}/${a}`, null, { accept: `Welcome to ${T[g]}`, decline: 'Invitation declined', request: 'Request sent to PlotArt', withdraw: 'Done' }[a]);
      }
      if (b.dataset.pw) return go(`/api/galleries/${g}/artworks/${b.dataset.w}/${b.dataset.pw}`, null, { accept: 'Accepted', decline: 'Declined', propose: 'Suggested to PlotArt', withdraw: 'Done' }[b.dataset.pw]);
      if (b.dataset.iu) return go(`/api/image-use/${b.dataset.id}/answer`, { answer: b.dataset.iu }, b.dataset.iu === 'yes' ? 'Thank you · permission given for this use' : 'Answered no · nothing changes');
      if (b.dataset.iw) { if (!confirm('Withdraw this permission? PlotArt won’t use these images in this way from now on.')) return; return go(`/api/image-use/consents/${b.dataset.iw}/withdraw`, null, 'Permission withdrawn'); }
    });
    draw();
  }

  /* ------------------------------------------------------------- Online sales (optional; 22 Nov 2026)
     A separate, optional card after the gallery checklist: online sales never affect the gallery, its checklist or its
     publication. Its progress comes from the same readiness check the founder's Basket readiness tab uses. Shown only
     when online sales are switched on; on any error the card simply stays hidden. */
  async function onlineSalesCard(box) {
    if (!box) return;
    let r; try { r = await api('GET', '/api/checkout/basket/readiness'); } catch { return; }
    if (!r || !r.installed || !r.enabled || !box.isConnected) return;
    const LBL = Object.fromEntries(r.steps.map(x => [x.key, x.label]));
    const o = r.online, top = Object.entries(o.reasons || {}).sort((a, b) => b[1] - a[1])[0];
    let body;
    // account set-up and artwork purchase are separate (23 Nov 2026): a set-up account never reads as "everything is for sale"
    const d = r.delivery || { arranged: 0, fixed_waiting: 0 };
    if (r.ready) body = `<p class="st-os-state"><span class="st-os-dot on" aria-hidden="true"></span>Account set up for online sales</p>
      <p class="st-muted" style="margin:0"><b style="color:var(--ivory);font-weight:500">${o.purchasable} of ${plural(o.available, 'available artwork', 'available artworks')} can be bought online.</b>${d.arranged ? ` ${d.arranged} with delivery arranged personally (buyers enquire).` : ''}${d.fixed_waiting ? ` ${d.fixed_waiting} waiting for PlotArt to review the delivery price.` : ''}</p>`;
    else if (r.started) body = `<div class="st-os-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${r.total}" aria-valuenow="${r.done}" aria-label="Online sales set-up"><span style="width:${Math.round(100 * r.done / r.total)}%"></span></div>
      <p class="st-os-state">${r.done} of ${r.total} steps done</p><p class="st-muted" style="margin:0">Next: ${E(LBL[r.next])}</p>`;
    else body = `<p class="st-muted" style="margin:0">Let buyers buy your available artworks online, with one secure card payment. You remain the seller and are paid into your own Stripe account. Your gallery and enquiries work exactly as now whether or not you set this up.</p>`;
    box.innerHTML = `<div class="st-ck-top"><h3 id="os-h">Online sales</h3><span class="st-os-opt">Optional</span></div>${body}
      <div class="st-actions"><a class="st-btn${r.ready ? '' : ' st-btn--solid'}" href="/checkout-pilot">${r.ready ? (o.purchasable ? 'Manage online sales' : 'Choose delivery for your artworks') : r.started ? 'Continue set-up' : 'Set up online sales'}</a></div>`;
    box.hidden = false;
  }

  /* ------------------------------------------------------------- opportunities shown publicly (migration 0015)
     For answers saved before the choice existed: nothing is shown until the artist chooses here, in one click. The
     commissions box is optional, unticked, and offered only to an artist who chose Commissions and hasn't switched on
     "Open for commissions" already. */
  function oppConfirm(box, d, done) {
    const P = d.options && d.options.public, sv = d.saved;
    if (!P || !sv || sv.public_display !== null) { box.remove(); return; }
    const chosen = P.keys.filter(k => sv.interests.includes(k));
    if (!chosen.length) { box.remove(); return; }
    const offerC = chosen.includes('commissions') && ME.commissions_available && !ME.artist.open_for_commissions;
    box.classList.add('st-opp-confirm');
    box.setAttribute('aria-labelledby', 'opp-cf-h');
    box.innerHTML = `<h3 id="opp-cf-h">${E(P.confirm_h)}</h3>
      <p class="st-muted" style="margin:0 0 12px">${E(P.confirm)}</p>
      <p class="st-opp-chosen"><span class="st-muted">Your choices:</span> ${chosen.map(k => E(d.options.interests[k].split(' — ')[0])).join(' · ')}</p>
      ${offerC ? `<label class="st-check" style="margin:12px 0 0"><input type="checkbox" data-cf-c style="accent-color:var(--terra);width:20px;height:20px"> <span>${E(P.commissions)}</span></label>` : ''}
      <div class="st-actions"><button class="st-btn st-btn--solid st-btn--small" data-cf="1">${E(P.yes)}</button><button class="st-btn st-btn--small" data-cf="0">${E(P.no)}</button></div>
      <p class="st-err" role="alert" data-cf-err></p>`;
    box.querySelectorAll('[data-cf]').forEach(b => b.addEventListener('click', async () => {
      const show = b.dataset.cf === '1', c = box.querySelector('[data-cf-c]');
      box.querySelectorAll('button').forEach(x => { x.disabled = true; });
      try {
        const r = await api('PUT', '/api/opportunities/visibility', { show, ...(show && c && c.checked ? { commissions: true } : {}) });
        say(show ? (r.instant_version ? 'Saved · your opportunities will appear on your gallery after the next website update' : 'Saved · they’ll appear once your gallery is published') : 'Saved · your opportunities stay private');
        await refresh(); done();
      } catch (e) { box.querySelector('[data-cf-err]').textContent = e.message; box.querySelectorAll('button').forEach(x => { x.disabled = false; }); }
    }));
  }

  function profile() {
    const a = ME.artist, p = ME.portrait && ME.portrait.id ? ME.portrait : null;
    const biography = (a.bio || '').trim();
    const statement = (a.statement || '').trim();
    const normalize = value => value.trim().replace(/\s+/g, ' ');
    const hasStatement = biography.split(/\r?\n/).some(line => normalize(line) === normalize(statement));
    const profileBio = [biography, hasStatement ? '' : statement].filter(Boolean).join('\n\n');
    app.innerHTML = `
      <h1 class="st-h1">Your profile</h1><p class="st-sub">This is how visitors meet you. Changes save automatically as you type; the bar at the foot of the page shows when they’re saved and what happens next.</p>
      <div class="st-two"><div>
      <section class="st-card">
        ${f('display_name', 'The name you work under', a.display_name, { req: 1 })}
        ${f('practice', 'Your practice', a.practice, { hint: 'For example: Painter, Ceramicist, Printmaker' })}
        <div class="st-f"><label for="f-medium">Main medium</label><select id="f-medium" name="medium">${['', ...ME.media].map(m => `<option value="${m}"${a.medium === m ? ' selected' : ''}>${m ? E(MEDIUM[m]) : 'Choose…'}</option>`).join('')}</select></div>
        ${f('bio', 'Your biography', profileBio, { area: 1, hint: 'In your own words: who you are and how you work. 40–2,802 characters. Press Enter at the end of a paragraph to start a new one; your paragraphs appear as you write them.' })}
      </section>
      ${ME.exhibitions_available ? cvCard(a) : ''}</div><div>
      <section class="st-card"><h3>Portrait (optional)</h3>
        <div class="st-drop" id="pdrop">${p ? `<img src="/api/images/${p.id}/view" alt="">` : '<span>Add a portrait photograph</span><small class="st-muted">JPEG, PNG or WebP · at least 800 px</small>'}<input type="file" accept="image/jpeg,image/png,image/webp" aria-label="Upload a portrait"></div>
        ${p ? `${f('palt', 'Describe your portrait', p.alt, { req: 1, hint: 'A short line for people using screen readers, e.g. “The artist in her studio”.' })}<button class="st-btn st-btn--small st-btn--danger" data-act="rmp">Remove portrait</button>` : ''}
      </section>
      ${ME.location_available ? '<section class="st-card" id="loc-card" aria-live="polite"><h3>Where you’re based</h3><p class="st-muted">Loading…</p></section><section class="st-card" id="del-card"></section>' : `<section class="st-card"><h3>Where you’re based</h3>
        <div class="st-f"><label for="f-county">County</label><select id="f-county" name="county">${['', ...ME.counties].map(c => `<option${a.county === c ? ' selected' : ''} value="${c}">${c || 'Choose…'}</option>`).join('')}</select></div>
        <label class="st-check"><input type="checkbox" name="county_public"${a.county_public ? ' checked' : ''} style="accent-color:var(--terra);width:20px;height:20px"> Show my county on my gallery</label>
      </section>`}
      <section class="st-card"><h3>Links (optional)</h3>
        ${f('website', 'Website', a.website, { type: 'url', hint: 'A full link starting https://' })}
        ${f('instagram', 'Instagram name', a.instagram, { hint: 'Without the @' })}
      </section>
      ${ME.commissions_available ? `<section class="st-card"><h3>Commissions</h3>
        <label class="st-check"><input type="checkbox" id="f-ofc"${a.open_for_commissions ? ' checked' : ''} aria-describedby="f-ofc-h" style="accent-color:var(--terra);width:20px;height:20px"> Open for commissions</label>
        <small class="st-muted" id="f-ofc-h" style="display:block;margin-top:8px">Shows “Open for commissions” on your gallery and lets collectors ask you about a new, bespoke work. You agree any commission directly with them. You can switch this off at any time.</small>
        <span class="st-err" id="f-ofc-e" aria-live="polite"></span>
      </section>` : ''}</div></div>
      ${saveBar('<a class="st-btn" href="/preview/" target="_blank" rel="noopener">Preview</a>')}`;
    for (const el of app.querySelectorAll('[name]')) {
      if (el.name === 'palt') continue;
      track(el, async el => {
        const profile = { [el.name]: valOf(el) };
        if (el.name === 'bio') profile.statement = null;
        await api('PUT', '/api/me/profile', profile);
        await refresh();
      });
    }
    bindBar();
    bindCv();
    if (ME.location_available) locationCards(app);
    // Open for Commissions (no name attribute: it has its own route, never the profile autosave above)
    $('#f-ofc', app)?.addEventListener('change', async e => {
      const box = e.target, err = $('#f-ofc-e', app);
      box.disabled = true; if (err) err.textContent = '';
      try {
        const r = await api('PUT', '/api/me/commissions', { open: box.checked });
        const live = !!r.instant_version;
        // the change is saved now and reaches the public gallery only when it is published (founder approval, 13 Nov 2026)
        say(live ? (box.checked ? 'Saved · “Open for commissions” will appear on your gallery once it’s published' : 'Saved · “Open for commissions” will be removed from your gallery once the change is published')
          : (box.checked ? 'Saved · it will appear on your gallery when your gallery is published' : 'Saved'));
        await refresh();
      } catch (x) { box.checked = !box.checked; if (err) err.textContent = x.message; say('Not saved: ' + x.message, true); }
      finally { box.disabled = false; }
    });
    $('#pdrop input').addEventListener('change', e => uploadFlow(e.target.files[0], '/api/me/portrait', $('#pdrop'), { portrait: true, done: async () => { await refresh(); profile(); } }));
    $('[data-act=rmp]', app)?.addEventListener('click', async () => { await api('DELETE', '/api/me/portrait'); await refresh(); profile(); say('Portrait removed'); });
    $('[name=palt]', app)?.addEventListener('change', async e => { try { await api('PATCH', `/api/images/${p.id}`, { alt: e.target.value, photographer: 'self' }); say('Saved'); } catch (x) { say(x.message, true); } });
  }
  /* Exhibitions & Achievements (Phase C, 25 Nov 2026): optional, separate from the biography, full review like it.
     Plain text with three line forms ("## heading", "- list item", other lines = paragraphs): the same rule as
     src/lib.js exhibitionBlocks and the published page, so the preview below the box is what visitors will see. */
  function cvBlocks(text) {
    const out = [];
    for (const raw of String(text || '').replace(/\r\n?/g, '\n').split('\n')) {
      const line = raw.trim();
      if (!line) continue;
      let m;
      if ((m = line.match(/^#{1,3}\s+(.+)$/))) out.push(['h', m[1].trim()]);
      else if ((m = line.match(/^[-\u2022*\u2013]\s+(.+)$/))) {
        const last = out[out.length - 1];
        if (last && last[0] === 'ul') last[1].push(m[1].trim()); else out.push(['ul', [m[1].trim()]]);
      } else out.push(['p', line]);
    }
    return out;
  }
  const cvHtml = text => cvBlocks(text).map(([k, x]) => k === 'h' ? `<h3>${E(x)}</h3>`
    : k === 'ul' ? `<ul>${x.map(i => `<li>${E(i)}</li>`).join('')}</ul>` : `<p>${E(x)}</p>`).join('');
  function cvCard(a) {
    return `<section class="st-card st-cv" aria-labelledby="cv-h">
        <h3 id="cv-h">Exhibitions &amp; Achievements <span class="st-cv-optional">(optional)</span></h3>
        <p class="st-muted st-cv-intro">Your professional record, in its own section on your gallery page after your biography: solo and group exhibitions, awards and distinctions, public, private and corporate collections, residencies, commissions, publications and other achievements. Leave it empty and the section won’t appear.</p>
        <div class="st-cv-tools" role="toolbar" aria-label="Formatting" aria-controls="f-exhibitions">
          <button type="button" class="st-btn st-btn--small" data-cv="h">Add a heading</button>
          <button type="button" class="st-btn st-btn--small" data-cv="li">Add a list item</button>
        </div>
        <div class="st-f"><label for="f-exhibitions" class="st-cv-label">Exhibitions &amp; Achievements</label>
          <textarea id="f-exhibitions" name="exhibitions" aria-describedby="f-exhibitions-h" spellcheck="true">${E(a.exhibitions)}</textarea>
          <small id="f-exhibitions-h">Start a line with <b>##</b> for a heading (for example “## Solo exhibitions”) and with <b>-</b> for a list item. Every other line is a paragraph of its own. Up to 6,000 characters. Your biography is not changed.</small>
          <span class="st-err" aria-live="polite"></span></div>
        <div class="st-cv-prev"><p class="st-lab">How it will look on your gallery</p><div class="st-cv-out" data-cv-out></div></div>
      </section>`;
  }
  function bindCv() {
    const ta = $('#f-exhibitions', app); if (!ta) return;
    const out = $('[data-cv-out]', app);
    const paint = () => { const h = cvHtml(ta.value); out.innerHTML = h || '<p class="st-muted">Nothing yet. The section stays hidden until you add something.</p>'; };
    ta.addEventListener('input', paint); paint();
    app.querySelectorAll('[data-cv]').forEach(b => b.addEventListener('click', () => {
      const mark = b.dataset.cv === 'h' ? '## ' : '- ';
      const v = ta.value, at = ta.selectionStart ?? v.length;
      const start = v.lastIndexOf('\n', at - 1) + 1;
      const line = v.slice(start, v.indexOf('\n', start) < 0 ? v.length : v.indexOf('\n', start));
      let nv, caret;
      if (!line.trim()) { nv = v.slice(0, start) + mark + v.slice(start + line.length); caret = start + mark.length; }
      else if (/^(#{1,3}|[-\u2022*\u2013])\s/.test(line)) {   // already marked: replace the mark
        const bare = line.replace(/^(#{1,3}|[-\u2022*\u2013])\s+/, '');
        nv = v.slice(0, start) + mark + bare + v.slice(start + line.length); caret = start + mark.length + bare.length;
      } else { nv = v.slice(0, start) + mark + v.slice(start); caret = at + mark.length; }
      ta.value = nv; ta.focus(); ta.setSelectionRange(caret, caret);
      ta.dispatchEvent(new Event('input', { bubbles: true }));
    }));
  }
  /* Where you're based, and where you can deliver (Phase C): two separate answers, each saved with its own button. Never an
     address. Public only when ticked; delivery areas appear publicly once PlotArt switches them on. */
  async function locationCards(root) {
    const lc = $('#loc-card', root), dc = $('#del-card', root);
    let d;
    try { d = await api('GET', '/api/me/location'); } catch (e) { lc.innerHTML = '<h3>Where you’re based</h3><p class="st-err">Location isn’t available just now.</p>'; return; }
    if (!d.installed) { lc.remove(); dc.remove(); return; }
    const NI = d.ni_counties, ROI = d.counties.filter(c => !NI.includes(c));
    // Report 35: the earlier "Show my county on my gallery" answer is the starting point for "Show where I'm based" (the same
    // fact), so existing consent is kept and nothing private is ever pre-ticked. No delivery answer is pre-selected.
    const L0 = d.location || (d.profile_county ? { country: NI.includes(d.profile_county) ? 'GB' : 'IE', county: d.profile_county, show_location: d.profile_county_public ? 1 : 0 } : { country: 'IE' });
    const D0 = d.delivery || { scope: '', counties: '[]', show_delivery: 0, methods: null };
    const opts = (list, cur) => Object.entries(d.provinces).map(([p, cs]) => { const c = cs.filter(x => list.includes(x)); return c.length ? `<optgroup label="${p}">${c.map(x => `<option${x === cur ? ' selected' : ''}>${x}</option>`).join('')}</optgroup>` : ''; }).join('');
    const paintLoc = (L) => {
      const onIsland = L.country === 'IE' || L.country === 'GB';
      lc.innerHTML = `<h3>Where you’re based</h3>
        <p class="st-muted" style="margin:0 0 14px">Where you live and work now (not where you were born). PlotArt never shows an address. Where your artwork is kept, if different, is asked privately in Opportunities &amp; delivery.</p>
        ${d.consent_conflict ? '<p class="st-loc-confirm" role="status">Please check whether to show where you’re based, then save. Until you do, it isn’t shown on your gallery.</p>' : ''}
        <div class="st-f"><label for="loc-country">Country</label><select id="loc-country"><option value="IE"${L.country === 'IE' ? ' selected' : ''}>Ireland</option><option value="GB"${L.country === 'GB' ? ' selected' : ''}>Northern Ireland (United Kingdom)</option>
          <optgroup label="Other countries">${d.countries.filter(([c]) => c !== 'IE' && c !== 'GB').map(([c, n]) => `<option value="${c}"${L.country === c ? ' selected' : ''}>${E(n)}</option>`).join('')}</optgroup></select></div>
        ${onIsland ? `<div class="st-f"><label for="loc-county">County</label><select id="loc-county"><option value="">${L.country === 'IE' ? 'Choose…' : 'Not given'}</option>${opts(L.country === 'IE' ? ROI : NI, L.county)}</select></div>` : ''}
        <div class="st-f"><label for="loc-town">Town or city (optional)</label><input id="loc-town" type="text" maxlength="60" value="${E(L.town || '')}"><small>A town or city only, never your address.</small></div>
        <label class="st-check"><input type="checkbox" id="loc-show"${L.show_location && !d.consent_conflict ? ' checked' : ''} style="accent-color:var(--terra);width:20px;height:20px"> Show where I’m based (county${L.country === 'IE' || L.country === 'GB' ? '' : ' or country'}) on my gallery page</label>
        <label class="st-check"><input type="checkbox" id="loc-showtown"${L.show_town ? ' checked' : ''} style="accent-color:var(--terra);width:20px;height:20px"> Include my town or city</label>
        <div class="st-actions"><button class="st-btn st-btn--solid" type="button" id="loc-save">Save where I’m based</button></div><p class="st-err" id="loc-msg" aria-live="polite"></p>`;
      $('#loc-country', lc).addEventListener('change', e => paintLoc({ ...read(), country: e.target.value, county: '' }));
      $('#loc-save', lc).addEventListener('click', async () => {
        const msg = $('#loc-msg', lc); msg.textContent = '';
        try { const r = await api('PUT', '/api/me/location', read()); d.location = r.location; msg.textContent = 'Saved.'; paintDel(dState()); }
        catch (e) { msg.textContent = e.message; }
      });
    };
    const read = () => ({ country: $('#loc-country', lc).value, county: $('#loc-county', lc)?.value || null, town: $('#loc-town', lc).value, show_location: $('#loc-show', lc).checked, show_town: $('#loc-showtown', lc).checked });
    // Report 36 (migration 0027): where (area) and how (methods) are separate answers; with no area, "No delivery" and
    // "By arrangement" are two different answers, and unanswered is neither. Public display can only be withdrawn here.
    const V27 = !!d.transport_installed;
    const AREAS = [['counties', 'Chosen counties'], ['republic', 'Anywhere in the Republic of Ireland'], ['northern_ireland', 'Anywhere in Northern Ireland'],
      ['island', 'Anywhere on the island of Ireland'], ['country', 'Anywhere in my own country']];
    const SC = V27 ? [['collection', d.no_area.collection], ['arrangement', d.no_area.arrangement], ...AREAS] : [['none', 'No delivery: collection or by arrangement'], ...AREAS];
    const choiceOf = D => !D || !D.scope ? '' : D.scope !== 'none' ? D.scope : !V27 ? 'none' : (D.methods === 'collection' || D.methods === 'arrangement' ? D.methods : '');
    const S0 = { choice: choiceOf(D0), counties: JSON.parse(D0.counties || '[]'), methods: D0.methods && D0.scope !== 'none' ? D0.methods.split(',') : [], legacyNone: V27 && D0.scope === 'none' && !D0.methods };
    const dState = () => ({ choice: dc.querySelector('input[name="del-scope"]:checked')?.value || '', counties: [...dc.querySelectorAll('input[name="del-county"]:checked')].map(i => i.value),
      methods: [...dc.querySelectorAll('input[name="del-how"]:checked')].map(i => i.value), legacyNone: S0.legacyNone });
    const body = S => { const none = ['collection', 'arrangement', 'none'].includes(S.choice);
      return { scope: none ? 'none' : S.choice, counties: S.choice === 'counties' ? S.counties : [], ...(V27 ? { methods: none ? [S.choice] : S.methods } : {}) }; };
    const paintDel = (S) => {
      const loc = d.location, abroad = loc && loc.country !== 'IE' && !(loc.country === 'GB' && loc.county);
      const area = S.choice && !['collection', 'arrangement', 'none'].includes(S.choice);
      const asked = d.delivery && d.delivery.show_delivery;
      dc.innerHTML = `<h3>Delivering to buyers and hirers</h3>
        <p class="st-muted" style="margin:0 0 14px">Where you can get a sold or hired artwork to, and how. Separate from where you’re based, and from temporary placements (asked in Opportunities &amp; delivery).</p>
        ${S.choice ? '' : `<p class="st-muted" style="margin:0 0 10px"><b style="color:var(--ivory);font-weight:500">${S.legacyNone ? 'Please choose again.' : 'Not answered yet.'}</b> ${S.legacyNone ? 'You answered “No delivery or by arrangement” before; these are now two separate answers.' : 'Choose one, including “No delivery” or “By arrangement” if that’s your answer.'}</p>`}
        <fieldset class="st-f" style="border:0;padding:0;margin:0 0 12px"><legend class="st-sr">Delivery to buyers and hirers</legend>${SC.filter(([k]) => k !== 'country' || abroad).map(([k, t]) => `<label class="st-check"><input type="radio" name="del-scope" value="${k}"${S.choice === k ? ' checked' : ''} style="accent-color:var(--terra);width:20px;height:20px"> ${E(t)}</label>`).join('')}</fieldset>
        ${S.choice === 'counties' ? `<div class="st-f" role="group" aria-label="Counties you deliver to">${Object.entries(d.provinces).map(([p, cs]) => `<p class="st-muted" style="margin:12px 0 6px">${p}</p><div class="st-county-grid">${cs.map(c => `<label class="st-check"><input type="checkbox" name="del-county" value="${c}"${S.counties.includes(c) ? ' checked' : ''} style="accent-color:var(--terra);width:18px;height:18px"> ${c}</label>`).join('')}</div>`).join('')}</div>` : ''}
        ${V27 && area ? `<fieldset class="st-f" style="border:0;padding:0;margin:4px 0 12px"><legend style="padding:0;margin:0 0 6px">How would it travel? <span class="st-muted">Choose any that apply</span></legend>${Object.entries(d.methods).map(([k, t]) => `<label class="st-check"><input type="checkbox" name="del-how" value="${k}"${S.methods.includes(k) ? ' checked' : ''} style="accent-color:var(--terra);width:20px;height:20px"> ${E(t)}</label>`).join('')}</fieldset>` : ''}
        ${asked ? `<div class="st-loc-confirm" role="status">Earlier you asked for your delivery areas to be shown publicly once available. That earlier choice won’t be used: if PlotArt offers this in future, you’ll be asked again. <button type="button" class="st-linkbtn" id="del-withdraw">Withdraw that request now</button></div>` : ''}
        <p class="st-hint" style="margin:0 0 10px">Your delivery areas and how you deliver aren’t shown publicly.</p>
        <div class="st-actions"><button class="st-btn st-btn--solid" type="button" id="del-save">Save delivery to buyers and hirers</button></div><p class="st-err" id="del-msg" aria-live="polite"></p>`;
      dc.querySelectorAll('input[name="del-scope"]').forEach(i => i.addEventListener('change', () => paintDel(dState())));
      const save = async extra => {
        const msg = $('#del-msg', dc); msg.textContent = '';
        try { const r = await api('PUT', '/api/me/delivery', { ...body(dState()), ...extra }); d.delivery = r.delivery; paintDel(dState()); $('#del-msg', dc).textContent = extra.show_delivery === false ? 'Withdrawn and saved.' : 'Saved.'; }
        catch (e) { msg.textContent = e.message; }
      };
      $('#del-save', dc).addEventListener('click', () => save({}));
      $('#del-withdraw', dc)?.addEventListener('click', () => { if (!dState().choice) { $('#del-msg', dc).textContent = 'Choose your delivery answer first, then withdraw.'; return; } save({ show_delivery: false }); });
    };
    paintLoc(L0); paintDel(S0);
    if (new URLSearchParams((location.hash.split('?')[1] || '')).get('fix') === 'location') requestAnimationFrame(() => focusFix('location'));
  }
  function f(name, label, val, o = {}) {
    const id = 'f-' + name;
    const rq = o.req ? ' aria-required="true"' : '';
    const input = o.area ? `<textarea id="${id}" name="${name}"${rq}>${E(val)}</textarea>` : `<input id="${id}" name="${name}" type="${o.type || 'text'}" value="${E(val)}"${o.step ? ` step="${o.step}" inputmode="decimal"` : ''}${o.type === 'number' ? ' inputmode="decimal"' : ''}${rq}>`;
    return `<div class="st-f"><label for="${id}">${E(label)}${o.req ? ' <span class="st-req">Required</span>' : ''}</label>${input}${o.hint ? `<small>${E(o.hint)}</small>` : ''}<span class="st-err" aria-live="polite"></span></div>`;
  }
  const fieldErr = (el, msg) => { const e = el.closest('.st-f')?.querySelector('.st-err'); if (e) e.textContent = msg; };

  /* Saving, made visible (18 Nov 2026, after an artist could not find a way to save). Profile and artwork details save
     themselves a moment after you stop typing and when you leave a field, as before; nothing is published by saving.
     The bar at the foot of those pages says whether everything is saved, offers "Save changes" for anything typed but
     not yet saved, and says what happens next: saved changes to a published gallery reach plotnua.ie only after
     "Review and submit" and PlotArt's check (availability and order still update straight away). */
  const EDITS = { dirty: new Map(), busy: 0, err: '', at: null };
  const valOf = el => el.type === 'checkbox' ? el.checked : el.type === 'radio' ? (el.form ? el.value : el.value) : el.value;
  function track(el, save) {
    let t = null;
    const run = async loud => {
      clearTimeout(t);
      if (!EDITS.dirty.has(el)) return true;
      const v = valOf(el);
      EDITS.busy++; paintBar();
      try {
        await save(el);
        if (valOf(el) === v) EDITS.dirty.delete(el);
        EDITS.err = ''; EDITS.at = new Date(); fieldErr(el, '');
        return true;
      } catch (e) {
        EDITS.err = e.message;
        if (loud) { fieldErr(el, e.message); say('Not saved: ' + e.message, true); }
        return false;
      } finally { EDITS.busy--; paintBar(); }
    };
    if (el.type !== 'checkbox' && el.type !== 'radio' && el.tagName !== 'SELECT') {
      el.addEventListener('input', () => { EDITS.dirty.set(el, run); EDITS.err = ''; paintBar(); clearTimeout(t); t = setTimeout(() => run(false), 1500); });
    }
    el.addEventListener('change', () => { EDITS.dirty.set(el, run); run(true); });
  }
  async function flushEdits() {
    let ok = true;
    for (const run of [...EDITS.dirty.values()]) ok = (await run(true)) && ok;
    return ok;
  }
  addEventListener('beforeunload', e => { if (EDITS.dirty.size || EDITS.busy) { e.preventDefault(); e.returnValue = ''; } });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && EDITS.dirty.size) flushEdits(); });   // phones: switching apps
  function saveBar(extra = '') {
    EDITS.dirty.clear(); EDITS.err = ''; EDITS.at = null;
    return `<div class="st-savebar" role="region" aria-label="Saving"><div class="st-savebar-t"><strong id="sb-state" aria-live="polite"></strong><span id="sb-next"></span></div>
      <div class="st-savebar-a"><button class="st-btn" id="sb-save" type="button">Save changes</button><a class="st-btn st-btn--solid" id="sb-submit" href="#/submit" hidden></a>${extra}</div></div>`;
  }
  function paintBar() {
    const st = $('#sb-state'), nx = $('#sb-next'), btn = $('#sb-save'), sub = $('#sb-submit');
    if (!st) return;
    const s = ME.status, n = notSubmitted(s), isLive = !!s.live_version;
    st.className = '';
    if (EDITS.busy) st.textContent = 'Saving…';
    else if (EDITS.err) { st.textContent = 'Not saved: ' + EDITS.err; st.className = 'bad'; }
    else if (EDITS.dirty.size || (typeof PENDING !== 'undefined' && PENDING.size)) st.textContent = 'Unsaved changes';
    else st.textContent = 'All changes saved' + (EDITS.at ? ' · ' + EDITS.at.toLocaleTimeString('en-IE', { hour: '2-digit', minute: '2-digit' }) : '');
    btn.disabled = !(EDITS.dirty.size || (typeof PENDING !== "undefined" && PENDING.size)) || !!EDITS.busy;
    btn.textContent = EDITS.dirty.size ? 'Save changes' : 'Saved';
    nx.innerHTML = s.state === 'in_review'
      ? `Submitted ${new Date(s.pending.created_at).toLocaleDateString('en-IE', { day: 'numeric', month: 'short' })}: PlotArt is checking it, and it goes live once approved.${n ? ` ${n === 1 ? '1 change' : n + ' changes'} saved since then ${n === 1 ? 'isn’t' : 'aren’t'} included: submit again to add ${n === 1 ? 'it' : 'them'}.` : ''}`
      : n ? (isLive ? '<span class="st-sb-long">Your changes are saved in your Studio but are not yet visible on your public gallery. Select Review and submit when you’re ready for PlotArt to approve and publish them.</span><span class="st-sb-short">Saved in your Studio, not yet on your public gallery. Select Review and submit for PlotArt to approve and publish them.</span>'
        : 'Saved privately in your Studio. Submit your gallery when it’s ready: PlotArt reviews it before it goes live.')
      : isLive ? 'Your public gallery is up to date.' : 'Saved privately in your Studio.';
    sub.hidden = !n;
    sub.textContent = s.state === 'in_review' ? `Submit again (${n})` : `Review and submit (${n})`;
  }
  function bindBar() {
    $('#sb-save')?.addEventListener('click', async () => { const a = await flushPhotoEdits(), b = await flushEdits(); if (a && b) { say('Saved'); paintBar(); } });
    $('#sb-submit')?.addEventListener('click', async e => { e.preventDefault(); const a = await flushPhotoEdits(), b = await flushEdits(); if (a && b) location.hash = '#/submit'; });
    afterRefresh = (prev => () => { prev && prev(); paintBar(); })(afterRefresh);
    paintBar();
  }

  function works() {
    const shown = WORKS.filter(w => !w.archived), arch = WORKS.filter(w => w.archived);
    const n = shown.length;
    app.innerHTML = `
      <h1 class="st-h1">Your works</h1>
      <p class="st-sub">${n} in your gallery. Availability, order and removals update your live gallery straight away.</p>
      <div class="st-actions" style="margin:-6px 0 16px"><button class="st-btn st-btn--solid" data-act="add">Add an artwork</button></div>
      ${n ? `<ol class="st-works">${shown.map((w, i) => workRow(w, i, n)).join('')}</ol>` : `<div class="st-card st-empty">No works yet. Add your first artwork to begin.</div>`}
      ${arch.length ? `<h2 class="st-card" style="background:none;border:0;box-shadow:none;padding:24px 0 6px;font-family:var(--serif);font-size:26px;color:var(--ivory);margin:0">Removed from your gallery</h2>
        <ol class="st-works">${arch.map(w => `<li class="st-work"><span class="st-thumb" style="${thumb(w)}"></span><div><p class="st-work-t">${E(w.title || 'Untitled')}</p>
        <div class="st-row"><button class="st-btn st-btn--small" data-restore="${w.id}">Put back in the gallery</button></div></div></li>`).join('')}</ol>` : ''}`;
    $('[data-act=add]', app).addEventListener('click', addWork);
    app.querySelectorAll('[data-av]').forEach(s => s.addEventListener('change', async () => {
      try { await api('POST', `/api/artworks/${s.dataset.av}/availability`, { availability: s.value }); say(live(WORKS.find(w => w.id === s.dataset.av)) ? 'Updated · your live gallery is updating' : 'Saved'); await refresh(); works(); }
      catch (e) { say(e.message, true); }
    }));
    app.querySelectorAll('[data-move]').forEach(b => b.addEventListener('click', async () => {
      const [id, d] = b.dataset.move.split(':'); const ids = WORKS.filter(w => !w.archived).map(w => w.id);
      const i = ids.indexOf(id), j = i + Number(d); if (j < 0 || j >= ids.length) return;
      [ids[i], ids[j]] = [ids[j], ids[i]];
      await api('POST', '/api/artworks/order', { ids: [...ids, ...WORKS.filter(w => w.archived).map(w => w.id)] }); say('Order saved'); await refresh(); works();
      $(`[data-move="${id}:${d}"]`)?.focus();
    }));
    app.querySelectorAll('[data-archive]').forEach(b => b.addEventListener('click', async () => {
      const w = WORKS.find(x => x.id === b.dataset.archive);
      if (!confirmInline(b, live(w) ? 'Remove from your live gallery?' : w.empty_draft ? 'Discard this empty draft?' : 'Remove this work?')) return;
      if (!live(w) && !w.images.length && !w.title) await api('DELETE', `/api/artworks/${w.id}`);
      else await api('POST', `/api/artworks/${w.id}/archive`, { archived: true });
      say(w.empty_draft ? 'Empty draft discarded' : 'Removed'); await refresh(); works();
    }));
    app.querySelectorAll('[data-restore]').forEach(b => b.addEventListener('click', async () => { await api('POST', `/api/artworks/${b.dataset.restore}/archive`, { archived: false }); say('Back in your gallery (needs review)'); await refresh(); works(); }));
  }
  function confirmInline(btn, q) { if (btn.dataset.sure) return true; btn.dataset.sure = '1'; btn.textContent = q + ' Tap again'; setTimeout(() => { delete btn.dataset.sure; btn.textContent = 'Remove'; }, 4000); return false; }
  const thumb = w => { const m = w.images.find(i => i.role === 'main'); return m ? `background-image:url(/api/images/${m.id}/view)` : ''; };
  function needs(w) {
    const q = [];
    if (!w.images.some(i => i.role === 'main')) q.push('photo'); if (!w.title) q.push('title'); if (!w.medium) q.push('medium');
    if (!w.h_cm || !w.w_cm) q.push('size'); if (!w.ai_involvement) q.push('AI question');
    if (w.images.some(i => !i.alt || !i.photographer)) q.push('photo details'); if (w.blocked) q.push('new photo');
    return q;
  }
  function workRow(w, i, n) {
    const q = needs(w), sub = [w.year, w.medium, w.h_cm && w.w_cm ? `${+w.h_cm} × ${+w.w_cm} cm` : null].filter(Boolean).join(' · ');
    return `<li class="st-work"><a class="st-thumb" href="#/work/${w.id}" style="${thumb(w)}" aria-label="Edit ${E(w.title || 'untitled work')}">${w.images.length ? '' : 'Add photo'}</a>
      <div><p class="st-work-t"><a href="#/work/${w.id}" style="color:inherit;text-decoration:none">${E(w.title || 'Untitled')}</a></p><p class="st-work-s">${E(sub || 'Details to add')}${w.price_eur && w.availability === 'available' ? ` · €${Number(w.price_eur).toLocaleString('en-IE')}` : ''}</p>
      <div class="st-chips">${live(w) ? '<span class="st-chip st-chip--live">In your gallery</span>' : w.empty_draft ? '<span class="st-chip">Empty draft · nothing saved yet</span>' : '<span class="st-chip">Not yet submitted</span>'}${q.length && !w.empty_draft ? `<span class="st-chip st-chip--todo">Needs ${E(q.join(', '))}</span>` : ''}</div>
      <div class="st-row"><label class="st-lab" for="av-${w.id}" style="position:absolute;left:-999px">Availability</label><select id="av-${w.id}" data-av="${w.id}" style="width:auto">${Object.entries(AV).map(([k, v]) => `<option value="${k}"${w.availability === k ? ' selected' : ''}>${v}</option>`).join('')}</select>
      <a class="st-btn st-btn--small" href="#/work/${w.id}">Edit</a></div></div>
      <div class="st-row" style="justify-content:flex-end"><button class="st-btn st-btn--small" data-move="${w.id}:-1" ${i ? '' : 'disabled'} aria-label="Move earlier">↑</button><button class="st-btn st-btn--small" data-move="${w.id}:1" ${i < n - 1 ? '' : 'disabled'} aria-label="Move later">↓</button><button class="st-btn st-btn--small st-btn--danger" data-archive="${w.id}">Remove</button></div></li>`;
  }
  async function addWork() {
    if (addWork.busy) return;   // a second tap while the first is saving made a second empty record (17 Nov 2026)
    addWork.busy = true;
    let r;
    try { r = await api('POST', '/api/artworks'); } finally { addWork.busy = false; }
    await refresh(); location.hash = '#/work/' + r.id;
    if (r.reused) say('You already had an empty draft: continue with it here');   // never a pile of empty records (17 Nov 2026)
  }

  function work(id) {
    const w = WORKS.find(x => x.id === id);
    if (!w) { location.hash = '#/works'; return; }
    const main = w.images.find(i => i.role === 'main'), views = w.images.filter(i => i.role === 'view');
    const c = main ? main.checks : null;
    app.innerHTML = `
      <p><a href="#/works" style="color:var(--stone);text-decoration:none">← Your works</a></p>
      <h1 class="st-h1">${E(w.title || 'New artwork')}</h1>
      ${live(w) ? '<p class="st-sub">In your live gallery. Availability changes show straight away; other changes after you submit them.</p>' : ''}
      <p class="st-needs" id="wneeds" aria-live="polite"></p>
      ${w.empty_draft ? `<p class="st-msg st-draft-note" id="draft-note">Nothing is saved for this artwork yet. It becomes part of your gallery when you add a photograph or details, and it won’t hold up your submission until then. <button class="st-linkbtn" data-act="discard">Discard this empty draft</button></p>` : ''}
      <div class="st-two"><div>
      <section class="st-card"><h3>Main photograph</h3>
        <div class="st-drop" id="mdrop">${main ? `<img src="/api/images/${main.id}/view" alt="">` : '<strong style="color:var(--ivory)">Add the main photograph</strong><span>Tap to choose a photo · JPEG, PNG or WebP · at least 2,000 px · up to 30 MB</span>'}<input type="file" accept="image/jpeg,image/png,image/webp" aria-label="Upload the main photograph"></div>
        ${main ? `<ul class="st-checks"><li class="ok">${main.width} × ${main.height} px · ${(main.bytes / 1048576).toFixed(1)} MB · ${main.format.toUpperCase()}</li>${c.warns.map(x => `<li class="w">${E(x)}</li>`).join('')}<li class="ok">Shown whole: never cropped</li></ul>
          ${imageFields(main, 'Main photograph')}<p class="st-muted" style="margin:6px 0 0">To replace it, tap the photo and choose another.</p>` : '<p class="st-muted" style="margin:10px 0 0">See the photography guide: straight on, soft daylight, cropped to the edge of the work.</p>'}
      </section>
      <section class="st-card"><h3>More views (optional, up to 3)</h3><p class="st-muted" style="margin:0 0 10px">A detail, the side of a sculpture, or the work installed.${views.length ? ' <strong style="color:var(--ivory)">Each view needs its own description and photographer</strong>, just like the main photograph.' : ''}</p>
        <div class="st-views">${views.map((v, n) => `<div class="st-view" style="background-image:url(/api/images/${v.id}/view)">${photoComplete(v) ? '' : `<span class="st-view-flag" data-flag="${v.id}">View ${n + 1}: details needed</span>`}<button data-rmv="${v.id}" aria-label="Remove view ${n + 1}">✕</button></div>`).join('')}
        ${!main ? '<p class="st-muted st-views-first" style="margin:0">Add the main photograph above first; extra views come after it.</p>'
          : views.length < 3 ? `<label class="st-view st-drop" style="min-height:0;padding:0"><span style="font-size:28px">+</span><input type="file" accept="image/jpeg,image/png,image/webp" id="vadd" aria-label="Add a view"></label>` : ''}</div>
        ${views.map((v, n) => `<div class="st-view-d"><span class="st-view-mini" style="background-image:url(/api/images/${v.id}/view)" aria-hidden="true"></span>${imageFields(v, `View ${n + 1}`)}</div>`).join('')}
      </section></div><div>
      <section class="st-card"><h3>About the work</h3>
        ${f('title', 'Title', w.title)}
        <div class="st-grid2">${f('year', 'Year', w.year, { type: 'number' })}${f('medium', 'Medium', w.medium, { hint: 'e.g. Oil on canvas' })}</div>
        ${f('materials', 'Materials (optional)', w.materials)}
        <span class="st-lab">Size in cm</span>
        <div class="st-grid3">${f('h_cm', 'Height', w.h_cm, { type: 'number', step: '0.1' })}${f('w_cm', 'Width', w.w_cm, { type: 'number', step: '0.1' })}${f('d_cm', 'Depth', w.d_cm, { type: 'number', step: '0.1' })}</div>
        ${f('description', 'A few words about it (optional)', w.description, { area: 1 })}
      </section>
      <section class="st-card"><h3>Price and availability</h3>
        <div class="st-grid2">${f('price_eur', 'Price (€)', w.price_eur, { type: 'number' })}
        <div class="st-f"><label for="av">Availability</label><select id="av" data-avail>${Object.entries(AV).map(([k, v]) => `<option value="${k}"${w.availability === k ? ' selected' : ''}>${v}</option>`).join('')}</select></div></div>
        <label class="st-check"><input type="checkbox" name="price_on_request"${w.price_on_request ? ' checked' : ''} style="accent-color:var(--terra);width:20px;height:20px"> Show “Price on request” instead</label>
      </section>
      <section class="st-card"><h3>Did AI play a meaningful part in making this work?</h3>
        <div class="st-radio">${[['none', 'No'], ['assisted', 'Yes: AI-assisted, made by me'], ['generated', 'Yes: generated entirely from prompts']].map(([k, v]) => `<label><input type="radio" name="ai_involvement" value="${k}"${w.ai_involvement === k ? ' checked' : ''}> ${v}</label>`).join('')}</div>
        <div id="ainote" ${w.ai_involvement && w.ai_involvement !== 'none' ? '' : 'hidden'}>${f('ai_note', 'Say briefly how (shown on the work’s page)', w.ai_note, { area: 1 })}</div>
        <p class="st-muted" style="margin:6px 0 0">PlotArt welcomes digital and AI-assisted practice. Entirely prompt-generated images are reviewed for eligibility.</p>
      </section><div id="hirepanel"></div></div></div>
      ${saveBar(`<a class="st-btn" href="/preview/${E(w.slug)}.html" target="_blank" rel="noopener">Preview</a><a class="st-btn" href="#/works">Done</a>`)}`;
    app.querySelectorAll('[name]').forEach(el => {
      if (el.closest('[data-img]')) return;
      if (el.name === 'ai_involvement') el.addEventListener('change', () => { $('#ainote').hidden = el.value === 'none'; });
      track(el, async el => {
        const v = el.type === 'checkbox' ? el.checked : el.type === 'radio' ? el.value : (el.value === '' ? null : el.value);
        await api('PUT', `/api/artworks/${w.id}`, { [el.name]: v }); await refresh();
        if (el.name === 'title') $('.st-h1').textContent = el.value || 'New artwork';
      });
    });
    $('[data-avail]').addEventListener('change', async e => { await api('POST', `/api/artworks/${w.id}/availability`, { availability: e.target.value }); say(live(w) ? 'Updated · your live gallery is updating' : 'Saved'); await refresh(); });
    bindImageFields();
    // "Still needed" line (11 Nov 2026): counted from the SAVED photographs (main and additional views separately), plus any
    // other missing detail from the checklist. Recalculated after every successful save (afterRefresh).
    const needsLine = () => { const el = $('#wneeds'); if (!el) return;
      el.innerHTML = photoNeeds(WORKS.find(x => x.id === w.id) || w, ME.status.checklist.find(i => i.area === 'work' && i.work_id === w.id));
      el.hidden = !el.innerHTML; };
    // the empty-draft note goes as soon as anything for this artwork is saved; discarding deletes only an empty draft
    const draftLine = () => { const x = WORKS.find(v => v.id === w.id); if (!x || !x.empty_draft) $('#draft-note')?.remove(); };
    needsLine(); afterRefresh = () => { needsLine(); draftLine(); };
    bindBar();
    $('[data-act=discard]', app)?.addEventListener('click', async () => {
      try { await api('DELETE', `/api/artworks/${w.id}`); say('Empty draft discarded'); await refresh(); location.hash = '#/works'; }
      catch (e) { say(e.message, true); }
    });
    $('#mdrop input').addEventListener('change', e => uploadFlow(e.target.files[0], `/api/artworks/${w.id}/images?role=main`, $('#mdrop'), { done: async () => { await flushPhotoEdits(); await refresh(); work(w.id); } }));
    $('#vadd')?.addEventListener('change', e => uploadFlow(e.target.files[0], `/api/artworks/${w.id}/images?role=view`, $('#vadd').parentElement, { done: async () => { await flushPhotoEdits(); await refresh(); work(w.id); } }));
    app.querySelectorAll('[data-rmv]').forEach(b => b.addEventListener('click', async () => { await flushPhotoEdits(); await api('DELETE', `/api/images/${b.dataset.rmv}`); await refresh(); work(w.id); say('View removed'); }));
    hirePanel(w.id);
  }

  /* ------------------------------------------------------------- Art for Hire (separate, optional; Stage 3B-2)
     Shown only once Art for Hire is open (terms issued and switched on), or while a work is still offered so the artist
     can always take it off. Nothing here changes the gallery. Screen and photo choices are willingness to discuss only. */
  const HIRE = {
    availability: { now: 'Available for hire now', from: 'Available from a date', not_now: 'Not available for hire at the moment' },
    screen_use: { none: 'No', background: 'Open to discussing background use on screen', featured: 'Open to discussing featured use on screen' },
    photo_use: { none: 'No', yes: 'Open to discussing photography of the work' },
    framing: { '': 'Choose', framed: 'Framed', unframed: 'Unframed', ready_to_hang: 'Ready to hang (unframed)' },
    weight_band: { '': 'Choose', under_5kg: 'Under 5 kg', '5_15kg': '5 to 15 kg', over_15kg: 'Over 15 kg' },
    collection: { ask: 'Ask me', collect: 'Hirer collects', deliver_local: 'I can deliver locally' },
    review: { draft: 'Off', pending: 'Waiting for PlotArt to check', approved: 'Checked', declined: 'Not accepted' } };
  async function hirePanel(workId) {
    const box = $('#hirepanel'); if (!box) return;
    let H;
    try { H = await api('GET', '/api/hire'); } catch { return; }                    // not installed: nothing shown
    const it = H.works.find(x => x.artwork_id === workId);
    if (!it || (!H.active && !it.hire.offered)) {
      if (H.enabled && H.terms && it) box.innerHTML = `<section class="st-card"><h3>Commercial hire (optional)</h3><p class="st-muted" style="margin:0">Art for Hire is separate from your gallery and from your Founding Artist agreement. ${H.left ? 'You have left Art for Hire.' : 'To take part, read and accept the Art for Hire Artist Terms first.'} <a href="#/hire">Art for Hire</a></p></section>`;
      return;
    }
    const h = it.hire, sel = (k, map) => `<select name="hire_${k}" id="hire_${k}">${Object.entries(map).map(([v, t]) => `<option value="${v}"${String(h[k] ?? '') === v ? ' selected' : ''}>${E(t)}</option>`).join('')}</select>`;
    box.innerHTML = `<section class="st-card" aria-labelledby="hireh"><h3 id="hireh">Commercial hire (optional)</h3>
      <p class="st-muted" style="margin:0 0 10px">Separate from your gallery. Off unless you switch it on. PlotArt checks each work before it is listed, and you can take it off at any time.</p>
      <label class="st-check"><input type="checkbox" name="hire_offered"${h.offered ? ' checked' : ''} ${!it.published && !h.offered ? 'disabled' : ''} style="accent-color:var(--terra);width:20px;height:20px"> Offer this work for commercial hire</label>
      ${!it.published && !h.offered ? '<p class="st-muted">Only works already published in your gallery can be offered.</p>' : ''}
      <p class="st-muted" style="margin:6px 0 10px">Status: <strong>${E(h.offered ? HIRE.review[h.review_state] : 'Off')}</strong>${it.listed ? ' · listed' : ''}${h.review_state === 'declined' && h.decline_reason ? ` · ${E(h.decline_reason)}` : ''}</p>
      <div ${h.offered ? '' : 'hidden'} id="hirefields">
        <div class="st-f"><label for="hire_availability">Hire availability</label>${sel('availability', HIRE.availability)}</div>
        <div class="st-f" ${h.availability === 'from' ? '' : 'hidden'} id="hirefrom"><label for="hire_available_from">Available from</label><input type="date" id="hire_available_from" name="hire_available_from" value="${E(h.available_from || '')}"></div>
        <div class="st-f"><label for="hire_county">County where the work is kept</label><input type="text" id="hire_county" name="hire_county" maxlength="40" value="${E(h.county || '')}"></div>
        <div class="st-grid2"><div class="st-f"><label for="hire_framing">Framing</label>${sel('framing', HIRE.framing)}</div><div class="st-f"><label for="hire_weight_band">Weight</label>${sel('weight_band', HIRE.weight_band)}</div></div>
        <div class="st-grid2"><div class="st-f"><label for="hire_collection">Collection</label>${sel('collection', HIRE.collection)}</div>
          <div class="st-f" ${h.collection === 'deliver_local' ? '' : 'hidden'} id="hirekm"><label for="hire_deliver_km">Delivery distance (km)</label><input type="number" min="1" max="500" id="hire_deliver_km" name="hire_deliver_km" value="${E(h.deliver_km ?? '')}"></div></div>
        <div class="st-f"><label for="hire_handling_note">Handling note (private: shared only with a hirer you agree to)</label><textarea id="hire_handling_note" name="hire_handling_note" maxlength="280">${E(h.handling_note || '')}</textarea></div>
        <div class="st-f"><label for="hire_screen_use">Screen use (film, TV or video)</label>${sel('screen_use', HIRE.screen_use)}</div>
        <div class="st-f"><label for="hire_photo_use">Photography</label>${sel('photo_use', HIRE.photo_use)}</div>
        <p class="st-muted" style="margin:6px 0 0"><strong>${E(H.notice)}</strong> ${E(H.pilot_notice)}</p>
      </div></section>`;
    box.querySelectorAll('[name^="hire_"]').forEach(el => el.addEventListener('change', async () => {
      const k = el.name.slice(5);
      let v = el.type === 'checkbox' ? el.checked : (el.value === '' ? null : el.value);
      if (k === 'offered' && !v && !confirm('Take this work off hire now? It stops being listed at once. Your gallery is not affected.')) { el.checked = true; return; }
      const body = { [k]: v };
      if (k === 'availability' && v === 'from') { $('#hirefrom').hidden = false; if (!$('#hire_available_from').value) return; body.available_from = $('#hire_available_from').value; }
      if (k === 'available_from') body.availability = 'from';
      try { const r = await api('PUT', `/api/hire/artwork/${workId}`, body); say(r.review_state === 'pending' ? 'Saved · PlotArt will check it before it is listed' : 'Saved'); hirePanel(workId); }
      catch (e) { say('Not saved: ' + e.message, true); hirePanel(workId); }
    }));
  }
  async function hireView() {
    let H;
    try { H = await api('GET', '/api/hire'); } catch { H = null; }
    if (!H || !H.enabled || !H.terms) { app.innerHTML = '<div class="st-card"><h2>Art for Hire</h2><p class="st-muted">Art for Hire is not open yet.</p></div>'; return; }
    app.innerHTML = `<h1 class="st-h1">Art for Hire</h1>
      <p class="st-sub">Optional, and separate from your gallery and your Founding Artist agreement. PlotArt only introduces hirers to you; any hire, fee, replacement value or screen-use permission is agreed between you and the hirer.</p>
      <section class="st-card"><h3>${E(H.terms.title)} <span class="st-muted">(${E(H.terms.doc_id)})</span></h3>
        <p><a href="/hire-terms/${E(H.terms.doc_id)}.pdf" target="_blank" rel="noopener">Read the Art for Hire Artist Terms (PDF)</a></p>
        ${H.active ? `<p class="ok">You accepted these terms on ${E(new Date(H.accepted_at).toLocaleDateString('en-IE'))}.</p>
          <label class="st-check"><input type="checkbox" id="lv"> I want to leave Art for Hire. All my works come off hire at once; my gallery is not affected.</label>
          <button class="st-btn st-btn--danger" id="lvb" disabled>Leave Art for Hire</button>`
        : `<label class="st-check"><input type="checkbox" id="acc"> ${E(H.statement)}</label><button class="st-btn st-btn--solid" id="accb" disabled>Accept</button>`}
        <p class="st-err" id="herr" aria-live="polite"></p></section>
      <div id="hirereports"></div>`;
    const pair = (c, b, fn) => { const x = $(c), y = $(b); if (!x) return; x.addEventListener('change', () => { y.disabled = !x.checked; });
      y.addEventListener('click', async () => { y.disabled = true; try { await fn(); await hireView(); } catch (e) { $('#herr').textContent = e.message; y.disabled = !x.checked; } }); };
    pair('#acc', '#accb', async () => { await api('POST', '/api/hire/accept', { confirm: true, doc_id: H.terms.doc_id }); say('Accepted'); });
    pair('#lv', '#lvb', async () => { await api('POST', '/api/hire/leave', { confirm: true }); say('You have left Art for Hire'); });
    await hireReports();
  }
  /* Report a hire (PA-AFH r5 clause 6.5): only the artist's own hire introductions, once paid. Commission is worked out by
     PlotArt from the enquiry log; a hire introduced in the founding year shows "no commission". Invoicing is by email. */
  const BASIS = { commission: 'Commission', founding_year: 'No commission: founding year', outside_window: 'No commission: more than 12 months after the introduction', no_fee: 'No commission: no fee' };
  const INV = { not_invoiced: 'Not yet invoiced', invoiced: 'Invoiced', no_commission: 'No commission due', disputed: 'Under review', superseded: 'Replaced by a correction' };
  const PAY = { unpaid: 'Not paid', paid: 'Paid', not_due: 'Nothing to pay', refunded: 'Refunded' };
  const euro = c => '€' + (c / 100).toLocaleString('en-IE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  async function hireReports() {
    const box = $('#hirereports'); if (!box) return;
    let R; try { R = await api('GET', '/api/hire/reports'); } catch { return; }
    if (!R.installed || !R.accepted) return;
    const intro = new Map(R.introductions.map(i => [i.reference, i]));
    const opt = i => `<option value="${E(i.reference)}">${E(i.reference)} · ${E(new Date(i.introduced_on + 'T12:00:00Z').toLocaleDateString('en-IE'))}${i.artwork_title ? ' · ' + E(i.artwork_title) : ''}${i.protected ? ' · Founding year: no commission' : ''}</option>`;
    box.innerHTML = `<section class="st-card" aria-labelledby="rph"><h2 id="rph">Report a hire</h2>
      <p class="st-muted" style="margin-top:0">When a hire that came from a PlotArt hire enquiry has been paid, report it here within 14 days. PlotArt charges 10% of the hire fee, not counting VAT or separately itemised costs such as transport, insurance and installation. <b>Hires introduced during your founding year carry no commission.</b> PlotArt sends any invoice by email; nothing is charged here.</p>
      ${R.introductions.length ? `<form id="rpf" novalidate>
        <input type="hidden" id="rp-corrects" value="">
        <p class="st-muted" id="rp-corr" hidden></p>
        <div class="st-f"><label for="rp-ref">Hire enquiry</label><select id="rp-ref">${R.introductions.map(opt).join('')}</select>
          <small id="rp-prot" class="st-muted"></small></div>
        <fieldset class="st-req-group"><legend class="st-lab">Work or works hired</legend>
          ${R.works.map(w => `<label class="st-check"><input type="checkbox" name="rp-w" value="${E(w.id)}"> ${E(w.title || 'Untitled')}</label>`).join('')}</fieldset>
        <div class="st-f"><label for="rp-agreed">Date hire agreed</label><input type="date" id="rp-agreed" aria-describedby="rp-agreed-h">
          <small id="rp-agreed-h" class="st-muted">The day you and the hirer agreed this hire. It decides whether the hire falls within 12 months of PlotArt’s introduction.</small></div>
        <div class="st-grid2"><div class="st-f"><label for="rp-start">Hire starts</label><input type="date" id="rp-start"></div>
          <div class="st-f"><label for="rp-end">Hire ends</label><input type="date" id="rp-end"></div></div>
        <p class="st-muted" id="rp-dates" aria-live="polite"></p>
        <div class="st-f"><label for="rp-fee">Hire fee received (€), excluding VAT and itemised costs</label><input type="text" id="rp-fee" inputmode="decimal" autocomplete="off" placeholder="e.g. 450.00" aria-describedby="rp-calc">
          <small id="rp-calc" class="st-muted" aria-live="polite"></small></div>
        <fieldset class="st-req-group"><legend class="st-lab">Is more of the fee still to be paid?</legend><div class="st-radio">
          <label><input type="radio" name="rp-more" value="no" checked> No</label><label><input type="radio" name="rp-more" value="yes"> Yes, this is an instalment</label></div></fieldset>
        <label class="st-check"><input type="checkbox" id="rp-paid"> I have received payment of this fee.</label>
        <button class="st-btn st-btn--solid" id="rp-go" type="submit" disabled>Report this hire</button>
        <p class="st-err" id="rp-err" aria-live="polite"></p></form>`
      : '<p class="st-muted">There are no hire enquiries from PlotArt to report yet.</p>'}
      ${R.reports.length ? `<h3>Your reports</h3><div class="st-scroll"><table class="st-table"><thead><tr><th>Reported</th><th>Enquiry</th><th>Hire</th><th>Fee</th><th>Commission</th><th>Status</th><th></th></tr></thead><tbody>
        ${R.reports.map(r => `<tr><td>${E(new Date(r.reported_at).toLocaleDateString('en-IE'))}</td><td>${E(r.reference)}${r.corrects ? '<br><span class="st-muted">correction</span>' : ''}</td><td>${E(r.hire_start)} to ${E(r.hire_end)}<br><span class="st-muted">agreed ${E(r.agreed_on)}${r.starts_before_introduction ? ' · starts before the introduction' : ''}</span></td>
          <td>${euro(r.net_fee_cents)}${r.more_to_pay ? '<br><span class="st-muted">instalment</span>' : ''}</td><td>${r.basis === 'commission' ? euro(r.commission_cents) : E(BASIS[r.basis])}</td>
          <td>${r.corrected_by ? 'Replaced by a correction' : `${E(INV[r.invoice_status] || '')}<br><span class="st-muted">${E(PAY[r.payment_status] || '')}</span>`}</td>
          <td>${r.corrected_by ? '' : `<button class="st-btn" type="button" data-corr="${E(r.id)}" data-ref="${E(r.reference)}">Correct</button>`}</td></tr>`).join('')}</tbody></table></div>` : ''}
    </section>`;
    const f = $('#rpf'); if (!f) return;
    const ref = $('#rp-ref'), fee = $('#rp-fee'), paid = $('#rp-paid'), go = $('#rp-go');
    const cents = () => { const v = fee.value.trim().replace(/,/g, ''); return /^\d{1,7}(\.\d{1,2})?$/.test(v) ? Math.round(Number(v) * 100) : null; };
    const dmy = v => new Date(v + 'T12:00:00Z').toLocaleDateString('en-IE');
    const dates = () => {   // says what PlotArt will make of the dates; the Studio checks them again when the report is sent
      const i = intro.get(ref.value), ag = $('#rp-agreed').value, st = $('#rp-start').value, en = $('#rp-end').value, today = new Date().toISOString().slice(0, 10), msg = [];
      if (i && ag && ag < i.introduced_on) msg.push(`The hire can’t have been agreed before PlotArt introduced this hirer on ${dmy(i.introduced_on)}. Check the date or the enquiry.`);
      else if (ag && ag > today) msg.push('The date the hire was agreed can’t be in the future.');
      else if (i && ag && !i.protected && ag > i.window_ends) msg.push(`Agreed more than 12 months after the introduction: no commission on this hire.`);
      if (st && en && en < st) msg.push('The hire can’t end before it starts.');
      if (i && st && st < i.introduced_on) msg.push(`The hire period starts before PlotArt’s introduction (${dmy(i.introduced_on)}). You can still report it; PlotArt will check it with you.`);
      $('#rp-dates').textContent = msg.join(' ');
      return i && ag && (ag < i.introduced_on || ag > today) || (st && en && en < st);
    };
    const sync = () => {
      const i = intro.get(ref.value);
      $('#rp-prot').textContent = i ? (i.protected ? 'Introduced during your founding year: no commission on this hire or its follow-on hires.' : `Introduced on ${new Date(i.introduced_on + 'T12:00:00Z').toLocaleDateString('en-IE')}. Hires with this hirer until ${new Date(i.window_ends + 'T12:00:00Z').toLocaleDateString('en-IE')} carry commission.`) : '';
      const c = cents(), ag = $('#rp-agreed').value, late = i && !i.protected && ag && ag > i.window_ends;
      $('#rp-calc').textContent = c === null ? '' : i && i.protected ? 'No commission (founding year).' : late ? 'No commission (agreed more than 12 months after the introduction).' : c === 0 ? 'No commission (no fee).' : `Commission at 10%: ${euro(Math.round(c / 10))}. PlotArt confirms it when invoicing.`;
      const blocked = dates();
      go.disabled = !paid.checked || !!blocked;
    };
    const pickWorks = () => { const i = intro.get(ref.value); f.querySelectorAll('[name=rp-w]').forEach(x => { x.checked = !!i && x.value === i.artwork_id; }); };
    ref.addEventListener('change', () => { pickWorks(); sync(); }); fee.addEventListener('input', sync); paid.addEventListener('change', sync);
    ['#rp-agreed', '#rp-start', '#rp-end'].forEach(x => $(x).addEventListener('input', sync));
    pickWorks(); sync();
    box.querySelectorAll('[data-corr]').forEach(b => b.addEventListener('click', () => {
      $('#rp-corrects').value = b.dataset.corr; ref.value = b.dataset.ref; pickWorks(); sync();
      const n = $('#rp-corr'); n.hidden = false; n.textContent = 'Correcting an earlier report: enter the details as they should be. The earlier report stays on record, marked as replaced.';
      ref.focus();
    }));
    f.addEventListener('submit', async e => {
      e.preventDefault(); $('#rp-err').textContent = '';
      const c = cents(); if (c === null) { $('#rp-err').textContent = 'Give the fee in euro, for example 450 or 450.00.'; fee.focus(); return; }
      const works = [...f.querySelectorAll('[name=rp-w]:checked')].map(x => x.value);
      go.disabled = true;
      try {
        const r = await api('POST', '/api/hire/reports', { reference: ref.value, artwork_ids: works, agreed_on: $('#rp-agreed').value, hire_start: $('#rp-start').value, hire_end: $('#rp-end').value, net_fee_cents: c,
          more_to_pay: f.querySelector('[name=rp-more]:checked').value === 'yes', payment_received: paid.checked, corrects: $('#rp-corrects').value || null });
        say(r.report.basis === 'commission' ? `Reported · commission ${euro(r.report.commission_cents)}` : 'Reported · no commission'); await hireReports();
      } catch (err) { $('#rp-err').textContent = err.message; go.disabled = !paid.checked; }
    });
  }
  /* Photograph details (11 Nov 2026 reliability fix). Every photograph, main or extra view, needs its own description and
     photographer before a gallery can be submitted (the server's rule, unchanged). Here:
     · the description and photographer's name save as you type (a moment after you stop) as well as when you leave the field,
       and anything still unsaved is saved BEFORE the page is redrawn (after an upload), before moving to another page and
       when the app is put in the background, so typed text is never silently lost;
     · each photograph shows a status that stays until the next save: "Saved", or "Not saved" with a Retry button;
     · a field is only ever sent when the artist changed it, so nothing previously saved is overwritten. */
  const photoComplete = i => !!(i.alt && i.photographer && (i.photographer !== 'other_with_permission' || i.photo_credit));
  // "The main photograph and 2 additional photographs still need details. …" (counts of photographs, not of fields)
  function photoNeeds(w, item) {
    const imgs = w.images || [], main = imgs.filter(i => i.role === 'main' && !photoComplete(i)).length, views = imgs.filter(i => i.role === 'view' && !photoComplete(i)).length;
    const other = item ? item.needs.filter(c => !PHOTO.includes(c)) : [];
    const add = n => `${n} additional photograph${n === 1 ? '' : 's'}`;
    const subj = main && views ? `The main photograph and ${add(views)}` : main ? 'The main photograph' : views ? add(views) : '';
    const one = main + views === 1;
    const photo = subj ? `${subj} still need${one ? 's' : ''} details. Complete the description and photographer information for ${one ? 'it' : 'each photograph'} below.` : '';
    const rest = other.length ? `${photo ? 'Also still needed' : 'Still needed to submit'}: ${other.map(c => NEED[c]).join(', ')}.` : '';
    return photo || rest ? `<span class="st-needs-dot" aria-hidden="true"></span><span>${E([photo, rest].filter(Boolean).join(' '))}</span>` : '';
  }
  const PENDING = new Map();            // `${imageId}:${field}` → { id, field, value, box }
  const MIN = { alt: 5, photo_credit: 2 };
  function imageFields(i, label = 'Photograph') {
    const done = photoComplete(i);
    return `<div data-img="${i.id}" class="st-photo-d" data-alt="${E(i.alt || '')}" data-who="${E(i.photographer || '')}" data-credit-saved="${E(i.photo_credit || '')}">
      <p class="st-photo-h">${E(label)} details <span class="st-chip ${done ? 'st-chip--live' : 'st-chip--todo'}" data-badge>${done ? 'Complete' : 'Needed to submit'}</span></p>
      <div class="st-f"><label for="alt-${i.id}">Describe the photo <span class="st-req">Required</span></label><input id="alt-${i.id}" name="alt" type="text" value="${E(i.alt)}" aria-required="true" aria-describedby="alth-${i.id}" placeholder="e.g. Blue abstract painting with a yellow circle"><small id="alth-${i.id}">A short line for people using screen readers.</small><span class="st-err" aria-live="polite"></span></div>
      <fieldset class="st-req-group"><legend class="st-lab">Who took this photograph? <span class="st-req">Required</span></legend>
      <div class="st-radio" style="margin:6px 0 10px">${[['self', 'I did'], ['other_with_permission', 'Another photographer, with their permission']].map(([k, v]) => `<label><input type="radio" name="photographer-${i.id}" value="${k}"${i.photographer === k ? ' checked' : ''}> ${v}</label>`).join('')}</div></fieldset>
      <div class="st-f" ${i.photographer === 'other_with_permission' ? '' : 'hidden'} data-credit><label for="cr-${i.id}">Photographer’s name <span class="st-req">Required</span></label><input id="cr-${i.id}" name="photo_credit" type="text" value="${E(i.photo_credit)}" aria-required="true" aria-describedby="crh-${i.id}"><small id="crh-${i.id}">Shown as the photo credit on your gallery.</small><span class="st-err" aria-live="polite"></span></div>
      <p class="st-photo-s" data-pstat role="status" aria-live="polite">${done ? '' : 'Not complete yet'}</p></div>`;
  }
  const savedOf = (box, field) => field === 'alt' ? box.dataset.alt : field === 'photographer' ? box.dataset.who : box.dataset.creditSaved;
  function setSaved(box, field, value) { if (field === 'alt') box.dataset.alt = value; else if (field === 'photographer') box.dataset.who = value; else box.dataset.creditSaved = value; }
  function paint(box, state, msg) {
    const st = box.querySelector('[data-pstat]'), done = photoComplete({ alt: box.dataset.alt, photographer: box.dataset.who, photo_credit: box.dataset.creditSaved });
    const badge = box.querySelector('[data-badge]');
    badge.textContent = done ? 'Complete' : 'Needed to submit'; badge.className = `st-chip ${done ? 'st-chip--live' : 'st-chip--todo'}`;
    const flag = app.querySelector(`[data-flag="${box.dataset.img}"]`); if (flag) flag.hidden = done;
    st.className = 'st-photo-s' + (state === 'bad' ? ' bad' : state === 'ok' ? ' ok' : '');
    if (state === 'bad') { st.innerHTML = `Not saved: ${E(msg)} <button type="button" class="st-btn st-btn--small" data-retry>Retry</button>`; st.querySelector('[data-retry]').onclick = () => flushPhotoEdits(); }
    else if (state === 'saving') st.textContent = 'Saving…';
    else if (state === 'ok') st.textContent = `Saved ${new Date().toLocaleTimeString('en-IE', { hour: '2-digit', minute: '2-digit' })}${done ? ' · this photograph is complete' : ' · still needed: ' + [!box.dataset.alt && 'a description', !box.dataset.who && 'who took it', box.dataset.who === 'other_with_permission' && !box.dataset.creditSaved && 'the photographer’s name'].filter(Boolean).join(', ')}`;
  }
  async function saveField(id, field, value, box) {
    const key = `${id}:${field}`;
    PENDING.set(key, { id, field, value, box });
    if (box && box.isConnected) paint(box, 'saving');
    try {
      await api('PATCH', `/api/images/${id}`, { [field]: value });
      const cur = PENDING.get(key); if (cur && cur.value === value) PENDING.delete(key);   // a newer edit stays pending
      const live = app.querySelector(`[data-img="${id}"]`) || box;
      if (live) { setSaved(live, field, value); const el = field === 'photographer' ? null : live.querySelector(`[name="${field}"]`); if (el) fieldErr(el, ''); if (live.isConnected) paint(live, 'ok'); }
      try { await refresh(); } catch { /* the save itself succeeded */ }
      return true;
    } catch (e) {
      const live = app.querySelector(`[data-img="${id}"]`) || box;
      if (live && live.isConnected) { const el = field === 'photographer' ? null : live.querySelector(`[name="${field}"]`); if (el) fieldErr(el, e.message); paint(live, 'bad', e.message); }
      say('Not saved: ' + e.message, true);
      return false;
    }
  }
  // Save every photograph edit not yet saved (typed text included). Called before any redraw or navigation.
  async function flushPhotoEdits() {
    app.querySelectorAll('[data-img] input[type=text]').forEach(el => {
      const box = el.closest('[data-img]'), v = el.value.trim();
      if (v !== (savedOf(box, el.name) || '') && v.length >= MIN[el.name]) PENDING.set(`${box.dataset.img}:${el.name}`, { id: box.dataset.img, field: el.name, value: v, box });
    });
    let ok = true;
    for (const p of [...PENDING.values()]) ok = (await saveField(p.id, p.field, p.value, p.box)) && ok;
    return ok;
  }
  window.addEventListener('beforeunload', e => { if (PENDING.size || [...app.querySelectorAll('[data-img] input[type=text]')].some(el => el.value.trim() !== (savedOf(el.closest('[data-img]'), el.name) || ''))) { e.preventDefault(); e.returnValue = ''; } });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushPhotoEdits(); });
  function bindImageFields() {
    app.querySelectorAll('[data-img]').forEach(box => {
      const id = box.dataset.img;
      box.querySelectorAll('input[type=radio]').forEach(el => el.addEventListener('change', () => {
        const cr = box.querySelector('[data-credit]'); cr.hidden = el.value !== 'other_with_permission';
        if (!cr.hidden && !cr.querySelector('input').value) setTimeout(() => cr.querySelector('input').focus(), 0);
        saveField(id, 'photographer', el.value, box);
      }));
      box.querySelectorAll('input[type=text]').forEach(el => {
        let t = null;
        const go = force => { clearTimeout(t); const v = el.value.trim();
          if (v === (savedOf(box, el.name) || '')) return;            // unchanged: nothing is sent
          if (!force && v.length < MIN[el.name]) return;              // still typing a very short value: wait for the field to be left
          saveField(id, el.name, force && !v ? '' : v, box); };
        el.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => go(false), 900); });
        el.addEventListener('change', () => go(true));
      });
    });
  }

  /* Checks in the browser first (instant feedback), then the Studio checks again; a preview copy is made here too. */
  async function uploadFlow(file, url, drop, { portrait = false, done }) {
    if (!file) return;
    const show = (html) => { drop.querySelectorAll(':scope > :not(input)').forEach(n => n.remove()); drop.insertAdjacentHTML('afterbegin', html); };
    const fail = msgs => { show(`<strong class="st-upfail">This photo was not uploaded.</strong><ul class="st-checks">${msgs.map(m => `<li class="b">${E(m)}</li>`).join('')}</ul><span class="st-muted">Tap to choose another photo. Anything else you entered here is kept.</span>`); say('Photo not uploaded', true); };
    if (file.size > 30 * 1048576) return fail([`This file is ${(file.size / 1048576).toFixed(1)} MB; the limit is 30 MB.`]);
    const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
    const fmt = head[0] === 0xFF && head[1] === 0xD8 ? 'jpeg' : head[0] === 0x89 && head[1] === 0x50 ? 'png' : (String.fromCharCode(...head.slice(8, 12)) === 'WEBP' ? 'webp' : null);
    if (!fmt) return fail(['This isn’t a JPEG, PNG or WebP photo. iPhone users: share or export the photo as JPEG, or set Camera › Formats › Most Compatible.']);
    let bmp;
    try { bmp = await createImageBitmap(file); } catch { return fail(['This photo couldn’t be opened. It may be damaged; try exporting it again.']); }
    const long = Math.max(bmp.width, bmp.height), min = portrait ? 800 : (ME.min_long_edge || 2000);
    if (long < min) return fail([`This photo is ${long} px on its long edge; at least ${min.toLocaleString('en-IE')} px is needed. Upload the full-size original, not a screenshot or a copy from social media or email.`]);
    show(`<span>Uploading…</span><span class="st-bar"><span></span></span>`);
    const s = Math.min(1, 1600 / long), cv = document.createElement('canvas');
    cv.width = Math.round(bmp.width * s); cv.height = Math.round(bmp.height * s);
    cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
    const preview = await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.86));
    const r = await new Promise(resolve => {
      const x = new XMLHttpRequest(); x.open('PUT', url); x.setRequestHeader('X-Studio', '1');
      x.upload.onprogress = e => { const b = drop.querySelector('.st-bar span'); if (b && e.lengthComputable) b.style.width = Math.round(e.loaded / e.total * 100) + '%'; };
      x.onload = () => { let j = {}; try { j = JSON.parse(x.responseText); } catch {} resolve({ status: x.status, j }); };
      x.onerror = () => resolve({ status: 0, j: { error: 'No connection. Try again in a moment.' } });
      x.send(file);
    });
    if (r.status !== 200 || !r.j.ok) return fail(r.j.blocks || [r.j.error || 'That didn’t work. Please try again.']);
    await api('PUT', `/api/images/${r.j.id}/preview`, undefined, preview).catch(() => {});
    say(r.j.warns?.length ? 'Photo added · see the note' : 'Photo added');
    await done();
  }

  function submitView() {
    const s = ME.status, groups = { full: [], light: [], instant: [] };
    for (const c of s.changes) groups[c.tier].push(c);
    const label = { full: 'Reviewed by PlotArt', light: 'Quick check', instant: 'Already live (no review needed)' };
    const what = c => E(c.what.replace(/^Profile: /, 'Profile · ').replace(/: (?=[a-z])/, ' · '));
    app.innerHTML = `
      <p><a href="#/" style="color:var(--stone);text-decoration:none">← Your gallery</a></p>
      <h1 class="st-h1">Review and submit</h1>
      ${s.state === 'in_review' ? `<p class="st-msg">You submitted on ${new Date(s.pending.created_at).toLocaleString('en-IE', { dateStyle: 'medium', timeStyle: 'short' })}. Submitting again replaces that submission with everything as it is now.</p>` : ''}
      <section class="st-card"><h3>What changes</h3>
        ${['full', 'light', 'instant'].filter(t => groups[t].length).map(t => `<p class="st-muted" style="margin:12px 0 4px"><span class="st-tier ${t}">${t === 'full' ? 'Review' : t === 'light' ? 'Quick check' : 'Live'}</span>${label[t]}</p>
          <ul class="st-list st-changes">${groups[t].map(c => `<li><b>${what(c)}</b>${t === 'instant' ? '' : PAChanges.detail(c)}</li>`).join('')}</ul>`).join('') || '<p class="st-muted">Nothing new to submit.</p>'}
        ${s.changes.some(c => c.from !== undefined) ? '<p class="st-muted st-diff-key">Shown against your live gallery: <del>removed</del> <ins>added</ins>.</p>' : ''}
      </section>
      ${s.checklist.length ? `<section class="st-card" aria-labelledby="todo-h"><div class="st-ck-top"><h3 id="todo-h">Still to do</h3><span class="st-ck-count">${plural(s.checklist.length, 'detail', 'details')}</span></div>${checklistHTML(s.checklist, { openWorks: true })}</section>` : ''}
      ${s.agreement && s.agreement.installed && !s.agreement.accepted && s.tier === 'full' ? `<section class="st-card st-agr-ask"><h3>${E(agreementTitle(s.agreement))}</h3>
        <p class="st-muted" style="margin:0">Changes that we review need ${s.agreement.founding ? 'the Founding Artist Agreement' : 'the current licence'} accepted first. It takes a few minutes and you can download a copy.</p>
        <div class="st-actions"><a class="st-btn st-btn--solid st-btn--small" href="#/agreement">Read and accept</a></div></section>` : ''}
      <section class="st-card"><h3>What happens next</h3>
        <p class="st-muted" style="margin:0">PlotArt checks what you submit${s.live_version ? '; until then your public gallery stays exactly as it is' : ''}. Once it’s approved it’s published to plotnua.ie automatically. You can keep editing meanwhile${s.state === 'in_review' ? ', and submitting again replaces your earlier submission' : ''}.</p>
        <div class="st-f" style="margin-top:16px"><label for="note">A note for us (optional)</label><textarea id="note" placeholder="Anything we should know"></textarea></div>
        <div class="st-actions st-submit-row"><a class="st-btn" href="/preview/" target="_blank" rel="noopener">Preview with these changes</a><button class="st-btn st-btn--solid" id="go" ${notSubmitted(s) && !s.problems.length ? '' : 'disabled aria-describedby="why"'}>${s.state === 'in_review' ? 'Submit again' : 'Submit for review'}</button></div>
        ${s.problems.length ? `<p class="st-why" id="why"><span class="st-needs-dot" aria-hidden="true"></span><span><b>${plural(s.problems.length, 'detail still needs', 'details still need')} your attention</b> before you can submit your gallery. <a href="#todo-h" data-jump>See the list</a></span></p>`
          : !notSubmitted(s) ? `<p class="st-why" id="why">${s.state === 'in_review' ? 'Everything you’ve saved is already in your submission. There’s nothing more to do.' : 'There’s nothing new to submit.'}</p>` : ''}
        <p class="st-err" id="serr"></p></section>`;
    $('[data-jump]', app)?.addEventListener('click', e => { e.preventDefault(); const h = $('#todo-h'); h.setAttribute('tabindex', '-1'); h.scrollIntoView({ block: 'start' }); h.focus({ preventScroll: true }); });
    $('#go').addEventListener('click', async () => {
      $('#go').disabled = true;
      if (!(await flushPhotoEdits()) | !(await flushEdits())) { $('#serr').textContent = 'A change hasn’t saved yet. Go back and check it, then submit.'; $('#go').disabled = false; return; }
      try { await api('POST', '/api/submit', { note: $('#note').value || null }); say('Submitted for review'); await refresh(); location.hash = '#/'; }
      catch (e) {   // never silent: say plainly that nothing was submitted, and what to do
        $('#serr').innerHTML = `<b>Not submitted.</b> Nothing has been sent to PlotArt yet. ${e.data?.problems ? `Still needed: ${e.data.problems.map(E).join(' · ')}. <a href="#/">See your checklist</a>.` : E(e.message)}`;
        $('#serr').scrollIntoView({ block: 'center' }); $('#go').disabled = false; }
    });
  }

  async function enquiries() {
    const items = (await api('GET', '/api/enquiries')).items;
    const when = t => new Date(t).toLocaleString('en-IE', { dateStyle: 'medium', timeStyle: 'short' });
    app.innerHTML = `<h1 class="st-h1">Enquiries</h1><p class="st-sub">Buyers who contact you through your gallery. Each one is also emailed to you; reply to the buyer directly. Any sale is agreed between you and the buyer.</p>
      ${items.length ? `<ul class="st-works">${items.map(e => `<li class="st-work" style="grid-template-columns:minmax(0,1fr)"><div>
        <p class="st-work-t">${e.kind === 'hire' ? '<span style="display:inline-block;font-size:12px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:var(--terra);margin-right:6px">Hire enquiry</span>' : ''}${E(e.buyer_name)}${e.kind === 'hire' ? ` · ${E(e.role)}, ${E(e.business)}` : ''}</p><p class="st-work-s">${when(e.created_at)} · ${E(e.artwork_title || 'Your work in general')} · ${E(e.reference)}${e.business_url ? ` · ${E(e.business_url)}` : ''}</p>
        <p class="st-muted" style="white-space:pre-wrap;color:var(--lime);margin:0 0 10px">${E(e.message)}</p>
        ${e.kind === 'hire' ? '<p class="st-muted" style="margin:0 0 10px">A hire, not a sale. You agree any fee, insurance, transport and return with the hirer, in writing. Screen and photo use is never included unless you agree it in writing.</p>' : ''}
        <a class="st-btn st-btn--small st-btn--solid" href="mailto:${encodeURIComponent(e.buyer_email)}?subject=${encodeURIComponent('Re: your PlotArt enquiry ' + e.reference)}">Reply to ${E(e.buyer_email)}</a></div></li>`).join('')}</ul>`
        : '<div class="st-card st-empty">No enquiries yet. They’ll appear here when buyers contact you through your gallery.</div>'}`;
  }

  /* ------------------------------------------------------------- Founding Artist Agreement (development 6 Nov 2026)
     One page with both documents in full, a PDF of each, an optional legal name and ONE tick for both. The page sends
     the fingerprint of the exact text it displayed; the server refuses anything that is not the current text. */
  const DOCNAME = { 'PA-GAA-2026-12-R3': 'Artist Agreement', 'PA-GAA-2026-11-R2': 'Artist Agreement', 'PA-GPIL-2026-11-R2': 'Gallery Publication and Image Licence', 'PA-GAA-2026-11': 'Gallery Artist Agreement', 'PA-FAA-2026-11': 'Founding Artist Agreement', 'PA-GPIL-2026-11': 'Gallery Publication and Image Licence', 'PA-GPIL-2026-10-29': 'Gallery Publication and Image Licence' };
  const agreementTitle = g => DOCNAME[g.required?.[0]] || 'Artist agreement';
  const day = d => d ? new Date(d + 'T12:00:00Z').toLocaleDateString('en-IE', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Dublin' }) : '';
  const irish = t => t ? new Date(t).toLocaleString('en-IE', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Europe/Dublin' }) : '';
  function agreementCard(s) {
    const g = s.agreement;
    if (!g || !g.installed) return '';
    const what = 'the ' + E(agreementTitle(g));
    if (g.accepted) return `<section class="st-card st-agr-ok"><h3>${E(agreementTitle(g))} · accepted</h3>
      <p class="st-muted" style="margin:0">Accepted ${E(irish(g.accepted_at))}.${g.founding_year ? ` Your founding year: ${E(day(g.founding_year.start))} to ${E(day(g.founding_year.end))}.` : g.founding ? ' Your founding year starts on the day your gallery is first published.' : ''}</p>
      <div class="st-actions"><a class="st-btn st-btn--small" href="#/agreement">View or download</a></div></section>`;
    const published = !!g.first_published_at;
    return `<section class="st-card st-agr-ask" aria-labelledby="agr-h"><h2 id="agr-h">${published ? 'Please read and accept ' + what : 'Before you submit: ' + what}</h2>
      <p class="st-muted" style="margin:0">${published
        ? 'Your gallery stays live and nothing changes in the meantime: you can keep editing, marking works sold or reserved, and withdrawing works as usual. You’ll need to accept it before you next submit new works, photographs or profile changes for review.'
        : 'Read it and accept it here before you submit your gallery for the first time. It takes a few minutes, and you can download a copy to keep.'}</p>
      <div class="st-actions"><a class="st-btn st-btn--solid" href="#/agreement">Read and accept</a></div></section>`;
  }
  async function sha256Hex(text) { return [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map(b => b.toString(16).padStart(2, '0')).join(''); }
  /* ------------------------------------------------------------- Everyday acceptance (founder review of PR 222, 15 Dec 2026)
     The exact identified text the artist's agreement requires for Everyday (Everyday Variation PA-EVV-2026-12 or Everyday
     Placement Consent PA-EVC-2026-12), its fingerprint, and one tick. The page sends the fingerprint of the text it displayed;
     the server refuses anything that is not the installed text and records identifier, fingerprints, statement, identity
     and time. Nothing else in the artist's agreement changes. */
  async function everydayView() {
    const v = await api('GET', '/api/everyday/consent'), then = new URLSearchParams(location.hash.split('?')[1] || '').get('then');
    const back = '<p><a href="#/" style="color:var(--stone);text-decoration:none">← Your gallery</a></p>';
    if (!v.ready) { app.innerHTML = `${back}<h1 class="st-h1">Everyday</h1><section class="st-card"><p style="margin:0">Everyday isn’t open to new members in your Studio yet. Nothing is needed from you.</p></section>`; return; }
    if (v.kind === 'agreement') { app.innerHTML = `${back}<h1 class="st-h1">Everyday</h1><section class="st-card"><p style="margin:0">Your Artist Agreement ${E(v.document)} already names Everyday. ${v.accepted ? `You accepted it on ${E(irish(v.accepted.accepted_at))}; nothing more is needed.` : 'Read and accept it on the Agreement page.'}</p><div class="st-actions"><a class="st-btn st-btn--small" href="#/agreement">Your agreement</a></div></section>`; return; }
    const what = v.kind === 'variation' ? 'Everyday Variation' : 'Everyday Placement Consent';
    const intro = v.kind === 'variation' ? 'Your Artist Agreement PA-GAA-2026-11-R2 names three PlotArt galleries. This variation adds Everyday to that list. Nothing else in your agreement changes.'
      : 'This lets PlotArt include your existing gallery in Everyday. It is not a new agreement: your current agreement or licence, your commission arrangements and your rights stay exactly as they are.';
    const hist = (v.history || []).map(r => `<li>${r.action === 'accepted' ? 'Accepted' : 'Withdrawn (you left Everyday)'} · ${E(r.doc_id)} · ${E(irish(r.recorded_at))}<br><span class="st-muted st-fp">Fingerprint ${E(r.doc_sha256.slice(0, 16))}…</span></li>`).join('');
    app.innerHTML = `${back}<h1 class="st-h1">${what}</h1><p class="st-sub">${intro}</p>
      ${v.accepted ? `<section class="st-card st-agr-ok"><h2>Accepted</h2><p style="margin:0">You accepted ${E(v.accepted.doc_id)} on ${E(irish(v.accepted.accepted_at))}.</p></section>` : ''}
      <section class="st-card st-docwrap" aria-labelledby="ev-h"><div class="st-doc-top"><h2 id="ev-h">${what}</h2><span class="st-muted">${E(v.document)}</span></div>
        <div class="st-doc" tabindex="0" role="region" aria-label="${what}, full text" id="ev-doc"><p class="st-muted">Loading…</p></div>
        <p class="st-muted st-fp" id="ev-fp">Fingerprint ${E(v.html_sha256.slice(0, 16))}…</p>
        <div class="st-actions"><a class="st-btn st-btn--small" href="/agreements/${E(v.document)}.pdf" download>Download PDF</a><a class="st-btn st-btn--small" href="/agreements/${E(v.document)}.html" target="_blank" rel="noopener">Open in a new tab ↗</a></div></section>
      ${v.accepted ? '' : `<section class="st-card st-accept" aria-labelledby="eva-h"><h2 id="eva-h">Accept</h2>
        <div class="st-f"><label for="ev-legal">Legal name (optional)</label><input id="ev-legal" type="text" autocomplete="name" maxlength="120">
          <p class="st-hint">Only if it differs from the name you work under (${E(ME.artist.display_name)}). It’s kept with your acceptance record and never published.</p></div>
        <label class="st-check st-accept-box"><input type="checkbox" id="ev-agree" style="accent-color:var(--terra);width:22px;height:22px;margin-top:2px"> <span>${E(v.statement)}</span></label>
        <div class="st-actions"><button class="st-btn st-btn--solid" id="ev-accept" disabled>Accept${then === 'request' ? ' and ask to join' : ''}</button></div>
        <p class="st-muted" style="margin:10px 0 0">PlotArt Studio records the document identifier and its fingerprints, the statement you ticked, the date and time, your Studio account and your name. Your earlier agreement and acceptance records are kept exactly as they are.</p>
        <p class="st-err" id="ev-err" role="alert"></p></section>`}
      ${hist ? `<section class="st-card"><h3>Your Everyday record</h3><ul class="st-list">${hist}</ul></section>` : ''}`;
    let shown = null;
    try {
      const r = await fetch(`/agreements/${v.document}.html`, { credentials: 'same-origin' }), t = await r.text();
      shown = await sha256Hex(t);
      const art = new DOMParser().parseFromString(t, 'text/html').querySelector('article');
      art.querySelectorAll('.eyebrow, h1').forEach(n => n.remove()); art.querySelectorAll('[id]').forEach(n => n.removeAttribute('id'));
      $('#ev-doc').innerHTML = art.innerHTML;
      if (shown !== v.html_sha256) { shown = null; $('#ev-fp').innerHTML = '<span class="st-err">This text doesn’t match the recorded version. Please reload the page.</span>'; }
    } catch { $('#ev-doc').innerHTML = '<p class="st-err">The document couldn’t be loaded. Please reload the page.</p>'; }
    const box = $('#ev-agree'), b = $('#ev-accept');
    if (!box) return;
    box.addEventListener('change', () => { b.disabled = !box.checked || !shown; });
    b.addEventListener('click', async () => {
      if (!box.checked || !shown) return;
      b.disabled = true; $('#ev-err').textContent = '';
      try {
        await api('POST', '/api/everyday/consent', { accept: true, document: v.document, document_sha256: shown, statement: v.statement, legal_name: $('#ev-legal').value.trim() || null, ...(then === 'request' ? { then: 'request' } : {}) });
        say(then === 'request' ? 'Accepted · request sent to PlotArt' : 'Accepted · recorded'); location.hash = '#/';
      } catch (e) { $('#ev-err').textContent = e.message; b.disabled = false; }
    });
  }
  async function agreementView() {
    const g = await api('GET', '/api/agreement');
    const fy = g.founding_year;
    const earlier = g.history.filter(r => r.method === 'migrated_from_artists_table');
    const mine = g.history.filter(r => r.method === 'studio_checkbox');
    const record = mine.length ? `<section class="st-card st-agr-ok" aria-labelledby="rec-h"><h2 id="rec-h">Your acceptance</h2>
      <dl class="st-dl">
        <dt>Accepted</dt><dd>${E(irish(mine[mine.length - 1].accepted_at))} (Irish time) in PlotArt Studio</dd>
        <dt>Documents</dt><dd>${mine.filter(r => r.accepted_at === mine[mine.length - 1].accepted_at).map(r => `${E(DOCNAME[r.doc_id] || r.doc_id)}, ${E(r.doc_id)}<br><span class="st-muted st-fp">Fingerprint ${E(r.doc_sha256.slice(0, 16))}…</span>`).join('<br>')}</dd>
        <dt>Your name</dt><dd>${E(mine[mine.length - 1].display_name)}${mine[mine.length - 1].legal_name ? ` · legal name ${E(mine[mine.length - 1].legal_name)}` : ''}${mine[mine.length - 1].corrections.length ? `<br><span class="st-muted st-fp">Corrected ${E(irish(mine[mine.length - 1].corrections.slice(-1)[0].corrected_at))}: ${E(mine[mine.length - 1].corrections.slice(-1)[0].reason)}. Your original acceptance record is kept unchanged.</span>` : ''}</dd>
        <dt>Studio account</dt><dd>${E(mine[mine.length - 1].account_email)}</dd>
        ${g.founding ? `<dt>Founding year</dt><dd>${fy ? `${E(day(fy.start))} to ${E(day(fy.end))}` : 'Starts on the day your gallery is first published'}</dd>` : ''}
      </dl></section>` : '';
    const gallery = g.programme === 'gallery_artist';
    const r2 = (g.required || []).some(id => id === 'PA-GAA-2026-11-R2' || id === 'PA-GAA-2026-12-R3');   // the revised summary: artists assigned R2 or R3 (R3 = R2 with the four galleries)
    const tm = ME.terms || {};
    const pct = bp => `${(bp / 100).toLocaleString('en-IE', { maximumFractionDigits: 2 })}%`;
    // Gallery Artists (Phase 2): until the approved agreement is installed there is nothing to read or accept yet
    const docs = gallery && !g.installed ? [] : g.documents;
    app.innerHTML = `
      <p><a href="#/" style="color:var(--stone);text-decoration:none">← Your gallery</a></p>
      <h1 class="st-h1">${E(agreementTitle(g))}</h1>
      <p class="st-sub">${gallery && !g.installed ? 'Your agreement isn’t ready to read yet. Everything else in your Studio works in the meantime.' : g.accepted ? 'You have accepted these documents. You can read or download them at any time.' : `Please read ${docs.length > 1 ? 'both documents' : 'the document'} below. ${g.founding || gallery ? 'The agreement includes the image licence, so one tick accepts both.' : ''} You can download a PDF of each to keep.`}</p>
      ${record}
      ${mine.some(r => !g.required.includes(r.doc_id)) ? `<section class="st-card"><h2>Earlier accepted documents</h2><ul>${[...new Set(mine.map(r => r.doc_id))].filter(id => !g.required.includes(id)).map(id => `<li><a href="/agreements/${E(id)}.pdf" download>${E(DOCNAME[id] || id)} · ${E(id)}</a></li>`).join('')}</ul></section>` : ''}
      ${g.founding && !g.accepted ? `<section class="st-card"><h3>In short</h3><ul class="st-list">
        <li>No membership, subscription or listing fees, ever.</li>
        <li>No commission in your founding year${fy ? ` (${E(day(fy.start))} to ${E(day(fy.end))})` : ', which starts on the day your gallery is first published'}, and enquiries from that year stay commission-free for good.</li>
        <li>Nothing changes automatically afterwards: any commission would apply only if you choose to accept new terms.</li>
        <li>You keep your copyright and handle your own sales. You can withdraw any work at any time.</li>
      </ul><p class="st-muted" style="margin:10px 0 0">This summary isn’t part of the agreement: the full text below is what you accept.</p></section>` : ''}
      ${gallery && !g.accepted && g.installed ? `<section class="st-card"><h3>In short</h3><ul class="st-list">
        <li>${tm.commission_bp !== undefined && tm.commission_bp !== 1500 ? `Commission of ${E(pct(tm.commission_bp))}, as individually agreed with you in writing${tm.variation_agreed_on ? ` on ${E(day(tm.variation_agreed_on))}` : ''}, on` : '15% commission on'} sales to collectors PlotArt introduces to you, agreed within 24 months of the introduction. You keep at least 85%.</li>
        <li>No upfront, joining, membership, subscription or listing fees.</li>
        <li>No exclusivity: you remain free to sell your work anywhere.</li>
        ${r2 ? `<li>Independent sales carry no PlotArt commission. Report qualifying sales that you complete directly to PlotArt.</li>
        <li>Managed checkout (online sales) isn’t available under this agreement until compatible payment terms are issued. You can still take enquiries and sell directly.</li>`
          : '<li>Collectors pay you directly. You report each sale and PlotArt invoices you for its commission.</li>'}
        <li>Newly commissioned artwork is not covered unless you and PlotArt agree it separately in writing.</li>
        <li>You keep your copyright. You can withdraw any work, or leave, at any time.</li>
      </ul><p class="st-muted" style="margin:10px 0 0">This summary isn’t part of the agreement: the full text below is what you accept.</p></section>` : ''}
      ${gallery && !g.installed ? `<section class="st-card"><h3>Your agreement</h3><p style="margin:0">Your Gallery Artist Agreement will appear here for you to read and accept before your gallery is first published. You can build your profile and add your works in the meantime.</p></section>` : ''}
      ${docs.map(d => `<section class="st-card st-docwrap" aria-labelledby="h-${E(d.id)}">
        <div class="st-doc-top"><h2 id="h-${E(d.id)}">${E(DOCNAME[d.id] || d.title)}</h2><span class="st-muted">${E(d.id)}</span></div>
        <div class="st-doc" tabindex="0" role="region" aria-label="${E(DOCNAME[d.id] || d.title)}, full text" data-doc="${E(d.id)}"><p class="st-muted">Loading…</p></div>
        <div class="st-actions"><a class="st-btn st-btn--small" href="/agreements/${E(d.id)}.pdf" download>Download PDF</a><a class="st-btn st-btn--small" href="/agreements/${E(d.id)}.html" target="_blank" rel="noopener">Open in a new tab ↗</a></div></section>`).join('')}
      ${!g.accepted && docs.length ? `<section class="st-card st-accept" aria-labelledby="acc-h"><h2 id="acc-h">Accept</h2>
        <div class="st-f"><label for="legal">Legal name (optional)</label><input id="legal" type="text" autocomplete="name" maxlength="120">
          <p class="st-hint">Only if it differs from the name you work under (${E(ME.artist.display_name)}). It’s kept with your acceptance record and never published.</p></div>
        <label class="st-check st-accept-box"><input type="checkbox" id="agree" style="accent-color:var(--terra);width:22px;height:22px;margin-top:2px"> <span>${E(g.statement)}</span></label>
        <div class="st-actions"><button class="st-btn st-btn--solid" id="accept" disabled>Accept</button></div>
        <p class="st-muted" style="margin:10px 0 0">PlotArt Studio records the date and time, the exact versions and their fingerprints, your Studio account and your name, and keeps them with a copy of each document you can download.</p>
        <p class="st-err" id="aerr" role="alert"></p></section>` : ''}
      ${g.leave ? `<section class="st-card st-leave" aria-labelledby="lv-h"><h3 id="lv-h">Leaving PlotArt</h3>
        ${g.leave.request ? `<p class="st-msg">You asked to leave on ${E(irish(g.leave.request.at))}. PlotArt will remove your gallery from plotnua.ie by ${E(day(new Date(g.leave.request.due).toLocaleDateString('en-CA', { timeZone: 'Europe/Dublin' })))} and confirm by email.</p>
          <div class="st-actions"><button class="st-btn st-btn--small" id="lv-undo">Withdraw my request</button></div>`
        : `<p class="st-muted" style="margin:0 0 10px">You can leave at any time. PlotArt then removes your gallery from plotnua.ie within 14 days. Your original photographs and Studio details are deleted 12 months after you leave, or sooner if you ask. The record of what you accepted and of enquiries is kept for six years, without buyer details, then deleted. Copies of published images stay in PlotArt’s private website history, which is not public.</p>
          <div class="st-f"><label for="lv-why">Anything you’d like to tell us (optional)</label><input id="lv-why" type="text" maxlength="280"></div>
          <label class="st-check"><input type="checkbox" id="lv-ok" style="accent-color:var(--terra);width:20px;height:20px"> I want to leave PlotArt and have my gallery removed.</label>
          <div class="st-actions"><button class="st-btn st-btn--small st-btn--danger" id="lv-go">Ask to leave</button></div>`}
        <p class="st-err" id="lv-err" role="alert"></p></section>` : ''}
      ${earlier.length ? `<section class="st-card"><h3>Earlier record</h3><ul class="st-list">${earlier.map(r => `<li>${E(DOCNAME[r.doc_id] || r.doc_id)}, version ${E(r.doc_id)}, accepted ${E(irish(r.accepted_at))}. This earlier version was accepted with a short summary and its version label; the record is kept exactly as it was made.</li>`).join('')}</ul></section>` : ''}`;
    const shown = {};
    await Promise.all(docs.map(async d => {
      const box = app.querySelector(`.st-doc[data-doc="${d.id}"]`);
      try {
        const r = await fetch(`/agreements/${d.id}.html`, { credentials: 'same-origin' }), t = await r.text();
        shown[d.id] = await sha256Hex(t);
        const art = new DOMParser().parseFromString(t, 'text/html').querySelector('article');
        art.querySelectorAll('.eyebrow, h1').forEach(n => n.remove());
        art.querySelectorAll('[id]').forEach(n => n.removeAttribute('id'));   // both texts share clause numbers
        box.innerHTML = art.innerHTML;
      } catch { box.innerHTML = '<p class="st-err">The document couldn’t be loaded. Please reload the page.</p>'; }
    }));
    $('#lv-go')?.addEventListener('click', async () => {
      if (!$('#lv-ok').checked) { $('#lv-err').textContent = 'Tick the box to confirm.'; return; }
      try { await api('POST', '/api/leave', { confirm: true, reason: $('#lv-why').value.trim() || null }); say('Request received'); agreementView(); } catch (e) { $('#lv-err').textContent = e.message; }
    });
    $('#lv-undo')?.addEventListener('click', async () => { try { await api('POST', '/api/leave/withdraw', {}); say('Request withdrawn'); agreementView(); } catch (e) { $('#lv-err').textContent = e.message; } });
    const box = $('#agree'), btn = $('#accept');
    if (!box) return;
    box.addEventListener('change', () => { btn.disabled = !box.checked; });
    btn.addEventListener('click', async () => {
      if (!box.checked) return;
      btn.disabled = true; $('#aerr').textContent = '';
      try {
        await api('POST', '/api/agreement/accept', { accept: true, documents: shown, statement: g.statement, legal_name: $('#legal').value.trim() || null });
        say('Accepted'); await refresh(); agreementView();
      } catch (e) { $('#aerr').textContent = e.message; btn.disabled = !box.checked; }
    });
  }

  /* ------------------------------------------------------------- Opportunities & delivery (development 13 Nov 2026)
     The artist's own expression of interest. Saving it enrols them in nothing, changes no agreement, grants no image
     permission and offers no work for hire: those keep their own consent steps. Nothing is saved until "Save preferences". */
  async function opportunities() {
    const d = await api('GET', '/api/opportunities');
    if (!d.installed) { app.innerHTML = `<h1 class="st-h1">Opportunities &amp; delivery</h1><section class="st-card"><p class="st-muted" style="margin:0">This section isn’t available yet.</p></section>`; return; }
    const O = d.options, sv = d.saved;
    const P = O.public;   // shown publicly (migration 0015); null until it has run
    // new answers: the box starts UNTICKED (founder decision 16 Nov 2026: showing is always the artist's active choice);
    // answers saved before the choice existed stay "not decided" (null) until the artist confirms in the panel at the top,
    // so saving the form never changes that by itself
    const st = sv ? { interests: [...sv.interests], county: sv.artwork_county || '', transport: [...sv.transport], mode: sv.coverage_mode, counties: [...sv.coverage_counties], care: !!sv.care_condition, note: sv.note || '', pub: sv.public_display ?? null }
      : { interests: [], county: d.suggested_county || '', transport: [], mode: null, counties: [], care: false, note: '', pub: false };
    let offerC = false;
    let last = JSON.stringify(st), savedAt = sv ? sv.updated_at : null;
    const on = (a, k) => a.includes(k);
    const btn = (group, k, label, pressed, cls = '') => `<button type="button" class="st-opt ${cls}" data-g="${group}" data-k="${E(k)}" aria-pressed="${pressed}">${E(label)}</button>`;
    const showCov = () => st.interests.length && !on(st.interests, 'online_only') && (on(st.transport, 'deliver') || on(st.transport, 'courier') || on(st.transport, 'specialist'));
    // Report 36 (migration 0027): where placements could be delivered and collected is one of three explicit answers.
    // 'general' follows the Profile; 'own' is the artist's own area (kept underneath while 'general' is chosen, so it comes
    // back unchanged); 'ask' is "ask me about each opportunity". An answer from before 0027 is shown as it was saved and is
    // confirmed only when the artist saves; matching answers are never read as "Same as my general delivery".
    const V27 = !!O.v27, legacy = V27 && sv && sv.placement_area === null;
    st.area = !V27 ? null : sv && sv.placement_area === 'general' ? 'general' : st.mode === 'ask' ? 'ask' : st.mode ? 'own' : null;
    if (st.mode === 'ask' && V27) st.mode = null;
    const canGeneral = () => d.general && d.general.scope !== 'none';
    last = JSON.stringify(st);
    const when = t => new Date(t).toLocaleString('en-IE', { timeZone: 'Europe/Dublin', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    const opts = Object.entries(O.provinces).map(([p, cs]) => `<optgroup label="${p}">${cs.map(c => `<option${c === st.county ? ' selected' : ''}>${c}</option>`).join('')}</optgroup>`).join('');
    app.innerHTML = `
      <h1 class="st-h1">Opportunities &amp; delivery</h1>
      <p class="st-sub">A few quick questions about what you’d be open to and how your work could travel. You can change your answers at any time.</p>
      <p class="st-opp-state" id="o-state" aria-live="polite"></p>
      ${P && sv && sv.public_display === null ? '<section class="st-card st-opp-ask" id="o-confirm"></section>' : ''}
      <form id="oform" novalidate>
      <section class="st-card"><fieldset class="st-opp-fs" aria-describedby="o-int-h">
        <legend><h2 class="st-opp-q">What would you be interested in exploring?</h2></legend>
        <p class="st-hint" id="o-int-h" style="margin:0">Expressing interest does not commit you to anything. We’ll discuss each opportunity with you before making arrangements.</p>
        <div class="st-opts" role="group" aria-label="Opportunities">${Object.entries(O.interests).filter(([k]) => k !== 'online_only').map(([k, v]) => btn('i', k, v, on(st.interests, k))).join('')}</div>
        <p class="st-opp-or">or</p>
        <div class="st-opts" style="margin-top:0">${btn('i', 'online_only', O.interests.online_only, on(st.interests, 'online_only'), 'st-opt--alone')}</div>
        <p class="st-opp-msg" id="o-i-msg" aria-live="polite"></p>
        ${O.care ? `<div class="st-opp-care" id="o-care-box"><label class="st-check"><input type="checkbox" id="o-care" aria-describedby="o-care-h"${st.care ? ' checked' : ''}> <span>${E(O.care.label)}</span></label>
          <p class="st-hint" id="o-care-h">${E(O.care.hint)}<br>${E(O.care.always)}</p></div>` : ''}
      </fieldset></section>
      <section class="st-card"><div class="st-f" style="margin:0">
        <label for="o-county"><span class="st-opp-q">Where is your artwork kept?</span></label>
        <select id="o-county" aria-describedby="o-county-h"><option value="">Choose a county</option>${opts}</select>
        <small id="o-county-h">${!sv && d.suggested_county ? 'We’ve started with the county on your profile. Change it if your work is kept somewhere else.' : 'This can be different from where you’re based.'} Private: used only by PlotArt to plan collections and placements.</small>
      </div></section>
      <section class="st-card" id="o-tr-card"><fieldset class="st-opp-fs">
        <legend><h2 class="st-opp-q">For temporary placements, how could your work get there and back?</h2></legend>
        <p class="st-hint" style="margin:0">Exhibitions, Art Hosting in homes, businesses and venues, Mobile Gallery and hire placements. Choose any that fit. This is separate from how you send a sold or hired work to a customer.</p>
        <div class="st-opts">${Object.entries(O.transport).map(([k, v]) => btn('t', k, v, on(st.transport, k))).join('')}</div>
        <p class="st-opp-msg" id="o-t-msg" aria-live="polite"></p>
        ${legacy && on(st.transport, 'courier') ? '<p class="st-loc-confirm" role="status" style="margin:10px 0 0">You chose “a courier or art transporter” before. These are now two answers, standard courier and specialist art transport: please check which apply, then save.</p>' : ''}
        ${d.services_url ? `<p class="st-hint" style="margin:10px 0 0">Need a hand with transport? PlotArt lists independent art handlers and couriers you can contact directly. Any arrangement or quote is between you and them. <a href="${E(d.services_url)}" target="_blank" rel="noopener">Art Services &amp; Providers</a></p>` : ''}
      </fieldset></section>
      <section class="st-card" id="o-cov-card"><fieldset class="st-opp-fs">
        <legend><h2 class="st-opp-q">For temporary placements, where could you deliver and collect?</h2></legend>
        ${d.general ? `<div class="st-opp-ref"><p class="st-hint" style="margin:0">Your general delivery to buyers and hirers (Profile): <b style="color:var(--ivory);font-weight:500">${E(d.general.line)}</b>.</p>
          ${['counties', 'republic', 'northern_ireland', 'island'].includes(d.general.scope) ? '<button type="button" class="st-btn st-btn--small" id="o-from-gen" style="margin-top:8px">Start from my general delivery</button>' : ''}</div>` : ''}
        ${legacy ? '<p class="st-loc-confirm" role="status" style="margin:0 0 12px">You can now choose “Same as my general delivery”. Your earlier answer is shown below as you saved it: please check it and save.</p>' : ''}
        ${V27 ? `<div class="st-opts" style="margin-top:4px" role="group" aria-label="Delivery and collection area for placements">${btn('a', 'general', O.placement_area.general, st.area === 'general', 'st-opt--alone')}${btn('a', 'own', O.placement_area.own, st.area === 'own', 'st-opt--alone')}${btn('a', 'ask', O.coverage.ask, st.area === 'ask', 'st-opt--alone')}</div>
          <p class="st-hint" id="o-gen-h" style="margin:6px 0 0"></p>` : ''}
        <div id="o-own"><div class="st-opts" style="margin-top:4px">${btn('c', 'anywhere', O.coverage.anywhere, st.mode === 'anywhere', 'st-opt--alone')}${V27 ? '' : btn('c', 'ask', O.coverage.ask, st.mode === 'ask', 'st-opt--alone')}</div>
        <p class="st-opp-or">or choose counties</p>
        ${Object.entries(O.provinces).map(([p, cs]) => `<div class="st-prov" role="group" aria-labelledby="pv-${p}">
          <div class="st-prov-top"><h3 id="pv-${p}">${p} <span class="st-muted" data-pn="${p}"></span></h3><button type="button" class="st-btn st-btn--small" data-prov="${p}"></button></div>
          <div class="st-opts st-opts--sm">${cs.map(c => btn('k', c, c, on(st.counties, c), 'st-opt--sm')).join('')}</div></div>`).join('')}</div>
        <p class="st-opp-msg" id="o-c-msg" aria-live="polite"></p>
      </fieldset></section>
      <section class="st-card"><div class="st-f" style="margin:0">
        <label for="o-note"><span class="st-opp-q">Anything we should know${O.care ? '—for example, care and handling requirements, insurance, transport costs, artwork size limits or availability?' : '? <span class="st-muted" style="font-weight:400">(optional)</span>'}</span>${O.care ? ' <span class="st-muted" style="font-weight:400">(optional)</span>' : ''}</label>
        <textarea id="o-note" maxlength="${O.note_max}" rows="${O.care ? 6 : 3}" aria-describedby="o-note-h" placeholder="${O.care ? 'Write as much as you need' : 'For example, transport costs, artwork size limits or availability'}" style="min-height:${O.care ? 150 : 88}px">${E(st.note)}</textarea>
        <small id="o-note-h"><span id="o-note-n"></span></small>
      </div></section>
      ${P && st.pub !== null ? `<section class="st-card" id="o-pub-card"><h2 class="st-opp-q" style="margin:0 0 10px">On your public gallery</h2>
        <label class="st-check"><input type="checkbox" id="o-pub" aria-describedby="o-pub-h"${st.pub ? ' checked' : ''} style="accent-color:var(--terra);width:20px;height:20px"> <span>${E(P.label)}</span></label>
        <p class="st-hint" id="o-pub-h" style="margin:8px 0 0 34px">${E(P.explain)}</p>
        <div id="o-ofc-box" hidden><label class="st-check" style="margin:14px 0 0"><input type="checkbox" id="o-ofc" style="accent-color:var(--terra);width:20px;height:20px"> <span>${E(P.commissions)}</span></label>
          <p class="st-hint" style="margin:6px 0 0 34px">Optional. You agree any commission directly with the client, and you can switch this off on your profile at any time.</p></div>
      </section>` : ''}
      <div class="st-opp-save">
        <button class="st-btn st-btn--solid" id="o-save" type="submit">Save preferences</button>
        <span class="st-muted" id="o-dirty" aria-live="polite"></span>
        <p class="st-hint st-opp-priv">${P ? 'Where your artwork is kept, your placement transport and delivery area, the care box and your note are never published.' : 'Your answers are never published.'} <a href="https://plotnua.ie/privacy.html#plotart-opportunities" target="_blank" rel="noopener">How we use them</a></p>
        <p class="st-err" id="o-err" role="alert"></p>
      </div>
      </form>`;
    const msg = (id, t) => { $(id).textContent = t || ''; };
    function paint() {
      app.querySelectorAll('.st-opt').forEach(b => {
        const g = b.dataset.g, k = b.dataset.k;
        b.setAttribute('aria-pressed', String(g === 'i' ? on(st.interests, k) : g === 't' ? on(st.transport, k) : g === 'a' ? st.area === k : g === 'c' ? st.mode === k : on(st.counties, k)));
      });
      const online = on(st.interests, 'online_only');
      $('#o-tr-card').hidden = online;
      $('#o-cov-card').hidden = !showCov();
      if (V27) {
        $('#o-own').hidden = st.area === 'general' || st.area === 'ask';   // choosing an area or a county here means "a different area"
        const ga = app.querySelector('[data-g="a"][data-k="general"]'); ga.disabled = !canGeneral();
        $('#o-gen-h').textContent = !canGeneral() ? 'To use “Same as my general delivery”, first choose a delivery area in your Profile (“Delivering to buyers and hirers”).'
          : st.area === 'general' ? `Placements will follow your Profile: ${d.general.line}. If you change it there, this follows. Your own area${st.mode ? ' is kept and comes back if you choose “A different area”' : ' stays empty'}.` : '';
        if ($('#o-from-gen')) $('#o-from-gen').hidden = st.area === 'general' || st.area === 'ask';
      }
      for (const [p, cs] of Object.entries(O.provinces)) {
        const n = cs.filter(c => on(st.counties, c)).length, b = app.querySelector(`[data-prov="${p}"]`);
        b.textContent = n === cs.length ? `Clear ${p}` : `Select all of ${p}`;
        b.setAttribute('aria-label', n === cs.length ? `Clear all ${cs.length} ${p} counties` : `Select all ${cs.length} ${p} counties`);
        app.querySelector(`[data-pn="${p}"]`).textContent = n ? `· ${n} of ${cs.length}` : '';
      }
      $('#o-note-n').textContent = `${st.note.length.toLocaleString('en-IE')} of ${O.note_max.toLocaleString('en-IE')} characters`;
      if ($('#o-care-box')) { $('#o-care-box').hidden = online; $('#o-care').checked = st.care; }
      if ($('#o-pub-card')) {
        $('#o-pub-card').hidden = online; $('#o-pub').checked = !!st.pub;
        offerC = !!st.pub && on(st.interests, 'commissions') && ME.commissions_available && !ME.artist.open_for_commissions;
        $('#o-ofc-box').hidden = !offerC;
      }
      const dirty = JSON.stringify(st) !== last;
      $('#o-dirty').textContent = dirty ? (savedAt ? 'You have unsaved changes.' : '') : '';
      $('#o-state').innerHTML = savedAt ? `<span class="st-pill st-pill--ok">Saved</span> Last saved ${E(when(savedAt))}.`
        : '<span class="st-pill">Not answered yet</span> Nothing is saved until you choose “Save preferences”.';
    }
    const drop = (arr, keys) => keys.filter(k => on(arr, k)).forEach(k => arr.splice(arr.indexOf(k), 1));
    const name = (map, k) => `“${map[k]}”`;
    app.querySelectorAll('.st-opt').forEach(b => b.addEventListener('click', () => {
      const g = b.dataset.g, k = b.dataset.k;
      $('#o-err').textContent = '';
      if (g === 'i') {
        msg('#o-i-msg');
        if (on(st.interests, k)) drop(st.interests, [k]);
        else if (k === 'online_only') {
          if (st.interests.length || st.transport.length || st.mode) msg('#o-i-msg', 'Your other choices have been cleared. Transport questions don’t apply to the online gallery.');
          st.interests.splice(0); st.transport.splice(0); st.mode = null; st.counties.splice(0); st.care = false; st.interests.push(k);
        } else {
          if (on(st.interests, 'online_only')) { drop(st.interests, ['online_only']); msg('#o-i-msg', `${name(O.interests, 'online_only')} has been unselected.`); }
          st.interests.push(k);
        }
      } else if (g === 't') {
        msg('#o-t-msg');
        if (on(st.transport, k)) drop(st.transport, [k]);
        else {
          const clash = (O.transport_clash[k] || []).filter(o => on(st.transport, o));
          if (clash.length) { drop(st.transport, clash); msg('#o-t-msg', `${clash.map(c => name(O.transport, c)).join(' and ')} ${clash.length > 1 ? 'have' : 'has'} been unselected: it doesn’t fit with ${name(O.transport, k)}.`); }
          st.transport.push(k);
        }
        if (!showCov()) { st.mode = null; st.counties.splice(0); if (V27) st.area = null; }
      } else if (g === 'a') {
        msg('#o-c-msg');
        if (k === 'general' && !canGeneral()) return;
        st.area = st.area === k ? null : k;   // the artist's own area (st.mode, st.counties) is never cleared here
      } else if (g === 'c') {
        msg('#o-c-msg');
        if (st.mode === k) st.mode = null;
        else { if (st.counties.length) msg('#o-c-msg', 'Your county choices have been cleared.'); st.mode = k; st.counties.splice(0); }
      } else {
        msg('#o-c-msg');
        if (on(st.counties, k)) drop(st.counties, [k]); else { if (st.mode && st.mode !== 'counties') msg('#o-c-msg', `${name(O.coverage, st.mode)} has been unselected.`); st.counties.push(k); }
        st.mode = st.counties.length ? 'counties' : null;
      }
      if (V27 && (g === 'c' || g === 'k')) st.area = 'own';
      paint();
    }));
    app.querySelectorAll('[data-prov]').forEach(b => b.addEventListener('click', () => {
      const cs = O.provinces[b.dataset.prov], all = cs.every(c => on(st.counties, c));
      msg('#o-c-msg');
      if (all) drop(st.counties, cs);
      else { if (st.mode && st.mode !== 'counties') msg('#o-c-msg', `${name(O.coverage, st.mode)} has been unselected.`); cs.forEach(c => { if (!on(st.counties, c)) st.counties.push(c); }); }
      st.mode = st.counties.length ? 'counties' : null;
      if (V27) st.area = 'own';
      paint();
    }));
    // Report 35: a one-off, editable starting point. It copies the Profile's coverage into this answer once; the two stay
    // independent afterwards (a later Profile change never changes this, and nothing here changes the Profile).
    $('#o-from-gen')?.addEventListener('click', () => {
      const g = d.general; msg('#o-c-msg');
      if (g.scope === 'island') { st.mode = 'anywhere'; st.counties.splice(0); }
      else { st.counties.splice(0, st.counties.length, ...g.counties); st.mode = st.counties.length ? 'counties' : null; }
      if (V27) st.area = 'own';
      msg('#o-c-msg', 'Copied from your general delivery as a starting point. Change anything you like: your Profile isn’t changed, and later changes there won’t change this.');
      paint();
    });
    $('#o-county').addEventListener('change', e => { st.county = e.target.value; paint(); });
    $('#o-note').addEventListener('input', e => { st.note = e.target.value; paint(); });
    $('#o-care')?.addEventListener('change', e => { st.care = e.target.checked; paint(); });
    $('#o-pub')?.addEventListener('change', e => { st.pub = e.target.checked; paint(); });
    if ($('#o-confirm')) oppConfirm($('#o-confirm'), d, () => opportunities());
    $('#oform').addEventListener('submit', async e => {
      e.preventDefault();
      $('#o-err').textContent = '';
      if (!st.interests.length) { $('#o-err').textContent = 'Choose at least one option in “What would you be interested in exploring?”, or choose “Online gallery only for now”.'; app.querySelector('.st-opt').focus(); return; }
      const b = $('#o-save'); b.disabled = true;
      try {
        const own = st.mode && st.mode !== 'ask' ? { mode: st.mode, counties: st.mode === 'counties' ? st.counties : [] } : null;
        const cov = !V27 ? (showCov() && st.mode ? { mode: st.mode, counties: st.mode === 'counties' ? st.counties : [] } : null)
          : !showCov() || st.area === 'general' || !st.area ? null : st.area === 'ask' ? { mode: 'ask', counties: [] } : own;
        const area = !V27 ? {} : { placement_area: showCov() && st.area === 'general' ? 'general' : 'own' };
        const wantC = offerC && $('#o-ofc') && $('#o-ofc').checked;
        const r = await api('PUT', '/api/opportunities', { interests: st.interests, artwork_county: st.county || null, transport: on(st.interests, 'online_only') ? [] : st.transport, coverage: cov, ...area, note: st.note.trim() || null, ...(O.care ? { care_condition: !on(st.interests, 'online_only') && st.care } : {}),
          ...(P && st.pub !== null ? { public_display: !!st.pub } : {}) });
        if (wantC) await api('PUT', '/api/me/commissions', { open: true });
        const s = r.saved;
        Object.assign(st, { interests: [...s.interests], county: s.artwork_county || '', transport: [...s.transport], mode: s.coverage_mode, counties: [...s.coverage_counties], care: !!s.care_condition, note: s.note || '', pub: s.public_display ?? null });
        if (V27) { st.area = s.placement_area === 'general' ? 'general' : s.coverage_mode === 'ask' ? 'ask' : s.coverage_mode ? 'own' : null; if (st.mode === 'ask') st.mode = null; }
        $('#o-note').value = st.note; last = JSON.stringify(st); savedAt = s.updated_at;
        await refresh();
        say(r.shown && r.shown.length ? (r.instant_version ? 'Preferences saved · your public gallery updates after the next website update' : 'Preferences saved · shown once your gallery is published')
          : r.instant_version ? 'Preferences saved · removed from your public gallery at the next website update' : 'Preferences saved');
        paint();
      } catch (err) { $('#o-err').textContent = err.message; }
      finally { b.disabled = false; }
    });
    paint();
  }

  /* ------------------------------------------------------------- router */
  async function render() {
    await flushPhotoEdits(); await flushEdits();
    const full = location.hash || '#/', [h, qs] = full.split('?'), q = new URLSearchParams(qs || '');
    afterRefresh = null;
    document.querySelectorAll('.st-tabs a').forEach(a => a.toggleAttribute('aria-current', h === a.getAttribute('href') || (a.getAttribute('href') === '#/works' && h.startsWith('#/work/'))));
    document.querySelectorAll('.st-tabs a[aria-current]').forEach(a => a.setAttribute('aria-current', 'page'));
    document.querySelector('.st-tabs a[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
    try {
      if (!ME || h === '#/submit' || h === '#/' || h === '') await refresh();   // the submit page and gallery page always show the latest saved state
      $('#who').innerHTML = `${E(ME.artist.display_name)}<br><a href="${ME.email_code_login ? '/login/logout' : '/cdn-cgi/access/logout'}">Sign out</a>`;
      if (h === '#/') dashboard();
      else if (h === '#/profile') profile();
      else if (h === '#/works') works();
      else if (h.startsWith('#/work/')) work(h.slice(7));
      else if (h === '#/submit') submitView();
      else if (h === '#/enquiries') await enquiries();
      else if (h === '#/agreement') await agreementView();
      else if (h === '#/everyday') await everydayView();
      else if (h === '#/hire') await hireView();
      else if (h === '#/opportunities') await opportunities();
      else dashboard();
      window.scrollTo(0, 0);
      if (q.get('fix')) requestAnimationFrame(() => focusFix(q.get('fix'), q.get('img')));
    } catch (e) { app.innerHTML = `<div class="st-card"><h2>Something went wrong</h2><p class="st-muted">${E(e.message)}</p></div>`; }
  }
  addEventListener('hashchange', render);
  render();
})();
