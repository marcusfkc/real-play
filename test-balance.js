const assert=require('node:assert/strict'),{processAction:a,rooms,advance,roles}=require('./syndicate');const out=Object.fromEntries(['cooperate','betray','reciprocal','mixed'].map(k=>[k,{games:0,appearance:Array(10).fill(0),wins:Array(10).fill(0),skill:Array(10).fill(0),score:Array(10).fill(0)}]));
for(let n=0;n<360;n++){const size=2+n%9,mode=['quick','standard','full'][Math.floor(n/9)%3],style=Object.keys(out)[Math.floor(n/27)%4],m=out[style];const f=a('create',{size,mode}),ps=[f];for(let i=1;i<size;i++)ps.push(a('join',{code:f.state.code}));const ss=ps.map(p=>({code:f.state.code,token:p.token})),r=rooms.get(f.state.code);a('start',ss[0]);while(r.phase!=='finished'){r.deadline=0;advance(r);if(r.phase!=='choose')continue;for(let i=0;i<size;i++){const p=r.players[i],v=a('state',ss[i]).state,last=p.history.at(-1);const action=style==='cooperate'?'C':style==='betray'?'D':style==='reciprocal'?(last?.otherAction||'C'):((i+r.round)%3===0?'D':'C');const preferred=action==='C'?['shield','truce','bond','solidarity','reserve','invest']:['ambush','double','leverage','tax','reserve','invest'];const card=preferred.find(c=>v.hand.includes(c))||v.hand[0]||null;const skill=!p.used&&p.power>0&&(r.round===1+(i%3)||r.round===v.rounds);a('choose',{...ss[i],action,card,skill,finale:r.round===v.rounds?(action==='C'?'loyal':'gamble'):'classic'});}if(r.phase==='result')continue;}const top=Math.max(...r.players.map(p=>p.final));for(const p of r.players){m.appearance[p.role]++;m.score[p.role]+=p.final;if(p.final===top)m.wins[p.role]++;if(p.used)m.skill[p.role]++;assert(Number.isFinite(p.final));}m.games++;rooms.delete(r.code);}
console.log('PASS 360 strategy-cohort games; '+JSON.stringify(out));
const {botNegotiate}=require('./syndicate');
const aiAudit={};
for(const size of [2,4,6,10]){
 const stats=Array.from({length:10},()=>({appearances:0,wins:0,actions:0,cooperate:0,contracts:0,fulfilled:0,claims:0,bluffs:0,challenges:0,exposed:0}));
 for(let n=0;n<200;n++){
  const f=a('create',{size,mode:'standard'});for(let i=1;i<size;i++)a('join',{code:f.state.code});
  const r=rooms.get(f.state.code);a('start',{code:f.state.code,token:f.token});
  for(const p of r.players){p.bot=true;stats[p.role].appearances++;}
  let guard=0;
  while(r.phase!=='finished'){
   assert(++guard<40,'AI game stalled');
   if(r.phase==='talk'){
    for(let pass=0;pass<3;pass++)for(const p of r.players)botNegotiate(r,p);
    for(const c of Object.values(r.claims)){const t=stats[r.players.find(p=>p.id===c.id).role];t.claims++;if(!c.truth)t.bluffs++;if(c.status!=='pending')t.challenges++;if(c.status==='false')t.exposed++;}
   }
   r.deadline=0;advance(r);
  }
  const top=Math.max(...r.players.map(p=>p.final)),winners=r.players.filter(p=>p.final===top).length;
  for(const p of r.players){const t=stats[p.role];assert(Number.isFinite(p.final));if(p.final===top)t.wins+=1/winners;for(const h of p.history){t.actions++;if(h.action==='C')t.cooperate++;}for(const h of r.history){for(const d of h.deals.filter(d=>d.kind==='contract'&&[d.from,d.to].includes(p.id))){t.contracts++;if(h.rows.find(x=>x.id===p.id)?.action==='C')t.fulfilled++;}}}
  rooms.delete(r.code);
 }
 aiAudit[size]=stats;
}
console.log('P3 AI AUDIT 800 games '+JSON.stringify(aiAudit));

