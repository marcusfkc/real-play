const assert=require('node:assert/strict'),{processAction:a,rooms,advance}=require('./syndicate');function setup(n=3){const x=a('create',{size:n,mode:'quick'}),ps=[x];for(let i=1;i<n;i++)ps.push(a('join',{code:x.state.code}));const ss=ps.map(x=>({code:x.state.code,token:x.token}));return {ps,ss,r:rooms.get(x.state.code)};}function cleanup(r){rooms.delete(r.code);}
{const {ps,ss,r}=setup();a('start',ss[0]);const initial=a('state',ss[0]).state;const id=initial.me,hand=initial.hand.slice(),mission=initial.mission;r.players[0].last=Date.now()-31000;advance(r);assert.equal(r.host,ps[1].state.me);const recovered=a('state',ss[0]).state;assert.equal(recovered.me,id);assert.deepEqual(recovered.hand,hand);assert.equal(recovered.mission,mission);assert.equal(recovered.host,ps[1].state.me);assert.equal(recovered.players[0].score,1000000);assert.throws(()=>a('state',{...ss[0],token:'fake'}));assert.throws(()=>a('floorMode',{...ss[0],ordered:false}));a('floorMode',{...ss[1],ordered:false});a('leave',ss[1]);assert.equal(r.host,ps[0].state.me);assert.equal(r.players.length,3);cleanup(r);}
{const {ps,ss,r}=setup();a('start',ss[0]);a('voice',{...ss[0],channel:'public'});a('voice',{...ss[1],channel:'public'});a('callInvite',{...ss[0],to:ps[1].state.me});const call=a('state',ss[1]).state.calls[0];a('callReply',{...ss[1],id:call.id,accept:true});r.players[0].last=Date.now()-16000;advance(r);assert.equal(r.players[0].voice,'off');assert.equal(r.players[1].voice,'public');assert.equal(r.calls[0].status,'ended');assert.equal(r.signals.length,0);cleanup(r);}
{const {ps,ss,r}=setup(10);a('start',ss[0]);const expect={gameNo:1,round:1,phase:'talk'};r.deadline=0;advance(r);assert.throws(()=>a('choose',{...ss[0],action:'D',expected:expect}),/階段已更新/);for(const z of ss){const v=a('state',z).state;assert.equal(v.phase,'choose');assert.equal(v.history.length,0);assert(v.players.every(p=>!('hand'in p)&&!('mission'in p)&&!('token'in p)));}for(const z of ss)a('choose',{...z,action:'C',expected:{...expect,phase:'choose'}});const states=ss.map(z=>a('state',z).state);for(const v of states){assert.deepEqual(v.players,states[0].players);assert.deepEqual(v.history,states[0].history);assert.equal(v.phase,'result');}assert.throws(()=>a('choose',{...ss[0],action:'C',expected:{...expect,phase:'choose'}}));cleanup(r);}
{const {ps,ss,r}=setup();a('start',ss[0]);a('offer',{...ss[0],kind:'cash',amount:100000,to:ps[1].state.me});const deal=a('state',ss[1]).state.deals[0];assert.throws(()=>a('accept',{...ss[2],id:deal.id}));a('accept',{...ss[1],id:deal.id});assert.throws(()=>a('accept',{...ss[1],id:deal.id}));assert.equal(r.players.reduce((n,p)=>n+p.score,0),3000000);a('chat',{...ss[0],to:ps[1].state.me,message:'SECRET'});assert(!a('state',ss[2]).state.messages.some(m=>m.message==='SECRET'));cleanup(r);}
console.log('PASS reliability: reconnect identity, host migration, expired voice cleanup, stale actions, ten-player synchronization, private transactions and chat');
{const {ps,ss,r}=setup(2);const v=a('start',ss[0]).state;const old=a('state',ss[0]).state;assert(old.stateSeq>v.stateSeq);a('voice',{...ss[0],channel:'public'});a('voice',{...ss[1],channel:'public'});const expected={gameNo:1,round:1,phase:'talk'};assert.deepEqual(a('signal',{...ss[0],to:ps[1].state.me,kind:'public',payload:{candidate:{candidate:'test'}},ackOnly:true,expected}),{ok:true});assert.equal(a('state',ss[1]).state.signals.length,1);r.players[0].last=Date.now()-16000;advance(r);assert.equal(a('state',ss[1]).state.players[0].voiceStopReason,'presence-expired');r.deadline=0;advance(r);assert.throws(()=>a('signal',{...ss[0],to:ps[1].state.me,kind:'public',payload:{candidate:{}},ackOnly:true,expected}),/階段已更新/);cleanup(r);console.log('PASS sequenced snapshots, minimal signal acknowledgment, presence reason and stale signal rejection');}

