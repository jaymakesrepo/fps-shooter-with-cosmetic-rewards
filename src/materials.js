// One shared look for the whole world. Everything is lit through the same sea:
// anything beyond the tide ring fades into water, and sunlight that has crossed
// the wall arrives green and rippling.
import * as THREE from 'three';
import { Noise, TAU, sat, smooth } from './util.js';
import { SEA, SIZE, CELLS } from './terrain.js';
import { LIGHT, ON_SAND, ON_STONE, SAND } from './weather.js';

export const SUN = new THREE.Vector3(0.52, 0.66, -0.4).normalize();

// Uniforms shared by reference, so one write updates every material.
export const U = {
  uTime: { value: 0 },
  uTide: { value: new THREE.Vector3(0, 0, 140) },   // centre x, centre z, radius
  uSea: { value: SEA },
  uSun: { value: SUN },
  uDetA: { value: null }, uDetB: { value: null }, uCaus: { value: null },
  uMap: { value: null }, uHgt: { value: null },
  uHaze: { value: 0.0013 },
  uAmb: { value: new THREE.Vector3(1, 1, 1) },
  uWaveH: { value: 1 },
};

// ---- generated textures ------------------------------------------------------
function tex(data, n, aniso = 8) {
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true;
  return t;
}
function packNormal(h, n, k, out) {
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const l = h[y * n + ((x + n - 1) % n)], r = h[y * n + ((x + 1) % n)], u = h[((y + n - 1) % n) * n + x], d = h[((y + 1) % n) * n + x];
    const nx = (l - r) * k, ny = (u - d) * k, q = Math.sqrt(nx * nx + ny * ny + 1), o = (y * n + x) * 4;
    out[o] = (nx / q * 0.5 + 0.5) * 255; out[o + 1] = (ny / q * 0.5 + 0.5) * 255;
  }
}

export function makeTextures() {
  const n = 256, A = new Uint8Array(n * n * 4), B = new Uint8Array(n * n * 4), no = new Noise(21), no2 = new Noise(77);
  // A: stone-like bumps. RG normal, B height, A cell pattern.
  const h = new Float32Array(n * n), cell = new Float32Array(n * n), G = 14, px = [], py = [];
  for (let i = 0; i < G * G; i++) { px.push(no.p[i & 255] / 255); py.push(no2.p[i & 255] / 255); }
  let lo = 9, hi = -9;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n, v = y / n;
    let s = no.fbm(u * 6, v * 6, 5, 6);
    s += (1 - Math.abs(no2.fbm(u * 5, v * 5, 4, 5)) * 2.2) * 0.35;
    h[y * n + x] = s; if (s < lo) lo = s; if (s > hi) hi = s;
    const gx = u * G, gy = v * G, ix = Math.floor(gx), iy = Math.floor(gy);
    let d1 = 9, d2 = 9;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      const cx = ((ix + a + G) % G), cy = ((iy + b + G) % G), k = cy * G + cx;
      const dx = ix + a + px[k] - gx, dy = iy + b + py[k] - gy, d = Math.sqrt(dx * dx + dy * dy);
      if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
    }
    cell[y * n + x] = d2 - d1;
  }
  packNormal(h, n, 14, A);
  for (let i = 0; i < n * n; i++) { A[i * 4 + 2] = ((h[i] - lo) / (hi - lo)) * 255; A[i * 4 + 3] = sat(cell[i] * 1.6) * 255; }
  // B: sand ripples (RG normal, B height) and long streaks for rust, grain and falling water (A).
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n, v = y / n, w = no.fbm(u * 3, v * 3, 3, 3) * 1.5 + no2.fbm(u * 8, v * 8, 2, 8) * 0.3;
    const ph = (v * 9 + w) % 1, t = ph < 0 ? ph + 1 : ph;
    h[y * n + x] = (t < 0.68 ? smooth(0, 0.68, t) : 1 - smooth(0.68, 1, t)) * 0.5 + no.fbm(u * 24, v * 24, 2, 24) * 0.12;
  }
  packNormal(h, n, 9, B);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n, v = y / n, o = (y * n + x) * 4;
    B[o + 2] = sat(h[y * n + x] * 1.5) * 255;
    B[o + 3] = sat(0.5 + no2.fbm(u * 26, v * 2, 4, 2) * 1.35 + no.fbm(u * 9, v * 3, 2, 3) * 0.5) * 255;
  }
  U.uDetA.value = tex(A, n); U.uDetB.value = tex(B, n);

  // Caustics by really bending light: throw a grid of rays through a rippled surface and count where they land.
  const m = 256, acc = new Float32Array(m * m), S = 3, wh = (x, y) => no.fbm(x * 5, y * 5, 3, 5) + 0.35 * no2.fbm(x * 9, y * 9, 2, 9), e = 0.004;
  for (let j = 0; j < m * S; j++) for (let i = 0; i < m * S; i++) {
    const u = i / (m * S), v = j / (m * S), c = wh(u, v), gx = (wh(u + e, v) - c) / e, gy = (wh(u, v + e) - c) / e;
    const X = ((u - gx * 0.0125 + 2) % 1) * m, Y = ((v - gy * 0.0125 + 2) % 1) * m, xi = X | 0, yi = Y | 0, a = X - xi, b = Y - yi;
    acc[yi * m + xi] += (1 - a) * (1 - b); acc[yi * m + ((xi + 1) % m)] += a * (1 - b);
    acc[((yi + 1) % m) * m + xi] += (1 - a) * b; acc[((yi + 1) % m) * m + ((xi + 1) % m)] += a * b;
  }
  const C = new Uint8Array(m * m * 4);
  for (let i = 0; i < m * m; i++) { const q = sat(Math.pow(acc[i] / (S * S), 0.8) * 0.3) * 255; C[i * 4] = C[i * 4 + 1] = C[i * 4 + 2] = q; C[i * 4 + 3] = 255; }
  U.uCaus.value = tex(C, m, 4);
}

