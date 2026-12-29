// What this season does to the light, the stone, the sand and the weed. Chosen once, as the page loads.
import { DAY, seasonAt, themeOf } from './season.js';

export const NOW = themeOf(seasonAt()), LIGHT = NOW.light;
// How far this season's sea is from an ordinary day's, for the greens mixed by hand in sea.js.
const a = LIGHT.near.split(',').map(Number), b = DAY.near.split(',').map(Number);
export const TONE = `vec3(${a.map((x, i) => Math.min(1.7, x / b[i]).toFixed(3))})`;

// In the sky, c, along the way you look, rd: what stands behind the clouds, and what is inside them.
const still = !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
export const SKY = { behind: '', inside: '', ...{
  // Stars that twinkle, and now and then one that falls.
  starfall: { behind: `if(rd.y>.01){ vec2 P=rd.xz/(rd.y+.55), q=P*21., id=floor(q), h=fract(sin(vec2(dot(id,vec2(12.99,78.23)),dot(id,vec2(39.35,11.14))))*43758.5); float d=length(fract(q)-.5-(h-.5)*.7), r=.035+.075*h.x*h.x*h.x, up=smoothstep(.02,.42,rd.y);
    c+=mix(vec3(1.,.84,.58),vec3(.68,.82,1.),step(.5,fract(h.x*7.)))*smoothstep(r,0.,d)*step(.30,h.y)*(.70+.30*sin(uTime*1.3+h.x*50.))*up*1.7;
    ${still ? '' : `for(int i=0;i<2;i++){ float o=float(i), T=uTime*.11+o*.5, f=fract(T)*5.; if(f<1.){ vec2 k=fract(sin(vec2(floor(T)+o*7.,floor(T)*1.7+o*3.+3.))*vec2(43758.5,22578.1)), S=(k-.5)*1.7, D=normalize(vec2(k.y-.2,.6-k.x))*.5, w=P-S; float s=clamp(dot(w,D)/dot(D,D),0.,f); c+=vec3(1.,.88,.66)*smoothstep(.0055,0.,length(w-D*s))*smoothstep(f-.5,f,s)*(1.-f)*up*3.2; } }`} }` },
  // Light that swells slowly inside the cloud, in one part of the sky and then another. It never flashes.
  thunder: { inside: still ? '' : `if(rd.y>.004){ vec2 q=rd.xz/(rd.y+.14)*.62; float n=cloudN(q*1.4+.4), g=0.; for(int i=0;i<3;i++){ float o=float(i), a=o*2.2+.7; vec2 w=normalize(rd.xz)-vec2(cos(a),sin(a)); g+=pow(max(sin(uTime*(.19+.045*o)+o*2.1),0.),18.)*exp(-dot(w,w)*3.5-pow(max(rd.y-.32,0.),2.)*9.); }
    c+=vec3(.62,.70,.92)*g*smoothstep(.34,.66,n)*smoothstep(0.,.16,rd.y)*.62; }` },
}[NOW.id] };

// Sand dry and wet, and the floor of a pool, shallow and deep.
export const SAND = {
  frost: ['.61,.47,.375', '.30,.215,.18', '.17,.155,.13', '.022,.085,.110'],
  bloom: ['.70,.475,.375', '.35,.215,.175', '.24,.150,.120', '.040,.090,.095'],
  lagoon: ['.86,.725,.565', '.48,.375,.285', '.26,.255,.185', '.015,.170,.175'],
  lantern: ['.45,.375,.385', '.21,.165,.180', '.12,.095,.105', '.012,.035,.075'],
  taffy: ['.86,.64,.57', '.50,.315,.295', '.30,.175,.19', '.055,.150,.160'],
  thunder: ['.43,.395,.355', '.185,.165,.155', '.11,.105,.105', '.012,.052,.062'],
  starfall: ['.60,.49,.45', '.29,.225,.225', '.155,.135,.155', '.014,.052,.110'],
  ember: ['.120,.132,.150', '.052,.060,.070', '.075,.048,.038', '.020,.036,.042'],
}[NOW.id].map((c) => `vec3(${c})`);

