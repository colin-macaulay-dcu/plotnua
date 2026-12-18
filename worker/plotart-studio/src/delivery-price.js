/* Founder reconciliation: the price increase equals the included delivery allowance, and the artist
   confirmed that offer after saving the price. Never publish other saved draft changes. */
export function deliveryPriceCandidate(work, published, offer, artistEmail) {
  if (!work || !published || !offer || work.archived || work.price_on_request || published.price_on_request ||
      work.availability !== 'available' || published.availability !== 'available' ||
      work.id !== published.id || work.id !== offer.artwork_id ||
      !Number.isInteger(work.price_eur) || !Number.isInteger(published.price_eur) ||
      published.price_eur <= 0 || work.price_eur > 9999 ||
      !(offer.delivery_cents > 0) || (work.price_eur - published.price_eur) * 100 !== offer.delivery_cents ||
      !offer.review?.approved || offer.problems?.length || offer.saved_by !== 'artist:' + artistEmail ||
      !offer.saved_at || !work.updated_at || offer.saved_at < work.updated_at) return null;
  return { artwork_id: work.id, title: published.title, old_price: published.price_eur, new_price: work.price_eur,
    delivery_cents: offer.delivery_cents, offer_version: offer.version, offer_sha: offer.sha256, saved_at: offer.saved_at,
    work_updated_at: work.updated_at, review_id: offer.review.id };
}

export function onlyPriceChanges(snapshot, candidates) {
  const next = structuredClone(snapshot);
  const seen = new Set();
  for (const c of candidates) {
    const w = next.works.find(w => w.id === c.artwork_id);
    if (!w || seen.has(c.artwork_id) || w.price_eur !== c.old_price) throw new Error('Price reconciliation changed; refresh the page');
    seen.add(c.artwork_id);
    w.price_eur = c.new_price;
  }
  return next;
}