// ---- shared shader code ------------------------------------------------------
export const SEA_GLSL = /* glsl */`
uniform float uTime; uniform vec3 uTide; uniform float uSea; uniform vec3 uSun; uniform float uHaze; uniform vec3 uAmb;
uniform sampler2D uDetA; uniform sampler2D uDetB; uniform sampler2D uCaus;

// Metres of water crossed by a ray of length D: the region outside the ring and below the surface.
float waterPath(vec3 ro, vec3 rd, float D){
  float a0=0., b0=D;
  if(abs(rd.y)>1e-4){ float ts=(uSea-ro.y)/rd.y; if(rd.y>0.) b0=min(b0,ts); else a0=max(a0,ts); } else if(ro.y>uSea) return 0.;
  if(b0<=a0) return 0.;
  float len=b0-a0; vec2 o=ro.xz-uTide.xy, d=rd.xz; float a=dot(d,d), b=dot(o,d), c=dot(o,o)-uTide.z*uTide.z, q=b*b-a*c;
  if(q>0.&&a>1e-7){ float s=sqrt(q); len-=max(0., min(b0,(-b+s)/a)-max(a0,(-b-s)/a)); }
  return max(len,0.);
}
// Where a ray starting inside the ring leaves it.
float ringExit(vec3 ro, vec3 rd){
  vec2 o=ro.xz-uTide.xy, d=rd.xz; float a=max(dot(d,d),1e-6), b=dot(o,d), c=dot(o,o)-uTide.z*uTide.z, q=b*b-a*c;
  return q>0.? max((-b+sqrt(q))/a,0.) : 0.;
}
float caustic(vec2 p){
  float a=texture2D(uCaus, p*.045+vec2(uTime*.012,uTime*.009)).r, b=texture2D(uCaus, mat2(.8,.6,-.6,.8)*p*.052-vec2(uTime*.011,-uTime*.013)).r;
  return min(a,b);
}
vec3 skyCol(vec3 d){
  float h=max(d.y,0.), s=max(dot(d,uSun),0.);
  vec3 c=mix(vec3(${LIGHT.low}), vec3(${LIGHT.mid}), smoothstep(0.,.32,h));
  c=mix(c, vec3(${LIGHT.top}), smoothstep(.20,1.,h));
  return c + vec3(${LIGHT.glow})*(pow(s,5.)*.14+pow(s,48.)*.35);
}
vec3 hazeCol(vec3 d){ float s=max(dot(d,uSun),0.); return vec3(${LIGHT.haze})+vec3(${LIGHT.warm})*pow(s,5.); }
// Colour of the body of the sea, seen along rd and entered at height y.
vec3 seaCol(vec3 rd, float y){
  float up=clamp(y/uSea,0.,1.), s=max(dot(rd,uSun),0.);
  vec3 c=mix(vec3(${LIGHT.deep}), vec3(${LIGHT.near}), up*up*up*.8+up*.16);
  return c + vec3(${LIGHT.thru})*pow(s,3.)*(.10+.90*up*up) + vec3(${LIGHT.lift})*max(rd.y,0.);
}
// Slanting light moving through the water, as seen from where the ray goes in.
float shafts(vec3 p){ vec2 q=p.xz-uTide.xy; float a=atan(q.y,q.x)*22.; return texture2D(uDetB, vec2((a+p.y*.22)*.030+uTime*.0016, p.y*.0035+uTime*.004)).a*texture2D(uDetA, vec2(a*.045-uTime*.003, p.y*.012)).b*2.1; }
vec3 applySea(vec3 col, vec3 wp){
  vec3 rd=wp-cameraPosition; float D=length(rd); rd/=max(D,1e-4);
  float w=waterPath(cameraPosition, rd, D);
  col=mix(col, hazeCol(rd), 1.-exp(-max(D-w,0.)*uHaze));
  if(w>0.){
    vec3 en=cameraPosition+rd*max(D-w,0.);
    col=col*exp(-w*vec3(.20,.050,.045));
    col=mix(col, seaCol(rd,clamp(en.y,0.,uSea))*(.55+.75*shafts(en)), 1.-exp(-w*.085));
  }
  return col;
}
// Sunlight left after crossing the wall on its way to p.
vec3 sunThrough(vec3 p){
  float w=waterPath(p, uSun, 400.);
  if(w<=0.) return vec3(1.);
  float c=caustic(p.xz-uSun.xz/uSun.y*p.y);
  return exp(-min(w,46.)*vec3(.060,.013,.015))*mix(1., .32+c*3.1, smoothstep(0.,5.,w));
}
`;

const VERT_PARS = /* glsl */`
varying vec3 vWPos; varying vec3 vWN;
`;
const VERT_MAIN = /* glsl */`
{ mat4 mm = modelMatrix;
#ifdef USE_INSTANCING
  mm = modelMatrix * instanceMatrix;
#endif
  vWPos=(mm*vec4(transformed,1.)).xyz; vWN=normalize(mat3(mm)*objectNormal); }
`;

