// The display room: a patch of sea floor under moving light, used for the locker,
// the prize-giving, and the small pictures of each weapon and each diver.
import * as THREE from 'three';
import { Divers } from './divers.js';
import { isOcto, personOf } from './data.js';
import { gun, keyOf, prop } from './guns.js';
import { Kit } from './kit.js';
import { material, SEA_GLSL, U } from './materials.js';
import { MOVES } from './moves.js';
import { bit, forget, shape } from './person.js';
import { clamp, damp, easeInOut, easeOut, lerp, sat } from './util.js';

const HOME = new THREE.Vector3(0, 0, 500);   // the bay it is lit for
const PROPS = { small: 'small', big: 'big', wrap: 'wrap', med: 'med', charge: 'charge', wall: 'wallkit', pearl: 'pearl', bell: 'bell', wake: 'wake' }, TALL = { suit: 1, move: 1, emote: 1 }, ACT = { move: 1, emote: 1 };   // things shown as themselves, and things shown on a diver
const POSE = { pearl: [0, 1.25, -0.3], bell: [0.04, 0.3, -0.12], wake: [0, 0.3, 0], wall: [0.1, 1, -0.42] }, ANGLE = [0.1, 0.75, -0.42];
const HEAD = { snug: [-0.15, 1.5], clawd: [-1.15, 3.35], spark: [-0.13, 1.62], prompt: [-0.13, 1.62], juno: [-0.155, 1.3], wick: [-0.16, 1.3], dogfish: [-0.165, 1.32], tansy: [-0.15, 1.36], bea: [-0.175, 1.28], nim: [-0.17, 1.4], kettle: [-0.15, 1.52], oona: [-0.17, 1.4], tollan: [-0.17, 1.42], pickle: [-0.12, 1.5], sprocket: [-0.105, 1.62], moss: [-0.17, 1.5], quill: [-0.12, 1.52], marlow: [-0.17, 1.42], cobble: [-0.125, 1.62], hob: [-0.12, 1.55] };   // for the pictures of people: how far their middle is from an octopus's, and how close to stand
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

  // A figurine: a whole diver, small, wearing the suit or doing the move. There are never more than two, so they are kept.
  #doll(n, id, finish) {
    const o = ((this.dolls ||= [])[n] ||= (() => { const at = new THREE.Group(); at.position.y = -0.95; return { at, crew: new Divers(at, 1) }; })()), G = new THREE.Group(), d = Object.assign(figure(id === 'suit' ? `${finish}-suit` : ''), { x: 0, y: 0, z: 0, yaw: 0, cheer: ACT[id] || 0, move: finish });
    G.add(o.at); G.userData = { len: 1.9, size: new THREE.Vector3(0.8, 1.9, 0.8), doll: true, tick: (dt, t, on) => { d.moveT = (d.moveT || 0) + dt; o.crew.update(dt, t, on ? [d] : [], null); } }; return G;
  }
  model(id, finish = '', n = 0) {
    if (TALL[id]) return this.#doll(n, id, finish);
    const G = new THREE.Group(), box = new THREE.Box3();
    if (PROPS[id]) { // small things sit at an angle so you can see their shape
      const m = new THREE.Mesh(prop(keyOf(PROPS[id], finish)), material('prop')), t = new THREE.Group(); m.geometry.computeBoundingBox(); m.geometry.boundingBox.getCenter(m.position).negate(); t.add(m); t.rotation.set(...(POSE[id] || ANGLE), 'ZYX'); G.add(t); const s = m.geometry.boundingBox.getSize(new THREE.Vector3()).length(); G.userData = { len: s, size: new THREE.Vector3(s * 0.84, s * 0.8, s * 0.84) }; return G;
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
    if (TALL[id]) return this.portrait(id === 'suit' ? `${finish}-suit` : '', w, h, ACT[id] ? finish : null);
    const q = this.#studio(w, h), left = id === 'sprat', G = this.model(id, finish), a = w / h, big = id === 'bell' || id === 'wake', B = big && new THREE.Box3().setFromObject(G, true), z = big ? B.getSize(new THREE.Vector3()) : G.userData.size, fit = Math.max(z.z / a, z.y * (big ? 1 : 1.12)) * (big ? 0.515 : 0.56); if (big) G.children[0].position.sub(B.getCenter(new THREE.Vector3()));   // the sprat's magazine sticks out on the left
    G.position.copy(HOME); q.cam.left = -fit * a; q.cam.right = fit * a; q.cam.top = fit; q.cam.bottom = -fit; q.cam.position.set(HOME.x + (left ? -3 : 3), HOME.y + 0.18, HOME.z); q.cam.lookAt(HOME); q.cam.updateProjectionMatrix(); q.sc.add(G);
    const c = this.#snap(q.sc, q.cam); q.sc.remove(G); if (!left) return c;
    const g = c.getContext('2d'); g.globalCompositeOperation = 'copy'; g.translate(w, 0); g.scale(-1, 1); g.drawImage(c, 0, 0); return c;
  }
  // Head and shoulders of a diver in one of the skins. Taken with a roughly grown octopus, which is plenty at this size.
  // On a wider picture, more of the diver; on a tall one all of it, and with a move too, caught in the middle of the act.
  portrait(skin, w = 128, h = w, move = null) {
    const oct = isOcto(skin), who = personOf(skin), whole = w !== h, { tall, wide } = h > w && who ? shape(skin, 0.55) : { tall: 0, wide: 0 }; this.#studio(w, h); this.crew ||= new Divers(this.scene, 1); const { crew, scene, cam } = this, hide = [this.room, this.floor, this.chest, ...this.items.map((i) => i.spin)], was = hide.map((o) => o.visible); for (const o of hide) o.visible = false; if (oct) crew.wear(skin, 0.026);
    const d = figure(skin), M = move && MOVES[move]; d.yaw = Math.PI + 0.5; if (M) Object.assign(d, { cheer: 1, move, yaw: Math.PI + 0.7 }); for (let i = 0; i < 24; i++) { d.moveT = M ? Math.max(0, M.at - (23 - i) / 20) : 0; crew.update(1 / 20, 3 + i / 20, [d], null); }
    const [up, near] = oct ? [{ flapjack: -0.06, ring: -0.03, blanket: 0.05, kraken: 0.03 }[skin] || 0, 2.62] : HEAD[skin] || [-0.17, 2.07], mid = tall ? tall / 2 - 0.02 : M ? 0.96 + M.pose(M.at).y : whole ? 1.28 : 1.72 + up, far = tall ? Math.max(tall * 2.55, who.small ? wide * 3.2 : 0) : M ? 5.1 * (M.near || 1) : whole ? 3.5 : near; cam.clearViewOffset(); cam.fov = 24; cam.aspect = w / h; cam.position.set(0, mid + (whole ? 0.12 : 0.08), far).add(HOME); cam.lookAt(HOME.x, HOME.y + mid, HOME.z); cam.updateProjectionMatrix();
    const c = this.#snap(scene, cam); crew.update(0, 0, [], null); hide.forEach((o, i) => (o.visible = was[i])); if (oct || who) crew.drop(skin); return c;
  }
  // Is this somebody whose picture can be taken at once? If not, they are a piece nearer to it each time you ask.
  knows(skin) { return !personOf(skin) || !!bit(skin, 0.55); }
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

  // A whole diver, standing on the sea floor, in place of the weapons. Somebody new starts out facing you, and people toward the light. happy: arms up for a moment. move: a victory move, over and over.
  dress(skin, happy = false, move = null) { const yaw = this.who?.skin === skin ? this.who.yaw : undefined; this.show([]); this.crew ||= new Divers(this.scene, 1); this.who = figure(skin); if (personOf(skin)) { this.who.yaw = Math.PI - 0.5; this.sharp = [skin, ...(this.sharp || []).filter((id) => id !== skin)]; for (const id of this.sharp.splice(2)) { this.crew.drop(id); forget(id, 1); } } if (move) Object.assign(this.who, { move, moveT: 0 }); if (yaw !== undefined) this.who.yaw = yaw; this.joy = move ? 1e9 : happy ? 2.2 : 0; }
  // list: [{id, finish}]. chest: rise up out of an opening chest first.
  show(list, { chest = false } = {}) {
    if (this.who) { this.who = null; this.crew.update(0, 0, [], null); } for (const i of this.items) { i.m.userData.tick?.(0, 0, false); this.root.remove(i.spin); }
    this.items = list.map((d, n) => {
      const m = this.model(d.id, d.finish, n), u = m.userData, spin = new THREE.Group(), k = Math.min(((list.length > 1 ? 0.8 : 0.92) * (u.doll ? 0.88 : d.id === 'bell' ? 0.78 : d.finish ? 1.16 : d.id === 'pearl' ? 0.7 : 1)) / u.len, u.doll ? 9 : 0.62 / u.size.y); m.scale.setScalar(k); m.rotation.y = u.doll ? Math.PI : Math.PI / 2; spin.add(m); this.root.add(spin);
      return { ...d, spin, m, k, n, hot: 0, yaw: 0, grab: 0 };
    });
    // On an upright screen they hang one above the other, each with room for its button.
    for (const o of this.items) o.tall = o.m.userData.size.y * o.k * 0.95 * (o.m.userData.doll && list.length > 1 ? 0.7 : 1); let y = this.items.reduce((s, o) => s + o.tall + 0.24, 0) / 2 - 0.13; for (const o of this.items) { o.rise = list.length > 1 ? y - o.tall / 2 : 0; y -= o.tall + 0.24; }
    this.chest.visible = chest; this.t0 = -1; this.pick = -1; this.useChest = chest; this.lid.rotation.x = 0;
  }

  // focus: index of the item under the pointer. wide: more than one side by side.
  update(t, dt, { focus = -1, chosen = -1, aspect = 1.6, lift = 0, drag = 0, small = 1, room = null } = {}) {
    if (this.t0 < 0) this.t0 = t;
    const e = t - this.t0, n = this.items.length, open = this.useChest ? easeInOut(sat((e - 0.35) / 0.9)) : 1, tall = aspect < 1;
    if (this.useChest) { this.lid.rotation.x = -open * 1.85; this.chest.position.set(0, (1 - easeOut(sat(e / 0.5))) * -0.5, -0.75); }
    this.warm.intensity = this.useChest ? open * 3.2 : 0; this.floor.material.uniforms.uGlow.value = this.useChest ? open : 0.25;
    if (this.who) { this.#portray(t, dt, { aspect, lift, drag, small, room }); return; }
    const dist = tall ? 3.3 : 2.1 * Math.max(1, (n > 1 ? 1.8 : 1.45) / aspect), cy = this.useChest ? 0.86 : 0.55;
    this.cam.aspect = aspect; this.cam.fov = 34; this.cam.position.set(Math.sin(t * 0.13) * 0.09, cy + 0.12 + Math.sin(t * 0.21) * 0.02, dist).add(HOME); this.cam.lookAt(HOME.x, HOME.y + cy - 0.06, HOME.z);
    this.cam.setViewOffset(1000, 1000 / aspect, 0, (lift * 1000) / aspect, 1000, 1000 / aspect);
    this.items.forEach((o, i) => {
      const up = this.useChest ? easeOut(sat((e - 0.9 - i * 0.18) / 0.9)) : easeOut(sat(e / 0.45)), gap = tall ? 0 : 1.22, off = n > 1 ? i - (n - 1) / 2 : 0, { doll, size } = o.m.userData, high = size.y * o.k, room = tall || doll ? 1 : Math.min(1, 0.5 / high), grow = doll ? 0 : tall ? 0.25 : clamp(0.54 / (high * room) - 1, 0, 0.25);   // on a wide screen a tall thing must not reach the words
      o.hot = damp(o.hot, focus === i || chosen === i ? 1 : 0, 8, dt); const gone = chosen >= 0 && chosen !== i ? 1 : 0; o.out = damp(o.out || 0, gone, 5, dt); o.in = damp(o.in || 0, chosen === i ? 1 : 0, 4, dt);
      const x = off * gap * (1 - o.in), y = cy + (tall ? o.rise * (1 - o.in) : doll ? -0.07 : -o.in * 0.5 * Math.max(0, high * room - 0.3)) + Math.sin(t * 1.3 + i * 2) * 0.012;
      o.m.userData.tick?.(dt, t, true); o.yaw += dt * (0.55 + o.hot * 0.5) + drag; o.spin.position.set(x * up, 0.42 + (y + (this.useChest ? 0.08 : 0) - 0.42) * up - o.out * 0.7, this.useChest ? -0.7 + 0.8 * up + o.in * 0.35 : 0.1 + o.hot * 0.06);
      o.spin.rotation.set(0.10 + Math.sin(t * 0.7) * 0.04, Math.sin(o.yaw * 0.6) * 0.75 + drag, -0.10); o.spin.scale.setScalar((0.35 + 0.65 * up) * (1 + o.hot * 0.07 + o.in * grow) * room * (1 - o.out) * (tall ? 0.95 * (doll && n > 1 ? lerp(0.7, 1, o.in) : 1) : doll ? small * 0.84 : small));
    });
  }
  // The diver turns slowly on the spot, or as fast as you drag. People are cut closer here than they are in a dive; the last two stay that way.
  // room: the part of the screen it has to itself, from 0 at the top to 1. It fills that, give or take its feet.
  #portray(t, dt, { aspect, lift, drag, small, room }) {
    const d = this.who, tall = aspect < 1, S = personOf(d.skin) && this.crew.person(d.skin).s, tiny = personOf(d.skin)?.small ? S.tall / 1.75 : 1, mid = (d.move ? 1.28 : S ? 1.13 : 1.2) * tiny; let D = (tall ? 6.3 : 4.4 / small) * (d.move ? 1.16 : 1) * (tiny < 1 ? Math.max(tiny, S.wide / 1.9) : 1);   // tiny: for somebody small we go closer, as far as they are not too wide for it
    if (room) { const free = room[1] - room[0] - 0.012, whole = d.move ? 2.4 * tiny : S ? S.tall + 0.03 : isOcto(d.skin) ? 2.28 : 2.1, high = tiny < 1 ? Math.min(free * 0.82, room[3] * 0.8, (whole * aspect) / (S.wide * 1.12)) : clamp(free / room[2], 0.42, room[3]), a = high / whole, foot = room[0] + 0.012 + Math.max(0, free - high) * (tiny < 1 ? 0.7 : 0.5) + high, f = (this.fit ||= [a, foot]); f[0] = damp(f[0], a, 9, dt); f[1] = damp(f[1], foot, 9, dt); D = 1 / (2 * Math.tan(0.2967) * f[0]); lift = 0.5 + mid * f[0] - f[1]; } else this.fit = null;
    this.joy = Math.max(0, this.joy - dt); d.cheer = this.joy > 0 ? 1 : 0; if (d.move) d.moveT += dt; d.yaw += dt * 0.32 * (d.cheer ? (d.move ? 0.4 : 0) : 1) + drag * 0.9; this.warm.intensity = 0; this.floor.material.uniforms.uGlow.value = 0.25;
    this.cam.aspect = aspect; this.cam.fov = 34; this.cam.position.set(Math.sin(t * 0.13) * 0.09, mid + 0.16 * tiny + Math.sin(t * 0.21) * 0.02, D).add(HOME); this.cam.lookAt(HOME.x, HOME.y + mid, HOME.z); this.cam.setViewOffset(1000, 1000 / aspect, 0, (lift * 1000) / aspect, 1000, 1000 / aspect); this.crew.update(dt, t, [d], null); if (personOf(d.skin)) this.crew.sharpen(d.skin);
  }
  // Where item i sits on screen, in 0..1.
  // Also how far down it reaches.
  at(i) { const o = this.items[i], v = o.spin.getWorldPosition(new THREE.Vector3()), b = v.clone(); b.y -= o.tall / 2; v.project(this.cam); b.project(this.cam); return [v.x * 0.5 + 0.5, 0.5 - v.y * 0.5, 0.5 - b.y * 0.5]; }

  render(post, t) {
    const keep = U.uTide.value.z, amb = U.uAmb.value.clone(), ao = post.ao; U.uTide.value.z = 1e4; U.uAmb.value.set(1, 1, 1); U.uTime.value = t; post.ao = false; this.crew?.send(this.r); post.render(this.scene, this.cam, t); post.ao = ao; U.uTide.value.z = keep; U.uAmb.value.copy(amb);
  }
}
