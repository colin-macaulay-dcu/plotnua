// Optional artist-led framing: no public field unless the artist explicitly selects one.
import assert from 'node:assert/strict';
import * as L from '../src/lib.js';
import { artworkBody } from '../src/render.js';

const artist = { id: 'a1', slug: 'framing-proof', display_name: 'Framing Proof', founding: false };
const work = { id: 'w123', slug: 'example', title: 'Example', medium: 'Oil on canvas', h_cm: 40, w_cm: 50, ord: 1, price_eur: 500, availability: 'available', ai_involvement: 'none' };
const image = { id: 'i1', artwork_id: work.id, role: 'main', width: 2000, height: 2000, format: 'jpeg', alt: 'Example', photographer: 'artist' };
const base = L.snapshot(artist, [work], [image]);
const make = value => L.snapshot(artist, [{ ...work, framing_option: value }], [image]);
const exported = snap => L.exportGallery(snap, { version: 1, artistId: 'a1' });
const notice = 'Framing available — enquire for options';
const html = snap => artworkBody(snap, snap.works[0]);
assert.deepEqual(make(null), base);
assert.deepEqual(exported(make(null)), exported(base));
assert.equal(L.changes(base, make(null)).length, 0);
assert(!html(base).includes(notice));
for (const mode of L.FRAMING_OPTIONS) {
  const selected = make(mode);
  assert.equal(selected.works[0].framing_option, mode);
  assert.equal(exported(selected).works[0].framing_option, mode);
  assert.equal(L.changes(base, selected).filter(c => c.tier === 'light').length, 1);
  assert.equal(L.changes(selected, base).filter(c => c.tier === 'light').length, 1);
  assert.equal(L.applyInstant(base, selected).works[0].framing_option, undefined);
  assert.equal(L.applyInstant(selected, base).works[0].framing_option, mode);
  assert.equal(html(selected).includes(notice), ['optional', 'bespoke'].includes(mode));
  assert.equal(html(selected).includes('Already framed'), mode === 'framed');
  assert.equal(html(selected).includes('Supplied unframed'), mode === 'unframed');
  assert(html(selected).includes('data-pa-track="artwork_enquiry"'));
  for (const status of ['sold','not_for_sale']) {
    const unavailable = L.snapshot(artist, [{ ...work, availability: status, framing_option: mode }], [image]);
    assert(!html(unavailable).includes(notice));
  }
}
console.log('Framing proof: defaults, opt-in and withdrawal, publication tier, export, preview and enquiry pass.');