// Hook a standard material into the sea: sunlight tint, ambient tint, and water fog.
export function wet(mat, { vpars = '', begin = '', vmain = '', pars = '', surface = '', extra = {}, key = '' } = {}) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, extra);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float uTime;\n${VERT_PARS}\n${vpars}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${begin}`)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>\n${VERT_MAIN}\n${vmain}`);
    let light = THREE.ShaderChunk.lights_fragment_begin.replace(/getSunLightInfo\( sunLight, directLight \);/, 'getSunLightInfo( sunLight, directLight ); directLight.color *= tideSun;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${VERT_PARS}\n${SEA_GLSL}\nuniform sampler2D uMap; uniform sampler2D uHgt; float occl=1.;\n${pars}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${surface}\nvec3 tideSun=sunThrough(vWPos);`)
      .replace('#include <lights_fragment_begin>', light)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=occl*uAmb; reflectedLight.indirectSpecular*=mix(occl*occl,1.,.15)*uAmb;')
      .replace('#include <fog_fragment>', 'gl_FragColor.rgb=applySea(gl_FragColor.rgb, vWPos);');
  };
  mat.customProgramCacheKey = () => 'wet' + key;
  return mat;
}

// Height above the seabed at this pixel, used for tide marks and contact shade.
const ABOVE = `float above(vec3 p){ return p.y-texture2D(uHgt, (p.xz/${SIZE.toFixed(1)}+.5)*${(CELLS / (CELLS + 1)).toFixed(6)}+${(0.5 / (CELLS + 1)).toFixed(6)}).r; }`;