const isolated={};
for(const variant of ['noSkills','baseline']){
const aiAudit={};
for(const size of [4,10]){
 const stats=Array.from({length:10},()=>({appearances:0,wins:0,actions:0,cooperate:0,contracts:0,fulfilled:0,claims:0,bluffs:0,challenges:0,exposed:0}));
 for(let n=0;n<200;n++){
  const f=a('create',{size,mode:'standard'});for(let i=1;i<size;i++)a('join',{code:f.state.code});
  const r=rooms.get(f.state.code);a('start',{code:f.state.code,token:f.token});
  for(const p of r.players){p.bot=true;stats[p.role].appearances++;if(variant==='noSkills')p.used=true;}
  let guard=0;
  while(r.phase!=='finished'){
   assert(++guard<40,'AI game stalled');
   if(variant==='noSkills')for(const p of r.players)p.used=true;
   if(r.phase==='talk'){
    for(let pass=0;pass<3;pass++)for(const p of r.players)botNegotiate(r,p);
    for(const c of Object.values(r.claims)){const t=stats[r.players.find(p=>p.id===c.id).role];t.claims++;if(!c.truth)t.bluffs++;if(c.status!=='pending')t.challenges++;if(c.status==='false')t.exposed++;}
   }
   r.deadline=0;advance(r);
  }
  const top=Math.max(...r.players.map(p=>p.final)),winners=r.players.filter(p=>p.final===top).length;
  for(const p of r.players){const t=stats[p.role];assert(Number.isFinite(p.final));if(p.final===top)t.wins+=1/winners;for(const h of p.history){t.actions++;if(h.action==='C')t.cooperate++;}for(const h of r.history){for(const d of h.deals.filter(d=>d.kind==='contract'&&[d.from,d.to].includes(p.id))){t.contracts++;if(h.rows.find(x=>x.id===p.id)?.action==='C')t.fulfilled++;}}}
  rooms.delete(r.code);
 }
 aiAudit[size]=stats;
}
isolated[variant]=aiAudit;
}
console.log('P3 ISOLATION AUDIT '+JSON.stringify(isolated));

