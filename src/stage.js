// The display room: a patch of sea floor under moving light, used for the locker,
// the prize-giving, and the small pictures of each weapon and each diver.
import * as THREE from 'three';
import { Divers } from './divers.js';
import { gun, prop } from './guns.js';
import { Kit } from './kit.js';
import { material, SEA_GLSL, U } from './materials.js';
import { damp, easeInOut, easeOut, sat } from './util.js';

const HOME = new THREE.Vector3(0, 0, 500);   // the bay it is lit for
const PROPS = { small: 'small', big: 'big', wrap: 'wrap', med: 'med', charge: 'charge', wall: 'wallkit', pearl: 'pearl' };
const figure = (skin) => ({ id: 0, x: HOME.x, y: HOME.y, z: HOME.z, yaw: Math.PI + 0.45, pitch: 0, vx: 0, vz: 0, h: 1.75, ground: true, state: 'live', suitId: 19, skin, cheer: 0, aimT: 0, slashT: 0, useT: 0, shotT: 9, reloadT: 0, slideT: 0, gun: null, finish: '', tier: 0 });

export class Stage {
  constructor(renderer, env) {
    this.r = renderer;
    this.scene = new THREE.Scene(); this.scene.environment = env; this.scene.environmentIntensity = 1.15;
    this.cam = new THREE.PerspectiveCamera(30, 1.6, 0.02, 60);
    this.root = new THREE.Group(); this.root.position.copy(HOME); this.scene.add(this.root);
    const key = new THREE.DirectionalLight(0xfff0d6, 3.4); key.position.set(-2.2, 4, 3.4).add(HOME); key.target.position.copy(HOME);
    const rim = new THREE.DirectionalLight(0x6fe0ff, 3.2); rim.position.set(2.6, 1.6, -3.2).add(HOME); rim.target.position.copy(HOME);
    this.warm = new THREE.PointLight(0xffc060, 0, 4, 1.6); this.warm.position.set(0, 0.75, -0.7); this.root.add(this.warm);
    this.scene.add(key, key.target, rim, rim.target);
    this.#room();
    this.items = [];
  }

