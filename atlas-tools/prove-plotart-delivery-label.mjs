import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
const js = readFileSync(process.argv[2] || new URL('../plotart/assets/pa-basket.js', import.meta.url), 'utf8');
function element() {
  return {children:[], textContent:'', className:'', classList:{add(){},remove(){}}, appendChild(e){this.children.push(e);}, insertBefore(e,before){const i=this.children.indexOf(before); if(i<0){this.children.push(e);}else{this.children.splice(i,0,e);}}, querySelector(s){return this.children.find(x=>'.'+x.className===s)||null;}, addEventListener(){}};
}
async function run(response, priceAvailable=true, reject=false) {
  const box=element(), price=element(), cta=element(), list=element(), a=element(), note=element();
  box.hidden=true; a.parentNode={removeChild(){}};
  list.parentNode={removeChild(){}};
  box.parentNode=cta; cta.firstChild=box;
  box.getAttribute=n=>n==='data-pa-basket-origin'?'https://checkout.example': 'art01';
  box.querySelector=s=>s==='a'?a:s==='.pa-aw-assure'?list:s==='.pa-aw-cta-note'?note:null;
  const fetch=()=>reject?Promise.reject(new Error('offline')):Promise.resolve({ok:true,json:()=>Promise.resolve(response)});
  const document={querySelector:s=>s.startsWith('.pa-basket')?box:s==='.pa-aw-price.is-available'&&priceAvailable?price:null,createElement:()=>element()};
  runInNewContext(js,{document,window:{fetch},fetch,Number,console});
  await new Promise(resolve=>setImmediate(resolve));
  return {box,price};
}
const eligible={id:'art01',ok:true,delivery_cents:5000,delivery:{islands:false},total_cents:90000};
let r=await run({open:true,items:[eligible]});
assert.equal(r.price.children[0].textContent,'Ireland delivery included');
assert.match(r.price.children[1].textContent,/mainland Republic of Ireland.*Offshore islands by enquiry/);
assert.equal(r.price.children[2].textContent,'International delivery by enquiry');
assert.equal(r.price.children[2].href,'../../buy-irish-art-from-abroad.html#how-to-enquire');
r=await run({open:true,items:[{...eligible,delivery_cents:0,delivery:{islands:true}}]});
assert.match(r.price.children[1].textContent,/including offshore islands/);
for (const response of [{open:false,items:[eligible]},{open:true,items:[{id:'art01',ok:false,delivery_arranged:true}]},{open:true,items:[{...eligible,delivery_cents:-1}]},{open:true,items:[{...eligible,delivery_cents:undefined}]},{open:true,items:[]}]) {
  const label=(await run(response)).price.children;
  assert.equal(label.length,1);
  assert.equal(label[0].textContent,'International delivery by enquiry');
}
assert.equal((await run({open:true,items:[eligible]},false)).price.children.length,0);
assert.equal((await run(null,true,true)).price.children[0].textContent,'International delivery by enquiry');
console.log('PASS: confirmed included delivery, islands, enquiry-only, paused, missing/invalid allowance, non-available page and network failure');
