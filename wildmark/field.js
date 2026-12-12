(() => {
  'use strict';
  const W=window.Wildmark, T=window.THREE;
  const {sin,cos,abs,max,min} = Math;
  // Stretch the islands, water depth texture and collision map together.
  const original = UG.floorHeight, scale=1.85;
  const coast=(x,z)=>original(x/scale,z/scale);
  W.slope=.129;
  // A grassy headland slopes down to the original UNGUIDED waterline.
  function meadow(x,z) {
    const rolling = .22*sin(x*.21+z*.16)+.14*cos(.37*z-.13*x);
    const bank = max(0,abs(x)-77)*.76;
    return 13.82+z*W.slope + rolling - bank;
  }
  UG.floorHeight = (x,z)=>Math.max(coast(x,z),meadow(x,z));
  UG.origin.copy(W.eye);

  function build(scene) {
    let seed=7287;
    const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
    const base = new T.Scene();
    const clock = UG.landscape(base);
    scene.fog = base.fog;
    // Keep the procedural islands, sky, water, distant ridges and scrub.
    // Leave the firing deck, navigation hardware and station in the old scene.
    for (const obj of [...base.children]) {
      if(obj.isLight) scene.add(obj);
      if(!obj.isMesh || obj.position.lengthSq()) continue;
      if(obj.material.isMeshStandardMaterial) obj.scale.set(scale,1,scale);
      if(obj.material.uniforms?.mapExtent) obj.material.uniforms.mapExtent.value*=scale;
      scene.add(obj);
    }
    const sun = scene.children.find(o=>o.isDirectionalLight);
    const sky = scene.children.find(o=>o.geometry?.type==='SphereGeometry');
    const tint = {value:new T.Vector3(1,1,1)}, elevation={value:.21};
    sky.material.uniforms.hue=tint;
    sky.material.uniforms.elevation=elevation;
    sky.material.fragmentShader='uniform vec3 hue; uniform float elevation;\n'+sky.material.fragmentShader
      .replace('vec3(.52,.35,-.85)','vec3(.38,elevation,-.92)')
      .replace('vec4(col,1.)','vec4(col*hue,1.)');

    const vertex = [], colors = [];
    function face(a,b,c,color) {
      vertex.push(...a,...b,...c);
      for(let i=0;i<3;i++) colors.push(color.r,color.g,color.b);
    }
    function batch(material) {
      const geometry = new T.BufferGeometry();
      geometry.setAttribute('position',new T.Float32BufferAttribute(vertex,3));
      geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      geometry.computeVertexNormals();
      const mesh = new T.Mesh(geometry,material);
      scene.add(mesh);
      vertex.length=colors.length=0;
      return mesh;
    }

    // Staggered ridgelines with faceted, snow-lit peaks behind the islands.
    for(let j=0;j<2;j++) {
      const ridge=[];
      for(let i=-100;i<=100;i++) {
        const x=i*5, z=-349+j*103+rand()*14;
        const high = 46+26*cos(.027*x+j*2+1.3)+16*sin(.063*x+.42)+rand()*14-j*27;
        const snow = Math.min(high-1,58+rand()*16);
        ridge.push([[x,-4,z+48],[x-4,high*.45,z+28],[x+4,snow,z+7],[x,high,z]]);
      }
      for(let i=1;i<ridge.length;i++) {
        const a=ridge[i-1], b=ridge[i];
        for(let r=0;r<3;r++) {
          const c = new T.Color(j?0x294850:0x616f86).multiplyScalar(.76+rand()*.45);
          const cap=new T.Color(0xffebcd);
          face(a[r],b[r],b[r+1],r===2 && b[3][1]>70?cap:c);
          face(a[r],b[r+1],a[r+1],r===2 && a[3][1]>70?cap.multiplyScalar(.8):c.multiplyScalar(.8));
        }
      }
    }
    const peaks=batch(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
    peaks.material.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader.replace('#include <fog_vertex>',
        '#include <fog_vertex>\n vFogDepth*=.5;');
    };

    const ground=(x,z)=>[x,meadow(x,z),z];
    for(let z=-111;z<8;z++)for(let x=-96;x<96;x++) {
      const a=ground(x,z), b=ground(x+1,z), c=ground(x,z+1), d=ground(x+1,z+1);
      const gold = .49+.23*sin(.23*x+sin(z*.34))+.22*cos(z*.48+x*.13)+rand()*.09;
      const color = new T.Color(0x798143).lerp(new T.Color(0xd69a50),gold);
      face(a,c,b,color);
      face(b,c,d,color.multiplyScalar(.94+rand()*.12));
    }
    const turf=new T.MeshStandardMaterial({vertexColors:true,roughness:1});
    turf.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec2 field;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nfield=position.xz;');
      shader.fragmentShader='varying vec2 field;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        float speck = fract(sin(dot(floor(field*vec2(17.,8.)),vec2(41.3,87.2)))*2737.27);
        float streak = sin(field.y*3.6+field.x*.67+sin(field.x*.7));
        diffuseColor.rgb *= .91+speck*.16+streak*.039;
      `);
    };
    batch(turf);

    // Batch trunks, uneven boughs and their shadows. The two running lanes stay clear.
    const trees=[];
    function pine(x,z,h) {
      const y=UG.floorHeight(x,z);
      if(y<.32) return;
      trees.push({x,y,z,h});
      const wood = new T.Color(0x4c3729);
      const green = new T.Color([0x193e33,0x254637,0x355341,0x29544b,0x505638][Math.floor(rand()*5)]);
      const layers=h>8?5:4;
      for(let j=-1;j<layers;j++) {
        const top = j<0?.91:1-.114*j, bottom = j<0?-.065:top-.32;
        const r=h*(j<0?.025:.092+.024*j);
        const count=j<0?4:8;
        for(let i=0;i<count;i++) {
          const angle=i*2*Math.PI/count+j, next=(i+1)*2*Math.PI/count+j;
          const col = j<0?wood:green.clone().multiplyScalar((.95-.085*j)*(.79+.43*rand()));
          const pt=a=>[x+r*cos(a),y+h*bottom,z+r*sin(a)];
          const tip=[x,y+top*h,z];
          face(pt(next),pt(angle),tip,col);
          if (j>=0) {
            const mid=(angle+next)/2;
            face(pt(next),[x+r*1.15*cos(mid),y+h*(bottom-rand()*.076),z+r*1.15*sin(mid)],pt(angle),col);
          }
        }
      }
    }
    for(let i=0;i<1200;i++) {
      const x=(rand()*326-163)*scale,z=(-57-rand()*150)*scale;
      if(coast(x,z)>4.2) pine(x,z,3+rand()*13);
    }
    for (const s of [-1,1]) {
      for(let i=0;i<95;i++) pine(s*(74+rand()*8),-24-rand()*73,5+rand()*12);
      for(let i=0;i<54;i++) pine(s*(14+rand()*31),-rand()*10,6+rand()*11);
      for(let i=0;i<68;i++) pine(s*(28+rand()*47),-95-rand()*10,2+rand()*9);
      pine(s*11.7,-8,11);
    }
    batch(new T.MeshStandardMaterial({vertexColors:true,roughness:1,side:T.DoubleSide}));

    for(const {x,z,h} of trees) {
      if(z<-106 || abs(x)>79) continue;
      const r=h*.16;
      const pt=(u,v)=>[x+u,meadow(x+u,z+v)+.05,z+v];
      const c=new T.Color(0x182e29);
      face(pt(-r,0),pt(0,-r),pt(-h*.52,h*.47),c);
      face(pt(-h*.52,h*.47),pt(0,-r),pt(r,r),c);
    }
    batch(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,opacity:.29,depthWrite:false}));

    for(let i=0;i<17000;i++) {
      const near = i<6100;
      const z = near?-4-rand()*10:-11-rand()*92;
      const x = (rand()-.5)*(near?34:150);
      const y = meadow(x,z)-.03;
      const size = near ? .28+rand()*.72 : .095+rand()*.22;
      const color = new T.Color([0xbe803b,0xcea043,0xa2a04d,0x747834,0xebbe62,0xfdd788][Math.floor(rand()*6)]);
      const lean = (.12+rand()*.43)*size;
      for (const s of [-1,1]) {
        const w=size*.12;
        face([x-w,y,z],[x+w,y,z],[x+s*lean,y+size*(.5+rand()*.5),z+.12],color);
      }
    }
    const grass = new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:1});
    grass.onBeforeCompile=shader=>{
      shader.uniforms.breeze=clock;
      shader.vertexShader='uniform float breeze;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        transformed.x+=max(0.,position.y-13.82-position.z*${W.slope})*.12*sin(breeze*1.7+position.x*.54+position.z*.39);
      `);
    };
    batch(grass);
    function lighting(stage) {
      const [fog,density,r,g,b,y,light,intensity] = [
        [0xffe5be,.0065,1.06,.95,.78,.205,0xffdb9c,2.1],
        [0xd2e1df,.0056,.88,1,1.12,.49,0xfff3dd,2.35],
        [0xffb282,.0071,1.42,.64,.4,.148,0xffac69,2.3]
      ][stage.light];
      scene.fog.color.set(fog);
      scene.fog.density=density*.76;
      tint.value.set(r,g,b);
      elevation.value=y;
      sun.color.set(light);
      sun.intensity=intensity;
    }
    return {clock,lighting};
  }
  W.buildField=build;
})();
