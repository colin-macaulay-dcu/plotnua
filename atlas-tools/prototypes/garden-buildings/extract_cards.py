import importlib.util, json, os, time, sys
ROOT='/home/claude/plotnua'
spec=importlib.util.spec_from_file_location('ecm', ROOT+'/atlas-tools/prove-east-coast-regional-match.py'); ecm=importlib.util.module_from_spec(spec); spec.loader.exec_module(ecm)
from playwright.sync_api import sync_playwright
ecm.ROOT='/home/claude/mk/site'; httpd,url=ecm.serve()
JS=r"""async () => {
  await window.__mk.ready();
  const rows = window.__mk.rows(); const out = []; const poolN = window.__mk.pool().length;
  for (const e0 of rows) { const p = e0.product;
    let c; try { c = window.__mk.card(e0); } catch (e) { out.push({ id: p.id, err: String(e) }); continue; }
    const li = c.li; const pv = window.__mk.pv(p); const sc = window.__mk.scope(p) || {};
    const fig = li.querySelector('.pn-sl-media'); const img = fig && fig.querySelector('img');
    const kind = li.getAttribute('data-image') === 'ai-illustration' ? 'ai' : img ? ((fig.querySelector('.pn-sl-kind')||{}).textContent === 'Visualisation' ? 'visualisation' : 'photo') : (li.querySelector('.pn-sl-placeholder') ? 'pending' : 'none');
    const credit = fig && (fig.querySelector('.pn-sl-credit') || {}).textContent || null;
    const creditLink = fig && fig.querySelector('.pn-sl-credit a') ? fig.querySelector('.pn-sl-credit a').href : null;
    const cap = (li.querySelector('.pn-sl-aicap') || {}).textContent || null;
    const lines = [...li.querySelectorAll('.pn-sl-body > *')].filter(n => !n.matches('.pn-sl-acts, .pn-sl-actions, button, .match-card-save, .pn-sl-sizes, .pn-sl-3d, .pn-sl-detail, .pn-sl-foot'))
      .map(n => ({ cls: n.className, text: n.innerText.trim(), parts: [...n.children].map(c => c.textContent.trim()).filter(Boolean) })).filter(x => x.text);
    out.push({ id: p.id, name: p.name, org: p.organisation, type: p.productType || '', url: p.productUrl || '', publishable: window.__mk.publishable(p),
      price: { known: pv.known, kind: pv.kind, display: pv.display, amount: pv.amount, ceiling: pv.ceiling, currency: pv.currency, sup: c.sup, vat: window.__mk.vat(p), from: window.__mk.from(p) },
      scope: { kind: sc.kind || null, tag: sc.tag || null },
      st: c.ev.st, style: window.__mk.style(p) || null,
      image: img ? { src: img.getAttribute('src'), alt: img.getAttribute('alt'), kind, credit, creditLink, caption: cap } : (kind === 'pending' ? { kind, src: null, pendingUrl: window.__mk.pending()[p.id] || null } : null),
      lines });
  }
  return { poolN, rowsN: rows.length, out }; }"""
with sync_playwright() as pw:
  b=pw.chromium.launch(); st={}; pg=ecm.page(b,url,st,False)
  _c=open('/home/claude/rmatch/checklist.py').read(); exec(_c[_c.index('def journey'):_c.index('def saved_blob')], globals())
  journey(pg, st, 'unset', 'Not sure / Show me both')
  r=pg.evaluate(JS); print('pool',r['poolN'],'rows',r['rowsN']); data=r['out']
  pg.close()
json.dump(data,open('/home/claude/mk/products.json','w'),ensure_ascii=False,indent=1)
import collections
print(len(data), sum(1 for d in data if 'err' in d), collections.Counter((d.get('image') or {}).get('kind') for d in data), collections.Counter(d.get('style') for d in data))
print(collections.Counter(d.get('st') for d in data)); print([l['text'] for l in [d for d in data if d.get('org')=='Shed.ie'][0]['lines']])