// On rock, wrecks and walls. wn: which way it faces, hg: height off the seabed, a1 a2 a3: three sizes of the same grain.
export const ON_STONE = {
  // Snow settles on whatever faces up, and thins out over the edge.
  frost: `if(ty<8.5){ float up=smoothstep(.38,.90,wn.y), q=a2.b*.5+a3.b*.5, snow=smoothstep(.44,.56,up*.62+q*.42)*(1.-lo*.75), hoar=smoothstep(.42,.66,a2.b)*smoothstep(.0,.40,wn.y)*.40*(1.-lo);
    base=mix(base, vec3(.74,.82,.90)*(.80+.34*a1.b), max(snow*.94,hoar)); rough=mix(rough,.70,snow); metal*=1.-max(snow,hoar); bump*=1.-snow*.7; }`,
  // A living crust, thickest near the sand.
  bloom: `if(ty<8.5&&abs(ty-6.)>.5){ float q=a2.b*.66+a3.b*.34+(1.-smoothstep(0.,6.,hg))*.09, cr=smoothstep(.585,.635,q), po=smoothstep(.34,.56,a3.a);
    vec3 c=mix(vec3(.60,.085,.17),vec3(.98,.36,.27),smoothstep(.3,.7,a1.b)); c=mix(c,vec3(1.,.80,.66),po*.6); base=mix(base,c*(.72+.45*a1.b),cr*.92); rough=mix(rough,.58,cr); metal*=1.-cr; bump=max(bump,cr*1.2); }`,
  // Bleached by the sun, with light off the water playing over it.
  lagoon: `if(ty<8.5){ base=mix(base,base*1.12+.03,smoothstep(.3,.9,wn.y)); totalEmissiveRadiance+=base*vec3(.62,.86,.78)*max(caustic(vWPos.xz*1.25+vWPos.y*.5)-.10,0.)*(1.-smoothstep(1.,9.,hg))*1.5; }`,
  // Small lights in patches. They breathe.
  lantern: `if(ty<8.5){ float on=pow(smoothstep(.46,.98,a3.a),2.2)*smoothstep(.50,.62,a1.b)*smoothstep(.47,.58,a2.b)*(1.-smoothstep(1.,7.,hg+(a2.b-.5)*7.)); totalEmissiveRadiance+=mix(vec3(.03,.72,.95),vec3(.62,.18,.95),smoothstep(.44,.56,a2.b*2.-.55))*on*(.55+.45*sin(uTime*1.3+vWPos.x*.8+vWPos.z*.6))*2.6; }`,
  // Icing poured over the top of everything, with a few sprinkles.
  taffy: `if(ty<8.5){ float q=a2.b*.6+a3.b*.4, ice=smoothstep(.47,.53,smoothstep(.30,.85,wn.y)*.66+q*.40)*(1.-lo*.8), spr=smoothstep(.62,.74,a3.a)*step(.52,a1.b)*ice; vec3 s=a2.b>.52?vec3(.95,.11,.32):a1.a>.35?vec3(.10,.62,.46):vec3(1.,.62,.12);
    base=mix(base*vec3(1.10,.93,.95),mix(vec3(.93,.74,.73),vec3(.95,.52,.60),smoothstep(.44,.60,a2.b))*(.90+.16*a1.b),ice*.95); base=mix(base,s,spr*.9); rough=mix(rough,.24,ice); metal*=1.-ice; bump*=1.-ice*.8; }`,
  // Soaked, and struck: here and there the lightning is still in the stone.
  thunder: `if(ty<8.5){ float q=smoothstep(.026,.0,abs(a2.b+(a3.b-.5)*.30-.52))*smoothstep(.47,.58,a1.b)*(1.-smoothstep(1.5,8.,hg+(a2.b-.5)*5.)), p=pow(.5+.5*sin(uTime*.9+vWPos.x*.55+vWPos.y*.9+vWPos.z*.45),7.); base*=mix(.78,.60,smoothstep(.2,.9,wn.y)); rough=mix(rough,.20,smoothstep(.1,.8,wn.y)*.75+.15); totalEmissiveRadiance+=mix(vec3(.42,.62,1.),vec3(1.,.90,.62),p)*q*(.035+2.*p); }`,
  // Gold dust that has settled, and winks.
  starfall: `if(ty<8.5){ float on=smoothstep(.80,.94,a3.a)*smoothstep(.48,.60,a2.b); base=mix(base,base*vec3(.84,.92,1.16),.8); totalEmissiveRadiance+=mix(vec3(1.,.62,.18),vec3(.55,.72,1.),step(.6,a1.b))*on*(.25+1.1*pow(.5+.5*sin(uTime*1.6+vWPos.x*3.1+vWPos.y*4.3+vWPos.z*2.7),4.)); }`,
  // Turned to basalt from the ground up, and cracked where the heat comes through.
  ember: `if(ty<8.5){ float low=1.-smoothstep(1.,9.,hg+(a2.b-.5)*9.), b=smoothstep(.40,.58,a2.b*.7+low*.32), cr=smoothstep(.085,.020,a2.a+(a1.b-.5)*.07)*b*low, p=.70+.30*sin(uTime*.9+vWPos.x*.7+vWPos.z*.5+a2.b*7.);
    base=mix(base,vec3(.060,.049,.046)*(.55+.95*a1.b),b*.88); rough=mix(rough,.85,b); metal*=1.-b*.6; bump=max(bump,b); base*=1.-cr*.8; totalEmissiveRadiance+=mix(vec3(.80,.07,.004),vec3(1.,.46,.07),cr)*cr*p*2.6; }`,
}[NOW.id];

