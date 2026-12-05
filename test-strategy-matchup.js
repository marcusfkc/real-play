const assert=require('node:assert/strict');
const {processAction:a,rooms,advance}=require('./syndicate');
const styles=['cooperate','betray','reciprocal','opportunist'];
const results={},pairs={};
const integration={contracts:0,challenges:0,comebacks:0};
for(const size of [2,4,6,10])for(const mode of ['quick','standard','full']){
 const stats=Object.fromEntries(styles.map(s=>[s,{players:0,wins:0,score:0,cooperation:0,rounds:0}]));
 for(let n=0;n<(size===2?320:120);n++){
  const f=a('create',{size,mode}),ps=[f];
  for(let i=1;i<size;i++)ps.push(a('join',{code:f.state.code}));
  const ss=ps.map(p=>({code:f.state.code,token:p.token})),r=rooms.get(f.state.code);
  const assigned=size===2?[styles[n%4],styles[Math.floor(n/4)%4]]:ps.map((_,i)=>styles[(i+n+Math.floor(n/4))%4]);
  if(size>2){let seed=n+1;for(let i=size-1;i>0;i--){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const j=seed%(i+1);[assigned[i],assigned[j]]=[assigned[j],assigned[i]];}}
  a('start',ss[0]);
  while(r.phase!=='finished'){
   if(r.phase==='talk'){
    for(let i=0;i<size;i++){
     const v=a('state',ss[i]).state,j=r.players.findIndex(q=>q.id===v.opponents[0]);
     if(j>i&&(n+r.round+i)%3===0){
      a('offer',{...ss[i],kind:'contract',to:r.players[j].id,amount:40000});
      const deal=a('state',ss[j]).state.deals.find(d=>d.from===r.players[i].id&&d.kind==='contract');
      a('accept',{...ss[j],id:deal.id});integration.contracts++;
     }
    }
    if((n+r.round)%3===0){
     const claimant=(Math.floor(n/16)+Math.floor(r.round/2))%size,challenger=(claimant+1+Math.floor(n/32)%(size-1))%size;
     if(r.players[challenger].power>=1&&r.players[challenger].score>=20000){
      const hand=r.players[claimant].hand,card=(Math.floor(n/32)+r.round)%2===0?(hand[0]||'shield'): 'shield';
      a('claim',{...ss[claimant],card});
      a('challenge',{...ss[challenger],to:r.players[claimant].id});integration.challenges++;
     }
    }
   }
   r.deadline=0;advance(r);if(r.phase!=='choose')continue;
   for(let i=0;i<size;i++){
    const p=r.players[i],v=a('state',ss[i]).state,q=r.players.find(q=>q.id===v.opponents[0]),style=assigned[i];
    const last=p.history.filter(h=>h.opponent===q?.id).at(-1);
    const action=style==='cooperate'?'C':style==='betray'?'D':style==='reciprocal'?(last?.otherAction||'C'):((q?.trust??50)>=55||r.event==='boom'?'D':'C');
    const pref=action==='C'?['solidarity','truce','bond','shield','reserve','invest']:['ambush','double','leverage','tax','reserve','invest'];
    const card=pref.find(c=>v.hand.includes(c))||v.hand[0]||null;
    const comeback=r.round===v.rounds&&Math.max(...r.players.map(q=>q.score))-p.score>=100000&&(n+i)%2===0;if(comeback)integration.comebacks++;
    a('choose',{...ss[i],action,card,skill:!p.used&&p.power>0&&(r.round===2||r.round===v.rounds),finale:comeback?'comeback':r.round===v.rounds?(action==='C'?'loyal':'gamble'):'classic'});
   }
  }
  const top=Math.max(...r.players.map(p=>p.final)),winners=r.players.filter(p=>p.final===top);
  r.players.forEach((p,i)=>{const m=stats[assigned[i]];assert(Number.isFinite(p.final));m.players++;m.score+=p.final;m.wins+=p.final===top?1/winners.length:0;m.cooperation+=p.history.filter(h=>h.action==='C').length;m.rounds+=p.history.length;});
  if(size===2){const key=mode+' '+assigned.join(' vs ');const m=pairs[key]??={games:0,firstWins:0,secondWins:0};m.games++;m.firstWins+=r.players[0].final===top?1/winners.length:0;m.secondWins+=r.players[1].final===top?1/winners.length:0;}
  rooms.delete(r.code);
 }
 results[size+'-'+mode]=Object.fromEntries(Object.entries(stats).map(([k,v])=>[k,{...v,winRate:v.wins/v.players,meanScore:v.score/v.players,coopRate:v.cooperation/v.rounds}]));
}
assert.equal(Object.keys(pairs).length,48);for(const m of Object.values(pairs))assert.equal(m.games,20);
console.log('P2 MATCHUP AUDIT 2040 games '+JSON.stringify(results));
console.log('P2 DUEL MATRIX '+JSON.stringify(pairs));

