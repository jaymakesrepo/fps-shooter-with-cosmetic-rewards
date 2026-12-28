// An iPad-sized touch screen whose sound hardware runs at 48 kHz, as nearly all do. node ipad.mjs tag root rate
import { open } from './page.mjs'; const [,,tag,root='',rate='48000']=process.argv;
const init=`{ const A=window.AudioContext; window.AudioContext=class extends A{ constructor(o){ super({...o,sampleRate:${rate}}); } }; }`;
const q=await open({w:1180,h:745,touch:true,quality:'low',init,url:`http://localhost:8123${root}/index.html`}); const {p,run,shot,errs}=q; const mode=()=>p.evaluate(()=>[document.body.dataset.at,app.sound.ctx?.sampleRate,app.sound.ctx?.state]);
await run(1,1/30); await p.evaluate(()=>{ window.__n=0; const r=window.__render; window.__render=(...a)=>{ window.__n++; return r(...a); }; app.post.render=window.__render; });
await p.tap('#dive'); await run(1,1/30); let m=await mode(); console.log(tag,'after 1st tap',JSON.stringify(m)); if(m[0]==='title'){ await p.tap('#dive'); await run(1,1/30); console.log(tag,'after 2nd tap',JSON.stringify(await mode())); }
await p.evaluate(()=>{ if(app.you?.bell) app.you.bell.y=24; }); for(let i=0;i<14;i++){ await run(.4,1/30); if(await p.evaluate(()=>app.mode==='play')) break; } await run(1.5,1/30);
console.log(tag,JSON.stringify(await mode()),'pictures drawn in 5 frames:',await p.evaluate(()=>{ window.__n=0; for(let i=0;i<5;i++) try{ window.paint(); }catch{} return window.__n; })); await p.evaluate(()=>{ try{ window.paint(); }catch{} }); await shot(tag,{still:true}); console.log(tag,'errors',errs.filter(e=>!/KHR/.test(e)).length); await q.b.close();