// On the seabed, after everything else has been mixed into col.
export const ON_SAND = {
  frost: `float lie=n0.b*.46+n1.b*.32+n2.b*.22+(.5-rp.b)*.16*amp, snow=smoothstep(.505,.585,lie+rock*.10*smoothstep(.55,.95,wn.y))*smoothstep(.40,.86,wn.y)*(1.-smoothstep(.10,.45,wetness))*(1.-film);
    col=mix(col,vec3(.72,.80,.88)*(.84+.26*n2.b),snow*.90); rough=mix(rough,.74,snow); nn*=1.-snow*.5; rb*=1.-snow*.6;`,
  bloom: `float pet=smoothstep(.56,.70,g1.a)*step(.50,g2.b)*fine*(1.-film)*(1.-rock*.6), mat=smoothstep(.50,.62,n0.b*.55+n1.b*.45)*(1.-film);
    col=mix(col,col*vec3(1.16,.76,.74),mat*.7); col=mix(col,mix(vec3(.90,.20,.28),vec3(1.,.66,.60),n1.b),pet*.85);`,
  lagoon: `col+=col*vec3(.62,.80,.72)*max(caustic(p*.9+3.)-.10,0.)*(1.-film)*1.3;`,
  lantern: `float on=smoothstep(.62,.84,g1.a)*smoothstep(.47,.58,n0.b*.5+n1.b*.5)*fine; totalEmissiveRadiance+=mix(vec3(.03,.70,.95),vec3(.60,.18,.95),smoothstep(.42,.58,n1.b))*on*(.55+.45*sin(uTime*1.1+p.x*.7+p.y*.9))*1.1+vec3(.02,.46,.80)*lace*(.5+n2.b)*1.1;`,
  taffy: `float spr=smoothstep(.60,.70,g1.a)*step(.44,g2.b)*fine*(1.-film)*(1.-rock*.7), rib=smoothstep(.50,.78,rp.b)*amp; col=mix(col,col*vec3(1.10,.74,.80),rib*.55+.25*smoothstep(.44,.60,n0.b)*(1.-rock)); col=mix(col,n1.b>.54?vec3(.95,.12,.34):n1.b>.47?vec3(1.,.66,.14):vec3(.10,.62,.48),spr*.85);
    float ice=smoothstep(.505,.560,n0.b*.40+n1.b*.38+n2.b*.22+rock*.10)*rock*smoothstep(.45,.85,wn.y); col=mix(col,vec3(.93,.70,.71),ice*.9); rough=mix(rough,.26,ice); rb*=1.-ice*.7;`,
  // Rain lies in the hollows, and mirrors the cloud.
  thunder: `float pud=smoothstep(.535,.590,n0.b*.55+n1.b*.33+(.5-rp.b)*.12*amp+.06)*(1.-rock*.8)*smoothstep(.80,.97,wn.y); col*=mix(.86,.58,pud); rough=mix(rough*.72,.10,pud); nn=mix(nn,wv*1.3,pud); film=max(film,pud*.62);`,
  starfall: `float on=smoothstep(.76,.92,g1.a)*step(.50,g2.b)*fine*(1.-film); col=mix(col,col*vec3(.86,.94,1.14),.7); totalEmissiveRadiance+=mix(vec3(1.,.62,.18),vec3(.55,.72,1.),step(.56,n1.b))*on*(.16+.9*pow(.5+.5*sin(uTime*1.5+p.x*2.3+p.y*3.1),4.));`,
  ember: `float hot=smoothstep(.49,.60,n0.b)*(1.-film)*(1.-rock*.55), cr=smoothstep(.095,.020,n1.a+(n2.b-.5)*.09)*hot; col=mix(col,vec3(dot(col,vec3(.3,.5,.2)))*vec3(.52,.60,.70),rock*.75); col=mix(col,col*vec3(.60,.58,.58),hot*.8); col*=1.-cr*.7; totalEmissiveRadiance+=mix(vec3(.80,.07,.004),vec3(1.,.46,.07),cr)*cr*(.70+.30*sin(uTime*.9+p.x*.6+p.y*.8))*2.1;`,
}[NOW.id];

