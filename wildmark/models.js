(() => {
  'use strict';
  const W=window.Wildmark, T=window.THREE;
  const {box,cylinder,mesh,vec}=UG;
  const {sin,cos,PI}=Math;
  const sphere=new T.SphereGeometry(1,12,8);
  const fur=new T.MeshStandardMaterial({flatShading:true,roughness:.94});
  const transform=new T.Object3D(), color=new T.Color();
  const shadowGeo=new T.CircleGeometry(1,16);
  const shadowMat=new T.MeshBasicMaterial({color:0x2f2118,transparent:true,opacity:.42,depthWrite:false});

  function wildlife(scene) {
    const pool=[];
    const counts=new Map();
    for(const spec of Object.values(W.species)) {
      let count=0;
      spec.parts(0,()=>count++);
      counts.set(spec,count);
    }
    function make(spec) {
      const body=new T.InstancedMesh(sphere,fur,counts.get(spec));
      body.instanceMatrix.setUsage(T.DynamicDrawUsage);
      body.frustumCulled=false;
      const shadow = new T.Mesh(shadowGeo,shadowMat);
      scene.add(body,shadow);
      return {body,shadow};
    }
    function draw(animals,tick) {
      let i=0;
      for(const a of animals) {
        if(!pool[i] || pool[i].body.instanceMatrix.count<counts.get(a.spec)) {
          if(pool[i]) {
            scene.remove(pool[i].body,pool[i].shadow);
            pool[i].body.dispose();
          }
          pool[i]=make(a.spec);
        }
        const {body,shadow}=pool[i++];
        let n=0;
        const {p,yaw,phase}=a.pose;
        const blink=(tick-a.hurt)*UG.dt<.095;
        a.spec.parts(phase,(zone,c,x,y,z,w,h,d,roll=0,pitch=0,turn=0)=>{
          transform.rotation.set(pitch,turn,roll);
          transform.position.set(x,y,z);
          transform.scale.set(w,h,d);
          transform.updateMatrix();
          body.setMatrixAt(n,transform.matrix);
          color.set(c);
          if(blink) color.lerp(gold,.49);
          body.setColorAt(n++,color);
        },a.pose);
        body.count=n;
        body.instanceMatrix.needsUpdate=body.instanceColor.needsUpdate=true;
        body.visible=true;
        const settle=a.landed?Math.max(0,a.fall-a.landed-.48):0;
        body.position.copy(p);
        body.scale.setScalar(1-settle*2.45);
        const roll=a.fall?Math.min(1.58,a.fall*4.1):0;
        const tilt=a.fall?-Math.min(.36,a.fall)*Math.max(0,1-a.fall):0;
        body.rotation.set(roll,yaw,tilt,'YXZ');
        const y=UG.floorHeight(p.x,p.z);
        shadow.visible=p.y-y<3;
        shadow.position.set(p.x,y+.065,p.z);
        shadow.scale.set(1.91*body.scale.x,.84*body.scale.x,1);
        shadow.rotation.set(-Math.PI/2+Math.atan(W.slope),0,yaw);
      }
      for(;i<pool.length;i++) pool[i].body.visible=pool[i].shadow.visible=false;
    }
    const gold=new T.Color(0xffd670);
    return draw;
  }

  function timber(camera) {
    const g=new T.Group();
    camera.add(g);
    const iron=0x273239, black=0x161c20, trim=0x697778, brass=0xdc9842;
    const tube=(c,z,r,len,y=0,x=0,p=g)=>{
      const part=cylinder(p,c,x,y,z,r,r,len,24);
      part.rotation.x=-PI/2;
      return part;
    };
    const wood=0x91442a;
    tube(iron,-.38,.019,.55);
    tube(black,-.65,.021,.038);
    tube(trim,-.656,.0212,.004);
    tube(black,-.03,.034,.39);
    tube(iron,-.176,.035,.11);
    tube(trim,-.146,.0354,.006);
    box(g,wood,0,-.034,-.06,.083,.065,.67);
    tube(0xb56636,-.104,.045,.56,-.035);
    tube(0x5e301f,.19,.049,.21,-.052);
    box(g,0x73462b,0,-.083,.23,.09,.085,.24).rotation.x=.19;
    tube(brass,-.363,.046,.006,-.035);
    tube(black,-.381,.046,.025,-.035);
    for(const s of [-1,1]) {
      for(let i=0;i<4;i++) {
        box(g,i%2?0x793a23:0xc5743b,.043*s,-.024-i*.008,-.178,.002,.002,.29-i*.018);
      }
    }
    const bolt=new T.Group();
    g.add(bolt);
    bolt.position.z=.082;
    tube(trim,0,.028,.103,0,0,bolt);
    box(bolt,trim,.063,-.009,0,.114,.016,.023).rotation.z=-.32;
    mesh(bolt,sphere,black,.119,-.03,0,.029,.026,.026);
    const y=.083;
    for(const z of [-.122,.021]) {
      box(g,iron,0,.043,z,.043,.061,.039);
      tube(black,z,.038,.034,y);
      tube(trim,z,.0384,.003,y);
      for(const s of [-1,1]) box(g,iron,.033*s,y,z,.019,.015,.034);
    }
    tube(iron,-.055,.031,.4,y);
    tube(black,-.24,.045,.112,y);
    tube(brass,-.276,.0455,.006,y);
    tube(black,.115,.047,.125,y);
    for(let i=0;i<7;i++) tube(iron,.104+i*.006,.048,.004,y);
    tube(brass,.146,.048,.004,y);
    tube(iron,.174,.049,.016,y);
    tube(black,.184,.046,.012,y);
    tube(new T.MeshBasicMaterial({color:0x183738}),.191,.038,.003,y);
    tube(new T.MeshBasicMaterial({color:0x275152}),.193,.032,.002,y-.003);
    mesh(g,sphere,0x528284,-.013,y+.017,.195,.016,.004,.001).rotation.z=.4;
    cylinder(g,black,0,y+.033,-.061,.024,.024,.045,18);
    cylinder(g,trim,0,y+.047,-.061,.025,.025,.003,18);
    cylinder(g,iron,0,y+.058,-.061,.026,.026,.014,18);
    for(let i=0;i<14;i++) {
      const a=i*PI/7;
      box(g,i%3?trim:brass,.026*sin(a),y+.059,-.061+.026*cos(a),.002,.007,.002);
    }
    const sleeve=box(g,0x495046,-.115,-.178,-.103,.104,.134,.276);
    sleeve.rotation.set(.56,-.27,.17);
    mesh(g,sphere,0x443931,-.044,-.068,-.241,.061,.068,.121);
    for(let i=0;i<4;i++) {
      const x=-.068+i*.002;
      box(g,0x5b5548,x,-.036,-.306+i*.032,.04,.069,.029).rotation.z=.19;
      box(g,0x392e26,x,-.02,-.305+i*.032,.041,.016,.028).rotation.z=.19;
    }
    const muzzle=new T.Object3D();
    muzzle.position.set(0,0,-.674);
    g.add(muzzle);
    function pose(age,ads,aspect,cycle) {
      const u=T.MathUtils.clamp(age/cycle,0,1), hip=1-ads;
      const kick=UG.launchMotion(age,61,.66,.35).kick;
      const slide = sin(PI*T.MathUtils.smoothstep(u,.29,.81));
      bolt.rotation.z=1.1*sin(PI*T.MathUtils.smoothstep(u,.2,.91));
      bolt.position.z=.082+slide*.089;
      const x=.27*hip*Math.min(1,aspect/1.5);
      g.position.set(x,-.283*hip-y*ads-.025*slide,-.602+.065*kick);
      g.rotation.set(.072*hip+.066*kick,.124*hip,-.075*hip-.167*slide,'YXZ');
      g.visible=ads<.74;
    }
    return {g,muzzle,pose};
  }

  function reed(camera) {
    const g=new T.Group();
    camera.add(g);
    for(const x of [-.028,.028]) {
      cylinder(g,0x29393e,x,0,-.34,.027,.027,.87,18).rotation.x=PI/2;
      cylinder(g,0xd5a551,x,0,-.125,.028,.028,.014,18).rotation.x=PI/2;
    }
    box(g,0x182a2c,0,.024,-.36,.017,.012,.82);
    mesh(g,sphere,new T.MeshBasicMaterial({color:0xff9950}),0,.037,-.74,.009,.009,.009);
    box(g,0x99532d,0,-.036,-.33,.115,.062,.35);
    for(let i=0;i<8;i++) box(g,0x5c301e,0,-.04,-.43+i*.029,.118,.051,.009);
    box(g,0x7b8580,0,-.019,.035,.128,.093,.252);
    box(g,0xd5a551,0,-.016,.124,.131,.096,.016);
    box(g,0x71361f,0,-.04,.253,.117,.118,.204).rotation.x=.17;
    mesh(g,sphere,0x453a2b,-.056,-.086,-.321,.072,.066,.119);
    box(g,0x475245,-.132,-.184,-.158,.122,.136,.355).rotation.set(.54,-.31,.15);
    const muzzle=new T.Object3D();
    muzzle.position.z=-.776;
    g.add(muzzle);
    function pose(age,ads,aspect,cycle) {
      const kick=UG.launchMotion(age,61,.7,.34).kick;
      const dip=sin(PI*T.MathUtils.smoothstep(age/cycle,.2,.93));
      const hip=1-ads;
      g.position.set(.265*hip*Math.min(1,aspect/1.5),-.289*hip-.105*ads-.045*dip,-.607+.06*kick);
      g.rotation.set(.078*hip+.059*kick-.115*dip,.125*hip,-.07*hip-.18*dip,'YXZ');
      g.visible=true;
    }
    return {g,muzzle,pose};
  }

  function projectile(scene) {
    const g=new T.Group();
    scene.add(g);
    const copper=new T.MeshStandardMaterial({color:0xef933c,roughness:.31,metalness:.34,emissive:0x401300});
    const glow=new T.MeshBasicMaterial({color:0xffeb98});
    cylinder(g,copper,0,0,0,.062,.062,.233,20).rotation.x=-PI/2;
    cylinder(g,copper,0,0,-.175,.012,.062,.12,20).rotation.x=-PI/2;
    cylinder(g,glow,0,0,.11,.064,.064,.025,20).rotation.x=-PI/2;
    const streak=new T.CylinderGeometry(.038,.004,2.78,12,1,true);
    streak.rotateX(-PI/2);
    streak.translate(0,0,1.51);
    const rgba=[];
    const positions=streak.getAttribute('position');
    for(let i=0;i<positions.count;i++) {
      const head=positions.getZ(i)<1;
      rgba.push(1,head?.64:.15,head?.16:.01,head?.89:0);
    }
    streak.setAttribute('color',new T.Float32BufferAttribute(rgba,4));
    const tail=new T.Mesh(streak,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false}));
    g.add(tail);
    const forward=vec(0,0,-1), axis=vec();
    return b=>{
      g.visible=!!b;
      if (!b) return;
      g.scale.setScalar(b.weapon.spread ? .44 : 1);
      g.position.copy(b.p);
      g.quaternion.setFromUnitVectors(forward,axis.copy(b.v).normalize());
      tail.scale.z=Math.min(1,b.age*.128);
    };
  }
  Object.assign(W,{wildlife,weaponModels:{timber,reed},projectile});
})();
