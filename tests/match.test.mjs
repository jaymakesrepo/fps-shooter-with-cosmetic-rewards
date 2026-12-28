// Runs whole matches with no drawing and reports how they went.
const N=+process.argv[2]||3, seed0=+process.argv[3]||1, withYou=process.argv[4]==='you', skill=process.argv[5]||'choppy';
const { Terrain } = await import('../src/terrain.js'); const { World } = await import('../src/world.js'); const { Nav } = await import('../src/nav.js'); const { Game } = await import('../src/game.js');
const T=new Terrain(), W=new World(T), nav=new Nav(T,W); for(const _ of nav.build(-20,-10));
const agg={}; let durs=[];
for(let m=0;m<N;m++){
  const t0=performance.now(); const g=new Game({T,W,nav,seed:seed0+m,skill,you:withYou}); const setup=performance.now()-t0; const ev={}; const how={}; const curve={}; let steps=0, stuck=0, bad=0, maxStep=0, seaDeaths=0, dist=[]; const lastPos=new Map(); const you=g.you;
  while(!g.over && g.t<460){ const s0=performance.now(); if(you&&you.state==='bell'){ you.in.mx=0.3; you.in.mz=-0.2; } g.step(1/60); const q=performance.now()-s0; if(q>maxStep) maxStep=q; steps++;
    for(const e of g.events){ ev[e.type]=(ev[e.type]||0)+1; if(e.type==='down'){ const k=e.how||'?'; how[k]=(how[k]||0)+1; if(e.how==='sea') seaDeaths++; dist.push(e.dist); } } g.events.length=0;
    const c=Math.floor(g.clock/30)*30; curve[c]??=g.alive;
    for(const a of g.actors) if(a.alive&&a.state==='live'){ if(!isFinite(a.x+a.y+a.z)||a.y<T.height(a.x,a.z)-0.6){ bad++; if(bad<4) console.log('  bad pos',a.name,a.x.toFixed(1),a.y.toFixed(1),a.z.toFixed(1),'ground',T.height(a.x,a.z).toFixed(1)); } if(steps%120===0&&!a.you){ const p=lastPos.get(a.id); if(p&&Math.hypot(p[0]-a.x,p[1]-a.z)<0.4&&!a.use) stuck++; lastPos.set(a.id,[a.x,a.z]); } }
  }
  const ms=performance.now()-t0; durs.push(g.clock); const w=g.winner; const sh=g.actors.reduce((s,a)=>s+a.stats.shots,0), hi=g.actors.reduce((s,a)=>s+a.stats.hits,0);
  console.log(`match ${m+1}: over=${g.over} clock=${g.clock.toFixed(0)}s winner=${w?.name} (${w?.stats.kills} kills) setup ${setup.toFixed(0)}ms sim ${ms.toFixed(0)}ms avg ${(ms/steps).toFixed(3)}ms max ${maxStep.toFixed(1)}ms`);
  console.log('   alive', JSON.stringify(curve),' how',JSON.stringify(how)); console.log('   shots',sh,'hit',(hi/sh*100).toFixed(0)+'%','idle samples',stuck,'bad',bad,'dist avg',(dist.reduce((a,b)=>a+b,0)/dist.length).toFixed(0),' ',JSON.stringify(ev));
  if(you) console.log('   you: place',you.place,'hp',you.hp,'lasted',you.endT?.toFixed(0));
}
console.log('mean length',(durs.reduce((a,b)=>a+b,0)/durs.length).toFixed(0));
