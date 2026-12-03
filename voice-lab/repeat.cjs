const fs=require('node:fs'),path=require('node:path'),{spawn}=require('node:child_process');
const mode=process.env.LAB_MODE,count=Number(process.env.LAB_COUNT),trials=10;
if(!['mesh','speaker'].includes(mode)||![2,4,6,8,10].includes(count))throw Error('invalid configuration');
const dir=path.join('phase6-results',mode+'-'+count);fs.mkdirSync(dir,{recursive:true});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function run(i){
 const file=path.join(dir,'trial-'+String(i).padStart(2,'0'));fs.rmSync('voice-lab-result.json',{force:true});
 const log=fs.openSync(file+'.log','w'),start=Date.now();
 let timedOut=false,spawnError=null;
 const child=spawn(process.execPath,['voice-lab/qa.cjs'],{env:{...process.env,LAB_MODE:mode,LAB_COUNT:String(count)},stdio:['ignore',log,log],detached:true});
 const kill=()=>{if(child.pid)try{process.kill(-child.pid,'SIGKILL');}catch(e){if(e.code!=='ESRCH')console.error(e.message);}};
 const timer=setTimeout(()=>{timedOut=true;kill();},180000);
 let status;try{status=await new Promise(resolve=>{child.on('error',e=>{spawnError=e.message;});child.on('close',(code,signal)=>resolve({code,signal}));});}finally{clearTimeout(timer);kill();fs.closeSync(log);}
 let raw=null,parseError=null;try{raw=JSON.parse(fs.readFileSync('voice-lab-result.json','utf8'));}catch(e){parseError=e.message;}
 if(raw)fs.writeFileSync(file+'.json',JSON.stringify(raw,null,2));
 const ok=!timedOut&&!spawnError&&status.code===0&&raw?.ok===true&&raw?.mode===mode&&raw?.count===count&&raw?.samples?.length===3;
 const entry={trial:i,ok,elapsedMs:Date.now()-start,timedOut,spawnError,parseError,...status,turns:raw?.samples?.map(s=>({speaker:s.speaker,acceptanceMs:s.elapsedMs,heard:s.heard.length,maxConnectMs:Math.max(0,...s.clients.flatMap(c=>c.links.map(l=>l.connectMs||0))),packets:s.clients.flatMap(c=>c.links).reduce((a,l)=>a+l.packets,0),lost:s.clients.flatMap(c=>c.links).reduce((a,l)=>a+l.lost,0)}))||[]};
 console.log('PHASE6 TRIAL',JSON.stringify({mode,count,...entry}));return entry;
}
(async()=>{const entries=[];for(let i=1;i<=trials;i++){entries.push(await run(i));fs.writeFileSync(path.join(dir,'summary.json'),JSON.stringify({mode,count,trials,entries,passed:entries.filter(x=>x.ok).length},null,2));await wait(500);}console.log('PHASE6 CONFIG',mode,count,entries.filter(x=>x.ok).length+'/'+trials);})().catch(e=>{console.error(e);process.exitCode=1;});