const seededAudit={};
const originalRandom=Math.random, crypto=require('node:crypto'), originalRandomInt=crypto.randomInt;
try {
for(const size of [4,10]){
 const stats=Array.from({length:10},()=>({appearances:0,wins:0,actions:0,cooperate:0,contracts:0,fulfilled:0,claims:0,bluffs:0,challenges:0,exposed:0}));
 for(let n=0;n<1000;n++){
 let seed=(123456789+size*100000+n)>>>0;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};crypto.randomInt=max=>Math.floor(Math.random()*max);
  const f=a('create',{size,mode:'standard'});for(let i=1;i<size;i++)a('join',{code:f.state.code});
  const r=rooms.get(f.state.code);a('start',{code:f.state.code,token:f.token});
  for(const p of r.players){p.bot=true;stats[p.role].appearances++;}
  let guard=0;
  while(r.phase!=='finished'){
   assert(++guard<40,'AI game stalled');
   if(r.phase==='talk'){
    for(let pass=0;pass<3;pass++)for(const p of r.players)botNegotiate(r,p);
    for(const c of Object.values(r.claims)){const t=stats[r.players.find(p=>p.id===c.id).role];t.claims++;if(!c.truth)t.bluffs++;if(c.status!=='pending')t.challenges++;if(c.status==='false')t.exposed++;}
   }
   r.deadline=0;advance(r);
  }
  const top=Math.max(...r.players.map(p=>p.final)),winners=r.players.filter(p=>p.final===top).length;
  for(const p of r.players){const t=stats[p.role];assert(Number.isFinite(p.final));if(p.final===top)t.wins+=1/winners;for(const h of p.history){t.actions++;if(h.action==='C')t.cooperate++;}for(const h of r.history){for(const d of h.deals.filter(d=>d.kind==='contract'&&[d.from,d.to].includes(p.id))){t.contracts++;if(h.rows.find(x=>x.id===p.id)?.action==='C')t.fulfilled++;}}}
  rooms.delete(r.code);
 }
 seededAudit[size]=stats;
}
} finally {Math.random=originalRandom;crypto.randomInt=originalRandomInt;}
console.log('P3 SEEDED AUDIT 2000 games '+JSON.stringify(seededAudit));
const sweep={};
for(const [variant,tuning] of Object.entries({A:{diplomat:5,defensive:0,prepare:-10,strike:-8},B:{diplomat:0,defensive:0,prepare:0,strike:0},C:{diplomat:0,defensive:0,prepare:8,strike:12},D:{diplomat:-4,defensive:-10,prepare:5,strike:0},E:{diplomat:-4,defensive:-10,prepare:8,strike:12}})){
const seededAudit={};
const originalRandom=Math.random, crypto=require('node:crypto'), originalRandomInt=crypto.randomInt;
try {
for(const size of [4,10]){
 const stats=Array.from({length:10},()=>({appearances:0,wins:0,actions:0,cooperate:0,contracts:0,fulfilled:0,claims:0,bluffs:0,challenges:0,exposed:0}));
 for(let n=0;n<500;n++){
 let seed=(123456789+size*100000+n)>>>0;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};crypto.randomInt=max=>Math.floor(Math.random()*max);
  const f=a('create',{size,mode:'standard'});for(let i=1;i<size;i++)a('join',{code:f.state.code});
  const r=rooms.get(f.state.code);r.testBotTuning=tuning;a('start',{code:f.state.code,token:f.token});
  for(const p of r.players){p.bot=true;stats[p.role].appearances++;}
  let guard=0;
  while(r.phase!=='finished'){
   assert(++guard<40,'AI game stalled');
   if(r.phase==='talk'){
    for(let pass=0;pass<3;pass++)for(const p of r.players)botNegotiate(r,p);
    for(const c of Object.values(r.claims)){const t=stats[r.players.find(p=>p.id===c.id).role];t.claims++;if(!c.truth)t.bluffs++;if(c.status!=='pending')t.challenges++;if(c.status==='false')t.exposed++;}
   }
   r.deadline=0;advance(r);
  }
  const top=Math.max(...r.players.map(p=>p.final)),winners=r.players.filter(p=>p.final===top).length;
  for(const p of r.players){const t=stats[p.role];assert(Number.isFinite(p.final));if(p.final===top)t.wins+=1/winners;for(const h of p.history){t.actions++;if(h.action==='C')t.cooperate++;}for(const h of r.history){for(const d of h.deals.filter(d=>d.kind==='contract'&&[d.from,d.to].includes(p.id))){t.contracts++;if(h.rows.find(x=>x.id===p.id)?.action==='C')t.fulfilled++;}}}
  rooms.delete(r.code);
 }
 seededAudit[size]=stats;
}
} finally {Math.random=originalRandom;crypto.randomInt=originalRandomInt;}
sweep[variant]=seededAudit;
}
console.log('P3 PARAMETER SWEEP 5000 games '+JSON.stringify(sweep));
const holdout={};
for(const [variant,tuning] of Object.entries({C:{diplomat:0,defensive:0,prepare:8,strike:12},D:{diplomat:-4,defensive:-10,prepare:5,strike:0}})){
const seededAudit={};
const originalRandom=Math.random, crypto=require('node:crypto'), originalRandomInt=crypto.randomInt;
try {
for(const size of [4,10]){
 const stats=Array.from({length:10},()=>({appearances:0,wins:0,actions:0,cooperate:0,contracts:0,fulfilled:0,claims:0,bluffs:0,challenges:0,exposed:0}));
 for(let n=0;n<1000;n++){
 let seed=(987654321+size*100000+n)>>>0;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};crypto.randomInt=max=>Math.floor(Math.random()*max);
  const f=a('create',{size,mode:'standard'});for(let i=1;i<size;i++)a('join',{code:f.state.code});
  const r=rooms.get(f.state.code);r.testBotTuning=tuning;a('start',{code:f.state.code,token:f.token});
  for(const p of r.players){p.bot=true;stats[p.role].appearances++;}
  let guard=0;
  while(r.phase!=='finished'){
   assert(++guard<40,'AI game stalled');
   if(r.phase==='talk'){
    for(let pass=0;pass<3;pass++)for(const p of r.players)botNegotiate(r,p);
    for(const c of Object.values(r.claims)){const t=stats[r.players.find(p=>p.id===c.id).role];t.claims++;if(!c.truth)t.bluffs++;if(c.status!=='pending')t.challenges++;if(c.status==='false')t.exposed++;}
   }
   r.deadline=0;advance(r);
  }
  const top=Math.max(...r.players.map(p=>p.final)),winners=r.players.filter(p=>p.final===top).length;
  for(const p of r.players){const t=stats[p.role];assert(Number.isFinite(p.final));if(p.final===top)t.wins+=1/winners;for(const h of p.history){t.actions++;if(h.action==='C')t.cooperate++;}for(const h of r.history){for(const d of h.deals.filter(d=>d.kind==='contract'&&[d.from,d.to].includes(p.id))){t.contracts++;if(h.rows.find(x=>x.id===p.id)?.action==='C')t.fulfilled++;}}}
  rooms.delete(r.code);
 }
 seededAudit[size]=stats;
}
} finally {Math.random=originalRandom;crypto.randomInt=originalRandomInt;}
holdout[variant]=seededAudit;
}
console.log('P3 HOLDOUT AUDIT 4000 games '+JSON.stringify(holdout));
for(const [variant,groups] of Object.entries(holdout)){const rates=groups[10].map(t=>100*t.wins/t.appearances);const min=Math.min(...rates),max=Math.max(...rates);console.log('P3 HOLDOUT GATE '+JSON.stringify({variant,min,max,gap:max-min,pass:min>=5&&max<=20&&max-min<=15}));}
const repeatAudit={};
for(const [variant,tuning] of Object.entries({D1:{diplomat:-4,defensive:-10,prepare:5,strike:0},D2:{diplomat:-4,defensive:-10,prepare:5,strike:0}})){
const seededAudit={};
const originalRandom=Math.random, crypto=require('node:crypto'), originalRandomInt=crypto.randomInt;
try {
for(const size of [4,10]){
 const stats=Array.from({length:10},()=>({appearances:0,wins:0,actions:0,cooperate:0,contracts:0,fulfilled:0,claims:0,bluffs:0,challenges:0,exposed:0}));
 for(let n=0;n<1000;n++){
 let seed=(987654321+size*100000+n)>>>0;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};crypto.randomInt=max=>Math.floor(Math.random()*max);
  const f=a('create',{size,mode:'standard'});for(let i=1;i<size;i++)a('join',{code:f.state.code});
  const r=rooms.get(f.state.code);r.testBotTuning=tuning;a('start',{code:f.state.code,token:f.token});
  for(const p of r.players){p.bot=true;stats[p.role].appearances++;}
  let guard=0;
  while(r.phase!=='finished'){
   assert(++guard<40,'AI game stalled');
   if(r.phase==='talk'){
    for(let pass=0;pass<3;pass++)for(const p of r.players)botNegotiate(r,p);
    for(const c of Object.values(r.claims)){const t=stats[r.players.find(p=>p.id===c.id).role];t.claims++;if(!c.truth)t.bluffs++;if(c.status!=='pending')t.challenges++;if(c.status==='false')t.exposed++;}
   }
   r.deadline=0;advance(r);
  }
  const top=Math.max(...r.players.map(p=>p.final)),winners=r.players.filter(p=>p.final===top).length;
  for(const p of r.players){const t=stats[p.role];assert(Number.isFinite(p.final));if(p.final===top)t.wins+=1/winners;for(const h of p.history){t.actions++;if(h.action==='C')t.cooperate++;}for(const h of r.history){for(const d of h.deals.filter(d=>d.kind==='contract'&&[d.from,d.to].includes(p.id))){t.contracts++;if(h.rows.find(x=>x.id===p.id)?.action==='C')t.fulfilled++;}}}
  rooms.delete(r.code);
 }
 seededAudit[size]=stats;
}
} finally {Math.random=originalRandom;crypto.randomInt=originalRandomInt;}
repeatAudit[variant]=seededAudit;
}
assert.deepEqual(repeatAudit.D1,repeatAudit.D2,'Seed replay mismatch');
assert.deepEqual(repeatAudit.D1,holdout.D,'Holdout replay mismatch');
console.log('PASS P3 exact seeded aggregate replay, 4000 additional games');