{const {ps,ss,r}=setup(3);a('start',ss[0]);for(const z of ss.slice(0,2))a('voice',{...z,channel:'public'});const expected={gameNo:1,round:1,phase:'talk'},items=[{to:ps[1].state.me,kind:'public',payload:{candidate:{candidate:'test'}}},{to:ps[2].state.me,kind:'public',payload:{candidate:{}}}];assert.deepEqual(a('signalBatch',{...ss[0],expected,items}),{ok:true,accepted:1});assert.equal(a('state',ss[1]).state.signals.length,1);assert.equal(a('state',ss[2]).state.signals.length,0);assert.throws(()=>a('signalBatch',{...ss[0],items}));r.deadline=0;advance(r);assert.throws(()=>a('signalBatch',{...ss[0],expected,items}));cleanup(r);console.log('PASS bounded signal batching preserves authorization and round isolation');}

 // P2.3 contract settlement: isolate the contract from cards, skills and events.
for(const signed of [false,true])for(const actions of [['C','C'],['C','D'],['D','C'],['D','D']]){
 const {ps,ss,r}=setup(2);a('start',ss[0]);r.event='normal';
 a('offer',{...ss[0],kind:'contract',to:ps[1].state.me});
 const deal=a('state',ss[1]).state.deals[0];
 assert.throws(()=>a('accept',{...ss[0],id:deal.id}));
 assert.throws(()=>a('offer',{...ss[1],kind:'contract',to:ps[0].state.me}));
 if(signed){a('accept',{...ss[1],id:deal.id});assert.throws(()=>a('accept',{...ss[1],id:deal.id}));}
 r.deadline=0;advance(r);r.event='normal';
 assert.throws(()=>a('accept',{...ss[1],id:deal.id}));
 for(let i=0;i<2;i++)a('choose',{...ss[i],action:actions[i]});
 const expected=actions[0]===actions[1]?(actions[0]==='C'?[40000,40000]:[-15000,-15000]):actions.map(x=>x==='C'?(signed?5000:-15000):(signed?45000:65000));
 for(let i=0;i<2;i++)assert.equal(r.history[0].rows.find(x=>x.id===ps[i].state.me).delta,expected[i]);
 assert.equal(r.history[0].deals.length,signed?1:0);cleanup(r);
}
console.log('PASS P2.3 eight contract settlement cases, consent, duplicate and phase guards');

for(const amount of [10000,20000,30000,40000,50000,60000]){
 const {ps,ss,r}=setup(2);a('start',ss[0]);r.event='normal';
 for(const invalid of [-10000,0,9999,15000,70000,100000,1.5,'bad'])assert.throws(()=>a('offer',{...ss[0],kind:'contract',to:ps[1].state.me,amount:invalid}));
 a('offer',{...ss[0],kind:'contract',to:ps[1].state.me,amount});
 const deal=a('state',ss[1]).state.deals[0];assert.equal(deal.amount,amount);
 a('accept',{...ss[1],id:deal.id});r.deadline=0;advance(r);r.event='normal';
 a('choose',{...ss[0],action:'D'});a('choose',{...ss[1],action:'C'});
 assert.equal(r.history[0].rows.find(x=>x.id===ps[0].state.me).delta,65000-amount);
 assert.equal(r.history[0].rows.find(x=>x.id===ps[1].state.me).delta,-15000+amount);cleanup(r);
}
{
 const {ps,ss,r}=setup(4);a('start',ss[0]);const v=a('state',ss[0]).state;
 const i=ps.findIndex(x=>x.state.me===v.opponents[0]);assert(i>0);
 a('offer',{...ss[0],kind:'contract',to:ps[i].state.me,amount:60000});
 const deal=a('state',ss[i]).state.deals[0];a('accept',{...ss[i],id:deal.id});
 for(let j=1;j<4;j++)if(j!==i)assert(!a('state',ss[j]).state.deals.some(d=>d.id===deal.id));
 r.deadline=0;advance(r);r.event='normal';for(const z of ss)a('choose',{...z,action:'C'});
 for(let j=1;j<4;j++)if(j!==i)assert(!a('state',ss[j]).state.history[0].deals.some(d=>d.id===deal.id));cleanup(r);
}
console.log('PASS P2.3.3 six negotiated amounts, invalid amounts and third-party contract privacy');

