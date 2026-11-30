(() => {
  'use strict';
  const U=window.UG,T=window.THREE;
  let seed=7249;
  function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
  const islands=[
    [1,38,54,51,11.2],[-88,-106,54,48,27],[-55,-88,19,17,13],
    [99,-113,59,48,36],[64,-80,13,17,14],[42,-136,9,12,15],
    [-10,-190,8,11,9],[-172,11,50,88,27],[163,39,46,71,22],
    [19,151,104,61,20],[-170,-205,90,64,36],[176,-243,106,82,53]
  ];
  function terrain(x,z) {
    let height=-8;
    for(let i=0;i<islands.length;i++) {
      const [cx,cz,rx,rz,h]=islands[i], dx=(x-cx)/rx,dz=(z-cz)/rz;
      if(Math.abs(dx)>1.45 || Math.abs(dz)>1.45) continue;
      const a=Math.atan2(dz,dx);
      const edge=1+.085*Math.sin(3*a+i*2)+.06*Math.cos(5*a-i)+.036*Math.sin(9*a+i);
      const d=Math.sqrt(dx*dx+dz*dz)/edge;
      const shelves=.22*smooth(1.22,1.04,d)+.53*smooth(1.04,.94,d)+.25*smooth(.92,.76,d);
      const variation=(1.5*Math.sin(x*.098+i)*Math.cos(z*.079)+.55*Math.sin(z*.38+x*.07))*smooth(1.10,.77,d);
      height=Math.max(height,-8+(h+8)*shelves+variation);
    }
    return height;
  }
  const half=320,cell=2,count=2*half/cell+1;
  const heights=new Float32Array(count*count);
  for(let j=0;j<count;j++)for(let i=0;i<count;i++)heights[j*count+i]=terrain(i*cell-half,j*cell-half);
  function surface(x,z) {
    const u=(x+half)/cell,v=(z+half)/cell,i=Math.floor(u),j=Math.floor(v);
    if(i<0||j<0||i>=count-1||j>=count-1) return -8;
    const k=i+j*count,fx=u-i,fz=v-j,a=heights[k],b=heights[k+1],c=heights[k+count],d=heights[k+count+1];
    return fx+fz<=1?a+fx*(b-a)+fz*(c-a):d+(1-fx)*(c-d)+(1-fz)*(b-d);
  }
  U.floorHeight=(x,z)=>Math.max(0,surface(x,z));
  const materials=new Map();
  function mat(c){if(!materials.has(c)) materials.set(c,new T.MeshStandardMaterial({color:c,roughness:.87,flatShading:true}));return materials.get(c)}
  const cube=new T.BoxGeometry(),ball=new T.IcosahedronGeometry(1,0);
  function mesh(parent,geometry,material,x,y,z,sx=1,sy=1,sz=1) {
    const m=new T.Mesh(geometry,typeof material==='object'?material:mat(material));
    m.position.set(x,y,z);m.scale.set(sx,sy,sz);parent.add(m);return m;
  }
  function box(p,c,x,y,z,w,h,d){return mesh(p,cube,c,x,y,z,w,h,d)}
  function rock(p,c,x,y,z,w,h,d){return mesh(p,ball,c,x,y,z,w,h,d)}
  const cylinderCache=new Map();
  function cylinder(p,c,x,y,z,top,bottom,h,n=12) {
    const key=[top,bottom,h,n].join(',');
    if(!cylinderCache.has(key))cylinderCache.set(key,new T.CylinderGeometry(top,bottom,h,n));
    return mesh(p,cylinderCache.get(key),c,x,y,z);
  }
  function land(scene) {
    const pos=[],colors=[],p=new T.Color(),a=new T.Vector3(),b=new T.Vector3(),n=new T.Vector3();
    const palettes=['#555b61','#846e69','#ad806a','#c89376','#e3b486','#cba679','#aaa17c'];
    function tri(x,z,points) {
      const y=(points[0][1]+points[1][1]+points[2][1])/3;
      if(y < -2.5) return;
      a.fromArray(points[1]).sub(n.fromArray(points[0]));
      b.fromArray(points[2]).sub(n.fromArray(points[0]));n.crossVectors(a,b).normalize();
      const strata=y+.8*Math.sin(x*.062)+.6*Math.sin(z*.1);
      let color=y<1.7?0:strata<4?1:strata<7.4?2:Math.sin(strata*1.36)>.60?4:3;
      if(n.y>.86 && y>4) color=Math.sin(x*.097+Math.sin(z*.08)*2)+Math.cos(z*.11)>.4?6:5;
      p.set(palettes[color]).multiplyScalar(.93+.13*random());
      for(const v of points){pos.push(...v);colors.push(p.r,p.g,p.b)}
    }
    for(let j=0;j<count-1;j++)for(let i=0;i<count-1;i++) {
      const k=j*count+i,x=i*cell-half,z=j*cell-half;
      if(Math.max(heights[k],heights[k+1],heights[k+count],heights[k+count+1])<-2.5) continue;
      const a=[x,heights[k],z],b=[x+cell,heights[k+1],z],c=[x,heights[k+count],z+cell],d=[x+cell,heights[k+count+1],z+cell];
      tri(x,z,[a,c,b]);tri(x,z,[b,c,d]);
    }
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
    const sandstone=new T.MeshStandardMaterial({vertexColors:true,roughness:1});
    sandstone.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec3 cliffPos; varying float slope;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\ncliffPos=position; slope=1.-abs(normal.y);');
      shader.fragmentShader='varying vec3 cliffPos; varying float slope;\n'+noiseGLSL+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 grain=vec2(cliffPos.x+.4*cliffPos.z,cliffPos.y);
        float strata=grain.y+1.2*sin(grain.x*.09)+.5*noise(cliffPos.xz*.33);
        float seams=smoothstep(.78,.98,sin(strata*3.6+.33*noise(grain*.9)));
        float grit=noise(grain*vec2(1.9,4.6))-.5;
        diffuseColor.rgb*=1.+slope*(.095*sin(strata*2.1)-.18*seams)+.11*grit;
      `);
    };
    scene.add(new T.Mesh(geo,sandstone));
  }
  const noiseGLSL=`
    float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
    float fbm(vec2 p){return .54*noise(p)+.27*noise(p*2.04+7.)+.13*noise(p*4.13+11.)+.06*noise(p*8.29);}
  `;
  const shaderEnd='\n#include <colorspace_fragment>\n';
  function sky(scene) {
    const dome=new T.Mesh(new T.SphereGeometry(790,40,24),new T.ShaderMaterial({
      side:T.BackSide,depthWrite:false,
      vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`varying vec3 v;`+noiseGLSL+`
      void main(){
        vec3 d=normalize(v);float h=max(d.y,0.);
        vec3 sun=normalize(vec3(.52,.35,-.85));float s=max(0.,dot(d,sun));
        vec3 col=mix(vec3(.80,.716,.60),vec3(.065,.25,.36),pow(smoothstep(-.08,.71,h),.50));
        col+=vec3(.36,.19,.065)*pow(s,15.);
        if(d.y>.012){
          vec2 uv=d.xz/(d.y+.10)*1.6;
          vec2 cloudUV=uv*vec2(.75,1.22)+vec2(3.1,17.4);
          float c=.89*fbm(cloudUV)+.11*fbm(cloudUV*9.+2.2);
          float base=smoothstep(.53,.67,c)*smoothstep(.018,.10,h);
          float high=smoothstep(.54,.65,fbm(uv*vec2(.38,2.7)-4.))*smoothstep(.05,.32,h)*.27;
          col=mix(col,vec3(.91,.85,.73),high);
          vec3 cloud=mix(vec3(.52,.57,.56),vec3(1.,.93,.77),smoothstep(.54,.70,c));
          col=mix(col,cloud,base*.86);
        }
        col+=vec3(.24,.16,.07)*pow(s,180.)+vec3(1.,.83,.53)*smoothstep(.99967,.99985,s);
        gl_FragColor=vec4(col,1.);`+shaderEnd+'}'
    }));dome.renderOrder=-3;scene.add(dome);
  }
  function sea(scene) {
    const data=Uint8Array.from(heights,h=>Math.round(clamp((h+8)/16,0,1)*255));
    const depth=new T.DataTexture(data,count,count,T.RedFormat);
    depth.minFilter=depth.magFilter=T.LinearFilter;depth.needsUpdate=true;
    const uniforms={clock:{value:0},depthMap:{value:depth},mapExtent:{value:cell*count}};
    const water=new T.Mesh(new T.PlaneGeometry(1450,1450),new T.ShaderMaterial({
      uniforms,vertexShader:'varying vec3 p;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader:'varying vec3 p;uniform float clock;uniform float mapExtent;uniform sampler2D depthMap;'+noiseGLSL+`
        void main(){vec2 q=p.xz;float dist=length(cameraPosition-p);
          float depth=texture2D(depthMap,q/mapExtent+.5).r;
          float swell=fbm(q*.045+vec2(clock*.023,0.));
          float wave=noise(q*vec2(.39,2.1)+vec2(clock*.28,clock*.33)+swell*2.);
          float broad=noise(q*vec2(.13,.48)+vec2(clock*.04,0.));
          vec3 col=mix(vec3(.034,.19,.219),vec3(.19,.415,.397),swell*.82+depth*.6);
          float detail=1.-smoothstep(45.,255.,dist);
          col+=vec3(.05,.069,.062)*(wave-.50)*detail;
          float ripple=smoothstep(.77,.91,wave)*smoothstep(.51,.68,broad);
          vec3 eye=normalize(p-cameraPosition);float sunlight=pow(max(0.,dot(normalize(eye.xz),normalize(vec2(.52,-.85)))),24.);
          col+=vec3(.58,.42,.23)*ripple*(.17+sunlight*.9)*detail;
          float shore=1.-smoothstep(.0,.25,abs(depth-.45));
          float foam=smoothstep(.46,.79,shore+(broad-.5)*.47)*(.60+.4*wave);
          col=mix(col,vec3(.78,.80,.66),foam*.87);
          col=mix(col,vec3(.67,.69,.64),1.-exp(-.0024*dist));
          gl_FragColor=vec4(col,1.);`+shaderEnd+'}'
    }));water.rotation.x=-Math.PI/2;scene.add(water);return uniforms.clock;
  }
  function distantRidges(scene) {
    for(let layer=0;layer<2;layer++){
      const pos=[],r=layer?415:535,n=260;
      const pt=(i,top)=>{
        const a=i/n*2*Math.PI,h=layer?12:24;
        const waves=10*Math.sin(a*7+layer)+7*Math.cos(a*13)+4*Math.sin(a*23+.4)+2*Math.cos(a*61);
        return [Math.sin(a)*r,top?Math.max(1,h+waves*(layer?.8:1.4)):-5,Math.cos(a)*r];
      };
      for(let i=0;i<n;i++) pos.push(...pt(i,0),...pt(i,1),...pt(i+1,0),...pt(i+1,0),...pt(i,1),...pt(i+1,1));
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      scene.add(new T.Mesh(g,new T.MeshBasicMaterial({color:layer?0x999e9a:0xb9bab0,side:T.DoubleSide})));
    }
  }
  function buildStation(scene){
    // Cape lighthouse and its small service buildings give the crossing a fixed reference.
    const t=new T.Group();t.position.set(-66,surface(-66,-94),-94);scene.add(t);
    const red=0xc65b3a,cream=0xe6d3aa,iron=0x364749;
    cylinder(t,0x857363,0,.65,0,3.5,4.1,1.3,10);
    for(let i=0;i<5;i++) cylinder(t,i%2?red:cream,0,2.3+i*2.46,0,1.83-i*.15,1.98-i*.15,2.46,12);
    cylinder(t,iron,0,13.6,0,1.96,1.63,.47);
    cylinder(t,0xebcc84,0,14.75,0,1.13,1.13,1.93,8);
    for(let i=0;i<8;i++){const a=i*Math.PI/4;box(t,iron,Math.sin(a)*1.1,14.75,Math.cos(a)*1.1,.13,1.95,.13)}
    cylinder(t,red,0,16.12,0,.12,1.7,.95,8);cylinder(t,iron,0,16.98,0,.075,.075,1.35,8);
    box(t,cream,-5.1,1.05,1.8,5.8,2.1,3.3);box(t,iron,-5.1,2.3,1.8,6,.46,3.6);
    for(let i=0;i<3;i++)box(t,iron,-7+i*1.6,1.2,3.47,.6,.78,.07);
    for(const [x,z] of [[26,-64],[-33,-56],[10,-108]]){
      cylinder(scene,0x344c4b,x,.5,z,.74,1.15,.95,8);cylinder(scene,cream,x,1.28,z,.24,.45,1.1);
      cylinder(scene,red,x,2.05,z,.26,.32,.57);cylinder(scene,iron,x,2.73,z,.045,.065,.93,8);
    }
    // Small pieces of cliff scrub share a draw call.
    const shrubs=new T.InstancedMesh(ball,mat(0x85805e),560),dummy=new T.Object3D();
    let used=0;
    for(let i=0;i<6500&&used<560;i++){
      const x=(random()-.5)*310,z=(random()-.58)*245,y=surface(x,z);
      if(y<4||Math.abs(y-surface(x+.9,z))>.68||Math.hypot(x,z)<4)continue;
      const size=.2+random()*1.1;dummy.position.set(x,y,z);dummy.scale.set(size*1.4,size*.45,size);
      dummy.rotation.y=random()*6.28;dummy.updateMatrix();shrubs.setMatrixAt(used++,dummy.matrix);
    }
    shrubs.count=used;scene.add(shrubs);
    // The fixed firing platform is set into the near headland.
    box(scene,0x847e6c,0,10.38,.3,9.8,1.4,9);
    for(const side of [-1,1]){
      for(const z of [-3.8,.15,4]) cylinder(scene,iron,side*4.5,11.52,z,.065,.088,1.08,8);
      box(scene,0x8c8270,side*4.5,12.02,.15,.095,.09,8);
    }
  }
  function landscape(scene){
    scene.fog=new T.FogExp2(0xd6d1bf,.00275);
    scene.add(new T.HemisphereLight(0xf8eee1,0xb0ada1,1.65));
    const sun=new T.DirectionalLight(0xffe3ba,2.0);sun.position.set(48,47,-36);scene.add(sun);
    sky(scene);distantRidges(scene);const clock=sea(scene);land(scene);buildStation(scene);return clock;
  }
  Object.assign(U,{landscape,mesh,box,rock,cylinder,mat});
})();
