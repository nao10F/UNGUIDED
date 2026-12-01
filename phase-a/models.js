(() => {
  'use strict';
  const U=window.UG,T=window.THREE,{box,cylinder,mesh}=U;
  const ink=0x273538,metal=0x5f6f6c,edge=0x9ba6a0,ivory=0xe7dcbf,orange=0xee7841;
  const bright=c=>new T.MeshBasicMaterial({color:c});
  const amber=bright(0xffae54),core=bright(0xffefbf);
  const ellipsoid=new T.SphereGeometry(1,16,10);
  function tube(p,c,z,r,length,x=0,y=0,n=18){
    const m=cylinder(p,c,x,y,z,r,r,length,n);m.rotation.x=-Math.PI/2;return m;
  }
  function stencilling(){
    const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;
    const c=canvas.getContext('2d');c.fillStyle='#eae3c8';c.font='bold 70px Bahnschrift,Arial';c.fillText('UG / 01',8,66);
    c.fillStyle='#cbbdad';for(let i=0;i<27;i++) c.fillRect(9+i*10,83,3+i%4,18);
    const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
    return new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,side:T.DoubleSide});
  }
  function launcher(camera){
    const g=new T.Group();camera.add(g);g.rotation.order='YXZ';g.scale.set(.50,.50,.68);
    tube(g,ink,-.09,.134,1.16);tube(g,0x697874,-.22,.139,.62);
    tube(g,orange,-.42,.146,.26);tube(g,0xdbb78b,-.29,.147,.025);
    for(const z of [-.66,-.59,-.54])tube(g,ink,z,.154,z===-.66?.08:.028);
    tube(g,metal,-.715,.154,.048);tube(g,ink,-.743,.127,.012);
    for(let i=0;i<6;i++)tube(g,i===3?metal:ink,.12+i*.046,.147,.027);
    tube(g,metal,.40,.159,.052);tube(g,ink,.49,.17,.14);
    box(g,0x69726a,0,-.132,-.08,.15,.09,.60);
    box(g,ink,.012,-.184,.02,.10,.15,.15).rotation.x=-.27;
    box(g,ink,0,.125,-.04,.13,.04,.48);
    for(let i=0;i<9;i++)box(g,metal,0,.157,-.238+i*.046,.14,.024,.017);
    // The sight window and its aiming dot travel with the prop as it is raised to the eye.
    const sight=new T.Group();g.add(sight);sight.position.set(0,.323,-.18);
    const halfWidth=.145,halfHeight=.101;
    box(sight,metal,0,-.136,0,.12,.069,.11);
    for(const side of [-1,1]){
      box(sight,ink,side*halfWidth,-.006,0,.015,.184,.042);
      const corner=box(sight,metal,side*(halfWidth-.012),halfHeight-.007,0,.015,.039,.042);
      corner.rotation.z=side*.72;
    }
    box(sight,ink,0,halfHeight+.006,0,.269,.014,.042);
    box(sight,ink,0,-halfHeight,0,.304,.017,.048);
    const glass=new T.MeshBasicMaterial({color:0xb2e5d9,transparent:true,opacity:.045,depthWrite:false});
    mesh(sight,new T.PlaneGeometry(.28,.194),glass,0,0,0);
    const sightDot=mesh(sight,new T.CircleGeometry(.0046,16),new T.MeshBasicMaterial({color:0xff5b29}),0,0,.022);
    sightDot.name='sight-dot';
    const side=new T.Group();g.add(side);side.position.set(-.115,.055,.025);side.rotation.z=.42;
    box(side,ink,0,0,-.07,.075,.12,.37);
    const label=mesh(side,new T.PlaneGeometry(.26,.067),stencilling(),-.040,.004,-.074);
    label.rotation.y=-Math.PI*.5;
    for(const z of [-.226,.086])for(const y of [-.035,.037]) {
      const screw=cylinder(side,edge,-.041,y,z,.009,.009,.008,6);screw.rotation.z=Math.PI/2;
    }
    // One gloved hand and cuff visible below the tube.
    mesh(g,ellipsoid,0x494b3d,-.077,-.110,-.21,.075,.092,.13);
    for(let i=0;i<3;i++)box(g,0x555849,-.127,-.070,-.275+i*.041,.053,.065,.035).rotation.z=-.23;
    const cuff=box(g,0x77745a,-.128,-.215,-.055,.15,.19,.32);cuff.rotation.x=.55;
    const muzzle=new T.Object3D();muzzle.position.z=-.755;g.add(muzzle);
    const aimPoint=U.vec(0,0,-62); // Fixed in camera space, shared by the barrel pose and the shot.
    function pose(kick,ads,aspect){
      const inset=Math.min(1,aspect/1.55);
      const hip=1-ads;
      g.position.set(.40*inset*hip,-.323*hip-sight.position.y*g.scale.y*ads,-.54+.052*kick);
      const barrelYaw=Math.atan2(g.position.x,g.position.z-aimPoint.z);
      g.rotation.set(.053*hip+kick*(.016+.065*hip),barrelYaw,(-.075-.03*kick)*hip,'YXZ');
    }
    return {g,muzzle,aimPoint,pose};
  }
  function drone(scene){
    const g=new T.Group(),shell=new T.Group();g.add(shell);scene.add(g);
    mesh(shell,ellipsoid,orange,0,0,0,1.82,.47,.57);
    mesh(shell,ellipsoid,ivory,-.12,-.091,0,1.60,.38,.56);
    mesh(shell,ellipsoid,0x35494b,.21,.28,0,.77,.32,.43);
    box(shell,ink,-.34,.15,0,.23,.75,1.01);
    const fin=box(shell,orange,-1.39,.45,0,.52,.70,.15);fin.rotation.z=.23;
    box(shell,ivory,-1.51,.75,0,.39,.10,.16);
    const rotors=[];
    const hoopGeometry=new T.TorusGeometry(.47,.10,6,18);
    for(const [x,y,z] of U.rotorCenters){
      // Join the hull to each hub below the plane of the blades.
      const dx=.28*x,dz=.68*z;
      const arm=box(shell,metal,x-dx/2,y-.09,z-dz/2,.26,.12,Math.hypot(dx,dz));
      arm.rotation.y=Math.atan2(dx,dz);
      const hoop=mesh(shell,hoopGeometry,ink,x,y,z);hoop.rotation.x=Math.PI/2;
      const rotor=new T.Group();rotor.position.set(x,y,z);shell.add(rotor);rotors.push(rotor);
      box(rotor,edge,0,0,0,.83,.038,.14);box(rotor,edge,0,0,0,.14,.038,.83);
      cylinder(shell,orange,x,y+.05,z,.14,.17,.23,10);
    }
    for(const s of [-1,1])box(shell,amber,.92,.04,s*.463,.39,.073,.041);
    const exhaust=mesh(shell,ellipsoid,amber,-1.69,-.04,0,.19,.19,.32);
    return {g,shell,rotors,exhaust};
  }
  const rocketBody=new T.CylinderGeometry(.125,.14,.70,10);
  const nose=new T.ConeGeometry(.126,.32,10),finGeo=new T.BoxGeometry(.055,.20,.23);
  const flameGeo=new T.ConeGeometry(1,1,10);
  let glowMap;
  function exhaustGlow(){
    if(!glowMap){
      const c=document.createElement('canvas');c.width=c.height=64;
      const ctx=c.getContext('2d'),radial=ctx.createRadialGradient(32,32,1,32,32,32);
      radial.addColorStop(0,'rgba(255,245,188,1)');radial.addColorStop(.23,'rgba(255,184,69,.95)');
      radial.addColorStop(.51,'rgba(255,102,21,.49)');radial.addColorStop(1,'rgba(255,91,17,0)');
      ctx.fillStyle=radial;ctx.fillRect(0,0,64,64);glowMap=new T.CanvasTexture(c);glowMap.colorSpace=T.SRGBColorSpace;
    }
    const glow=new T.Sprite(new T.SpriteMaterial({map:glowMap,depthWrite:false,transparent:true}));
    glow.renderOrder=4;glow.scale.setScalar(.57);return glow;
  }
  function rocketModel(scene){
    const g=new T.Group();scene.add(g);
    mesh(g,rocketBody,ivory,0,0,0).rotation.x=-Math.PI/2;
    mesh(g,nose,orange,0,0,-.51).rotation.x=-Math.PI/2;
    tube(g,ink,.24,.144,.13);
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2;
      mesh(g,finGeo,ink,-Math.sin(a)*.14,Math.cos(a)*.14,.25).rotation.z=a;
    }
    const flames=new T.Group();g.add(flames);
    for(const [z,r,l,c] of [[.76,.095,.87,amber],[.57,.084,.48,core]]) {
      mesh(flames,flameGeo,c,0,0,z,r,l,r).rotation.x=Math.PI/2;
    }
    const glow=exhaustGlow();glow.position.z=1.18;flames.add(glow);
    return {g,flames,glow};
  }
  Object.assign(U,{launcher,drone,rocketModel});
})();