const rebelAudit={};
for(const [variant,tuning] of Object.entries({D:{diplomat:-4,defensive:-10,prepare:5,strike:0},R1:{diplomat:-4,defensive:-10,prepare:5,strike:0,rebelPrepare:10,rebelStrike:0},R2:{diplomat:-4,defensive:-10,prepare:5,strike:0,rebelPrepare:10,rebelStrike:15},R3:{diplomat:-4,defensive:-10,prepare:5,strike:0,rebelPrepare:20,rebelStrike:15},R4:{diplomat:-4,defensive:-10,prepare:5,strike:0,rebelPrepare:0,rebelStrike:-15}})){
const seededAudit={};
const originalRandom=Math.random, crypto=require('node:crypto'), originalRandomInt=crypto.randomInt;
try {
for(const size of [4,10]){
 const stats=Array.from({length:10},()=>({appearances:0,wins:0,actions:0,cooperate:0,contracts:0,fulfilled:0,claims:0,bluffs:0,challenges:0,exposed:0}));
 for(let n=0;n<1000;n++){
 let seed=(246813579+size*100000+n)>>>0;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};crypto.randomInt=max=>Math.floor(Math.random()*max);
  const f=a('create',{size,mode:'standard'});for(let i=1;i<size;i++)a('join',{code:f.state.code});
  const r=rooms.get(f.state.code);r.testBotTuning=tuning;a('start',{code:f.state.code,token:f.token});
  for(const p of r.players){p.bot=true;stats[p.role].appearances++;}
  let guard=0;
  while(r.phase!=='finished'){
   assert(++guard<40,'AI game stalled');
   if(r.phase==='talk'){
    for(let pass=0;pass<3;pass++)for(const p of r.players)botNegotiate(r,p);
    for(const c of Object.values(r.claims)){const t=stats[r.players.find(p=>p.id===c.id).role];t.claims++;if(!c.truth)t.bluffs++;if(c.status!=='pending')t.challenges++;if(c.status==='false')t.exposed++;}
   }
   r.deadline=0;advance(r);
  }
  const top=Math.max(...r.players.map(p=>p.final)),winners=r.players.filter(p=>p.final===top).length;
  for(const p of r.players){const t=stats[p.role];assert(Number.isFinite(p.final));if(p.final===top)t.wins+=1/winners;for(const h of p.history){t.actions++;if(h.action==='C')t.cooperate++;}for(const h of r.history){for(const d of h.deals.filter(d=>d.kind==='contract'&&[d.from,d.to].includes(p.id))){t.contracts++;if(h.rows.find(x=>x.id===p.id)?.action==='C')t.fulfilled++;}}}
  rooms.delete(r.code);
 }
 seededAudit[size]=stats;
}
} finally {Math.random=originalRandom;crypto.randomInt=originalRandomInt;}
rebelAudit[variant]=seededAudit;
}
console.log('P3 REBEL AUDIT 10000 games '+JSON.stringify(rebelAudit));
for(const [variant,groups] of Object.entries(rebelAudit)){const rates=groups[10].map(t=>100*t.wins/t.appearances);const min=Math.min(...rates),max=Math.max(...rates);console.log('P3 REBEL GATE '+JSON.stringify({variant,rebel:rates[9],min,max,gap:max-min,pass:min>=5&&max<=20&&max-min<=15}));}

