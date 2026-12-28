const t0=performance.now(); const lap=(n)=>console.log(n.padEnd(26), (performance.now()-t0).toFixed(0)+'ms');
const { Terrain, PLACES, R0 } = await import('../src/terrain.js');
const { World } = await import('../src/world.js');
const { Nav } = await import('../src/nav.js');
lap('imports');
const T=new Terrain(); lap('terrain');
let lo=1e9,hi=-1e9; for(const v of T.h){lo=Math.min(lo,v);hi=Math.max(hi,v);} console.log('height range',lo.toFixed(1),hi.toFixed(1),'pools',T.pools.length);
const W=new World(T); lap('world');
let verts=0,tris=0; for(const [k,d] of W.K.parts){ verts+=d.p.length/3; tris+=d.i.length/3; console.log('  part',k.padEnd(9),'verts',d.p.length/3,'tris',d.i.length/3);} 
console.log('verts',verts,'tris',tris,'collision tris',W.bvh.n,'chests',W.chests.length,'spots',W.spots.length,'vents',W.vents.length,'flags',W.flags.length,'kelp',W.kelp.length,'tufts',W.tufts.length,'labels',W.labels.length);
const N=new Nav(T,W); for(const p of N.build(-20,-10)); lap('nav '+N.n);
const start=N.nearest(-20,T.height(-20,-10),-10);
let bad=0; const reach=(o,kind)=>{ const n=N.nearest(o.x,o.y,o.z,2); const ok=n>=0 && Math.hypot(N.x[n]-o.x,N.z[n]-o.z)<2.6 && Math.abs(N.y[n]-o.y)<1.4; if(!ok){bad++; console.log('  not walkable',kind,o.x.toFixed(0),o.y.toFixed(1),o.z.toFixed(0),'ground',T.height(o.x,o.z).toFixed(1),'nearest',n<0?'-':[N.x[n],N.y[n],N.z[n]].map(v=>v.toFixed(1)).join(','));} return ok; };
W.chests.forEach(c=>reach(c,'chest')); W.spots.forEach(c=>reach(c,'spot')); console.log('unreachable',bad,'of',W.chests.length+W.spots.length);
let up=0; for(let i=0;i<N.n;i++) if(N.y[i]-T.height(N.x[i],N.z[i])>1.5) up++; console.log('raised nodes',up);
const t1=performance.now(); let L=0,c=0; for(let k=0;k<200;k++){ const a=(Math.random()*N.n)|0,b=(Math.random()*N.n)|0; const p=N.path(a,b); if(p){L+=p.length;c++;} } console.log('200 paths',(performance.now()-t1).toFixed(0)+'ms','found',c,'avg len',(L/c).toFixed(0));
const h={}; const t2=performance.now(); let hits=0; for(let k=0;k<200000;k++){ const a=Math.random()*6.28; if(W.bvh.ray((Math.random()-.5)*200,2+Math.random()*4,(Math.random()-.5)*200,Math.cos(a),0,Math.sin(a),90,h)) hits++; } console.log('200k rays',(performance.now()-t2).toFixed(0)+'ms hits',hits);
