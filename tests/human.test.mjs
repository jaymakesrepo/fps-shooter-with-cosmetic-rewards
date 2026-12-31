// How often would a person win? A stand-in player with their own eyes and hands against rivals at a given level.
// WAYS=mix or WAYS=rush and so on: the rivals and the boss go about it the way Claude might have told them to (see mind.js).
const [,,seed0='1',N='4',skill='choppy',who='average']=process.argv;
const { Terrain } = await import('../src/terrain.js'); const { World } = await import('../src/world.js'); const { Nav } = await import('../src/nav.js'); const { Game } = await import('../src/game.js'); const { ACT, Brain, WAY } = await import('../src/bots.js');
const { SKILL } = await import('../src/data.js'); if(process.env.TUNE) Object.assign(SKILL[skill], JSON.parse(process.env.TUNE));
const P={ beginner:{err:1.7,react:.75,burst:.8,sight:1,toYou:1,onYou:9}, average:{err:1.0,react:.42,burst:1.1,sight:1.1,toYou:1,onYou:9}, good:{err:.5,react:.28,burst:1.5,sight:1.25,toYou:1,onYou:9} }[who];
const T=new Terrain(), W=new World(T), nav=new Nav(T,W); for(const _ of nav.build(-20,-10));
let wins=0; const pl=[], kl=[], tm=[];
for(let m=0;m<+N;m++){ const g=new Game({T,W,nav,seed:+seed0+m*7,skill,you:true}), y=g.you; const px=new Proxy(g,{get(t,k){ if(k==='skill') return P; const v=t[k]; return typeof v==='function'&&k!=='r'?v.bind(t):v; }, set(t,k,v){ t[k]=v; return true; }}); const b=new Brain(px,y); b.skillK=1; b.nerve=1; y.auto=b; let spot=null; { const how=process.env.WAYS, pick=(L)=>L[Math.floor(Math.random()*L.length)]; if(how){ for(const a of g.actors) if(a.brain&&a!==g.boss) a.brain.way=how==='mix'?pick(Object.keys(WAY)):how; g.boss.brain.stages=[0,1,2].map(()=>({move:pick(ACT.move),gun:pick(ACT.gun),extra:pick(ACT.extra),say:''})); } }
  while(!g.over&&g.t<460&&(y.alive)){ if(y.state==='bell'){ spot??=[(Math.random()-.5),(Math.random()-.5)]; y.in.mx=spot[0]; y.in.mz=spot[1]; } else b.think(1/60); g.step(1/60); g.events.length=0; }
  const won=y.alive&&g.over; if(won) wins++; pl.push(won?1:y.place); kl.push(y.stats.kills); tm.push(Math.round(y.endT??g.clock)); }
console.log(JSON.stringify({skill,who,N:+N,wins,places:pl,kills:kl,time:tm}));