for(const count of Object.values(integration))assert(count>0);console.log('P2 INTEGRATION COVERAGE '+JSON.stringify(integration));

const isolation={};
for(const feature of ['base','contracts','claims','cards','skills','comeback','all']){
 let first=0;
 for(let n=0;n<200;n++){
  const f=a('create',{size:2,mode:'standard'}),g=a('join',{code:f.state.code}),ss=[f,g].map(p=>({code:f.state.code,token:p.token})),r=rooms.get(f.state.code);
  a('start',ss[0]);
  const on=k=>feature===k||feature==='all';
  while(r.phase!=='finished'){
   if(r.phase==='talk'){
    if(on('contracts')){a('offer',{...ss[0],kind:'contract',to:r.players[1].id,amount:40000});a('accept',{...ss[1],id:a('state',ss[1]).state.deals[0].id});}
    const i=(n+r.round)%2,j=1-i;
    if(on('claims')&&r.players[j].power>=1&&r.players[j].score>=20000){const card=(Math.floor(n/2)+r.round)%2===0?(r.players[i].hand[0]||'shield'):'shield';a('claim',{...ss[i],card});a('challenge',{...ss[j],to:r.players[i].id});}
   }
   r.deadline=0;advance(r);if(r.phase!=='choose')continue;
   for(const i of [n%2,1-n%2]){
    const p=r.players[i],v=a('state',ss[i]).state,action=(Math.floor(n/2)+r.round)%2===0?'C':'D';
    const finale=on('comeback')&&r.round===v.rounds&&Math.max(...r.players.map(q=>q.score))-p.score>=100000?'comeback':'classic';
    a('choose',{...ss[i],action,card:on('cards')?p.hand[0]||null:null,skill:on('skills')&&!p.used&&p.power>=1&&r.round===2,finale});
   }
  }
  first+=r.players[0].final===r.players[1].final ? 0.5 :r.players[0].final>r.players[1].final?1:0;
  rooms.delete(r.code);
 }
 isolation[feature]={games:200,firstWinRate:first/200};
}
console.log('P2 SEAT ISOLATION '+JSON.stringify(isolation));