// ---- the everything material -------------------------------------------------
const UBER_VPARS = /* glsl */`
attribute vec4 aMat; varying vec4 vMat; varying vec3 vLP; varying vec3 vLN; varying vec2 vUv2;
#ifdef REST
attribute vec3 aRest;
#endif
#ifdef TINTED
attribute vec3 iTintA; attribute vec3 iTintB; varying vec3 vTA; varying vec3 vTB;
#endif
`;
const UBER_VMAIN = /* glsl */`
vMat=aMat; vLP=position; vLN=normal; vUv2=uv;
#ifdef REST
vLP=aRest;
#endif
#ifdef TINTED
vTA=iTintA; vTB=iTintB;
#endif
`;
const UBER_PARS = /* glsl */`
varying vec4 vMat; varying vec3 vLP; varying vec3 vLN; varying vec2 vUv2;
#ifdef TINTED
varying vec3 vTA; varying vec3 vTB;
#endif
${ABOVE}
vec4 tri(sampler2D t, vec3 p, vec3 w){ return texture2D(t,p.zy)*w.x+texture2D(t,p.xz)*w.y+texture2D(t,p.xy)*w.z; }
vec3 hue(float h){ return .5+.5*cos(6.28318*(h+vec3(0.,.33,.67))); }
`;
const UBER_SURF = /* glsl */`
{
  float ty=floor(vMat.z*31.875+.5);
  float rough=vMat.x, metal=vMat.y; vec3 base=vColor.rgb; float glow=vColor.a; diffuseColor.a=1.;
#ifdef TINTED
  if(vMat.w>.75) base*=vTB; else if(vMat.w>.25) base*=vTA;
#endif
  vec3 aw=pow(abs(vLN),vec3(5.)); aw/=aw.x+aw.y+aw.z;
  vec3 wn=normalize(vWN)*faceDirection; float bump=0., lump=0.; vec2 duv=vec2(0.);
#ifdef STATIC
  float hg=above(vWPos);
  vec4 tx=texture2D(uDetA,vLP.zy*.33), ty3=texture2D(uDetA,vLP.xz*.33), tz=texture2D(uDetA,vLP.xy*.33);
  vec4 a1=tx*aw.x+ty3*aw.y+tz*aw.z, a2=tri(uDetA, vLP*.071+.37, aw), a3=tri(uDetA, vLP*.93+.11, aw);
#else
  vec4 a1=tri(uDetA, vLP*DETAIL, aw), a2=a1, a3=a1;
#endif
#ifdef CLOTHES
  vec2 fu=fwidth(vUv2);
#endif
  float streak=texture2D(uDetB, vec2((aw.x>aw.z?vLP.z:vLP.x)*.16, vLP.y*.05)).a, big0=texture2D(uDetA,vUv2*.31).b;
  if(ty<.5){ base*=.93+.14*a1.b; }
  else if(ty<1.5){ // rock
    base*=mix(vec3(.62,.60,.63),vec3(1.22,1.16,1.10),a1.b)*(.78+.5*a2.b); base*=.80+.40*a3.b; base=mix(base,base*vec3(.5,.47,.5),smoothstep(.10,.0,a1.a)*.42); rough=mix(.95,.62,a2.b); bump=1.3; }
  else if(ty<2.5){ // painted steel with rust running down it
    float r=smoothstep(.66,.80,a1.b*.42+a2.b*.50+streak*.24+(1.-smoothstep(0.,3.5,HG))*.13);
    base*=.86+.24*a2.b; base=mix(base, mix(vec3(.20,.068,.028),vec3(.42,.17,.06),a1.b), r); rough=mix(rough,.92,r); metal*=1.-r; bump=.25+.8*r; }
  else if(ty<3.5){ // timber
    float g=texture2D(uDetB, vec2(vUv2.y*.9, vUv2.x*.11)).a; float pl=fract(vUv2.y*2.); float gap=smoothstep(0.,.05,pl)*smoothstep(1.,.95,pl);
    base*=(.62+.62*g)*(.82+.36*a2.b)*mix(.35,1.,gap); rough=.86; duv.y=(1.-gap)*sign(pl-.5)*.7; bump=.3; }
  else if(ty<4.5){ base*=mix(vec3(.70,.63,.50),vec3(1.08),smoothstep(.2,.7,a1.b)); base*=.8+.3*a2.b; rough=.6; bump=.55; }
  else if(ty<5.5){ // plaster, blown in patches to the stone under it
    float c=smoothstep(.60,.66,a2.b*.75+a1.b*.32); base*=.80+.32*a1.b; base=mix(base, vec3(.36,.30,.26)*(.6+.8*a1.b), c); rough=.92; bump=.35+.7*c; }
  else if(ty<6.5){ // coral
    base*=mix(.58,1.22,smoothstep(.0,.36,a3.a)); base*=.80+.45*a1.b; base=mix(base,min(base*1.7+.05,vec3(1.)),smoothstep(.72,.95,vWN.y)*.35); rough=.66; bump=.8; }
  else if(ty<7.5){ // corrugated container side
    float ph=fract(vUv2.x), up=smoothstep(.08,.24,ph)-smoothstep(.58,.74,ph); duv.x=(smoothstep(.04,.12,ph)*smoothstep(.28,.2,ph)-smoothstep(.54,.62,ph)*smoothstep(.78,.7,ph))*1.1;
    float r=smoothstep(.72,.86,a1.b*.40+a2.b*.50+streak*.28+(1.-smoothstep(0.,2.4,HG))*.10);
    base*=(.80+.24*up)*(.85+.25*a2.b); base=mix(base, mix(vec3(.19,.066,.028),vec3(.40,.16,.06),a1.b), r); rough=mix(.52,.92,r); metal*=1.-r; bump=.2+.6*r; }
  else if(ty<8.5){ // roof tiles
    vec2 q=vUv2; q.x+=step(1.,mod(q.y,2.))*.5; vec2 f=fract(q); float e=smoothstep(0.,.12,f.y)*smoothstep(0.,.07,f.x)*smoothstep(1.,.93,f.x);
    float k=fract(sin(dot(floor(q),vec2(12.99,78.23)))*43758.5); base*=(.66+.55*k)*mix(.35,1.,e)*(.8+.35*a2.b); duv.y=-.35+(1.-smoothstep(0.,.12,f.y))*.9; rough=.8; bump=.3; }
  else if(ty<9.5){ // engraved gold
    float s=sin(vLP.z*150.+sin(vLP.y*210.)*1.6)*sin(vLP.y*190.+sin(vLP.z*120.)*1.6); float e=smoothstep(.1,.32,abs(s));
    base*=mix(.52,1.05,e); rough=mix(.46,.17,e)+a1.b*.05; metal=1.; }
  else if(ty<10.5){ // rainbow
    float vd=1.-max(dot(normalize(vNormal),normalize(vViewPosition)),0.);
    float ph=vLP.z*4.4+vLP.y*3.4+vd*.6-uTime*.22+a1.b*.16; vec3 c=hue(ph); c=c*c*(3.-2.*c);
    base=mix(c,vec3(1.),.06); metal=.55; rough=.16; totalEmissiveRadiance+=c*(.62+.55*vd)+vec3(1.)*pow(vd,5.)*.6; }
  else if(ty<11.5){ rough=.05; metal=0.; base*=.9; }
  else if(ty<12.5){ base*=.72+.5*a1.b; base*=.80+.20*smoothstep(-.7,.5,vLN.y); rough=clamp(rough+(a1.b-.5)*.3,.2,1.); bump=.12; }
  else if(ty<13.5){ float vd=max(dot(normalize(vNormal),normalize(vViewPosition)),0.); if(vUv2.y<5.) base=mix(base, base*(.75+.5*hue(vd*1.4+a1.b*.6)), .45);
    else { // the blanket octopus's cape: oil on water, with rows of pale spots
      vec2 q=vec2(vUv2.x*4.,(vUv2.y-10.)*17.); q.x+=step(1.,mod(q.y,2.))*.5; vec2 c=fract(q)-.5; float d=length(c*vec2(1.,.8)), on=smoothstep(.02,.10,vUv2.x)*smoothstep(.98,.90,vUv2.x); base*=.45+.95*hue(vd*.9+(vUv2.y-10.)*.55+big0*.5-uTime*.03);
      base=mix(base,base*.45,smoothstep(.34,.24,d)*on); base=mix(base,vec3(.85,.80,1.),smoothstep(.17,.12,d)*on*.85); }
    rough=.22; metal=.1; }
  else if(ty<14.5){ // octopus: patches of colour that drift, over wet and pebbled skin
    vec4 big=tri(uDetA, vLP*DETAIL*.21+vec3(0.,uTime*.0045,0.), aw), fine=tri(uDetA, vLP*DETAIL*.9, aw); float vd=1.-max(dot(normalize(vNormal),normalize(vViewPosition)),0.);
    float mot=smoothstep(.36,.62,big.b+(a1.b-.5)*.35), peb=smoothstep(0.,.85,fine.a); base*=mix(.46,1.16,mot)*mix(.80,1.08,peb); base=mix(base,min(base*1.9+.03,vec3(1.)),smoothstep(.70,.86,a1.b)*.5); base*=1.+vd*vd*.9; rough=mix(.50,.33,peb); lump=peb*.0012+a1.b*.0018; }
  else if(ty<15.5){ float p=.5+.5*sin(uTime*2.1-vUv2.x*6.28318); totalEmissiveRadiance+=base*(.30+2.3*p*p*p); base*=.35; rough=.25; metal=0.; }
#ifdef CLOTHES
  else if(ty>19.5&&ty<25.5){ // people. Patterns are laid on in metres along the cloth, and fade out before they are too fine to draw
    vec3 vn=normalize(vNormal); float vd=1.-max(dot(vn,normalize(vViewPosition)),0.), px=max(fu.x,fu.y); metal*=step(23.5,ty);
    if(ty<20.5){ base*=.94+.12*a1.b; base=mix(base,base*vec3(1.08,.78,.70),vd*vd*.5); totalEmissiveRadiance+=base*vec3(.15,.04,.02); rough=clamp(rough+(a1.b-.5)*.14,.3,1.); }
    else if(ty<21.5){ float w=sin(vUv2.x*900.)*sin(vUv2.y*900.)*smoothstep(.0026,.0009,px); base*=(.86+.28*a1.b)*(1.+.12*w); base=mix(base,min(base*1.6+.015,vec3(1.)),vd*vd*vd*.4); rough=max(rough,.8); lump=a1.b*.0024; }
    else if(ty<22.5){ // stocking stitch: columns of little Vs
      vec2 q=vUv2/vec2(.0125,.0095); float c=abs(fract(q.x)-.5)*2., r=fract(q.y+c*.62), k=smoothstep(.0075,.0025,px), s=(1.-c*c)*(.35+.65*sin(r*3.14159)); base*=mix(.92,.62+.62*s,k); base*=.9+.2*a1.b; base=mix(base,min(base*1.7+.02,vec3(1.)),vd*vd*.35); rough=.95; lump=s*.0026*k; }
    else if(ty<23.5){ // hair: strands along the lock, and a band of light round the head
      float s=texture2D(uDetB,vec2(vUv2.x,vUv2.y*.9)).a, b=smoothstep(.20,.0,abs(vn.y-.60-(s-.5)*.30)); base*=.58+.84*s; base=mix(base,min(base*2.3+.035,vec3(1.)),b*.42); rough=mix(.62,.40,s); lump=s*.0020; }
    else if(ty<24.5){ // checked: broad bars both ways, with a fine bright line between them
      vec2 q=vUv2/.060, f=fract(q), on=smoothstep(.02,.05,f)*smoothstep(.52,.49,f), l=smoothstep(.035,.015,abs(f-.75)); base*=.55+.36*(on.x+on.y); base=mix(base,vec3(.85,.62,.22),max(l.x,l.y)*.7); base*=1.+.16*sin((vUv2.x+vUv2.y)*760.)*smoothstep(.0028,.001,px); base*=.88+.24*a1.b; rough=.9; metal=0.; lump=a1.b*.002; }
    else { float p=.5+.5*sin(uTime*1.7+vLP.y*5.); base*=.82+.3*a1.b; totalEmissiveRadiance+=base*(.10+.10*p)+vec3(.55,.75,1.)*pow(vd,2.6)*(.55+.35*p); rough=.12; metal=0.; }
  }
#endif
#ifndef STATIC
  else { // the seasons. Nothing that stands still is made of these
    vec4 f=tri(uDetA, vLP*DETAIL*.42+.21, aw); float vd=1.-max(dot(normalize(vNormal),normalize(vViewPosition)),0.); metal=0.;
    if(ty<16.5){ // ice: cloudy blue with white veins and a cold rim
      float vein=max(smoothstep(.13,.02,f.a),smoothstep(.09,.0,a1.a)*.6); vec3 c=mix(vec3(.030,.17,.44),vec3(.27,.62,.92),smoothstep(.25,.75,f.b*.6+a1.b*.4));
      base*=mix(c,vec3(.90,.97,1.),vein); rough=mix(.07,.5,vein); totalEmissiveRadiance+=vec3(.05,.20,.38)*(.20+vd*vd*1.6)+base*.08; }
    else if(ty<17.5){ // living coral: rosy, with pale polyps in dark rings
      float on=smoothstep(.44,.60,f.a), rg=smoothstep(.28,.40,f.a)*(1.-on); vec3 c=mix(vec3(.58,.045,.10),vec3(.98,.24,.11),smoothstep(.3,.75,a1.b)); c=mix(c,vec3(.30,.015,.07),rg*.7);
      base*=mix(c,vec3(1.,.78,.55),on); rough=mix(.40,.28,on); totalEmissiveRadiance+=base*(.06+vd*vd*.25); }
    else if(ty<18.5){ // shallow water over pale sand, with light playing through it
      vec3 q=vLP*DETAIL*34.; float net=caustic(q.zy)*aw.x+caustic(q.xz)*aw.y+caustic(q.xy)*aw.z; vec3 c=mix(vec3(.0,.17,.26),vec3(.03,.55,.55),smoothstep(.25,.8,a1.b)); c=mix(c,vec3(1.,.74,.34),smoothstep(.55,.72,f.b)*.85);
      base*=c+vec3(.55,1.,.85)*net*1.3; rough=.10; totalEmissiveRadiance+=vec3(.10,.40,.34)*net*1.2+vec3(.0,.10,.10)*vd*vd; }
    else if(ty<19.5){ // from the deep: near black, with lights that breathe
      float on=smoothstep(.54,.70,f.a), p=.55+.45*sin(uTime*1.6+vLP.z*9.+vLP.y*7.); base*=mix(vec3(.010,.012,.040),vec3(.045,.030,.13),a1.b); rough=.20; metal=.35;
      totalEmissiveRadiance+=mix(vec3(.04,.85,1.),vec3(.80,.22,1.),smoothstep(.42,.58,f.b))*on*p*2.4+vec3(.12,.06,.36)*pow(vd,3.); }
    else if(ty<26.5){ // pulled sugar: a twist of pink, cream and mint under a hard shine
      float s=fract(dot(vLP,vec3(.45,.95,1.15))*DETAIL+(f.b-.5)*1.2+(a1.b-.5)*.2); vec3 pink=vec3(.92,.085,.27), c=mix(pink,vec3(1.,.80,.64),smoothstep(.42,.48,s)); c=mix(c,vec3(.085,.64,.44),smoothstep(.57,.62,s)*smoothstep(.86,.81,s)); c=mix(c,pink,smoothstep(.95,1.,s));
      base*=c; rough=.10; totalEmissiveRadiance+=c*(.05+vd*vd*.32); }
    else if(ty<27.5){ // storm cloud in steel, with lightning running along it
      float z=smoothstep(.034,.006,abs(f.b+(a1.b-.5)*.36-.5)), p=pow(.5+.5*sin(uTime*1.6-dot(vLP,vec3(3.,5.,9.))+f.a*2.),5.); base*=mix(vec3(.026,.036,.056),vec3(.095,.118,.150),a1.b); metal=.6*(1.-z); rough=mix(.20,.44,a1.b);
      totalEmissiveRadiance+=mix(vec3(1.,.66,.13),vec3(1.,.93,.70),p)*z*(.45+2.3*p)+vec3(.09,.13,.21)*pow(vd,3.); }
    else if(ty<28.5){ // night-blue enamel with gold stars let into it
      float st=0., tw=0.; for(int i=0;i<2;i++){ float o=float(i); vec3 g3=vLP*DETAIL*(2.7+4.1*o)+o*7.3; vec2 q=aw.x>max(aw.y,aw.z)?g3.zy:aw.y>aw.z?g3.xz:g3.xy, id=floor(q), h=fract(sin(vec2(dot(id,vec2(12.99,78.23)),dot(id,vec2(39.35,11.14))))*43758.5), d=fract(q)-.5-(h-.5)*.34;
        float a=abs(mod(atan(d.x,d.y)+h.x*6.+.6283,1.2566)-.6283), s=smoothstep(1.03,.90,length(d)/(.17+.15*h.x)*(cos(a)+2.3*sin(a)))*step(.34,h.y); st=max(st,s); tw+=s*(.6+.4*sin(uTime*1.8+h.x*40.+h.y*9.)); }
      base*=mix(mix(vec3(.006,.020,.150),vec3(.040,.055,.360),f.b),vec3(1.,.62,.16),st); metal=.9*st; rough=mix(.12,.24,st); totalEmissiveRadiance+=vec3(1.,.66,.22)*tw*.32+vec3(.04,.08,.36)*pow(vd,2.5); }
    else { // a black crust, still hot underneath
      float k=smoothstep(.17,.03,f.a+(a1.b-.5)*.08), h=max(k,smoothstep(.10,.0,a1.a)*.5*smoothstep(.40,.70,f.b)), p=.68+.32*sin(uTime*1.1+vLP.z*6.+f.b*9.); base*=mix(vec3(.014,.012,.012),vec3(.075,.062,.057),a1.b)*(1.-h*.7); rough=mix(.50,.90,a1.b);
      totalEmissiveRadiance+=mix(vec3(.80,.06,.004),vec3(1.,.50,.07),h*h)*h*h*p*3.2; }
  }
#endif
#ifdef STATIC
  // Tide marks: weed low down, a crust of barnacles above it, everything wetter near the sand.
  float lo=1.-smoothstep(.2,1.9,hg+(a2.b-.5)*2.2), side=1.-smoothstep(.55,.95,wn.y)*.6;
  float barn=smoothstep(.34,.60,a3.a*(1.-smoothstep(.8,3.8,hg+(a2.b-.5)*4.))*1.2)*smoothstep(.42,.60,a2.b+a1.b*.25)*step(.5,abs(ty-6.));
  if(ty>.5&&ty<8.5){ base=mix(base, vec3(.10,.125,.045)*(.5+a1.b), lo*.62*side); base=mix(base, vec3(.62,.58,.50)*(.45+.7*a3.a), barn*(ty<1.5?.30:.62)*side); }
  rough=mix(rough, rough*.55, lo*.7);
  ${ON_STONE}
  occl=mix(mix(.40,1.,smoothstep(-.1,1.25,hg)), 1., smoothstep(.55,.95,wn.y));
  base*=mix(.72,1.,occl);
  // Bumps from the stone texture, laid on in world space.
  if(bump>0.){ vec2 nx=tx.rg*2.-1., ny=ty3.rg*2.-1., nz=tz.rg*2.-1.;
    wn=normalize(wn+bump*.75*(vec3(0.,nx.y,nx.x)*aw.x+vec3(ny.x,0.,ny.y)*aw.y+vec3(nz.x,nz.y,0.)*aw.z)); }
#endif
  if(duv.x!=0.||duv.y!=0.){ vec3 q0=dFdx(vWPos),q1=dFdy(vWPos); vec2 s0=dFdx(vUv2),s1=dFdy(vUv2); vec3 g1=cross(q1,wn),g0=cross(wn,q0);
    vec3 T=g1*s0.x+g0*s1.x, B=g1*s0.y+g0*s1.y; float dt=max(dot(T,T),dot(B,B)); if(dt>0.){ float iv=inversesqrt(dt); wn=normalize(wn-T*iv*duv.x-B*iv*duv.y); } }
#if defined(STATIC)
  normal=normalize((viewMatrix*vec4(wn,0.)).xyz);
#else
  // Skin has a height, in metres, and no map: tilt the surface by how that height changes across the screen.
  if((ty>13.5&&ty<14.5)||(ty>19.5&&ty<25.5)){ vec3 q0=dFdx(vViewPosition),q1=dFdy(vViewPosition),r1=cross(q1,normal),r2=cross(normal,q0); float dt=dot(q0,r1); vec3 gr=sign(dt)*(dFdx(lump)*r1+dFdy(lump)*r2); normal=normalize(abs(dt)*normal+gr*.6*smoothstep(3.2,.4,length(vViewPosition))); }
#endif
  diffuseColor.rgb=base; roughnessFactor=clamp(rough,.04,1.); metalnessFactor=metal; totalEmissiveRadiance+=vColor.rgb*glow*glow*9.;
}
`;