{
 const {ps,ss,r}=setup(2);a('start',ss[0]);r.event='normal';
 a('offer',{...ss[0],kind:'contract',to:ps[1].state.me,amount:60000});
 a('accept',{...ss[1],id:a('state',ss[1]).state.deals[0].id});
 r.deadline=0;advance(r);r.event='normal';
 // Force a deficit to exercise the existing proportional settlement cap.
 r.players[0].score=-55000;
 a('choose',{...ss[0],action:'D'});a('choose',{...ss[1],action:'C'});
 assert.equal(r.players[0].score,0);
 assert.equal(r.history[0].rows.find(x=>x.id===ps[0].state.me).delta,55000);
 assert.equal(r.history[0].rows.find(x=>x.id===ps[1].state.me).delta,-5000);
 assert.equal(r.history[0].rows.reduce((sum,x)=>sum+x.delta,0),50000);
 cleanup(r);
}
console.log('PASS P2.3.3 insufficient funds cap and conservation');

for(const truth of [true,false])for(const funds of [5000,1000000]){
 const {ps,ss,r}=setup(2);a('start',ss[0]);
 const claimant=r.players[0],challenger=r.players[1],card='shield';
 claimant.hand=truth?[card]:[];claimant.score=funds;challenger.score=1000000;
 claimant.trust=50;challenger.trust=50;challenger.power=3;
 a('claim',{...ss[0],card});
 const claim=a('state',ss[1]).state.claims[0];assert.equal(claim.status,'pending');assert(!('truth' in claim));
 assert.throws(()=>a('challenge',{...ss[0],to:claimant.id}));
 challenger.score=19999;assert.throws(()=>a('challenge',{...ss[1],to:claimant.id}));challenger.score=1000000;
 challenger.power=0;assert.throws(()=>a('challenge',{...ss[1],to:claimant.id}));challenger.power=3;
 a('challenge',{...ss[1],to:claimant.id});
 const stake=truth?20000:Math.min(funds,20000);
 assert.equal(claimant.score,funds+(truth?stake:-stake));
 assert.equal(challenger.score,1000000+(truth?-stake:stake));
 assert.equal(claimant.score+challenger.score,funds+1000000);
 assert.equal(challenger.power,truth?2:4);
 assert.equal(claimant.trust,truth?50:40);assert.equal(challenger.trust,truth?45:50);
 assert.equal(a('state',ss[1]).state.claims[0].status,truth?'true':'false');
 assert.throws(()=>a('challenge',{...ss[1],to:claimant.id}));
 cleanup(r);
}
console.log('PASS P2.3.4 bluff truth, stakes, low funds, hidden truth and challenge guards');

for(const actions of [['D','C'],['C','C'],['C','D'],['D','D']]){
 const {ps,ss,r}=setup(2);a('start',ss[0]);r.deadline=0;advance(r);
 assert.throws(()=>a('choose',{...ss[0],action:'C',finale:'comeback'}));
 r.round=5;r.event='normal';r.players[0].score=900001;r.players[1].score=1000000;
 assert.throws(()=>a('choose',{...ss[0],action:'C',finale:'comeback'}));
 assert.throws(()=>a('choose',{...ss[1],action:'C',finale:'comeback'}));
 r.players[0].score=900000;
 a('choose',{...ss[0],action:actions[0],finale:'comeback'});
 a('choose',{...ss[1],action:actions[1],finale:'classic'});
 const base=actions[0]==='D'&&actions[1]==='C'?65000:actions[0]==='C'&&actions[1]==='C'?40000:-15000;
 assert.equal(r.history.at(-1).rows.find(x=>x.id===ps[0].state.me).delta,base*3-30000);
 cleanup(r);
}
console.log('PASS P2.3.5 comeback round restriction, eligibility boundary and four outcomes');