  #room() {
    const m = new THREE.ShaderMaterial({
      uniforms: { ...U }, side: THREE.BackSide, depthWrite: false,
      vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 vD; ${SEA_GLSL}
        void main(){ vec3 d=normalize(vD); float a=atan(d.x,-d.z), h=d.y;
          vec3 c=mix(vec3(.004,.030,.040),vec3(.020,.190,.200),smoothstep(-.12,.75,h));
          float s=texture2D(uDetB,vec2(a*.9+h*.22+uTime*.004,h*.05+uTime*.006)).a*texture2D(uDetA,vec2(a*.5-uTime*.007,.2)).b;
          c+=vec3(.10,.42,.38)*pow(s,1.6)*smoothstep(-.1,.6,h)*1.9; c+=vec3(.10,.30,.27)*exp(-pow(a*1.5,2.)-pow((h-.10)*3.2,2.))*.55;
          gl_FragColor=vec4(c,1.); }`,
    });
    const b = new THREE.Mesh(new THREE.SphereGeometry(24, 32, 20), m); b.renderOrder = -5; this.root.add(b); this.room = b;
    const f = new THREE.ShaderMaterial({
      uniforms: { ...U, uGlow: { value: 0 } },
      vertexShader: 'varying vec2 vP; varying vec3 vW; void main(){ vP=position.xz; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: `varying vec2 vP; varying vec3 vW; uniform float uGlow; ${SEA_GLSL}
        void main(){ vec2 p=vP; vec4 rp=texture2D(uDetB,mat2(.86,.5,-.5,.86)*p*.30), g=texture2D(uDetA,p*.9), g2=texture2D(uDetA,p*.13); float d=length(p);
          vec3 sand=vec3(.40,.29,.20)*(.55+.55*rp.b)*(.75+.5*g.b); vec3 n=normalize(vec3((rp.r-.5)*1.5+(g.r-.5)*.4,1.,(rp.g-.5)*1.5+(g.g-.5)*.4));
          float li=max(dot(n,normalize(vec3(-.45,.8,.55))),0.); vec3 c=sand*(li*.62+.17)*vec3(.78,1.,.98); c+=sand*caustic(p*2.2)*1.7*vec3(.8,1.,.9);
          c+=sand*vec3(1.,.62,.22)*uGlow*1.6/(1.+d*d*3.); c*=.7+.4*g2.b;
          gl_FragColor=vec4(mix(c,vec3(.010,.085,.095),smoothstep(1.4,7.5,d)),1.); }`,
    });
    const g = new THREE.CircleGeometry(12, 48); g.rotateX(-Math.PI / 2); this.floor = new THREE.Mesh(g, f); this.root.add(this.floor);
    this.chest = new THREE.Group(); const mat = material('prop'); this.base = new THREE.Mesh(prop('chest'), mat); this.lid = new THREE.Mesh(prop('lid'), mat); this.lid.position.set(0, 0.49, -0.31); this.chest.add(this.base, this.lid); this.root.add(this.chest); this.chest.visible = false; this.chest.scale.setScalar(0.92);
  }

  model(id, finish = '') {
    const G = new THREE.Group(), box = new THREE.Box3();
    if (PROPS[id]) { // small things sit at an angle so you can see their shape
      const m = new THREE.Mesh(prop(PROPS[id]), material('prop')), t = new THREE.Group(); m.geometry.computeBoundingBox(); m.geometry.boundingBox.getCenter(m.position).negate(); t.add(m); t.rotation.set(id === 'pearl' ? 0 : 0.1, { wall: 1.0, pearl: 1.25 }[id] ?? 0.75, id === 'pearl' ? -0.3 : -0.42, 'ZYX'); G.add(t); const s = m.geometry.boundingBox.getSize(new THREE.Vector3()).length(); G.userData = { len: s, size: new THREE.Vector3(s * 0.84, s * 0.8, s * 0.84) }; return G;
    }
    const o = gun(id, finish);
    for (const [name, d] of o.parts) {
      const m = new THREE.Mesh(d.geo || (d.geo = Kit.toGeometry(d)), material('view'));
      if ((name === 'bolt' || name === 'pump') && o.info[name]) m.position.set(...o.info[name]);
      G.add(m); d.geo.computeBoundingBox(); box.union(d.geo.boundingBox.clone().translate(m.position));
    }
    const c = box.getCenter(new THREE.Vector3()); for (const m of G.children) m.position.sub(c);
    const s = box.getSize(new THREE.Vector3()); G.userData = { len: Math.max(s.z, s.y * 1.7), size: s };
    return G;
  }

  // A side-on picture on a clear background.
  thumb(id, finish = '', w = 300, h = 120) {
    const q = this.#studio(w, h), left = id === 'sprat', G = this.model(id, finish), fit = Math.max(G.userData.size.z / (w / h), G.userData.size.y * 1.12) * 0.56, a = w / h;   // the sprat's magazine sticks out on the left
    G.position.copy(HOME); q.cam.left = -fit * a; q.cam.right = fit * a; q.cam.top = fit; q.cam.bottom = -fit; q.cam.position.set(HOME.x + (left ? -3 : 3), HOME.y + 0.18, HOME.z); q.cam.lookAt(HOME); q.cam.updateProjectionMatrix(); q.sc.add(G);
    const c = this.#snap(q.sc, q.cam); q.sc.remove(G); if (!left) return c;
    const g = c.getContext('2d'); g.globalCompositeOperation = 'copy'; g.translate(w, 0); g.scale(-1, 1); g.drawImage(c, 0, 0); return c;
  }
  // Head and shoulders of a diver in one of the skins. Taken with a roughly grown octopus, which is plenty at this size.
  portrait(skin, w = 128) {
    this.#studio(w, w); this.crew ||= new Divers(this.scene, 1); const { crew, scene, cam } = this, hide = [this.room, this.floor, this.chest, ...this.items.map((i) => i.spin)], was = hide.map((o) => o.visible); for (const o of hide) o.visible = false; if (skin) crew.wear(skin, 0.026);
    const d = figure(skin); d.yaw = Math.PI + 0.5; for (let i = 0; i < 24; i++) crew.update(1 / 20, 3 + i / 20, [d], null); const up = { flapjack: -0.06, ring: -0.03, blanket: 0.05, kraken: 0.03, '': -0.17 }[skin] || 0; cam.clearViewOffset(); cam.fov = 24; cam.aspect = 1; cam.position.set(0, 1.8 + up, 2.62 - (skin ? 0 : 0.55)).add(HOME); cam.lookAt(HOME.x, HOME.y + 1.72 + up, HOME.z); cam.updateProjectionMatrix();
    const c = this.#snap(scene, cam); crew.update(0, 0, [], null); hide.forEach((o, i) => (o.visible = was[i])); if (skin) crew.drop(skin); return c;
  }
  // Somewhere to take pictures: a double-size buffer, and a pass that shrinks it and gives it the same tones as the game.
  #studio(w, h) {
    if (this.tq && (this.tq.w !== w || this.tq.h !== h)) this.freeThumbs(); if (this.tq) return this.tq;
    const q = (this.tq = { w, h, rt: new THREE.WebGLRenderTarget(w * 2, h * 2, { type: THREE.HalfFloatType, samples: 4 }), out: new THREE.WebGLRenderTarget(w, h), sc: new THREE.Scene(), cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 10), fs: new THREE.Scene() });
    q.sc.environment = this.scene.environment; const a = new THREE.DirectionalLight(0xfff2dc, 4); a.position.set(3, 5, 2); const b = new THREE.DirectionalLight(0x9fe8ff, 2.4); b.position.set(1, -2, -5); q.sc.add(a, b);
    q.mat = new THREE.ShaderMaterial({ uniforms: { t: { value: q.rt.texture }, px: { value: new THREE.Vector2(0.5 / w, 0.5 / h) } }, depthTest: false, vertexShader: 'varying vec2 u; void main(){ u=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'uniform sampler2D t; uniform vec2 px; varying vec2 u; void main(){ vec4 c=(texture2D(t,u+px*.5)+texture2D(t,u-px*.5)+texture2D(t,u+vec2(px.x,-px.y)*.5)+texture2D(t,u+vec2(-px.x,px.y)*.5))*.25; vec3 v=c.rgb/max(c.a,.001); v*=1.05; v=clamp((v*(2.51*v+.03))/(v*(2.43*v+.59)+.14),0.,1.); gl_FragColor=vec4(pow(v,vec3(1./2.2)),c.a); }' });
    q.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), q.mat); q.mesh.frustumCulled = false; q.fs.add(q.mesh); q.buf = new Uint8Array(w * h * 4); return q;
  }
  #snap(scene, cam) {
    const { r, tq: q } = this, { w, h } = q, keep = U.uTide.value.z, amb = U.uAmb.value.clone(), tm = U.uTime.value; U.uTide.value.z = 1e4; U.uAmb.value.set(1, 1, 1); U.uTime.value = 1.1;
    const cc = r.getClearColor(new THREE.Color()), ca = r.getClearAlpha(), au = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.setClearColor(0, 0); r.setRenderTarget(q.rt); r.clear(); r.render(scene, cam); r.setRenderTarget(q.out); r.clear(); r.render(q.fs, q.cam);
    r.readRenderTargetPixels(q.out, 0, 0, w, h, q.buf); r.setRenderTarget(null); r.setClearColor(cc, ca); r.shadowMap.autoUpdate = au; U.uTide.value.z = keep; U.uAmb.value.copy(amb); U.uTime.value = tm;
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), im = g.createImageData(w, h);
    for (let y = 0; y < h; y++) im.data.set(q.buf.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
    g.putImageData(im, 0, 0); return c;
  }
  freeThumbs() { if (this.tq) { this.tq.rt.dispose(); this.tq.out.dispose(); this.tq.mat.dispose(); this.tq = null; } }

  // A whole diver, standing on the sea floor, in place of the weapons. happy: arms up for a moment.
  dress(skin, happy = false) { this.show([]); this.crew ||= new Divers(this.scene, 1); const yaw = this.who?.yaw; this.who = figure(skin); if (yaw !== undefined) this.who.yaw = yaw; this.joy = happy ? 2.2 : 0; }
  // list: [{id, finish}]. chest: rise up out of an opening chest first.
  show(list, { chest = false } = {}) {
    if (this.who) { this.who = null; this.crew.update(0, 0, [], null); } for (const i of this.items) this.root.remove(i.spin);
    this.items = list.map((d, n) => {
      const m = this.model(d.id, d.finish), spin = new THREE.Group(), k = ((list.length > 1 ? 0.8 : 0.92) * (d.finish ? 1.16 : d.id === 'pearl' ? 0.7 : 1)) / m.userData.len; m.scale.setScalar(k); m.rotation.y = Math.PI / 2; spin.add(m); this.root.add(spin);
      return { ...d, spin, m, k, n, hot: 0, yaw: 0, grab: 0 };
    });
    this.chest.visible = chest; this.t0 = -1; this.pick = -1; this.useChest = chest; this.lid.rotation.x = 0;
  }

  // focus: index of the item under the pointer. wide: more than one side by side.
  update(t, dt, { focus = -1, chosen = -1, aspect = 1.6, lift = 0, drag = 0, small = 1 } = {}) {
    if (this.t0 < 0) this.t0 = t;
    const e = t - this.t0, n = this.items.length, open = this.useChest ? easeInOut(sat((e - 0.35) / 0.9)) : 1, tall = aspect < 1;
    if (this.useChest) { this.lid.rotation.x = -open * 1.85; this.chest.position.set(0, (1 - easeOut(sat(e / 0.5))) * -0.5, -0.75); }
    this.warm.intensity = this.useChest ? open * 3.2 : 0; this.floor.material.uniforms.uGlow.value = this.useChest ? open : 0.25;
    if (this.who) { this.#portray(t, dt, { aspect, lift, drag, small }); return; }
    const dist = tall ? 3.3 : 2.1 * Math.max(1, (n > 1 ? 1.8 : 1.45) / aspect), cy = this.useChest ? 0.86 : 0.55;
    this.cam.aspect = aspect; this.cam.fov = 34; this.cam.position.set(Math.sin(t * 0.13) * 0.09, cy + 0.12 + Math.sin(t * 0.21) * 0.02, dist).add(HOME); this.cam.lookAt(HOME.x, HOME.y + cy - 0.06, HOME.z);
    this.cam.setViewOffset(1000, 1000 / aspect, 0, (lift * 1000) / aspect, 1000, 1000 / aspect);
    this.items.forEach((o, i) => {
      const up = this.useChest ? easeOut(sat((e - 0.9 - i * 0.18) / 0.9)) : easeOut(sat(e / 0.45)), gap = tall ? 0 : 1.22, off = n > 1 ? i - (n - 1) / 2 : 0;
      o.hot = damp(o.hot, focus === i || chosen === i ? 1 : 0, 8, dt); const gone = chosen >= 0 && chosen !== i ? 1 : 0; o.out = damp(o.out || 0, gone, 5, dt); o.in = damp(o.in || 0, chosen === i ? 1 : 0, 4, dt);
      const x = off * gap * (1 - o.in), y = cy + (tall && n > 1 ? -off * 0.46 * (1 - o.in) : 0) + Math.sin(t * 1.3 + i * 2) * 0.012;
      o.yaw += dt * (0.55 + o.hot * 0.5) + drag; o.spin.position.set(x * up, 0.42 + (y + (this.useChest ? 0.08 : 0) - 0.42) * up - o.out * 0.7, this.useChest ? -0.7 + 0.8 * up + o.in * 0.35 : 0.1 + o.hot * 0.06);
      o.spin.rotation.set(0.10 + Math.sin(t * 0.7) * 0.04, Math.sin(o.yaw * 0.6) * 0.75 + drag, -0.10); o.spin.scale.setScalar((0.35 + 0.65 * up) * (1 + o.hot * 0.07 + o.in * 0.25) * (1 - o.out) * (tall ? 0.95 : small));
    });
  }
  // The diver turns slowly on the spot, or as fast as you drag.
  #portray(t, dt, { aspect, lift, drag, small }) {
    const d = this.who, tall = aspect < 1, D = tall ? 5.1 : 4.05 / small; this.joy = Math.max(0, this.joy - dt); d.cheer = this.joy > 0 ? 1 : 0; d.yaw += dt * 0.32 * (d.cheer ? 0 : 1) + drag * 0.9; this.warm.intensity = 0; this.floor.material.uniforms.uGlow.value = 0.25;
    this.cam.aspect = aspect; this.cam.fov = 34; this.cam.position.set(Math.sin(t * 0.13) * 0.09, 1.32 + Math.sin(t * 0.21) * 0.02, D).add(HOME); this.cam.lookAt(HOME.x, HOME.y + 1.16, HOME.z); this.cam.setViewOffset(1000, 1000 / aspect, 0, (lift * 1000) / aspect, 1000, 1000 / aspect); this.crew.update(dt, t, [d], null);
  }
  // Where item i sits on screen, in 0..1.
  at(i) { const v = this.items[i].spin.getWorldPosition(new THREE.Vector3()).project(this.cam); return [v.x * 0.5 + 0.5, 0.5 - v.y * 0.5]; }

  render(post, t) {
    const keep = U.uTide.value.z, amb = U.uAmb.value.clone(), ao = post.ao; U.uTide.value.z = 1e4; U.uAmb.value.set(1, 1, 1); U.uTime.value = t; post.ao = false; post.render(this.scene, this.cam, t); post.ao = ao; U.uTide.value.z = keep; U.uAmb.value.copy(amb);
  }
}
