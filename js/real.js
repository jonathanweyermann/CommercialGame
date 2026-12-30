/* What things are made of. Every lit material in the games goes through here and gains real texture, bumps, gloss and reflections of the sky.
   Load it after three.js and before look.js. Models say what each piece is made of in a "kind" number per corner; anything without one is judged by its colour.
   Ground is judged by colour and slope: grass, soil, sand, rock or snow. */
const Real = (() => {
  const T = THREE, coarse = matchMedia('(pointer: coarse)').matches, u = value => ({ value });
  const KINDS = ['auto', 'rock', 'leaf', 'needle', 'bark', 'paint', 'glass', 'cloth', 'skin', 'plaster', 'wood', 'snow', 'metal', 'rubber', 'plain', 'roof', 'spray', 'bough', 'frond', 'tuft', 'scrub', 'fern', 'reed', 'vine'], kind = Object.fromEntries(KINDS.map((k, i) => [k, i]));

  // ---------- the pictures from js/pictures.js that everything is textured with ----------
  const MEAN = '0.498,0.498,0.700,0.592', jobs = [];   // the average of the grain, which stands in for it far away
  function picture(name, w, h, sharp = 8) { // black until the picture is there
    const t = new T.DataTexture(null, w, h, T.RGBAFormat); t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = coarse ? 2 : sharp; if (w === h) t.wrapS = t.wrapT = T.RepeatWrapping;
    jobs.push(Pictures.get(name).then(data => { t.image.data = data; t.needsUpdate = true; })); return t;
  }
  const maps = { rA: u(picture('grain', 512, 512)), rB: u(picture('growth', 512, 512)), rC: u(picture('twigs', 2048, 1024, 4)) };

  const light = { rTop: u(new T.Color('#3a78c8')), rHor: u(new T.Color('#c8dcec')), rGlow: u(new T.Color('#fff2d8')), rLow: u(new T.Color('#b0a898')), rSunC: u(new T.Color('#fff')), rSun: u(new T.Vector3(0.4, 0.8, 0.4)), rSunI: u(3), rNight: u(0), rGlare: u(1), rWet: u(0), rTime: u(0), rPane: u(new T.Color('#000')) };
  // Lamps that are off, or too far away to reach a spot, are skipped there. The picture stays the same and it is a good deal quicker.
  const C = T.ShaderChunk, LIT = {
    point: ['getPointLightInfo( pointLight, geometryPosition, directLight );', '(pointLight.color.r+pointLight.color.g+pointLight.color.b)>0.&&(pointLight.distance==0.||distance(pointLight.position,geometryPosition)<pointLight.distance)'],
    spot: ['getSpotLightInfo( spotLight, geometryPosition, directLight );', '(spotLight.color.r+spotLight.color.g+spotLight.color.b)>0.&&(spotLight.distance==0.||distance(spotLight.position,geometryPosition)<spotLight.distance)'] };
  C.lights_fragment_begin = C.lights_fragment_begin.split('#pragma unroll_loop_end').map(s => { for (const [call, near] of Object.values(LIT)) if (s.includes(call)) return s.replace(call, `if(${near}){ ${call}`).replace(/(RE_Direct\([^;]*;)(\s*\}\s*)$/, '$1 }$2'); return s; }).join('#pragma unroll_loop_end');
  // Phones look the shadow up in 4 places instead of 16, in a picture with larger dots, which keeps the edges about as soft
  if (coarse) C.shadowmap_pars_fragment = C.shadowmap_pars_fragment.replace(/(#elif defined\( SHADOWMAP_TYPE_PCF_SOFT \))[\s\S]*?(#elif defined\( SHADOWMAP_TYPE_VSM \))/, `$1
      vec2 one=1./shadowMapSize, at=shadowCoord.xy*shadowMapSize-.5, f=fract(at), uv=(floor(at)+.5)*one;
      shadow=mix(mix(texture2DCompare(shadowMap,uv,shadowCoord.z),texture2DCompare(shadowMap,uv+vec2(one.x,0.),shadowCoord.z),f.x),mix(texture2DCompare(shadowMap,uv+vec2(0.,one.y),shadowCoord.z),texture2DCompare(shadowMap,uv+one,shadowCoord.z),f.x),f.y);
    $2`);
  Object.assign(maps, light); const shared = () => maps;

  // For the games' own water: wS is the slope of the ripples at a place in metres, wL lacy foam, wC the finished colour. Needs `v`-style vectors that point at the eye.
  const WATER = `uniform sampler2D rA,rW; uniform vec3 rTop,rHor,rGlow,rLow,rSunC,rSun; uniform float rSunI,rNight,rGlare;
    vec3 rSky(vec3 d,float soft){ float h=d.y; vec3 c=mix(rLow*.4,rHor,smoothstep(-.12-soft*.5,.04+soft*.35,h)); c=mix(c,rTop,smoothstep(.02,.62+soft*.4,h)); return c+rGlow*pow(max(dot(d,rSun),0.),7.)*.3*(1.-rNight*.7)*rGlare; }
    vec2 wS(vec2 p,float t){ return (texture2D(rW,p*.027+t*vec2(.007,.009)).rg-.5)+(texture2D(rW,p.yx*.083+t*vec2(-.019,.013)).gr-.5)*.8+(texture2D(rW,p*.29+t*vec2(.045,-.05)).rg-.5)*.55; }
    float wL(vec2 p){ vec2 q=p+(vec2(texture2D(rA,p*.05).a,texture2D(rA,p.yx*.05+.4).a)-.5)*1.7; float a=texture2D(rW,q*.045).b, b=texture2D(rW,q*.13+.3).b, c=texture2D(rW,q*.4+.6).b; return clamp((1.-smoothstep(.0,.20,a))*.55+(1.-smoothstep(.0,.24,b))*.5+(1.-smoothstep(.05,.35,c))*.3-.15,0.,1.); }
    vec3 wC(vec3 body,vec3 N,vec3 v,float dist,float foam,vec3 white){ float nv=max(dot(N,v),0.), fr=.02+.8*pow(1.-nv,5.); vec3 R=reflect(-v,N); R.y=abs(R.y)+.02; R=normalize(R); vec3 c=mix(body,rSky(R,.15),fr*(1.-foam)); float s=max(dot(R,rSun),0.); c+=rSunC*rSunI*(pow(s,700.)*5.+pow(s,90.)*.22)*rGlare*(1.-foam)*(1.-rNight*.5); float l=.5+.5*max(dot(N,rSun),0.); return mix(c,white*l*mix(vec3(1.),rSunC,.35),foam); }
  `;
  let wave = null; const water = extra => Object.assign(extra, { rA: shared().rA, rW: wave ??= u(picture('ripples', 256, 256)) }, light);

  const PARS = `uniform sampler2D rA,rB,rC; varying vec2 rQ; uniform vec3 rTop,rHor,rGlow,rLow,rSunC,rSun; uniform float rSunI,rNight,rGlare,rWet; uniform vec3 rPane; varying vec3 rP,rN,rW; varying float rV; varying vec2 rK; flat varying mat3 rM;
    float rGloss=0.,rF0=0.,rThin=0.,rWrap=0.,rOcc=1.,rSheen=0.; vec3 rAlb=vec3(1.),rThru=vec3(1.);
    vec3 rX,rY; // how the place changes from one pixel to the next: passing it on lets the graphics card really skip the kinds of surface that a pixel is not
    #ifdef REAL_LITE
    // Phones: one sharpness worked out per spot instead of six slopes per look-up, and the fine layer is left out where it is too far away to see
    float rL=0.; float lod(float s){ return rL+log2(s); } float lod(vec3 s){ return rL+log2(max(s.x,max(s.y,s.z))); }
    #define T2(t,p,s) textureLod(t,p,lod(s))
    vec4 r3(sampler2D t,vec3 p,vec3 s,vec3 w){ float l=lod(s); vec4 a=vec4(0.); if(w.x>0.) a+=textureLod(t,p.zy,l)*w.x; if(w.y>0.) a+=textureLod(t,p.xz,l)*w.y; if(w.z>0.) a+=textureLod(t,p.xy,l)*w.z; return a; }
    vec4 r3n(vec3 p,vec3 s,vec3 w,out vec3 g){ float l=lod(s); vec4 o=vec4(0.),a; g=vec3(0.); if(w.x>0.){ a=textureLod(rA,p.zy,l); o+=a*w.x; g+=vec3(0.,a.y-.5,a.x-.5)*w.x; } if(w.y>0.){ a=textureLod(rA,p.xz,l); o+=a*w.y; g+=vec3(a.x-.5,0.,a.y-.5)*w.y; } if(w.z>0.){ a=textureLod(rA,p.xy,l); o+=a*w.z; g+=vec3(a.xy-.5,0.)*w.z; } return o; }
    vec4 r3f(vec3 p,vec3 s,vec3 w,float d,float lim,out vec3 g){ g=vec3(0.); float f=smoothstep(lim,lim*.7,d); if(f<=0.) return REAL_AVG; vec4 a=r3n(p,s,w,g); return mix(REAL_AVG,a,f); }
    #else
    #define T2(t,p,s) texture2D(t,p)
    #define r3f(p,s,w,d,lim,g) r3n(p,s,w,g)
    vec4 r3(sampler2D t,vec3 p,vec3 s,vec3 w){ vec3 X=rX*s,Y=rY*s; vec4 a=vec4(0.); if(w.x>.03) a+=textureGrad(t,p.zy,X.zy,Y.zy)*w.x; if(w.y>.03) a+=textureGrad(t,p.xz,X.xz,Y.xz)*w.y; if(w.z>.03) a+=textureGrad(t,p.xy,X.xy,Y.xy)*w.z; return a; }
    vec4 r3n(vec3 p,vec3 s,vec3 w,out vec3 g){ vec3 X=rX*s,Y=rY*s; vec4 o=vec4(0.),a; g=vec3(0.); if(w.x>.03){ a=textureGrad(rA,p.zy,X.zy,Y.zy); o+=a*w.x; g+=vec3(0.,a.y-.5,a.x-.5)*w.x; } if(w.y>.03){ a=textureGrad(rA,p.xz,X.xz,Y.xz); o+=a*w.y; g+=vec3(a.x-.5,0.,a.y-.5)*w.y; } if(w.z>.03){ a=textureGrad(rA,p.xy,X.xy,Y.xy); o+=a*w.z; g+=vec3(a.xy-.5,0.)*w.z; } return o; }
    #endif
    vec3 rSky(vec3 d,float soft){ float h=d.y; vec3 c=mix(rLow*.4,rHor,smoothstep(-.12-soft*.5,.04+soft*.35,h)); c=mix(c,rTop,smoothstep(.02,.62+soft*.4,h)); return c+rGlow*pow(max(dot(d,rSun),0.),7.)*.3*(1.-rNight*.7)*rGlare; }
    #define RK(n) (rKind==n)
  `;
  // Runs once the plain colour and direction of the surface are known, and before the light falls on it
  const BODY = `
  { vec3 k=diffuseColor.rgb, n0=normalize(rN), bw=pow(abs(n0),vec3(5.)); bw/=bw.x+bw.y+bw.z; rX=dFdx(rP); rY=dFdy(rP);
    #ifdef REAL_LITE
      bw=max(bw-.12,0.); { float a=dot(rX,rX), b=dot(rY,rY); rL=9.+max(.25*log2(max(a*b,1e-20)),.5*log2(max(max(a,b),1e-10))-1.); }
    #else
      bw*=step(.03,bw);
    #endif
    bw/=bw.x+bw.y+bw.z; float dist=length(vViewPosition), near=smoothstep(REAL_FAR,REAL_FAR*.12,dist), close=smoothstep(26.,5.,dist); vec3 g=vec3(0.),g2=vec3(0.); float bump=0.;
    float mx=max(k.r,max(k.g,k.b)), mn=min(k.r,min(k.g,k.b)), sat=(mx-mn)/max(mx,.001), green=smoothstep(.0,.12,(k.g-max(k.r,k.b))/max(mx,.001));
    #ifdef REAL_GROUND
      vec3 p=rP; float up=REAL_UP, wall=smoothstep(.80,.58,up+(T2(rA,p.xz*.0625,.0625).a-.5)*.25), snow=0.; if(mn>.2&&sat<.38) snow=smoothstep(SNOW_AT-.07,SNOW_AT+.07,mn+((T2(rA,(p.xz+p.yy*vec2(.9,.4))*.21,.21).b-.5)*.42+(T2(rA,(p.xz+p.yy*vec2(.3,1.))*.83,.83).a-.5)*SNOW_EDGE))*smoothstep(.38,.18,sat); k*=mix(1.,min(1.,.34/max(mn,.001)),smoothstep(.34,.2,sat)); vec3 lw=wall>.01?bw:vec3(0.,1.,0.);
      vec4 a=r3n(p*.125,vec3(.125),lw,g), b=r3f(p*.5,vec3(.5),lw,dist,REAL_FAR,g2); float patches=T2(rA,p.xz*.015625,.015625).a;
      float grass=green*(1.-wall)*(1.-snow); vec4 bl=vec4(.5), bl2=bl;
      #ifdef REAL_LITE
        if(grass>.01&&near>0.){ bl2=T2(rB,p.zx*.171875+.37,.171875); if(close>0.) bl=T2(rB,p.xz*.5,.5); }
      #else
        bl=texture2D(rB,p.xz*.5); bl2=texture2D(rB,p.zx*.171875+.37);
      #endif
      float blade=mix(bl2.b,bl.b,close);
      vec3 turf=k*mix(vec3(.62,.60,.5),vec3(1.18,1.12,.82),patches)*(.42+1.05*mix(.5,blade,near)); turf=mix(turf,turf.grr*vec3(1.05,.92,.6),smoothstep(.55,.85,patches+a.a*.35-.1)*.45);
      vec3 soil=k*(.62+.62*mix(.55,a.b,near))*(.86+.28*b.a); soil*=mix(vec3(1.),vec3(.84,.8,.78),smoothstep(.4,.75,patches)); float peb=smoothstep(.62,.72,b.b)*close*(1.-snow); soil=mix(soil,soil*1.35,peb);
      float lay=.5; if(wall>.01||REAL_FULL) lay=T2(rA,vec2(p.y*.09+patches*.12,(p.x+p.z)*.011),.09).a; vec3 stone=mix(k,vec3(dot(k,vec3(.33))),.25)*(.42+.95*a.b)*mix(.72,1.18,smoothstep(.3,.7,lay));
      k=mix(soil,turf,grass); k=mix(k,stone,wall*(1.-snow)); vec3 ice=mix(diffuseColor.rgb*max(1.,.6/max(mx,.001)),vec3(max(mx,.6)),.35)*(.86+.2*a.a+.06*b.a); k=mix(k,ice,snow*(1.-wall*.6));
      float tar=smoothstep(.13,.09,mx)*smoothstep(.45,.3,sat)*(1.-wall); k=mix(k,diffuseColor.rgb*(.82+.2*patches+.3*(b.a-.5)*near),tar); // laid asphalt
      bump=mix(1.5,mix(.55,2.1,wall),1.-grass)*(1.-tar*.8)*(1.-snow*.72); g=g*(1.+wall)+g2*mix(.55,1.,wall)*close; g+=vec3(bl.b-.5,0.,bl.a-.5)*grass*.5*close; rGloss=mix(.12,.45,snow)+rWet*.5*(1.-grass)*smoothstep(.5,.2,a.a); rF0=mix(.02,.035,snow)+rWet*.03; rOcc=mix(1.,.55+.6*a.b,near*(1.-snow)); rWrap=snow*.3; rThin=grass*.35; rThru=vec3(.9,1.1,.35);
    #else
      int rKind=int(rK.x+.5); if(rKind==0) rKind= mn>.62&&sat<.12?9:14;
      vec3 p=rP; float v=rV; vec2 lX=dFdx(LEAF), lY=dFdy(LEAF);
      if(rKind>15){ vec4 c=textureGrad(rC,LEAF,lX,lY); if(c.a<mix(.42,.16,smoothstep(12.,70.,dist))) discard; // a leafy plate
        float tone=fract(v*7.3); k*=mix(vec3(1.),vec3(1.14,1.02,.72),tone*.6); k*=.16+1.62*c.r*mix(1.,.8,smoothstep(90.,20.,dist)); k=mix(k,vec3(.17,.12,.08)*(.4+c.r),c.g*.8); vec3 petal=tone<.4?vec3(.82,.16,.38):tone<.7?vec3(.9,.88,.84):vec3(.86,.42,.12); k=mix(k,petal*c.r,c.b);
        rGloss=.3; rF0=.028; rThin=.85; rThru=vec3(1.1,1.2,.38); rOcc=.55+.7*c.r; g=vec3(c.r-.5,0.,.5-c.r)*.35; bump=1.; }
      else if(RK(1)){ vec4 a=r3n(p*.23+v,vec3(.23),bw,g), b=r3f(p*.9+v,vec3(.9),bw,dist,REAL_FAR,g2); float top=smoothstep(.35,.9,n0.y), lay=textureGrad(rA,vec2(p.y*.16+a.a*.1,(p.x+p.z)*.03+v),vec2(rX.y*.16,(rX.x+rX.z)*.03),vec2(rY.y*.16,(rY.x+rY.z)*.03)).a; k=mix(k,vec3(dot(k,vec3(.33))),.22); k*=(.38+1.0*a.b)*(.74+.52*b.a)*mix(.78,1.16,lay); k=mix(k,k*1.3+.012,top*.45*b.a); float moss=smoothstep(.6,.78,a.a+top*.12)*.35; k=mix(k,k*vec3(1.12,1.08,.72),moss); g=g*2.+g2*1.1*near; bump=2.2; rOcc=.5+.7*a.b; rGloss=.16+rWet*.5; rF0=.03; }
      else if(RK(2)){ vec4 l=r3(rB,p*.62+v,vec3(.62),bw), m=r3(rB,p*.27+v*.7,vec3(.27),bw); float leaf=mix(m.r,l.r,near), gap=mix(m.g,l.g,near), rim=abs(dot(normalize(vViewPosition),normal));
        if(dist<REAL_FAR*1.6){ if(gap<mix(.74,.30,smoothstep(.0,.55,rim))) discard; }
        float deep=smoothstep(.25,.75,gap); k=mix(k,k*vec3(1.25,1.02,.55),smoothstep(.4,.9,fract(v*7.3+m.r*.8))*.5); k*=mix(.28,1.,deep)*(.5+.95*leaf); g=vec3(l.r-.5,l.g-.5,m.r-.5)*1.3; bump=1.1; rGloss=.34; rF0=.03; rThin=.75*deep; rThru=vec3(1.05,1.2,.32); rOcc=mix(.5,1.,deep); }
      else if(RK(3)){ vec4 l=r3(rB,vec3(p.x,p.y*.7,p.z)*.8+v,vec3(.8,.56,.8),bw); float rim=abs(dot(normalize(vViewPosition),normal)), needle=mix(.5,l.b,near); if(dist<REAL_FAR&&l.a<mix(.72,.12,smoothstep(.0,.5,rim))) discard; k*=.35+1.15*needle; g=vec3(l.b-.5,(l.a-.5)*.6,l.b-.5)*1.4; bump=1.2; rGloss=.2; rF0=.025; rThin=.4; rThru=vec3(.9,1.1,.4); rOcc=.45+.6*l.a; }
      else if(RK(4)){ vec4 a=r3n(vec3(p.x*1.6,p.y*.34,p.z*1.6)+v,vec3(1.6,.34,1.6),bw,g); k*=(.36+1.05*a.b)*mix(vec3(.9,.96,1.02),vec3(1.12,1.,.88),a.a); bump=2.6; rOcc=.45+.8*a.b; rGloss=.1; rF0=.025; }
      else if(RK(5)){ vec4 a=r3(rA,p*.5+v,vec3(.5),bw); rGloss=.93; rF0=.055; float dust=smoothstep(.55,.0,p.y)*.22*a.a; k*=1.-dust; rGloss-=dust*1.4; }
      else if(RK(6)){
        #ifdef REAL_PANE
          totalEmissiveRadiance+=k*rPane*smoothstep(.04,.5,rNight)*1.15; vec4 a=textureGrad(rA,p.xy*.11+p.zy*.09+v,rX.xy*.11+rX.zy*.09,rY.xy*.11+rY.zy*.09); k=k*k*.10*smoothstep(.35,.6,a.a)+vec3(.012,.016,.02);
        #else
          k=k*.45+vec3(.006,.008,.012);
        #endif
        rGloss=.97; rF0=.16; }
      else if(RK(7)){ vec4 a=r3n(vec3(p.x,p.y*.45,p.z)*.8+v,vec3(.8,.36,.8),bw,g), b=r3f(p*9.,vec3(9.),bw,dist,26.,g2); k=mix(vec3(dot(k,vec3(.3,.6,.1))),k,.8)*(.80+.32*a.a)*(.93+.14*b.b); g=g*.75+g2*.35*close; bump=.8; rGloss=.08; rF0=.02; rSheen=.45; rOcc=.72+.4*a.b; }
      else if(RK(8)){ vec4 a=r3n(p*3.,vec3(3.),bw,g); k*=.93+.14*a.a; k=mix(k,k*vec3(1.1,.84,.8),smoothstep(.5,.75,a.a)*.3); bump=.25; rGloss=.38; rF0=.03; rWrap=.35; }
      else if(RK(9)){ vec4 a=r3n(p*.25+v,vec3(.25),bw,g), b=r3f(p*1.4+v,vec3(1.4),bw,dist,REAL_FAR,g2); float side=1.-abs(n0.y), drip=textureGrad(rA,vec2((p.x+p.z)*.55,p.y*.05),vec2((rX.x+rX.z)*.55,rX.y*.05),vec2((rY.x+rY.z)*.55,rY.y*.05)).a; k*=(.8+.3*a.a)*(.92+.14*b.b); k*=1.-side*.16*smoothstep(.5,.8,drip); g=g*.35+g2*.75*near; bump=.8; rGloss=.1; rF0=.025; rOcc=.8+.25*b.b; }
      else if(RK(10)){ float ax=abs(n0.y)>.6?p.x:p.y; float pl=ax*5., seam=smoothstep(.0,.07,abs(fract(pl)-.5)*2.-.0)*1.; seam=smoothstep(.02,.1,min(fract(pl),1.-fract(pl))); vec4 a=r3n(vec3(p.x*.3,p.y*2.2,p.z*.3)+floor(pl)*.37+v,vec3(.3,2.2,.3),bw,g); k*=(.6+.6*a.b)*(.86+.28*fract(sin(floor(pl)*12.9+v*9.)*43.))*mix(.45,1.,mix(1.,seam,near)); bump=.9; rGloss=.16; rF0=.03; }
      else if(RK(11)){ vec4 a=r3n(p*.3+v,vec3(.3),bw,g), b=r3f(p*2.2,vec3(2.2),bw,dist,REAL_FAR,g2); k=mix(k,vec3(dot(k,vec3(.33))),.3)*(.88+.18*a.a); g=g*.5+g2*.3*near; bump=.7; rGloss=.4; rF0=.03; rWrap=.35; }
      else if(RK(12)){ vec4 a=r3n(p*1.2+v,vec3(1.2),bw,g); k*=.55+.3*a.a; rGloss=.74-.3*a.a; rF0=.32; bump=.25; }
      else if(RK(13)){ vec4 a=r3n(p*2.4,vec3(2.4),bw,g); k=mix(k,vec3(dot(k,vec3(.33))),.8)*(.7+.5*a.a); bump=.8; rGloss=.3; rF0=.035; }
      else if(RK(15)){ float row=p.y*2.6, col=(abs(n0.x)>abs(n0.z)?p.z:p.x)*2.2+floor(row)*.5; float s=fract(sin(dot(vec2(floor(row),floor(col)),vec2(12.9,78.2)))*43.7), lip=smoothstep(.0,.16,fract(row)), gap=smoothstep(.0,.05,min(fract(col),1.-fract(col))); vec4 a=r3n(p*.7+v,vec3(.7),bw,g); k*=(.68+.42*s)*mix(1.,mix(.5,1.,lip*gap),near)*(.8+.35*a.a); bump=.9; rGloss=.18; rF0=.03; }
      else { vec4 a=r3n(p*.8+v,vec3(.8),bw,g); k*=.86+.24*a.a; bump=.35; rGloss=.36; rF0=.035; }
    #endif
    diffuseColor.rgb=max(k,vec3(0.)); g-=n0*dot(g,n0); normal=normalize(normal-rM*g*bump*mix(.25,1.,near)*float(gl_FrontFacing?1:-1)); rAlb=diffuseColor.rgb; }
  `;
  // Runs once the light has been added up: reflections, a sheen on cloth, light through leaves and snow
  const SHINE = `
  { mat3 rv=mat3(viewMatrix); vec3 V=normalize(vViewPosition), Nw=normalize(normal*rv), Vw=normalize(V*rv); float nv=max(dot(Nw,Vw),0.), nl=dot(Nw,rSun); vec3 dif=reflectedLight.directDiffuse;
    float lit=clamp(dot(dif,vec3(1.))/max(dot(diffuseColor.rgb*rSunC,vec3(1.))*.3183*max(nl,.04)*rSunI,1e-4),0.,1.); if(nl<=0.) lit=0.;
    float rough=1.-rGloss, fr=rF0+(max(rGloss*.8,rF0)-rF0)*pow(1.-nv,5.); vec3 R=reflect(-Vw,Nw); outgoingLight*=1.; outgoingLight+=reflectedLight.indirectDiffuse*(rOcc-1.);
    vec3 mir=rSky(R,rough); if(rGloss>.95){ vec2 q=normalize(R.xz+.001)*3.; float roofs=.10+.34*textureLod(rA,floor(q*7.)/7.*.13,2.).a; mir=mix(mir*vec3(.16,.17,.19),mir*1.25,smoothstep(roofs-.012,roofs+.012,R.y)); } // panes mirror the houses across the street
    outgoingLight=mix(outgoingLight,mir*mix(1.,.55,rough),fr*rOcc*(1.-rough*rough*.6));
    float a2=max(rough*rough,.02); a2*=a2; vec3 H=normalize(rSun+Vw); float nh=max(dot(Nw,H),0.), d=nh*nh*(a2-1.)+1.; outgoingLight+=rSunC*rSunI*lit*max(nl,0.)*min(a2/(3.1416*d*d),24.)*(rF0+(1.-rF0)*pow(1.-max(dot(H,Vw),0.),5.))*.25*REAL_SPEC;
    outgoingLight+=rAlb*rSunC*rSunI*.3183*rThru*rThin*(.12+.5*pow(max(dot(-Vw,rSun),0.),3.))*smoothstep(-.9,.4,nl)*.8;
    outgoingLight+=rAlb*rSunC*rSunI*.3183*rWrap*smoothstep(-.6,.5,nl)*(1.-max(nl,0.))*.5; outgoingLight+=rAlb*rHor*rSheen*pow(1.-nv,3.)*.5; }
  `;
  // Haze that thickens with distance and takes on the colour of the sun when you look towards it, the same way the sky does
  const FOG = `#ifdef USE_FOG
    float rf=smoothstep(fogNear,fogFar,vFogDepth), rh=1.-exp(-vFogDepth/fogFar*.62); rf=1.-(1.-rf)*(1.-rh*.8); vec3 rd=normalize(rW-cameraPosition), rc=fogColor+rGlow*pow(max(dot(rd,rSun),0.),7.)*.3*(1.-rNight*.7)*rGlare;
    gl_FragColor.rgb=mix(gl_FragColor.rgb,rc,rf);
  #endif`;

  function upgrade(m, s) {
    Object.assign(s.uniforms, shared()); if (m.userData.pane) s.uniforms.rPane = { value: m.userData.pane }; const o = m.userData.real || {}, ground = !!o.ground, std = !!m.isMeshStandardMaterial;
    s.vertexShader = `${o.joined ? 'attribute vec3 own; attribute vec4 turn; attribute vec2 root; ' : ''}attribute float kind; attribute vec2 card; uniform float rTime; varying vec2 rQ; varying vec3 rP,rN,rW; varying float rV; varying vec2 rK; flat varying mat3 rM;\n` + s.vertexShader.replace('#include <fog_vertex>', `#include <fog_vertex>
      { mat4 rm=modelMatrix; mat3 ri=mat3(1.);
      #ifdef USE_INSTANCING
        rm=modelMatrix*instanceMatrix; ri=mat3(instanceMatrix);
      #endif
        vec3 rs=vec3(length(rm[0].xyz),length(rm[1].xyz),length(rm[2].xyz)); rW=(rm*vec4(position,1.)).xyz; rV=fract(sin(dot(floor(${o.joined ? 'root' : 'rm[3].xz'}*3.),vec2(12.9898,78.233)))*437.58)*REAL_VARY; rK=vec2(${o.kind ? kind[o.kind].toFixed(1) : 'kind'},0.); rQ=card;
      ${o.joined ? 'vec4 q=turn; mat3 t=mat3(1.-2.*(q.y*q.y+q.z*q.z),2.*(q.x*q.y+q.w*q.z),2.*(q.x*q.z-q.w*q.y),2.*(q.x*q.y-q.w*q.z),1.-2.*(q.x*q.x+q.z*q.z),2.*(q.y*q.z+q.w*q.x),2.*(q.x*q.z+q.w*q.y),2.*(q.y*q.z-q.w*q.x),1.-2.*(q.x*q.x+q.y*q.y)); rP=own; rN=normal*t; rM=normalMatrix*t;' : ground ? 'rP=mat3(modelMatrix)*position+mod(modelMatrix[3].xyz,64.); rN=mat3(modelMatrix)*normal; rM=mat3(viewMatrix);' : 'rP=position*rs; rN=normal/rs; rM=normalMatrix*mat3(ri[0]/length(ri[0]),ri[1]/length(ri[1]),ri[2]/length(ri[2]));'} }`).replace('#include <begin_vertex>', `#include <begin_vertex>
      if(kind>15.5){ vec3 at=modelMatrix[3].xyz;
      #ifdef USE_INSTANCING
        at+=instanceMatrix[3].xyz;
      #endif
        float h=max(position.y,0.), w=rTime*1.7+at.x*.13+at.z*.11; transformed+=vec3(sin(w)+sin(w*2.3+position.y),sin(w*3.1+position.x*2.)*.4,cos(w*.9))*min(h*.007+.004,.09)*(.4+card.x); }`).replace('void main() {', `#define REAL_VARY ${o.still ? '0.' : '1.'}\nvoid main() {`);
    const up = m.flatShading ? 'abs(dot(normal,normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz)))' : 'n0.y';
    s.fragmentShader = `${coarse ? `#define REAL_LITE\n#define REAL_FULL false\n#define REAL_AVG vec4(${MEAN})\n` : '#define REAL_FULL true\n'}#define LEAF ${LEAF}\n#define REAL_FAR ${(o.far || (ground ? 120 : 70)).toFixed(1)}\n#define REAL_SPEC ${std ? '0.' : '1.'}\n#define REAL_UP ${up}\n${ground ? `#define REAL_GROUND\n#define SNOW_AT ${(o.snowAt || 0.38).toFixed(2)}\n#define SNOW_EDGE ${o.snowAt ? '.5' : '.12'}\n` : ''}${o.pane ? '#define REAL_PANE\n' : ''}` + s.fragmentShader.replace('#include <common>', '#include <common>\n' + PARS).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + BODY).replace('#include <opaque_fragment>', SHINE + '\n#include <opaque_fragment>').replace('#include <fog_fragment>', FOG);
  }
  // Works for every lit material, with whatever a game changes in it on top
  for (const M of [T.MeshLambertMaterial, T.MeshStandardMaterial]) {
    Object.defineProperty(M.prototype, 'onBeforeCompile', { configurable: true, get() { const own = this.realHook, f = function (s, r) { if (this.realHook) this.realHook(s, r); if (!(this.userData.real && this.userData.real.off)) upgrade(this, s); }; f.own = own; return f; }, set(f) { this.realHook = f && 'own' in f ? f.own : f; } }); // handing one material's hook to another passes on only the game's part
    M.prototype.customProgramCacheKey = function () { return 'real' + JSON.stringify(this.userData.real || 0) + (this.realHook ? this.realHook.toString() : ''); };
  }
  // Leafy models need their gaps in the shadow too
  const LEAF = '(vec2(mod(rK.x+.5-mod(rK.x+.5,1.),4.),floor((rK.x-15.5)*.25))+clamp(rQ,.012,.988))*vec2(.25,.5)', holes = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
  holes.onBeforeCompile = s => {
    Object.assign(s.uniforms, { rC: shared().rC }); s.vertexShader = 'attribute float kind; attribute vec2 card; varying vec2 rQ,rK;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nrQ=card; rK=vec2(kind,0.);');
    s.fragmentShader = `uniform sampler2D rC; varying vec2 rQ,rK;\n#define LEAF ${LEAF}\n` + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nif(rK.x>15.5&&texture2D(rC,LEAF).a<.3) discard;');
  };
  const leafy = m => { const g = m.geometry, look = () => { if (g.attributes.card) m.customDepthMaterial = holes; }; if (g.attributes.position) look(); else g.addEventListener('filled', look); return m; };
  // Says what a material is: { ground: true }, { kind: 'metal' } or { off: true }
  const as = (m, o) => { m.userData.real = { ...m.userData.real, ...o }; return m; };
  // Window panes: they mirror the sky by day and light up in `color` after dark
  const pane = color => { const m = as(new T.MeshLambertMaterial({ vertexColors: true }), { kind: 'glass', pane: 1 }); m.userData.pane = color; return m; };
  // Hooks the reflections up to a game's own sky
  function sky(A, amb) { const n = A.now; light.rTop.value = n.top; light.rHor.value = n.hor; light.rGlow.value = n.glow; light.rLow.value = n.low; light.rSunC.value = n.sun; light.rSun.value = A.sunDir; }
  const smoke = { rA: null }, haze = () => { smoke.rA = shared().rA; return smoke; };
  const update = (now, sunI, wet) => { light.rSunI.value = sunI; light.rNight.value = now.night || 0; light.rGlare.value = now.glare ?? 1; light.rWet.value = wet; light.rTime.value = performance.now() / 1000 % 3600; };
  return { WATER, water, pane, haze, kind, KINDS, leafy, as, sky, update, shared, light, get ready() { return Promise.all(jobs); } };
})();