const {botChoice,botNegotiate}=require('./syndicate');
{
 const {r,ss}=setup(2);a('start',ss[0]);const [p,q]=r.players;p.bot=true;p.hand=['reserve'];p.mission=null;p.role=8;q.trust=50;r.event='normal';
 assert.equal(botChoice(r,p,()=>50).action,'C');p.role=2;assert.equal(botChoice(r,p,()=>50).action,'D');
 p.role=8;const before=botChoice(r,p,()=>50);q.hand=['ambush'];q.mission='betray';r.choices[q.id]={action:'D'};assert.deepEqual(botChoice(r,p,()=>50),before);
 p.role=5;p.history=[{opponent:q.id,otherAction:'D'}];assert.equal(botChoice(r,p,()=>50).action,'D');
 p.history=[{opponent:q.id,otherAction:'C'}];assert.equal(botChoice(r,p,()=>50).action,'C');
 p.history=[];p.role=8;botNegotiate(r,p,()=>0);assert.equal(r.deals.length,1);assert.equal(r.deals[0].amount,40000);const count=r.messages.length;botNegotiate(r,p,()=>0);assert.equal(r.deals.length,1);assert.equal(r.messages.length,count);
 cleanup(r);
}
for(const truth of [true,false]){
 const {r,ss}=setup(2);a('start',ss[0]);const [p,q]=r.players;p.bot=true;p.role=2;p.power=3;p.score=q.score=1000000;r.claims[q.id]={id:q.id,card:'shield',status:'pending',truth};
 botNegotiate(r,p,()=>0);assert.equal(r.claims[q.id].status,truth?'true':'false');assert.equal(p.score,truth?980000:1020000);assert.equal(p.score+q.score,2000000);const score=p.score;botNegotiate(r,p,()=>0);assert.equal(p.score,score);cleanup(r);
}
console.log('PASS P3 AI personality, memory, hidden choice noninterference, negotiation deduplication and challenge settlement');

// State-only signal hints reduce repeated SDP/ICE without deleting or exposing server signals.
{const {ps,ss,r}=setup(3);a('start',ss[0]);for(const z of ss)a('voice',{...z,channel:'public'});const expected={gameNo:1,round:1,phase:'talk'},large='s'.repeat(3000);for(const i of [1,2])a('signalBatch',{...ss[0],expected,items:[{to:ps[i].state.me,kind:'public',payload:{candidate:{candidate:large}}},{to:ps[i].state.me,kind:'public',payload:{candidate:{candidate:'new'}}}]});
const original=a('state',ss[1]).state,other=a('state',ss[2]).state;assert.equal(original.signals.length,2);assert.equal(other.signals.length,2);
const knownSignals={gameNo:1,round:1,ids:[original.signals[0].id,other.signals[0].id]};
const reduced=a('state',{...ss[1],knownSignals}).state;assert.deepEqual(reduced.signals,[original.signals[1]]);assert(JSON.stringify(original).length-JSON.stringify(reduced).length>3000);
assert.deepEqual(a('state',ss[2]).state.signals,other.signals);assert.deepEqual(a('state',ss[1]).state.signals,original.signals);assert.equal(r.signals.length,4);
for(const invalid of [{...knownSignals,round:2},{...knownSignals,gameNo:2},{...knownSignals,ids:Array(81).fill(original.signals[0].id)},{...knownSignals,ids:[original.signals[0].id,42]}])assert.deepEqual(a('state',{...ss[1],knownSignals:invalid}).state.signals,original.signals);
assert.throws(()=>a('state',{...ss[1],token:'invalid',knownSignals}));
cleanup(r);console.log('PASS P6: scoped state signal hints omit repeated payloads, preserve unseen signals and recipient privacy, and retain reload fallback');}
