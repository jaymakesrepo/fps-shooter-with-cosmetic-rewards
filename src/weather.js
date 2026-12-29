// What this season does to the light, the stone, the sand and the weed. Chosen once, as the page loads.
import { DAY, seasonAt, themeOf } from './season.js';

export const NOW = themeOf(seasonAt()), LIGHT = NOW.light;
// How far this season's sea is from an ordinary day's, for the greens mixed by hand in sea.js.
const a = LIGHT.near.split(',').map(Number), b = DAY.near.split(',').map(Number);
export const TONE = `vec3(${a.map((x, i) => Math.min(1.7, x / b[i]).toFixed(3))})`;

// Sand dry and wet, and the floor of a pool, shallow and deep.
export const SAND = {
  frost: ['.61,.47,.375', '.30,.215,.18', '.17,.155,.13', '.022,.085,.110'],
  bloom: ['.70,.475,.375', '.35,.215,.175', '.24,.150,.120', '.040,.090,.095'],
  lagoon: ['.86,.725,.565', '.48,.375,.285', '.26,.255,.185', '.015,.170,.175'],
  lantern: ['.45,.375,.385', '.21,.165,.180', '.12,.095,.105', '.012,.035,.075'],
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
}[NOW.id];

// On the seabed, after everything else has been mixed into col.
export const ON_SAND = {
  frost: `float lie=n0.b*.46+n1.b*.32+n2.b*.22+(.5-rp.b)*.16*amp, snow=smoothstep(.505,.585,lie+rock*.10*smoothstep(.55,.95,wn.y))*smoothstep(.40,.86,wn.y)*(1.-smoothstep(.10,.45,wetness))*(1.-film);
    col=mix(col,vec3(.72,.80,.88)*(.84+.26*n2.b),snow*.90); rough=mix(rough,.74,snow); nn*=1.-snow*.5; rb*=1.-snow*.6;`,
  bloom: `float pet=smoothstep(.56,.70,g1.a)*step(.50,g2.b)*fine*(1.-film)*(1.-rock*.6), mat=smoothstep(.50,.62,n0.b*.55+n1.b*.45)*(1.-film);
    col=mix(col,col*vec3(1.16,.76,.74),mat*.7); col=mix(col,mix(vec3(.90,.20,.28),vec3(1.,.66,.60),n1.b),pet*.85);`,
  lagoon: `col+=col*vec3(.62,.80,.72)*max(caustic(p*.9+3.)-.10,0.)*(1.-film)*1.3;`,
  lantern: `float on=smoothstep(.62,.84,g1.a)*smoothstep(.47,.58,n0.b*.5+n1.b*.5)*fine; totalEmissiveRadiance+=mix(vec3(.03,.70,.95),vec3(.60,.18,.95),smoothstep(.42,.58,n1.b))*on*(.55+.45*sin(uTime*1.1+p.x*.7+p.y*.9))*1.1+vec3(.02,.46,.80)*lace*(.5+n2.b)*1.1;`,
}[NOW.id];

// On kelp and sea grass.
export const ON_WEED = {
  frost: 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.56,.68,.76),smoothstep(.42,.66,texture2D(uDetA,vWPos.xz*.23+vWPos.y*.17).b)*.55);',
  bloom: 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.24,.26),smoothstep(.48,.66,texture2D(uDetA,vWPos.xz*.19+vWPos.y*.11).b)*.62);',
  lagoon: 'diffuseColor.rgb*=vec3(.82,1.22,.95);',
  lantern: 'totalEmissiveRadiance+=vec3(.03,.60,.80)*smoothstep(.62,.80,texture2D(uDetA,vWPos.xz*.7+vWPos.y*.6).a)*.9;',
}[NOW.id];
