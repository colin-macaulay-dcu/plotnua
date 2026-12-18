import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
const script=readFileSync(process.argv[2] || new URL('../plotart/assets/plotart.js',import.meta.url),'utf8');
const marker='// Live delivery labels on artwork cards.';
const source=script.slice(script.indexOf(marker));
assert.ok(source.startsWith(marker));
const base='https://plotart.ie';
function mockCard(slug, works, kind){
  const badges=[];
  const price={textContent:'€'+(works.find(w=>w.slug===slug)?.price_eur||900).toLocaleString('en-IE'),parentNode:{querySelector:()=>badges[0]||null},insertAdjacentElement:(where,el)=>{assert.equal(where,'afterend');badges.push(el);}};
  const linkSelector=kind==='featured'||kind==='opening'?'.pa-fa-work a':kind==='collection'?'a.pa-coll-art':'a.pa-ag-tile';
  const priceSelector=kind==='featured'||kind==='opening'?'.pa-fa-price':kind==='collection'?'.pa-coll-price':'.pa-ag-status';
  return {badges,querySelector:s=>s.includes(linkSelector)?{href:base+'/artists/pigsy/'+slug+'.html'}:s.includes(priceSelector)?price:null};
}
async function run(works,response,slugs=works.map(w=>w.slug),kind='artist'){
  const cards=slugs.map(slug=>mockCard(slug,works,kind)), calls=[];
  const fetch=async (url,options)=>{
    calls.push(url);assert.equal(options.credentials,'omit');
    return {ok:true,json:async()=>url.endsWith('gallery.json')?{works}:response};
  };
  const doc={readyState:'complete',querySelectorAll:s=>s.includes(kind==='featured'?'.pa-fa-item':kind==='opening'?'.pa-op-item':kind==='collection'?'.pa-coll-work':'.pa-ag-work.is-available')?cards:[],createElement:()=>({setAttribute(k,v){this[k]=v;}})};
  runInNewContext(source,{window:{fetch},fetch,document:doc,location:{href:base+'/artists/pigsy/',origin:base},URL,Map,Set,Array,Number,clearTimeout,setTimeout});
  await new Promise(r=>setTimeout(r,150));
  return {cards,calls};
}
const eligible={id:'w1',slug:'one',availability:'available',price_eur:900};
const second={id:'w2',slug:'two',availability:'available',price_eur:1250};
const item={id:'w1',ok:true,delivery_cents:5000,total_cents:90000,delivery:{islands:false}};
let out=await run([eligible,second],{open:true,items:[item,{id:'w2',ok:false}]});
assert.equal(out.cards[0].badges[0].textContent,'Ireland delivery included');
assert.match(out.cards[0].badges[0].title,/mainland Republic/);
assert.equal(out.cards[1].badges.length,0);
assert.equal(out.calls.filter(u=>u.endsWith('gallery.json')).length,1);
assert.equal(out.calls.filter(u=>u.includes('/api/basket/items')).length,1);
out=await run([eligible],{open:true,items:[{...item,delivery_cents:0,delivery:{islands:true}}]});
assert.match(out.cards[0].badges[0].title,/including offshore islands/);
for (const response of [{open:false,items:[item]},{open:true,items:[{...item,total_cents:90001}]},{open:true,items:[{...item,delivery_cents:-1}]},{open:true,items:[{...item,delivery_cents:undefined}]},{open:true,items:[{...item,ok:false}]},{open:true,items:[]}]) {
  out=await run([eligible],response);assert.equal(out.cards[0].badges.length,0);
}
out=await run([{...eligible,availability:'sold'}],{open:true,items:[item]});assert.equal(out.cards[0].badges.length,0);
out=await run([{...eligible,price_on_request:true}],{open:true,items:[item]});assert.equal(out.cards[0].badges.length,0);
const many=Array.from({length:12},(_,i)=>({...eligible,id:'w'+i,slug:'work-'+i}));
out=await run(many,{open:true,items:[]});assert.equal(out.calls.filter(u=>u.includes('/api/basket/items')).length,2);
assert.ok(out.calls.filter(u=>u.includes('/api/basket/items')).every(u=>new URL(u).searchParams.get('ids').split(',').length<=10));
for (const kind of ['featured','opening','collection']) {
  out=await run([eligible,second],{open:true,items:[item,{id:'w2',ok:false}]},undefined,kind);
  assert.equal(out.cards[0].badges[0].textContent,'Ireland delivery included');
  assert.equal(out.cards[1].badges.length,0);
}
console.log('PASS: featured, opening, collection, eligible card, checkout closed, price mismatch, unavailable, price on request, invalid allowance, scope, cached gallery and batch limit');