const mixedStyles=['cooperate','betray','reciprocal','opportunist','cycle','late','contractual','revenge'];
const mixed={};
for(const size of [4,6,10]){
 const stats=Object.fromEntries(mixedStyles.map(k=>[k,{players:0,wins:0,bonuses:0}]));
 for(let n=0;n<240;n++){
 const f=a('create',{size,mode:'standard'}),ps=[f];for(let i=1;i<size;i++)ps.push(a('join',{code:f.state.code}));
 const ss=ps.map(p=>({code:f.state.code,token:p.token})),r=rooms.get(f.state.code),assigned=ps.map((_,i)=>mixedStyles[(n+i)%8]);
 let seed=n+1;for(let i=size-1;i>0;i--){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const j=seed%(i+1);[assigned[i],assigned[j]]=[assigned[j],assigned[i]];}
 a('start',ss[0]);
 while(r.phase!=='finished'){
 if(r.phase==='talk')for(let i=0;i<size;i++){const v=a('state',ss[i]).state,j=r.players.findIndex(q=>q.id===v.opponents[0]);if(j>i&&(assigned[i]==='contractual'||assigned[j]==='contractual')&&assigned[i]!=='betray'&&assigned[j]!=='betray'){a('offer',{...ss[i],kind:'contract',to:r.players[j].id,amount:40000});a('accept',{...ss[j],id:a('state',ss[j]).state.deals.find(d=>d.from===r.players[i].id).id});}}
 r.deadline=0;advance(r);if(r.phase!=='choose')continue;
 for(let i=0;i<size;i++){const p=r.players[i],v=a('state',ss[i]).state,q=r.players.find(q=>q.id===v.opponents[0]),last=p.history.filter(h=>h.opponent===q?.id).at(-1),style=assigned[i];
 const action=style==='cooperate'?'C':style==='betray'?'D':style==='reciprocal'?(last?.otherAction||'C'):style==='opportunist'?((q?.trust??50)>=55?'D':'C'):style==='cycle'?(r.round%3===0?'D':'C'):style==='late'?(r.round>=v.rounds-1?'D':'C'):style==='contractual'?(v.deals.some(d=>d.kind==='contract'&&d.status==='accepted')?'C':(last?.otherAction||'C')):(p.history.at(-1)?.otherAction==='D'?'D':'C');
 a('choose',{...ss[i],action,card:null,skill:false,finale:'classic'});}
 }
 const top=Math.max(...r.players.map(p=>p.final)),w=r.players.filter(p=>p.final===top).length;
 r.players.forEach((p,i)=>{const m=stats[assigned[i]];m.players++;m.wins+=p.final===top?1/w:0;m.bonuses+=p.history.filter(h=>h.notes?.some(t=>t.includes('利益誘惑'))).length;});rooms.delete(r.code);
 }
 mixed[size]=Object.fromEntries(Object.entries(stats).map(([k,v])=>[k,{...v,winRate:v.wins/v.players}]));
}
console.log('P2 MIXED STRATEGIES '+JSON.stringify(mixed));

{
const mixedStyles=['cooperate','betray','reciprocal','opportunist','cycle','late','contractual','revenge'];
const mixed={};
for(const bonus of [0,25000,50000])for(const penalty of [20000,40000,60000])for(const size of [4,6,10]){
 const stats=Object.fromEntries(mixedStyles.map(k=>[k,{players:0,wins:0,bonuses:0}]));
 for(let n=0;n<80;n++){
 const f=a('create',{size,mode:'standard'}),ps=[f];for(let i=1;i<size;i++)ps.push(a('join',{code:f.state.code}));
 const ss=ps.map(p=>({code:f.state.code,token:p.token})),r=rooms.get(f.state.code),assigned=ps.map((_,i)=>mixedStyles[(n+i)%8]);
 let seed=n+1;for(let i=size-1;i>0;i--){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const j=seed%(i+1);[assigned[i],assigned[j]]=[assigned[j],assigned[i]];}
 r.testTemptationBonus=bonus;a('start',ss[0]);
 while(r.phase!=='finished'){
 if(r.phase==='talk')for(let i=0;i<size;i++){const v=a('state',ss[i]).state,j=r.players.findIndex(q=>q.id===v.opponents[0]);if(j>i&&(assigned[i]==='contractual'||assigned[j]==='contractual')&&[i,j].every(k=>['cooperate','contractual','reciprocal','revenge'].includes(assigned[k])||(assigned[k]==='late'&&r.round<7)||(assigned[k]==='cycle'&&r.round%3!==0))){a('offer',{...ss[i],kind:'contract',to:r.players[j].id,amount:penalty});a('accept',{...ss[j],id:a('state',ss[j]).state.deals.find(d=>d.from===r.players[i].id).id});}}
 r.deadline=0;advance(r);if(r.phase!=='choose')continue;
 for(let i=0;i<size;i++){const p=r.players[i],v=a('state',ss[i]).state,q=r.players.find(q=>q.id===v.opponents[0]),last=p.history.filter(h=>h.opponent===q?.id).at(-1),style=assigned[i];
 const action=style==='cooperate'?'C':style==='betray'?'D':style==='reciprocal'?(last?.otherAction||'C'):style==='opportunist'?((q?.trust??50)>=55?'D':'C'):style==='cycle'?(r.round%3===0?'D':'C'):style==='late'?(r.round>=v.rounds-1?'D':'C'):style==='contractual'?(v.deals.some(d=>d.kind==='contract'&&d.status==='accepted')?'C':(last?.otherAction||'C')):(p.history.at(-1)?.otherAction==='D'?'D':'C');
 a('choose',{...ss[i],action,card:null,skill:false,finale:'classic'});}
 }
 const top=Math.max(...r.players.map(p=>p.final)),w=r.players.filter(p=>p.final===top).length;
 r.players.forEach((p,i)=>{const m=stats[assigned[i]];m.players++;m.wins+=p.final===top?1/w:0;m.bonuses+=p.history.filter(h=>h.notes?.some(t=>t.includes('利益誘惑'))).length;});rooms.delete(r.code);
 }
 mixed[bonus+'-'+penalty+'-'+size]=Object.fromEntries(Object.entries(stats).map(([k,v])=>[k,{...v,winRate:v.wins/v.players}]));
}
console.log('P2 PARAMETER GRID '+JSON.stringify(mixed));

}

