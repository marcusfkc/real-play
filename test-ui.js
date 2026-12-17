const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');const html=fs.readFileSync('public/syndicate.html','utf8'),js=fs.readFileSync('public/syndicate.js','utf8'),css=fs.readFileSync('public/syndicate.css','utf8');const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);assert.equal(new Set(ids).size,ids.length,'duplicate IDs');const dynamic=new Set(['yes','no','share']);for(const m of js.matchAll(/\$\('([^']+)'\)/g))assert(ids.includes(m[1])||dynamic.has(m[1]),'missing DOM id '+m[1]);const meta=JSON.parse(js.match(/const cardArt=(\{[^\n]+\});/)[1]);const cards=require('./syndicate').cards;assert.equal(Object.keys(meta).length,36);for(const [id] of cards){assert(meta[id],'missing art '+id);assert(css.includes('.art-'+meta[id][0]));}assert.equal(new Set(Object.values(meta).map(x=>x[3])).size,36);console.log('PASS UI: 36 card faces, category styles and static DOM IDs');
// P6: unchanged state polls must not recreate portrait nodes or interrupt the mission selector.
// Run the production markup helper with instrumented DOM writes; changed markup still updates.
const paint=js.match(/const stableMarkup=new WeakMap\(\);function setStableMarkup\(el,markup\)\{[^\n]+\}/)[0];
const context=vm.createContext({});vm.runInContext(paint,context);
const stableSet=vm.runInContext('setStableMarkup',context);
let writes=0;const element={set innerHTML(v){writes++;this.markup=v;}};
assert.equal(stableSet(element,'<img src="/portraits/role-0.webp">'),true);
for(let i=0;i<100;i++)assert.equal(stableSet(element,'<img src="/portraits/role-0.webp">'),false);
assert.equal(writes,1);assert.equal(stableSet(element,'<img src="/portraits/role-1.webp">'),true);assert.equal(writes,2);
assert.equal(stableSet(element,''),true);assert.equal(writes,3);
for(const id of ['seats','players','mission'])assert(js.includes("setStableMarkup($('"+id+"'),"),'stable render integration: '+id);
console.log('PASS P6: 100 unchanged state markup updates preserve nodes; changed state still renders');

// P6: an unchanged authorized audio gain must not enqueue another automation event.
// Revocation, volume changes and reauthorization still schedule the original transition.
const gainCode=js.match(/function setVoiceGainTarget\(node,vol,at\)\{[^\n]+\}/)[0];
vm.runInContext(gainCode,context);
const gainTarget=vm.runInContext('setVoiceGainTarget',context),calls=[];
const audio={gain:{gain:{setTargetAtTime:(...args)=>calls.push(args)}}};
assert.equal(gainTarget(audio,1,0),true);
for(let i=1;i<=100;i++)assert.equal(gainTarget(audio,1,i/10),false);
assert.equal(gainTarget(audio,0,11),true);
assert.equal(gainTarget(audio,0,12),false);
assert.equal(gainTarget(audio,.35,13),true);
assert.equal(gainTarget(audio,1,14),true);
assert.deepEqual(calls,[[1,0,.12],[0,11,.12],[.35,13,.12],[1,14,.12]]);
assert.equal(gainTarget({gain:audio.gain},1,15),true,'new peer must initialize its gain');
assert(js.includes('voiceLeaseUntil=requestStart+12000;'),'voice lease duration unchanged');
console.log('PASS P6: redundant voice gain events skipped, mute and reauthorization transitions retained');

// The client only supplies a bounded, round-scoped hint; stopping voice clears seen IDs.
const hintCode=js.match(/function signalStateHint\(v,processed\)\{[^\n]+\}/)[0];vm.runInContext(hintCode,context);
const hint=vm.runInContext('signalStateHint',context),processed=new Set(Array.from({length:100},(_,i)=>'id'+i));
assert.equal(hint({phase:'choose',gameNo:1,round:1},processed),null);
assert.equal(hint({phase:'talk',gameNo:1,round:1},new Set()),null);
const h=hint({phase:'talk',gameNo:2,round:3},processed);assert.equal(h.gameNo,2);assert.equal(h.round,3);assert.equal(h.ids.length,80);assert.equal(h.ids[0],'id20');assert.equal(h.ids[79],'id99');
assert(js.includes('seen.clear()'));console.log('PASS P6: state signal hints bounded to 80 known IDs and scoped to talk');