/* Price-only founder action: approved artist-confirmed delivery price increases, not arbitrary draft publishing. */
export async function deliveryPriceGroups(env, offers, deps) {
  const { one, all, latestVersion, liveVersion, isTest } = deps;
  const groups = [];
  const ids = [...new Set(offers.filter(o => o.review.approved && !o.problems.length).map(o => o.artist_id))];
  for (const id of ids) {
    const artist = await one(env, "SELECT id, email, display_name, account_status FROM artists WHERE id=?", id);
    if (!artist || artist.account_status !== 'active' || isTest(env, id)) continue;
    const latest = await latestVersion(env, id);
    if (!latest || latest.version !== await liveVersion(env, id) ||
        await one(env, "SELECT id FROM publish_queue WHERE artist_id=? AND (status IN ('awaiting_founder','ready','exporting') OR (version=? AND kind='remove')) LIMIT 1", id, latest.version) ||
        await one(env, "SELECT id FROM submissions WHERE artist_id=? AND status='pending' LIMIT 1", id)) continue;
    const works = await all(env, 'SELECT id, price_eur, price_on_request, availability, archived, updated_at FROM artworks WHERE artist_id=?', id);
    const candidates = offers.filter(o => o.artist_id === id).map(o => deliveryPriceCandidate(
      works.find(w => w.id === o.artwork_id), latest.snap.works.find(w => w.id === o.artwork_id), o, artist.email)).filter(Boolean);
    if (candidates.length) groups.push({ artist_id: id, artist: artist.display_name, base_version: latest.version, candidates: candidates.slice(0, 8) });
  }
  return groups;
}
export async function prepareDeliveryPrices(env, founder, body, deps) {
  const { latestVersion, adminOffers, Bad, changesOf, tierOf, now, rid } = deps;
  if (!body || body.confirm !== true || !Array.isArray(body.candidates) || !body.candidates.length || body.candidates.length > 8)
    throw new Bad('Confirm the exact prices to prepare for publication', 400);
  const group = (await deliveryPriceGroups(env, (await adminOffers(env)).offers, deps)).find(g => g.artist_id === body.artist_id);
  if (!group || group.base_version !== body.base_version || body.candidates.length !== group.candidates.length)
    throw new Bad('The prices or publication state have changed. Refresh basket readiness.', 409);
  for (const c of group.candidates) {
    const shown = body.candidates.find(x => x && x.artwork_id === c.artwork_id);
    if (!shown || shown.old_price !== c.old_price || shown.new_price !== c.new_price ||
        shown.offer_version !== c.offer_version || shown.offer_sha !== c.offer_sha || shown.review_id !== c.review_id ||
        shown.work_updated_at !== c.work_updated_at) throw new Bad('A price or delivery confirmation changed. Refresh basket readiness.', 409);
  }
  const id = group.artist_id, lv = await latestVersion(env, id);
  if (lv.version !== group.base_version) throw new Bad('A newer gallery version exists. Refresh basket readiness.', 409);
  const snapshot = onlyPriceChanges(lv.snap, group.candidates);
  const changes = changesOf(lv.snap, snapshot);
  const version = lv.version + 1, at = now(), sid = rid('s'), qid = rid('q');
  const st = (sql, ...args) => env.DB.prepare(sql).bind(...args);
  // A single atomic D1 batch: the conditional insert rejects changed artwork, offer, review, pending submission or queue.
  // The remaining inserts only run if this unique founder-created review record actually exists.
  const tests = group.candidates.map(() => `EXISTS (SELECT 1 FROM artworks w JOIN artwork_delivery_offers o ON o.artwork_id=w.id
    WHERE w.id=? AND w.artist_id=? AND w.price_eur=? AND w.updated_at=? AND w.availability='available' AND w.archived=0 AND COALESCE(w.price_on_request,0)=0
      AND o.artist_id=w.artist_id AND o.withdrawn_at IS NULL AND o.version=? AND o.approved_at=? AND o.delivery_cents=?
      AND (SELECT id FROM delivery_offer_reviews WHERE artwork_id=w.id ORDER BY reviewed_at DESC,rowid DESC LIMIT 1)=?)`).join(' AND ');
  const args = group.candidates.flatMap(c => [c.artwork_id,id,c.new_price,c.work_updated_at,c.offer_version,c.saved_at,c.delivery_cents,c.review_id]);
  const note = 'Founder reconciliation: artist-confirmed included-delivery price only; no other draft content published.';
  const result = await env.DB.batch([
    st(`INSERT INTO submissions (id, artist_id, created_at, tier, status, note, founder_message, decided_at, snapshot, changes, base_version)
      SELECT ?,?,?,?,'approved',?,?,?,?,?,? WHERE
      EXISTS (SELECT 1 FROM artists WHERE id=? AND account_status='active') AND
      (SELECT MAX(version) FROM versions WHERE artist_id=?)=? AND
      (SELECT MAX(version) FROM publish_queue WHERE artist_id=? AND status='published' AND kind<>'remove')=? AND
      NOT EXISTS (SELECT 1 FROM submissions WHERE artist_id=? AND status='pending') AND
      NOT EXISTS (SELECT 1 FROM publish_queue WHERE artist_id=? AND status IN ('awaiting_founder','ready','exporting')) AND ${tests}`,
      sid,id,at,tierOf(changes),note,note,at,JSON.stringify(snapshot),JSON.stringify(changes),lv.version,id,id,lv.version,id,lv.version,id,id,...args),
    st('INSERT INTO versions (artist_id,version,snapshot,source,created_at,ai_decisions) SELECT ?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM submissions WHERE id=?)',
      id,version,JSON.stringify(snapshot),sid,at,lv.ai_decisions||null,sid),
    st("INSERT INTO publish_queue (id,artist_id,version,kind,status,detail,created_at,updated_at) SELECT ?,?,?,'reviewed','awaiting_founder',?,?,? WHERE EXISTS (SELECT 1 FROM submissions WHERE id=?)",
      qid,id,version,note,at,at,sid),
    st("INSERT INTO audit (at,actor,role,action,artist_id,detail) SELECT ?,?,'founder','delivery_price_reconciliation',?,? WHERE EXISTS (SELECT 1 FROM submissions WHERE id=?)",
      at,founder,id,JSON.stringify({ version, queue: qid, submission: sid, prices: group.candidates.map(c=>({id:c.artwork_id,old:c.old_price,new:c.new_price,offer:c.offer_version,review:c.review_id})) }),sid)
  ]);
  if (result[0].meta.changes !== 1) throw new Bad('The artwork or publication state changed. Refresh basket readiness.', 409);
  return { queue: qid, version, count: group.candidates.length };
}