{
const mixedStyles=['cooperate','betray','reciprocal','opportunist','cycle','late','contractual','revenge'];
const mixed={};
for(const [bonus,penalty] of [[25000,40000],[50000,40000],[50000,20000]])for(const size of [4,6,10]){
 const stats=Object.fromEntries(mixedStyles.map(k=>[k,{players:0,wins:0,bonuses:0}]));
 for(let n=0;n<400;n++){
 const f=a('create',{size,mode:'standard'}),ps=[f];for(let i=1;i<size;i++)ps.push(a('join',{code:f.state.code}));
 const ss=ps.map(p=>({code:f.state.code,token:p.token})),r=rooms.get(f.state.code),assigned=ps.map((_,i)=>mixedStyles[(n+i)%8]);
 let seed=n+1;for(let i=size-1;i>0;i--){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const j=seed%(i+1);[assigned[i],assigned[j]]=[assigned[j],assigned[i]];}
 r.testTemptationBonus=bonus;a('start',ss[0]);
 while(r.phase!=='finished'){
 if(r.phase==='talk')for(let i=0;i<size;i++){const v=a('state',ss[i]).state,j=r.players.findIndex(q=>q.id===v.opponents[0]);if(j>i&&(assigned[i]==='contractual'||assigned[j]==='contractual')&&[i,j].every(k=>['cooperate','contractual','reciprocal','revenge'].includes(assigned[k])||(assigned[k]==='late'&&r.round<7)||(assigned[k]==='cycle'&&r.round%3!==0))){a('offer',{...ss[i],kind:'contract',to:r.players[j].id,amount:penalty});a('accept',{...ss[j],id:a('state',ss[j]).state.deals.find(d=>d.from===r.players[i].id).id});}}
 r.deadline=0;advance(r);if(r.phase!=='choose')continue;
 for(let i=0;i<size;i++){const p=r.players[i],v=a('state',ss[i]).state,q=r.players.find(q=>q.id===v.opponents[0]),last=p.history.filter(h=>h.opponent===q?.id).at(-1),style=assigned[i];
 const action=style==='cooperate'?'C':style==='betray'?'D':style==='reciprocal'?(last?.otherAction||'C'):style==='opportunist'?((q?.trust??50)>=55?'D':'C'):style==='cycle'?(r.round%3===0?'D':'C'):style==='late'?(r.round>=v.rounds-1?'D':'C'):style==='contractual'?(v.deals.some(d=>d.kind==='contract'&&d.status==='accepted')?'C':(last?.otherAction||'C')):(p.history.at(-1)?.otherAction==='D'?'D':'C');
 a('choose',{...ss[i],action,card:null,skill:false,finale:'classic'});}
 }
 const top=Math.max(...r.players.map(p=>p.final)),w=r.players.filter(p=>p.final===top).length;
 r.players.forEach((p,i)=>{const m=stats[assigned[i]];m.players++;m.wins+=p.final===top?1/w:0;m.bonuses+=p.history.filter(h=>h.notes?.some(t=>t.includes('利益誘惑'))).length;});rooms.delete(r.code);
 }
 mixed[bonus+'-'+penalty+'-'+size]=Object.fromEntries(Object.entries(stats).map(([k,v])=>[k,{...v,winRate:v.wins/v.players}]));
}
console.log('P2 FINALISTS '+JSON.stringify(mixed));

}
