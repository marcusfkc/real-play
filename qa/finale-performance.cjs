const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { readFileSync } = require('node:fs');

const rerenders = 100;
const frameBudgetMs = 20;
const memoryBudgetKiB = 32 * 1024;

// Linux CI measures browser, renderer, and GPU processes, including WebKit.
function browserMemoryKiB(root) {
  const children = new Map();
  for (const row of execFileSync('ps', ['-eo', 'pid=,ppid='], { encoding: 'utf8' }).trim().split('\n')) {
    const [pid, parent] = row.trim().split(/\s+/).map(Number);
    if (!children.has(parent)) children.set(parent, []);
    children.get(parent).push(pid);
  }
  let total = 0;
  const pending = [root];
  for (const pid of pending) {
    pending.push(...(children.get(pid) ?? []));
    try {
      const pss = readFileSync('/proc/' + pid + '/smaps_rollup', 'utf8').match(/^Pss:\s+(\d+) kB/m);
      assert(pss, 'Missing proportional set size for PID ' + pid);
      total += Number(pss[1]);
    } catch (error) {
      if (error.code !== 'ENOENT' && error.code !== 'ESRCH') throw error;
    }
  }
  assert(total > 0, 'Browser process memory must be measurable');
  return total;
}

module.exports = async function checkFinalePerformance(page, engine, width, browserPid) {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const metrics = await page.evaluate(async () => {
    const players = s.players.map(player => ({ ...player, final: 2000000 }));
    const history = [{
      round: s.rounds, event: s.event, deals: [],
      rows: players.map(player => ({ id: player.id, action: 'C', delta: 40000 })),
    }];
    const finale = { ...s, players, phase: 'finished', round: s.rounds, deadline: null, history };
    const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));
    const visible = element => {
      const { width, height } = element.getBoundingClientRect();
      return width > 0 && height > 0 && getComputedStyle(element).visibility === 'visible';
    };
    // Warm the portrait cache and discard old animation work from the layout matrix.
    reveal(finale);
    await Promise.all([...document.querySelectorAll('.victory img')].map(image => image.decode()));
    await Promise.all(document.querySelector('#reveal').getAnimations({ subtree: true })
      .map(animation => animation.finished));
    const start = await nextFrame();
    document.querySelector('#reveal').replaceChildren();
    render(finale);
    if (!document.querySelector('#reveal').firstElementChild) reveal(finale);
    const activeAnimations = document.querySelector('#reveal').getAnimations({ subtree: true }).length;
    const frames = [], timeline = [];
    let previous = start;
    const animations = document.querySelector('#reveal').getAnimations({subtree:true});
    const duration = Math.max(2400,...animations.map(a=>a.effect.getComputedTiming().endTime));
    if(!Number.isFinite(duration)||duration>10000)throw Error('Invalid finale animation duration');
    while (previous - start < duration || animations.some(a=>a.playState==='running'||a.playState==='pending')) {
      const now = await nextFrame();
      frames.push(now - previous);
      timeline.push({at:previous-start,ms:now-previous});
      previous = now;
    }
    const segments = Array.from({length:Math.ceil(duration/400)},(_,i)=>{const values=timeline.filter(f=>f.at>=i*400&&f.at<(i+1)*400).map(f=>f.ms).sort((a,b)=>a-b);return {startMs:i*400,count:values.length,p95:values[Math.ceil(values.length*.95)-1],max:values.at(-1),over20:values.filter(v=>v>20).length};});
    frames.sort((a, b) => a - b);
    return {
      segments,
      slowFrames:timeline.filter(f=>f.ms>20),
      activeAnimations,
      duration,
      sampledMs:previous-start,
      frames: frames.length,
      p95: frames[Math.ceil(frames.length * 0.95) - 1],
      max: frames.at(-1),
      visible: [...document.querySelectorAll('.victory,.victoryWinner,.victoryRank')].filter(visible).length,
      overflow: document.documentElement.scrollWidth > innerWidth + 1,
    };
  });

  const repeat = (count, rebuild = false) => page.evaluate(async ({count, rebuild}) => {
    const root = document.querySelector('#reveal');
    const initial = root.querySelectorAll('*').length;
    let bounded = true;
    for (let i = 0; i < count; i++) {
      const previous = root.firstElementChild;
      const fixture = rebuild ? {...s, history: s.history.map((h,j)=>j===s.history.length-1?{...h,rows:h.rows.map((row,k)=>k===0?{...row,delta:row.delta+i+1}:row)}:h)} : s;
      reveal(fixture,{forceRebuild:rebuild});
      bounded &&= rebuild ? root.firstElementChild !== previous : root.firstElementChild === previous;
      // Give the browser a paint opportunity between replacements.
      await new Promise(resolve => requestAnimationFrame(resolve));
      bounded &&= root.querySelectorAll('*').length === initial &&
        root.querySelectorAll('.victorySparks i,.outcomeFx i').length === 32 &&
        root.querySelectorAll('.victory').length === 1;
    }
    await Promise.all(root.getAnimations({ subtree: true }).map(animation => animation.finished));
    return bounded && root.getAnimations({ subtree: true })
      .every(animation => animation.playState === 'finished');
  }, {count, rebuild});
  assert(await repeat(10), 'Warmup DOM and animation counts');
  const beforeKiB = browserMemoryKiB(browserPid);
  assert(await repeat(rerenders), 'Repeated DOM, particle and animation counts');
  const afterKiB = browserMemoryKiB(browserPid);
  assert(await repeat(10, true), 'Warmup distinct settlement rebuilds');
  const rebuildBeforeKiB = browserMemoryKiB(browserPid);
  assert(await repeat(rerenders, true), 'Distinct settlement DOM rebuilds');
  const rebuildAfterKiB = browserMemoryKiB(browserPid);
  const rebuildGrowthKiB = rebuildAfterKiB - rebuildBeforeKiB;
  const growthKiB = afterKiB - beforeKiB;
  const result = { ...metrics, rerenders, beforeKiB, afterKiB, growthKiB, rebuildBeforeKiB, rebuildAfterKiB, rebuildGrowthKiB };
  console.log('P4.6.1 finale metrics', engine, width, JSON.stringify(result));
  assert(metrics.activeAnimations > 0, 'Actual finale animation must run');
  assert.equal(metrics.visible, 21, 'Visible finale, winners and ranks');
  assert(!metrics.overflow, 'Finale has horizontal overflow');
  const failures = [];
  if (metrics.frames < 60 || metrics.p95 > frameBudgetMs) failures.push('frame budget');
  if (growthKiB > memoryBudgetKiB) failures.push('browser PSS budget');
  if (rebuildGrowthKiB > memoryBudgetKiB) failures.push('distinct rebuild browser PSS budget');
  // Production incremental path: retain actual nodes and verify changed values.
  const incremental = count => page.evaluate(async count => {
    const root=document.querySelector('#reveal');
    reveal(s);
    const original=[...root.querySelectorAll('*')];
    const frames=[];
    let previous=await new Promise(resolve=>requestAnimationFrame(resolve));
    for(let i=0;i<count;i++){
      const delta=50000+i*1000;
      const fixture={...s,history:s.history.map((h,j)=>j===s.history.length-1?{...h,rows:h.rows.map((row,k)=>k===0?{...row,delta}:row)}:h)};
      reveal(fixture);
      const nodes=[...root.querySelectorAll('*')];
      if(nodes.length!==original.length||nodes.some((node,j)=>node!==original[j]))throw Error('Incremental node identity');
      if(root.querySelector('.revealDelta').textContent!==fmt(delta))throw Error('Incremental delta content');
      const now=await new Promise(resolve=>requestAnimationFrame(resolve));
      frames.push(now-previous);previous=now;
    }
    frames.sort((a,b)=>a-b);
    return {count,p95:frames[Math.ceil(frames.length*.95)-1],nodes:original.length};
  },count);
  await incremental(10);
  const incrementalBeforeKiB=browserMemoryKiB(browserPid);
  const incrementalMetrics=await incremental(rerenders);
  const incrementalGrowthKiB=browserMemoryKiB(browserPid)-incrementalBeforeKiB;
  console.log('P4.6.1 incremental metrics',engine,width,JSON.stringify({...incrementalMetrics,incrementalGrowthKiB}));
  if(incrementalMetrics.p95>frameBudgetMs)failures.push('incremental frame budget');
  if(incrementalGrowthKiB>memoryBudgetKiB)failures.push('incremental PSS budget');
  // Diagnostic matrix runs AFTER the unchanged acceptance measurements.
  // Each variant replaces the same DOM subtree; browser caches are shared.
  if (engine === 'webkit') {
    for (const mode of ['dom','images','animation','full']) {
      await page.evaluate(({mode}) => {
        const root = document.querySelector('#reveal');
        const template = document.createElement('template');
        template.innerHTML = root.innerHTML;
        const images = mode === 'images' || mode === 'full';
        const motion = mode === 'animation' || mode === 'full';
        if (!images) for (const img of template.content.querySelectorAll('img')) {
          img.removeAttribute('src'); img.removeAttribute('srcset');
        }
        const style = document.createElement('style');
        style.id = 'finale-diagnostic-style';
        if (!motion) style.textContent = '#reveal, #reveal *, #reveal *::before, #reveal *::after { animation: none !important; transition: none !important; }';
        document.head.append(style);
        window.__finaleDiagnostic = template;
        root.replaceChildren(template.content.cloneNode(true));
      }, {mode});
      try {
        const rebuild = count => page.evaluate(async count => {
          const root = document.querySelector('#reveal');
          const template = window.__finaleDiagnostic;
          const expected = template.content.querySelectorAll('*').length;
          let active = 0;
          for (let i=0;i<count;i++) {
            const old = root.firstElementChild;
            root.replaceChildren(template.content.cloneNode(true));
            if (root.firstElementChild === old || root.querySelectorAll('*').length !== expected) throw Error('Diagnostic rebuild invariant');
            await new Promise(resolve => requestAnimationFrame(resolve));
            active = Math.max(active,root.getAnimations({subtree:true}).length);
          }
          return active;
        },count);
        await rebuild(10);
        await page.waitForTimeout(2000);
        const baseline = browserMemoryKiB(browserPid);
        const samples = [];
        let active = 0;
        for (let i=1;i<=4;i++) {
          active = Math.max(active,await rebuild(25));
          samples.push({rebuilds:i*25,pssKiB:browserMemoryKiB(browserPid)});
        }
        await page.waitForTimeout(2500);
        const settledKiB = browserMemoryKiB(browserPid);
        await page.waitForTimeout(5000);
        const idleKiB = browserMemoryKiB(browserPid);
        console.log('P4.6.1 diagnostic',engine,width,JSON.stringify({mode,baseline,samples,settledKiB,idleKiB,active,settledGrowthKiB:settledKiB-baseline,idleGrowthKiB:idleKiB-baseline}));
      } finally {
        await page.evaluate(()=>{
          document.querySelector('#finale-diagnostic-style')?.remove();
          delete window.__finaleDiagnostic;
          document.querySelector('#reveal').replaceChildren();
          reveal(s);
        });
        await page.waitForTimeout(2000);
      }
    }
  }
  return failures.map(failure => engine + ' ' + width + ': ' + failure);
};