const uber = {};
// kind: 'static' (merged world), 'prop' (moving things), 'diver' (moving, with two team colours), 'view' (gun in hand),
// 'octopus' (bends every frame, so its pattern is laid on from where each point sits at rest), 'person' (hung on bones)
export function material(kind) {
  if (uber[kind]) return uber[kind];
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: kind === 'static' || kind === 'octopus' ? THREE.DoubleSide : THREE.FrontSide });
  m.defines = { ...m.defines, USE_COLOR_ALPHA: '', DETAIL: { view: '5.', octopus: '5.5', person: '2.6' }[kind] || '1.6', HG: kind === 'static' ? 'hg' : '9.' };
  if (kind === 'static') m.defines.STATIC = '';
  if (kind === 'diver') m.defines.TINTED = '';
  if (kind === 'octopus') m.defines.REST = ''; if (kind === 'person' || kind === 'view') m.defines.CLOTHES = '';
  return (uber[kind] = wet(m, { vpars: UBER_VPARS, vmain: UBER_VMAIN, pars: UBER_PARS, surface: UBER_SURF, key: 'uber' + kind }));
}

// ---- seabed ------------------------------------------------------------------
export function sandMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 });
  return wet(m, {
    key: 'sand',
    // Rock is painted from three sides, so cliffs do not smear. The gradients are taken outside the branch that needs them.
    pars: /* glsl */`
vec4 rockA(vec3 P, vec3 w, float s, vec3 dx, vec3 dy, inout vec3 bump, float k){
  vec4 a=textureGrad(uDetA,P.zy*s+.13,dx.zy*s,dy.zy*s), b=textureGrad(uDetA,P.xz*s+.37,dx.xz*s,dy.xz*s), c=textureGrad(uDetA,P.xy*s+.71,dx.xy*s,dy.xy*s);
  bump+=k*(w.x*vec3(0.,a.g*2.-1.,a.r*2.-1.)+w.y*vec3(b.r*2.-1.,0.,b.g*2.-1.)+w.z*vec3(c.r*2.-1.,c.g*2.-1.,0.)); return a*w.x+b*w.y+c*w.z; }
`,
    surface: /* glsl */`
{
  vec2 p=vWPos.xz; vec3 wn=normalize(vWN);
  vec4 mp=texture2D(uMap, p/${SIZE.toFixed(1)}+.5);
  vec4 n0=texture2D(uDetA, p*.021), n1=texture2D(uDetA, p*.13+.3), n2=texture2D(uDetA, p*.71);
  float dist=length(vViewPosition), fine=1.-smoothstep(12.,70.,dist);
  float pool=smoothstep(.44,.52, mp.r+(n1.b-.5)*.16), shore=smoothstep(.16,.5, mp.r+(n1.b-.5)*.2);
  float rock=smoothstep(.36,.62, mp.b+(n1.b-.5)*.55), weed=smoothstep(.45,.85, mp.a+(n2.b-.5)*.7+(n0.b-.5)*.4);
  // Edge of the sea: a sheet of water and lace of foam sliding over the sand.
  float edge=uTide.z-length(p-uTide.xy), swash=edge+sin(p.x*.23+uTime*.6)*.7+sin(p.y*.19-uTime*.43)*.8+(n1.b-.5)*3.2+sin(uTime*.8)*.6;
  float sheet=1.-smoothstep(2.6,4.6,swash), lace=(smoothstep(.34,.08,abs(swash-4.1))+smoothstep(.6,.1,abs(swash-1.8))*.7)*smoothstep(.55,.22,n2.a)+smoothstep(2.2,.2,edge);
  float wetness=clamp(max(shore, smoothstep(12.,3.5,edge))+.38*n0.b,0.,1.);
  // Ripples run in two families that trade places over the flats.
  float turn=smoothstep(.42,.58,n0.b); vec2 q=mix(mat2(.86,.5,-.5,.86)*p, mat2(.5,-.86,.86,.5)*p, step(.5,turn))*.19;
  vec4 rp=texture2D(uDetB,q); float amp=abs(turn-.5)*2.*(1.-rock)*(1.-pool)*(.35+.65*fine);
  vec3 dry=${SAND[0]}, damp=${SAND[1]};
  vec3 col=mix(dry,damp,smoothstep(.12,.8,wetness+(.5-rp.b)*.28*amp)); col*=.80+.34*n1.b+.16*(n0.b-.5); col*=mix(1.,.74+.42*rp.b,amp);
  vec4 g1=texture2D(uDetA,p*1.9+.17), g2=texture2D(uDetA,p*2.7+.61); float shell=smoothstep(.80,.87,g1.b), chip=smoothstep(.20,.13,g2.b);
  col=mix(col,vec3(.84,.74,.63),shell*.5*fine*(1.-rock)); col=mix(col,vec3(.13,.095,.085),chip*.55*fine*(1.-rock)); col*=.93+.14*g2.b;
  // Stone lies in bent layers: each bulges, so its foot is in shade and its top edge catches the light.
  vec3 rb=vec3(0.), gx=dFdx(vWPos), gy=dFdy(vWPos); float grain=n2.b;
  if(rock>.004){
    vec3 w=pow(abs(wn),vec3(4.)); w/=w.x+w.y+w.z; vec4 r0=rockA(vWPos,w,.047,gx,gy,rb,.55), r1=rockA(vWPos,w,.19,gx,gy,rb,.75), r2=rockA(vWPos,w,.83,gx,gy,rb,.55*fine);
    float y=vWPos.y*.85+(r0.b-.5)*1.7+(r1.b-.5)*.22+sin(p.x*.13+p.y*.10)*.8, st=fract(y), id=fract(sin(floor(y)*12.9898)*43758.5453), steep=1.-w.y, seam=smoothstep(.16,.0,min(st,1.-st));
    rb.y+=(smoothstep(.62,.9,st)-smoothstep(.36,.08,st))*.75*steep;
    vec3 stone=mix(vec3(.155,.14,.135),vec3(.36,.315,.28),smoothstep(.25,.75,r1.b)*.65+r0.b*.35)*(.80+.40*r2.b); stone*=mix(vec3(.80,.86,.92),vec3(1.16,1.02,.86),id);
    stone*=1.-.6*seam*steep*smoothstep(.25,.7,r1.b); stone=mix(stone,vec3(.62,.57,.48),smoothstep(.50,.72,r2.a)*smoothstep(.50,.70,r0.b)*.42*fine); grain=r2.b;
    col=mix(col,stone,rock); }
  col=mix(col, vec3(.085,.115,.035)*(.55+grain), weed*.58*(1.-pool));
  float rough=mix(.93,.42,smoothstep(.25,.95,wetness)); rough=mix(rough,.78,rock*(1.-wetness*.5));
  vec2 nn=(rp.rg*2.-1.)*amp*.8; nn=mix(mat2(.86,-.5,.5,.86)*nn, mat2(.5,.86,-.86,.5)*nn, step(.5,turn));
  nn+=((n2.rg*2.-1.)*.16*(.3+.7*fine)+(n1.rg*2.-1.)*.12)*(1.-rock);
  // Standing water mirrors the sky.
  float film=max(pool, sheet*.9);
  vec2 wv=(texture2D(uDetA,p*.09+uTime*.012).rg+texture2D(uDetA,p*.13-uTime*.017).rg-1.)*.09; nn=mix(nn,wv,film);
  vec3 bed=mix(${SAND[2]},${SAND[3]},smoothstep(.5,.95,mp.r))*(.65+.7*n1.b); col=mix(col, bed*(.7+caustic(p*1.7)*1.1), film);
  rough=mix(rough,.045,film); lace=clamp(lace,0.,1.)*step(-1.,edge); col=mix(col,vec3(.86,.90,.88),lace*.85); rough=mix(rough,.8,lace);
  ${ON_SAND}
  wn=normalize(wn+vec3(nn.x,0.,nn.y)*mix(1.,.6,film)+rb*rock*(1.-film)); normal=normalize((viewMatrix*vec4(wn,0.)).xyz);
  occl=mix(mp.g,1.,film*.5)*mix(1.,.80+.3*rp.b,amp); col*=mix(.72,1.,mp.g);
  if(film>.01){ vec3 vd=normalize(vWPos-cameraPosition); float f=.03+.97*pow(1.-max(dot(-vd,wn),0.),3.6); vec3 rf=reflect(vd,wn); rf.y=abs(rf.y); float sw=waterPath(vWPos,rf,900.);
    vec3 mir=mix(skyCol(rf), seaCol(rf,uSea*.45)*1.1, 1.-exp(-sw*.09)); totalEmissiveRadiance+=mir*f*film*.85*uAmb; col*=1.-f*film; }
  diffuseColor.rgb=col; roughnessFactor=rough; metalnessFactor=0.;
}
`,
  });
}