const finalRebelAudit={};
for(const [variant,tuning] of Object.entries({R3:{diplomat:-4,defensive:-10,prepare:5,strike:0,rebelPrepare:20,rebelStrike:15}})){
const seededAudit={};
const originalRandom=Math.random, crypto=require('node:crypto'), originalRandomInt=crypto.randomInt;
try {
for(const size of [4,10]){
 const stats=Array.from({length:10},()=>({appearances:0,wins:0,actions:0,cooperate:0,contracts:0,fulfilled:0,claims:0,bluffs:0,challenges:0,exposed:0}));
 for(let n=0;n<3000;n++){
 let seed=(135792468+size*100000+n)>>>0;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};crypto.randomInt=max=>Math.floor(Math.random()*max);
  const f=a('create',{size,mode:'standard'});for(let i=1;i<size;i++)a('join',{code:f.state.code});
  const r=rooms.get(f.state.code);r.testBotTuning=tuning;a('start',{code:f.state.code,token:f.token});
  for(const p of r.players){p.bot=true;stats[p.role].appearances++;}
  let guard=0;
  while(r.phase!=='finished'){
   assert(++guard<40,'AI game stalled');
   if(r.phase==='talk'){
    for(let pass=0;pass<3;pass++)for(const p of r.players)botNegotiate(r,p);
    for(const c of Object.values(r.claims)){const t=stats[r.players.find(p=>p.id===c.id).role];t.claims++;if(!c.truth)t.bluffs++;if(c.status!=='pending')t.challenges++;if(c.status==='false')t.exposed++;}
   }
   r.deadline=0;advance(r);
  }
  const top=Math.max(...r.players.map(p=>p.final)),winners=r.players.filter(p=>p.final===top).length;
  for(const p of r.players){const t=stats[p.role];assert(Number.isFinite(p.final));if(p.final===top)t.wins+=1/winners;for(const h of p.history){t.actions++;if(h.action==='C')t.cooperate++;}for(const h of r.history){for(const d of h.deals.filter(d=>d.kind==='contract'&&[d.from,d.to].includes(p.id))){t.contracts++;if(h.rows.find(x=>x.id===p.id)?.action==='C')t.fulfilled++;}}}
  rooms.delete(r.code);
 }
 seededAudit[size]=stats;
}
} finally {Math.random=originalRandom;crypto.randomInt=originalRandomInt;}
finalRebelAudit[variant]=seededAudit;
}
console.log('P3 FINAL R3 AUDIT 6000 games '+JSON.stringify(finalRebelAudit));
for(const [variant,groups] of Object.entries(finalRebelAudit)){const rates=groups[10].map(t=>100*t.wins/t.appearances);const min=Math.min(...rates),max=Math.max(...rates);console.log('P3 FINAL R3 GATE '+JSON.stringify({variant,rebel:rates[9],min,max,gap:max-min,pass:min>=5&&max<=20&&max-min<=15}));}

const finalRates=finalRebelAudit.R3[10].map(t=>100*t.wins/t.appearances);
assert(Math.min(...finalRates)>=5&&Math.max(...finalRates)<=20&&Math.max(...finalRates)-Math.min(...finalRates)<=15,'R3 independent final balance gate failed');
console.log('PASS P3 independent R3 final balance gate');