// On kelp and sea grass.
export const ON_WEED = {
  frost: 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.56,.68,.76),smoothstep(.42,.66,texture2D(uDetA,vWPos.xz*.23+vWPos.y*.17).b)*.55);',
  bloom: 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.24,.26),smoothstep(.48,.66,texture2D(uDetA,vWPos.xz*.19+vWPos.y*.11).b)*.62);',
  lagoon: 'diffuseColor.rgb*=vec3(.82,1.22,.95);',
  lantern: 'totalEmissiveRadiance+=vec3(.03,.60,.80)*smoothstep(.62,.80,texture2D(uDetA,vWPos.xz*.7+vWPos.y*.6).a)*.9;',
  taffy: 'diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.82,.20,.36),vec3(.14,.62,.48),smoothstep(.44,.56,texture2D(uDetA,vWPos.xz*.16+vWPos.y*.09).b)),.72);',
  thunder: 'diffuseColor.rgb*=vec3(.62,.74,.72);',
  starfall: 'diffuseColor.rgb*=vec3(.60,.86,1.34); totalEmissiveRadiance+=vec3(1.,.62,.18)*smoothstep(.78,.92,texture2D(uDetA,vWPos.xz*.7+vWPos.y*.6).a)*.7;',
  ember: 'diffuseColor.rgb*=vec3(.62,.38,.30); totalEmissiveRadiance+=vec3(1.,.26,.02)*smoothstep(.66,.84,texture2D(uDetA,vWPos.xz*.6+vWPos.y*.5).a)*(.55+.45*sin(uTime*1.3+vWPos.x+vWPos.z))*.8;',
}[NOW.id];
