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
