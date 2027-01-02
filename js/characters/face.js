'use strict';
// Contestant looks and the animated face: skin, eyes, lids, brows, mouth.

// eye height, lashes, resting smile and mouth, brow weight, iris, and the mouth itself: width, height offset, curve, opening
const CAST = [
  { eye: 0.19, lash: 0, smile: 0.85, open: 0.34, brow: 0.038, iris: 0x31588f, mouth: [1.34, 0.03, 0.72, 1.32] },
  { eye: 0.208, lash: 1, smile: 0.9, open: 0.42, brow: 0.026, iris: 0x2f8a63, lips: 0xc22a3b, mouth: [1.06, 0.035, 0.8, 1.18] },
  { eye: 0.186, lash: 0, smile: 0.85, open: 0.38, brow: 0.042, iris: 0x4b2a17, mouth: [1.38, 0.02, 0.7, 1.32] },
  { eye: 0.178, lash: 0, smile: 0.9, open: 0.46, brow: 0.046, iris: 0x9c5a10, mouth: [1.44, 0.02, 0.66, 1.36] },
  { eye: 0.2, lash: 0, smile: 1, open: 0.92, brow: 0.038, iris: 0x54402b, mouth: [1.54, 0.025, 0.68, 1.66] },
  { eye: 0.21, lash: 1, smile: 0.9, open: 0.36, brow: 0.026, iris: 0x3a78b8, lips: 0xe2527c, mouth: [1.03, 0.035, 0.82, 1.15] },
  { eye: 0.188, lash: 0, smile: 0.88, open: 0.44, brow: 0.042, iris: 0x6b3a1a, mouth: [1.38, 0.025, 0.7, 1.34] },
];
// Natural skin and hair, in the same order.
const faces12 = [
  [0xf7b98a, 0x3a281f],
  [0xf6b388, 0xa3301a],
  [0xa9623f, 0x1c1416],
  [0xdd8f58, 0x241830],
  [0xf0a877, 0x4a2714],
  [0xf9c096, 0xe9ab3c],
  [0xd58a5c, 0x5a2f18],
];
// Skin answers light softly: it wraps past the edge, warms in the shade and keeps a broad shadow.
const FLESH = `
 vec3 fleshWrap(float d,float k){vec3 w=vec3(.44,.20,.12)*k;vec3 s=clamp((d+w)/(1.+w),0.,1.);return s;}
 #if defined(USE_SHADOWMAP)&&NUM_DIR_LIGHT_SHADOWS>0
 vec3 fleshShade(sampler2D m,vec2 size,float bias,vec4 c){
  c.xyz/=c.w;c.z+=bias;if(c.x<0.||c.x>1.||c.y<0.||c.y>1.||c.z>1.)return vec3(1.);
  vec2 q=c.xy*size-.5,f=fract(q),b=floor(q);float s=0.;
  for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){
   vec2 e=vec2(x==-2?1.-f.x:x==2?f.x:1.,y==-2?1.-f.y:y==2?f.y:1.);
   s+=e.x*e.y*step(c.z,unpackRGBAToDepth(texture2D(m,(b+vec2(x,y)+.5)/size)));
  }
  s/=16.;return mix(vec3(.30,.115,.08),vec3(1.),vec3(s,s*(.75+.25*s),s*(.72+.28*s)));
 }
 #endif
`;
function fleshy(shader, is = '1.') {
  const C = T.ShaderChunk,
    swap = (s, a, b) => {
      if (!s.includes(a)) console.warn('light step moved');
      return s.replace(a, b);
    };
  shader.fragmentShader =
    'float fleshK=1.;\n' +
    shader.fragmentShader
      .replace(
        '#include <lights_physical_pars_fragment>',
        swap(
          'vec3 fleshWrap(float d,float k);\n' + C.lights_physical_pars_fragment,
          'reflectedLight.directDiffuse += irradiance * BRDF_Lambert',
          'reflectedLight.directDiffuse += fleshWrap(dot(geometryNormal,directLight.direction),fleshK)*directLight.color*BRDF_Lambert'
        )
      )
      .replace('#include <shadowmap_pars_fragment>', '#include <shadowmap_pars_fragment>\n' + FLESH)
      .replace(
        '#include <lights_fragment_begin>',
        'fleshK=' +
          is +
          ';\n' +
          swap(
            C.lights_fragment_begin,
            'directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;',
            'directLight.color *= ( directLight.visible && receiveShadow ) ? ( fleshK > .5 ? fleshShade( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowBias, vDirectionalShadowCoord[ i ] ) : vec3( getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) ) ) : vec3( 1.0 );'
          )
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
   {vec3 up=inverseTransformDirection(normal,viewMatrix);float edge=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.);
   reflectedLight.indirectDiffuse+=fleshK*diffuseColor.rgb*(vec3(.17,.085,.065)*(.5-.5*up.y)+vec3(.20,.17,.18)*edge);}`
      );
}
const MOUTH = `
 uniform vec4 emote; // smile, open, round, cheeks
 uniform vec4 form; // mouth width, height offset, curve, opening
 float gap(float x,out float top,out float low){
  float w=mix(.215,.345,clamp(emote.x,0.,1.)*.7+emote.y*.3)*(1.-.5*emote.z)*form.x,t=clamp(x/w,-1.,1.),c=1.-t*t;
  float mid=-.405-.035*emote.x-.05*emote.z+form.y;
  top=mid+emote.x*.125*form.z*t*t+.055*emote.z*sqrt(c)-.006*exp(-t*t*7.);
  low=top-(emote.y*(.285+.06*emote.z))*form.w*pow(c,.62)-.006;
  return abs(x)-w;
 }
 float lipField(vec2 p){float top,low,e=gap(p.x,top,low);return length(vec2(max(e,0.),max(max(p.y-top,low-p.y),0.)))+min(max(e,max(p.y-top,low-p.y)),0.);}
 // Lip width: fuller below, a bow in the middle above, thin towards the corners.
 float lipWidth(vec2 p,float top,float low,out float up){
  float a=abs(p.x),w=mix(.215,.345,clamp(emote.x,0.,1.)*.7+emote.y*.3)*(1.-.5*emote.z)*form.x,c=sqrt(max(0.,1.-pow(min(a/w,1.),2.)));
  up=smoothstep(-.01,.01,p.y-(top+low)*.5);
  return mix(.060,.040+.012*exp(-pow((a-.060)/.040,2.))-.007*exp(-pow(a/.022,2.)),up)*mix(.42,1.,c);
 }
 // The line from the side of the nose around the corner of a smiling mouth.
 float smileFold(vec2 p,out float along){
  float w=mix(.215,.345,clamp(emote.x,0.,1.)*.7+emote.y*.3)*(1.-.5*emote.z)*form.x,s=clamp((-.15-p.y)/.34,0.,1.);
  along=smoothstep(0.,.18,s)*smoothstep(1.,.62,s);return abs(p.x)-mix(.165,w+.095,sin(s*1.5708));
 }
 float clay(vec2 p){
  float top,low,up,along;gap(p.x,top,low);float d=lipField(p),a=abs(p.x),w=lipWidth(p,top,low,up),joy=clamp(emote.x,0.,1.);
  float teeth=smoothstep(top-.105*form.w,top-.085*form.w,p.y);
  float h=-smoothstep(.0,-PIT*form.w,d)*mix(.12,.03,teeth)*smoothstep(0.,.16,emote.y);
  float q=d/w;h+=mix(.024,.018,up)*(1.-pow(min(abs(q*2.-1.),1.),2.4));
  h+=.008*exp(-max(q-1.,0.)*1.6)*step(1.,q)*(1.-up);
  float f=smileFold(p,along);h+=mix(.006,.017,smoothstep(1.17,1.32,form.w))*joy*along*smoothstep(-.045,.060,f)*exp(-max(f,0.)/.12);
  float c=mix(.215,.345,joy*.7+emote.y*.3)*(1.-.5*emote.z)*form.x+.022;vec2 k=(vec2(a-c,p.y-(-.405-.035*emote.x+form.y+emote.x*.125*form.z)))*vec2(34.,26.);
  h-=.014*exp(-dot(k,k))*joy;
  h-=.007*exp(-pow(a/.024,2.))*smoothstep(top+.03,top+.06,p.y)*smoothstep(-.255,-.285,p.y);
  h-=.012*exp(-pow((p.y-low+.100)/.030,2.)-pow(a/.15,2.));
  h+=.040*emote.w*exp(-dot(vec2(a-.43,p.y+.2)*vec2(5.,6.),vec2(a-.43,p.y+.2)*vec2(5.,6.)));
  return h;
 }
`;
const LIDS = `
 float lidTop(float x,float s,vec4 g){return mix(-.55,.80,g.z)-.44*x*x-x*s*g.w*.42;}
 float lidLow(float x,float joy,float top){return min(-.72+.18*joy+.42*x*x,top);}
`;
// lid = place across the eye, step back from the edge, side, kind (1 upper, -1 lower, 2 lash)
const LIDMOVE = `
 void lidMove(vec4 k,out vec3 at,out vec3 n){
  float x=k.x,s=k.z,low=step(k.w,-.5),rim=min(k.y,2.)/2.*1.5708,T_=mix(.027,.018,low)*mix(.45,1.,sqrt(1.-x*x));
  float top=lidTop(x,s,gaze),edge=mix(top,lidLow(x,emote.w,top),low),r=sqrt(max(1.-x*x,.0004)),a=asin(clamp(edge/r,-1.,1.)),dir=mix(1.,-1.,low);
  float far=mix(2.0,-2.0,low),back=max(k.y-2.,0.)/5.;
  a+=dir*(1.-cos(rim))*T_/ball.y;a=mix(a,far,back*back*.5+back*.5);
  vec3 u=vec3(x,r*sin(a),r*cos(a)),tan_=vec3(0.,cos(a),-sin(a));
  vec3 out_=normalize(u/vec3(ball.x,ball.y,.15));tan_=normalize(tan_*vec3(ball.x,ball.y,.15))*dir;
  at=u*vec3(ball.x,ball.y,.15)+out_*(T_*sin(rim)-.003);n=normalize(out_*sin(rim)-tan_*cos(rim)+out_*.02);
  if(k.w>1.5){
   float o=x*s,grow=lash*(.010+.048*smoothstep(-.2,.95,o)),t=k.y/3.;
   a=asin(clamp(top/r,-1.,1.))+.01;u=vec3(x,r*sin(a),r*cos(a));out_=normalize(u/vec3(ball.x,ball.y,.15));
   at=u*vec3(ball.x,ball.y,.15)+out_*(T_*.5+grow*t*.9)+vec3(s*.95*smoothstep(0.,1.,o),.62,0.)*grow*t*t;n=normalize(out_+vec3(0.,1.,.3)*(1.-t));
  }
  float c=cos(s*.2),q=sin(s*.2);at=vec3(s*.285+at.x*c+at.z*q,.035+at.y,ball.z+at.z*c-at.x*q);n=vec3(n.x*c+n.z*q,n.y,n.z*c-n.x*q);
 }
`;
function lidShape(c, ew, ez) {
  const at = [],
    idx = [],
    N = 20,
    add = (s, kind, rows, xs) => {
      const o = at.length / 4,
        w = xs.length;
      for (let r = 0; r <= rows; r++) for (const x of xs) at.push(x, r, s, kind);
      for (let r = 0; r < rows; r++)
        for (let q = 0; q < w - 1; q++) {
          const a = o + r * w + q;
          idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w);
        }
    };
  const across = [...Array(N + 1)].map((_, q) => Math.sin((q / N - 0.5) * pi) * 0.985);
  for (const s of [-1, 1]) {
    add(s, 1, 7, across);
    add(s, -1, 7, across);
    if (c.lash)
      add(
        s,
        2,
        3,
        [...Array(49)].map((_, q) => -0.94 + q * 0.0392)
      );
  }
  // A still, open copy of the same surface, for the unpainted and wire views.
  const n = at.length / 4,
    pos = new Float32Array(n * 3);
  for (let q = 0; q < n; q++) {
    const [x, k, s, kind] = at.slice(q * 4, q * 4 + 4),
      low = kind < 0,
      r = Math.sqrt(Math.max(1 - x * x, 0.0004)),
      edge = low ? -0.72 + 0.42 * x * x : 0.8 - 0.44 * x * x,
      b = Math.max(k - 2, 0) / 5,
      a0 = Math.asin(Math.max(-1, Math.min(1, edge / r))),
      a = a0 + ((low ? -2 : 2) - a0) * (b * b * 0.5 + b * 0.5),
      th = 1 + (k ? 0.11 : 0);
    const px = x * ew * th,
      py = r * sin(a) * c.eye * th,
      pz = r * cos(a) * 0.15 * th,
      C = cos(s * 0.2),
      S = sin(s * 0.2);
    pos.set([s * 0.285 + px * C + pz * S, 0.035 + py, ez + pz * C - px * S], q * 3);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(pos, 3));
  g.setAttribute('lid', new T.Float32BufferAttribute(at, 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
function face(parent, i, made) {
  const c = CAST[i],
    { skin, hair } = made,
    root = group(parent),
    trim = group(root);
  const emote = new T.Vector4(c.smile, c.open, 0, 0),
    gaze = new T.Vector4(0, 0, 1, 0),
    form = new T.Vector4(...c.mouth);
  const lips = new T.Color(c.lips ?? skin);
  if (!c.lips) lips.multiply(new T.Color(0.84, 0.54, 0.52));
  function molded(mat, paint) {
    mat.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, {
        emote: { value: emote },
        form: { value: form },
        lipTint: { value: lips },
        build: { value: made.build },
        ball: { value: new T.Vector2(c.eye * 0.83, c.eye) },
        masked: { value: +!!made.masked },
      });
      shader.vertexShader =
        '#define PIT .15\nvarying vec3 raw,rawN;\n' +
        MOUTH +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
    raw=position;rawN=normal;float fore=smoothstep(.25,.5,position.z);
    transformed.z+=clay(position.xy)*fore;
    transformed.y-=(.075*emote.y-form.w*.11*step(1.01,form.w)*(1.-emote.y))*smoothstep(-.34,-.72,position.y)*smoothstep(-.1,.4,position.z);`
        );
      shader.fragmentShader =
        'varying vec3 raw,rawN;uniform mat3 normalMatrix;uniform vec3 lipTint,build;uniform vec2 ball;\n#define PIT .085\nuniform float masked;float gloss=.5;\n' +
        MOUTH +
        shader.fragmentShader
          .replace(
            '#include <normal_fragment_begin>',
            `#include <normal_fragment_begin>
     {float fore=smoothstep(.25,.5,raw.z),q=.006,h0=clay(raw.xy);vec2 g=vec2(clay(raw.xy+vec2(q,0.))-h0,clay(raw.xy+vec2(0.,q))-h0)/q;
     vec3 b=normalize(rawN);normal=normalize(normalMatrix*normalize(b-vec3(clamp(g,-1.6,1.6)*fore*max(b.z,0.),0.)));}`
          )
          .replace(
            '#include <color_fragment>',
            paint
              ? `#include <color_fragment>
     {vec2 p=raw.xy;float a=abs(p.x)/mix(1.,form.x,.5),fore=smoothstep(.25,.5,raw.z),d=lipField(p),aa=max(fwidth(d)*.7,.0015),top,low;gap(p.x,top,low);
     vec3 ink=diffuseColor.rgb;
     float up,along,w=lipWidth(p,top,low,up),joy=clamp(emote.x,0.,1.);a=abs(p.x);
     #define spot(c,s) exp(-dot((vec2(a,p.y)-c)*s,(vec2(a,p.y)-c)*s))
     // Redder where skin is thin, lighter on the planes that face the light.
     float cheek=spot(vec2(.44,-.215),vec2(6.5,8.)),nose=exp(-dot(raw-vec3(0.,-.16,build.y+build.x*.5),raw-vec3(0.,-.16,build.y+build.x*.5))/(build.x*build.x*2.2)),brow=spot(vec2(0.,.42),vec2(3.2,5.5)),chin=spot(vec2(0.,-.84),vec2(5.,8.)),under=spot(vec2(.27,-.17),vec2(6.,17.));
     ink=mix(ink,ink*vec3(1.10,.60,.54),(cheek*.36+nose*.22+chin*.08)*fore);
     ink=mix(ink,ink*vec3(1.05,1.07,1.06),(brow*.8+under*.5)*fore);
     ink*=mix(vec3(1.),vec3(.86,.87,.93),build.z*smoothstep(-.34,-.56,p.y)*smoothstep(.02,.07,d)*smoothstep(-.25,.15,raw.z));
     float fold=smileFold(p,along);ink*=mix(vec3(1.),vec3(.86,.68,.62),joy*along*exp(-pow((fold+.01)/.045,2.))*mix(.1,.34,step(.1,build.z))*fore);
     vec3 hole=(vec3(a,raw.yz)-vec3(build.x*.42,-.168-build.x*.78,build.y-.02))/(build.x*vec3(.27,.20,.52));ink*=mix(vec3(1.),vec3(.22,.09,.08),smoothstep(1.25,.55,length(hole)));
     ink*=mix(vec3(1.),vec3(.78,.60,.56),spot(vec2(build.x*1.28,-.175),vec2(44.,15.))*.5*fore);
     vec2 orbit=(vec2(a,p.y)-vec2(.285,.035))/ball;ink*=mix(vec3(1.),vec3(.74,.50,.46),smoothstep(1.42,.95,length(orbit))*.62*fore);
     gloss=mix(.50,.41,clamp(nose+brow*.7+chin*.6+cheek*.45,0.,1.));
     float band=length(max(vec2(abs(a/mix(1.,form.x,.5))-.47,abs(p.y-.045)-.10),0.))-.13;
     ink=mix(ink,vec3(.075,.018,.25),masked*smoothstep(.06,.12,raw.z)*(1.-smoothstep(-aa,aa,band)));
     ink=mix(ink,vec3(1.,.48,.04),masked*smoothstep(.06,.12,raw.z)*(1.-smoothstep(.007,.007+aa*2.,abs(band+.004))));
     float lip=1.-smoothstep(w-aa*1.5,w+aa*1.5,d),q=clamp(d/w,0.,1.);ink=mix(ink,lipTint*mix(.58,1.04,smoothstep(0.,.5,q))*mix(1.,.84,up),lip*fore);gloss=mix(gloss,mix(.28,.46,step(.1,build.z)),lip);ink*=mix(vec3(1.),vec3(.82,.64,.60),exp(-pow((d-w-.006)/.010,2.))*.5*fore);
     float deep=clamp((top-p.y)/max(top-low,.02),0.,1.);
     vec3 inside=mix(vec3(.045,.006,.012),vec3(.16,.016,.026),deep);
     float tongue=length((p-vec2(0.,low+.018))/vec2(.17*form.x,.02+.33*(top-low)))-1.;
     inside=mix(inside,vec3(.83,.13,.14)*(1.-.35*exp(-pow(p.x*34.,2.))),(1.-smoothstep(-.06,.05,tongue))*(1.-.85*emote.z));
     float tooth=p.y-(top-.096*form.w*min(1.,emote.y*5.)),slit=abs(fract(p.x/(.098*form.x)+.5)-.5)*.098*form.x;
     vec3 enamel=vec3(.97,.94,.86)*mix(.82,1.,smoothstep(0.,.006,slit))*mix(.74,1.,smoothstep(0.,-.03,d));
     inside=mix(inside,enamel,smoothstep(-aa,aa,tooth)*step(.05,emote.y)*(1.-emote.z*.6));
     ink=mix(ink,inside,(1.-smoothstep(-aa,aa,d))*fore);
     diffuseColor.rgb=ink;gloss=mix(mix(.62,.20,smoothstep(-aa,aa,tooth)),gloss,smoothstep(-aa*2.,aa,d));}`
              : '#include <color_fragment>'
          )
          .replace(
            '#include <roughnessmap_fragment>',
            paint ? 'float roughnessFactor=gloss;' : '#include <roughnessmap_fragment>'
          );
      if (paint) fleshy(shader);
    };
    mat.customProgramCacheKey = () => 'molded' + !!paint;
    return mat;
  }
  const vinyl = molded(
    new T.MeshStandardMaterial({ color: skin, vertexColors: true, roughness: 0.5, envMapIntensity: 0.62 }),
    true
  );
  const head = mesh(root, faceShape(made.name), vinyl);

  // Two glossy eyeballs in one draw. Lids close over the ball in its own space.
  const ex = 0.285,
    ey = 0.035,
    ew = c.eye * 0.83,
    ez = made.eye - 0.06;
  const ballA = [],
    ballN = [],
    ballE = [],
    ballI = [];
  for (const s of [-1, 1]) {
    const base = ballA.length / 3,
      g = fired('eye', () => {
        const g = new T.SphereGeometry(1, 24, 18);
        g.userData.shared12 = true;
        return g;
      }),
      p = g.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k),
        y = p.getY(k),
        z = p.getZ(k),
        tilt = s * 0.2;
      const px = x * ew,
        pz = z * 0.15;
      ballA.push(s * ex + px * cos(tilt) + pz * sin(tilt), ey + y * c.eye, ez + pz * cos(tilt) - px * sin(tilt));
      const n = V(x / ew, y / c.eye, z / 0.15).normalize();
      ballN.push(n.x * cos(tilt) + n.z * sin(tilt), n.y, n.z * cos(tilt) - n.x * sin(tilt));
      ballE.push(x, y, s);
    }
    for (const q of g.index.array) ballI.push(q + base);
  }
  const eyeGeo = new T.BufferGeometry();
  for (const [n, a] of [
    ['position', ballA],
    ['normal', ballN],
    ['orb', ballE],
  ])
    eyeGeo.setAttribute(n, new T.Float32BufferAttribute(a, 3));
  eyeGeo.setIndex(ballI);
  const eyeMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.1, envMapIntensity: 0.6 });
  eyeMat.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { gaze: { value: gaze }, emote: { value: emote }, iris: { value: new T.Color(c.iris) } });
    shader.vertexShader =
      'attribute vec3 orb;varying vec3 vOrb;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvOrb=orb;');
    shader.fragmentShader =
      'varying vec3 vOrb;uniform vec4 gaze,emote;uniform vec3 iris;\n' +
      LIDS +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
   vec2 e=vOrb.xy;float aa=max(fwidth(e.y),.004)*.8;
   vec2 look=e-vec2(gaze.x-vOrb.z*.07,gaze.y-.02);float r=length(look*vec2(.84,1.));
   vec3 tint=mix(vec3(.93,.925,.91),vec3(.74,.60,.60),smoothstep(.45,1.0,length(e))*.8);
   float turn=atan(look.y,look.x),threads=.5+.5*sin(turn*23.+sin(turn*9.)*2.6);
   vec3 ring=iris*mix(.42,2.0,smoothstep(.34,-.46,look.y))*mix(.80,1.22,threads*smoothstep(.27,.38,r));
   ring=mix(ring,iris*2.1+vec3(.05),smoothstep(.36,.30,r)*.35);ring*=mix(1.,.20,smoothstep(.395,.475,r));
   tint=mix(tint,ring,1.-smoothstep(.465-aa,.485+aa,r));
   tint=mix(tint,vec3(.010,.007,.012),1.-smoothstep(.255-aa,.27+aa,r));
   tint=mix(tint,vec3(1.35),1.-smoothstep(.10-aa,.10+aa,length((look-vec2(-.15,.19))*vec2(1.,.88))));
   tint=mix(tint,vec3(.8),(1.-smoothstep(.045-aa,.045+aa,length(look-vec2(.17,-.18))))*.7);
   float upper=lidTop(e.x,vOrb.z,gaze),lower=lidLow(e.x,emote.w,upper);
   // The lids shade the ball just beside them.
   tint*=mix(vec3(.30,.22,.24),vec3(1.),smoothstep(-.02,.34,upper-e.y))*mix(vec3(.62,.48,.48),vec3(1.),smoothstep(0.,.17,e.y-lower));
   float lid=step(upper,e.y);
   diffuseColor.rgb=tint;float wet=1.-lid;`
        )
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.6,roughness,wet);');
  };
  const eyes = mesh(root, eyeGeo, eyeMat);
  // Modelled lids: a rolled edge that slides over the ball, plus one sculpted lash strip.
  const lidGeo = lidShape(c, ew, ez),
    lidMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.46, envMapIntensity: 0.62, side: T.DoubleSide });
  lidMat.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, {
      gaze: { value: gaze },
      emote: { value: emote },
      ball: { value: V(ew, c.eye, ez) },
      tone: { value: new T.Color(made.masked ? 0x3d1f86 : skin) },
      lash: { value: c.lash },
    });
    shader.vertexShader =
      'attribute vec4 lid;varying vec2 vLid;uniform vec4 gaze,emote;uniform vec3 ball;uniform float lash;\n' +
      LIDS +
      LIDMOVE +
      shader.vertexShader
        .replace(
          '#include <beginnormal_vertex>',
          'vec3 objectNormal,lidAt;vLid=vec2(lid.y,lid.w);lidMove(lid,lidAt,objectNormal);'
        )
        .replace('#include <begin_vertex>', 'vec3 transformed=lidAt;');
    shader.fragmentShader =
      'varying vec2 vLid;uniform vec3 tone;uniform float lash;float matte=0.;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
   float dark=step(1.5,abs(vLid.y));vec3 flesh_=tone*mix(vec3(.95,.76,.72),mix(vec3(1.),vec3(.92,.70,.70),lash*step(.5,vLid.y)),smoothstep(0.,2.2,vLid.x));
   flesh_*=mix(vec3(1.),vec3(.22,.12,.12),(1.-smoothstep(.0,1.1,vLid.x))*step(.5,vLid.y)*(1.-dark));
   matte=dark;diffuseColor.rgb=mix(flesh_,vec3(.004,.002,.003),dark);`
        )
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness,.95,matte);')
        .replace(
          '#include <normal_fragment_begin>',
          '#include <normal_fragment_begin>\nnormal=normalize(vNormal);if(dot(normal,normalize(vViewPosition))<-.35)normal=-normal;'
        );
    fleshy(shader, '1.-dark');
  };
  const lidsMesh = mesh(root, lidGeo, lidMat);

  const brows = [-1, 1].map(s => {
    const b = group(root, s * ex, 0.4, made.brow + 0.018);
    const shape = strand(
      [
        [-0.15 * s, -0.008, 0.03, c.brow * 0.95],
        [-0.02 * s, 0.04, 0.012, c.brow * 1.1],
        [0.1 * s, 0.022, -0.04, c.brow * 0.8],
        [0.19 * s, -0.055, -0.105, c.brow * 0.25],
      ],
      9
    );
    mesh(
      b,
      fired('brow' + i + s, () => sculpt((x, y, z) => shape(x, y, z), [-0.3, -0.14, -0.22], [0.3, 0.14, 0.14], 0.021)),
      batched12(hair)
    );
    return { s, b, y: 0.4 };
  });
  const worn = mesh(root, made.trim, tailored),
    extras = trim.children[0],
    net = new T.MeshBasicMaterial({ color: 0xffddaa, wireframe: true, transparent: true, opacity: 0.24 });
  const clayish = molded(new T.MeshStandardMaterial({ roughness: 0.7, color: 0xbda495, vertexColors: true }), false),
    wire = new T.MeshBasicMaterial({ color: 0xffddaa, wireframe: true, transparent: true, opacity: 0.24 });
  // The unlit wire pass has no normal stage, and only needs the moving vertices.
  wire.onBeforeCompile = shader => {
    shader.uniforms.emote = { value: emote };
    shader.uniforms.form = { value: form };
    shader.vertexShader =
      '#define PIT .15\n' +
      MOUTH +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\ntransformed.z+=clay(position.xy)*smoothstep(.25,.5,position.z);'
      );
  };
  const plain = new T.MeshStandardMaterial({ roughness: 0.7, color: 0xbda495 });
  function inspect12(mode) {
    const pick = (own, soft) => (mode === 1 ? soft : mode === 2 ? wire : own);
    head.material = pick(vinyl, clayish);
    eyes.material = pick(eyeMat, plain);
    lidsMesh.material = pick(lidMat, plain);
    if (extras) extras.material = pick(batched, plain);
    for (const { b } of brows) b.children[0].material = pick(batched12(hair), plain);
    worn.material = mode === 1 ? plain : mode === 2 ? net : tailored;
    if (made.suit) made.suit.material = worn.material;
  }
  const now = [c.smile, c.open, 0, 0];
  let bias = 0;
  function updateFace(t, blink, win, lost, peek, alarm, speech, turn, hit, glance, still) {
    win = clamp01(win);
    lost = clamp01(lost);
    const shock = +alarm,
      talk = i === 4 && speech > 0;
    const aim = [
      c.smile * (1 - win) + win - lost * (c.smile + 0.85) - shock * 0.9,
      talk ? 0.14 + 0.72 * clamp01(speech) : c.open * (1 - win) + win * 0.95 - lost * (c.open - 0.1) + shock * 0.62,
      shock * 0.9,
      Math.max(win, c.smile * 0.35) * (1 - lost),
    ];
    const k = still ? 1 : talk ? 0.55 : 0.28;
    for (let q = 0; q < 4; q++) now[q] += (aim[q] - now[q]) * k;
    emote.fromArray(now);
    const wander = still ? 0 : 0.16 * Math.sign(sin(t * 0.43 + i * 1.9)) * smooth(Math.abs(sin(t * 0.43 + i * 1.9)) * 3 - 1.4);
    bias += ((lost ? -0.32 : shock * 0.0) - bias) * k;
    gaze.set(
      wander * (1 - win) + glance * -0.2,
      bias * (1 - peek) - glance * 0.34,
      blink * (1 + 0.18 * shock + 0.07 * win - 0.34 * lost * (1 - peek)),
      lost * 0.9 - 0.12 * win
    );
    for (const { s, b, y } of brows) {
      const cock = [0.3, -0.5, 0.25, -0.2, 0.55, 0.45, -0.4][i] * s * (1 - lost) * (1 - win);
      b.position.y = y + 0.052 * win + 0.085 * shock + 0.022 * cock - 0.018 * lost - 0.022 * hit;
      b.rotation.z =
        s * (-0.13 * (1 - lost) + 0.03 * win - 0.36 * lost - 0.14 * shock * 0.5 + 0.24 * hit + (i === 3 ? 0.1 : 0)) + cock * 0.13;
    }
  }
  updateFace(0, 1, 0, 0, 0, false, 0, 0, 0, 0, true);
  return {
    made,
    updateFace,
    inspect12,
    disposeFace() {
      lidGeo.dispose();
      for (const m of [vinyl, eyeMat, lidMat, clayish, wire, plain, net]) m.dispose();
    },
  };
}
// Batched finish for a part that moves on its own.
function batched12(c) {
  const key = 'b' + c;
  if (!mats.has(key)) {
    const m = new T.MeshStandardMaterial({
      color: c,
      vertexColors: true,
      roughness: 0.6,
      envMapIntensity: 0.6,
      side: T.DoubleSide,
    });
    mats.set(key, m);
  }
  return mats.get(key);
}
