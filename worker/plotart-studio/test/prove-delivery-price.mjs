import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { deliveryPriceCandidate, onlyPriceChanges, deliveryPriceGroups, prepareDeliveryPrices } from '../src/delivery-price.js';

const db = new DatabaseSync(':memory:');
db.exec(`
CREATE TABLE artists(id TEXT PRIMARY KEY,email TEXT,display_name TEXT,account_status TEXT);
CREATE TABLE artworks(id TEXT PRIMARY KEY,artist_id TEXT,price_eur INTEGER,price_on_request INTEGER,availability TEXT,archived INTEGER,updated_at TEXT);
CREATE TABLE artwork_delivery_offers(artwork_id TEXT,artist_id TEXT,withdrawn_at TEXT,version INTEGER,approved_at TEXT,delivery_cents INTEGER);
CREATE TABLE delivery_offer_reviews(id TEXT,artwork_id TEXT,reviewed_at TEXT);
CREATE TABLE submissions(id TEXT PRIMARY KEY,artist_id TEXT,created_at TEXT,tier TEXT,status TEXT,note TEXT,founder_message TEXT,decided_at TEXT,snapshot TEXT,changes TEXT,base_version INTEGER);
CREATE TABLE versions(artist_id TEXT,version INTEGER,snapshot TEXT,source TEXT,created_at TEXT,ai_decisions TEXT,PRIMARY KEY(artist_id,version));
CREATE TABLE publish_queue(id TEXT PRIMARY KEY,artist_id TEXT,version INTEGER,kind TEXT,status TEXT,detail TEXT,created_at TEXT,updated_at TEXT);
CREATE TABLE audit(at TEXT,actor TEXT,role TEXT,action TEXT,artist_id TEXT,detail TEXT);
INSERT INTO artists VALUES('a1','artist@example.test','Example artist','active');
INSERT INTO artworks VALUES('w1','a1',975,0,'available',0,'2026-12-18T10:00:00Z'),('w2','a1',1325,0,'available',0,'2026-12-18T10:00:00Z');
INSERT INTO artwork_delivery_offers VALUES('w1','a1',NULL,2,'2026-12-18T11:00:00Z',7500),('w2','a1',NULL,1,'2026-12-18T11:00:00Z',7500);
INSERT INTO delivery_offer_reviews VALUES('r1','w1','2026-12-18T11:00:01Z'),('r2','w2','2026-12-18T11:00:01Z');
INSERT INTO publish_queue VALUES('q0','a1',1,'reviewed','published',NULL,'','');
`);
const snapshot = { artist:{ bio:'published bio' }, works:[{id:'w1',title:'One',price_eur:900,availability:'available',description:'published description'}, {id:'w2',title:'Two',price_eur:1250,availability:'available'}, {id:'w3',title:'Other',price_eur:600,availability:'available'}] };
db.prepare('INSERT INTO versions VALUES(?,?,?,?,?,?)').run('a1',1,JSON.stringify(snapshot),'s0','','{}');
const offer = (id, version, review) => ({artist_id:'a1',artwork_id:id,review:{approved:true,id:review},delivery_cents:7500,version,sha256:'sha'+id,problems:[],saved_by:'artist:artist@example.test',saved_at:'2026-12-18T11:00:00Z'});
const offers = [offer('w1',2,'r1'),offer('w2',1,'r2')];
const all = async (env,sql,...args)=>db.prepare(sql).all(...args);
const one = async (env,sql,...args)=>db.prepare(sql).get(...args);
const latestVersion = async (env,id)=>{const v=await one(env,'SELECT * FROM versions WHERE artist_id=? ORDER BY version DESC LIMIT 1',id);return v&&{...v,snap:JSON.parse(v.snapshot)}};
const liveVersion = async (env,id)=>(await one(env,"SELECT MAX(version) AS version FROM publish_queue WHERE artist_id=? AND status='published'",id)).version;
let sequence=0;
const deps={all,one,latestVersion,liveVersion,isTest:()=>false,adminOffers:async()=>({offers}),Bad:Error,changesOf:()=>[{tier:'light'}],tierOf:()=> 'light',now:()=> '2026-12-18T12:00:00Z',rid:p=>p+(++sequence)};
let beforeBatch = null;
const env={DB:{prepare:sql=>({bind:(...args)=>({sql,args})}),batch:async statements=>{
  if(beforeBatch) { beforeBatch(); beforeBatch=null; }
  db.exec('BEGIN');try { const out=statements.map(({sql,args})=>({meta:db.prepare(sql).run(...args)})); db.exec('COMMIT');return out; }
  catch(e){db.exec('ROLLBACK');throw e;}
}}};
const work=await one(env,'SELECT * FROM artworks WHERE id=?','w1');
assert.ok(deliveryPriceCandidate(work,snapshot.works[0],offers[0],'artist@example.test'));
for(const [w,p,o] of [
  [{...work,price_eur:976},snapshot.works[0],offers[0]],
  [{...work,updated_at:'2026-12-18T11:01:00Z'},snapshot.works[0],offers[0]],
  [work,snapshot.works[0],{...offers[0],review:{approved:false}}],
  [work,snapshot.works[0],{...offers[0],saved_by:'founder:admin@example.test'}],
  [{...work,availability:'sold'},snapshot.works[0],offers[0]],
  [work,{...snapshot.works[0],price_on_request:true},offers[0]],
]) assert.equal(deliveryPriceCandidate(w,p,o,'artist@example.test'),null);
const [group]=await deliveryPriceGroups(env,offers,deps);
assert.equal(group.candidates.length,2);
assert.deepEqual(onlyPriceChanges(snapshot,group.candidates),{...snapshot,works:[{...snapshot.works[0],price_eur:975},{...snapshot.works[1],price_eur:1325},snapshot.works[2]]});
await assert.rejects(prepareDeliveryPrices(env,'founder@example.test',{...group,confirm:false},deps));
await assert.rejects(prepareDeliveryPrices(env,'founder@example.test',{...group,confirm:true,candidates:[{...group.candidates[0],new_price:999},group.candidates[1]]},deps));
beforeBatch=()=>db.exec("UPDATE artworks SET price_eur=976 WHERE id='w1'");
await assert.rejects(prepareDeliveryPrices(env,'founder@example.test',{...group,confirm:true},deps),/changed/);
assert.equal((await one(env,'SELECT COUNT(*) AS n FROM submissions')).n,0);
db.exec("UPDATE artworks SET price_eur=975 WHERE id='w1'");
const result=await prepareDeliveryPrices(env,'founder@example.test',{...group,confirm:true},deps);
assert.equal(result.count,2);
assert.equal(result.version,2);
assert.equal((await one(env,'SELECT status FROM publish_queue WHERE id=?',result.queue)).status,'awaiting_founder');
assert.equal((await one(env,'SELECT role FROM audit')).role,'founder');
assert.equal((await one(env,'SELECT MAX(version) AS v FROM publish_queue WHERE status=\'published\'')).v,1);
assert.deepEqual((await latestVersion(env,'a1')).snap,onlyPriceChanges(snapshot,group.candidates));
await assert.rejects(prepareDeliveryPrices(env,'founder@example.test',{...group,confirm:true},deps));
console.log('PASS delivery price eligibility, exact snapshot, stale-price rejection, atomic queue and repeat prevention');
