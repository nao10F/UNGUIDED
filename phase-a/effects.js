(() => {
  'use strict';
  const U=window.UG,T=window.THREE,{vec}=U;
  const rand=(a,b)=>a+Math.random()*(b-a);
  const restPose=Object.freeze({pitch:0,yaw:0,roll:0,kick:0});
  function launchMotion(age,speed,recoil,shake){
    if(age<0||age>=.78)return restPose;
    const blend=T.MathUtils.smoothstep(speed,U.launchRange.min,U.launchRange.max);
    // A quick rise and a longer recovery, sampled from simulation time.
    const rise=T.MathUtils.lerp(.135,.035,blend);
    const recovery=T.MathUtils.lerp(.46,.36,blend);
    const lift=Math.sin(Math.PI*.5*Math.min(age/rise,1))*
      Math.max(0,1-Math.max(0,age-rise)/recovery)**2;
    const slow=(1-blend)*Math.sin(age*2*Math.PI*2.15)*(1-age/.78)**2;
    const rattle=blend*Math.sin(age*2*Math.PI*13)*Math.max(0,1-age/.19)**2;
    return {
      pitch:recoil*T.MathUtils.lerp(.006,.058,blend)*lift,
      yaw:shake*(.019*slow+.004*rattle),
      roll:shake*(.034*slow-.010*rattle),
      kick:recoil*T.MathUtils.lerp(.44,1.15,blend)*lift
    };
  }
  const color=n=>new T.Color(n);
  const palette={
    trail:[0xc8c7ba,0xa4a8a2,0xddd5be].map(color),ash:[0x515551,0x746a5f].map(color),
    fire:[0xff9639,0xffc86a,0xff702c].map(color),white:color(0xfff1b5),water:color(0xd2e5dc),dust:color(0xbfa487)
  };
  // Join deposited exhaust samples in world space. Age and wind keep acting after burnout.
  function exhaust(scene){
    const trails=new Map(),sides=7,capacity=900*sides*6;
    const pos=new Float32Array(capacity*3),rgba=new Float32Array(capacity*4);
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage));
    geo.setAttribute('color',new T.BufferAttribute(rgba,4).setUsage(T.DynamicDrawUsage));
    const skin=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.FrontSide}));
    skin.frustumCulled=false;skin.renderOrder=2;scene.add(skin);
    const tint=new T.Color(),shadow=color(0x747b76),light=color(0xe4ddc7);
    const center=vec(),tangent=vec(),right=vec(),up=vec(),normal=vec(),vertical=vec(0,1,0),east=vec(1,0,0);
    function sample(r){
      let nodes=trails.get(r.id);
      if(!nodes){nodes=[];trails.set(r.id,nodes)}
      const tail=nodes[nodes.length-1],coast=r.phase==='coast';
      if(tail&&U.world.time-tail.born<(coast?.07:.035)/U.cfg.density)return;
      nodes.push({p:r.p.clone().addScaledVector(r.velocity,-.012),born:U.world.time,
        life:U.cfg.smoke*(coast?.65:1),strength:coast?.37:1,launchAge:r.age,ring:new Float32Array(sides*7)});
    }
    function buildRing(node,index,nodes) {
      const age=U.world.time-node.born,u=Math.min(1,age/node.life);
      const f=clamp01(node.launchAge*2),phase=node.born*8.3;
      center.copy(node.p);center.x+=age*(.85+.25*Math.sin(phase));center.y+=age*(.33+.11*Math.cos(phase*.7));
      tangent.subVectors(nodes[Math.min(index+1,nodes.length-1)].p,nodes[Math.max(index-1,0)].p).normalize();
      right.crossVectors(tangent,Math.abs(tangent.y)>.96?east:vertical).normalize();up.crossVectors(tangent,right);
      for(let k=0;k<sides;k++){
        const a=k/sides*Math.PI*2;
        normal.copy(right).multiplyScalar(Math.cos(a)).addScaledVector(up,Math.sin(a));
        const radius=(.05+.12*f+.19*age)*(.89+.15*Math.sin(phase*1.3+k*1.6))*Math.sqrt(node.strength);
        const o=k*7,ring=node.ring;
        ring[o]=center.x+normal.x*radius;ring[o+1]=center.y+normal.y*radius;ring[o+2]=center.z+normal.z*radius;
        tint.copy(shadow).lerp(light,clamp01(.50+.40*normal.y+.23*normal.x));
        ring[o+3]=tint.r;ring[o+4]=tint.g;ring[o+5]=tint.b;
        ring[o+6]=(.045+.205*f)*node.strength*(1-u)**1.35;
      }
    }
    function clamp01(x){return Math.min(1,Math.max(0,x))}
    function draw(){
      let count=0;
      function vertex(ring,k){
        const i=k*7,p=count*3,c=count*4;
        pos[p]=ring[i];pos[p+1]=ring[i+1];pos[p+2]=ring[i+2];
        rgba[c]=ring[i+3];rgba[c+1]=ring[i+4];rgba[c+2]=ring[i+5];rgba[c+3]=ring[i+6];count++;
      }
      for(const [id,nodes] of trails){
        while(nodes.length&&U.world.time-nodes[0].born>=nodes[0].life)nodes.shift();
        if(!nodes.length){trails.delete(id);continue}
        if(nodes.length<2)continue;
        for(let i=0;i<nodes.length;i++)buildRing(nodes[i],i,nodes);
        for(let i=1;i<nodes.length&&count+sides*6<=capacity;i++){
          const a=nodes[i-1].ring,b=nodes[i].ring;
          for(let k=0;k<sides;k++){
            const n=(k+1)%sides;vertex(a,k);vertex(a,n);vertex(b,k);vertex(b,k);vertex(a,n);vertex(b,n);
          }
        }
      }
      geo.setDrawRange(0,count);
      if(!count)return;
      for(const a of Object.values(geo.attributes)){a.clearUpdateRanges();a.addUpdateRange(0,count*a.itemSize);a.needsUpdate=true}
    }
    return {sample,draw,clear(){trails.clear();geo.setDrawRange(0,0)}};
  }
  function particles(scene){
    const smoke=exhaust(scene);
    const pool=[],rings=[],pieces=[],max=1500;
    const positions=new Float32Array(max*3),colors=new Float32Array(max*3),meta=new Float32Array(max*4);
    const geo=new T.BufferGeometry();
    for(const [name,arr,size] of [['position',positions,3],['tint',colors,3],['info',meta,4]])
      geo.setAttribute(name,new T.BufferAttribute(arr,size).setUsage(T.DynamicDrawUsage));
    const material=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{pixelScale:{value:600}},
      vertexShader:`uniform float pixelScale;attribute vec3 tint;attribute vec4 info;varying vec3 c;varying vec3 v;
        void main(){c=tint;v=info.yzw;vec4 mv=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mv;gl_PointSize=clamp(info.x*pixelScale/max(.1,-mv.z),1.,220.);}`,
      fragmentShader:`varying vec3 c;varying vec3 v;void main(){vec2 p=gl_PointCoord*2.-1.;float r=length(p);
        float w=.085*sin(atan(p.y,p.x)*5.+v.z)+.043*sin(atan(p.y,p.x)*9.-v.z);
        float a=v.y>.5?1.-smoothstep(.25,1.,r):1.-smoothstep(.37,1.,r+w);
        if(a<.01)discard;gl_FragColor=vec4(c*(1.-.08*p.y),v.x*a);
        #include <colorspace_fragment>
        }`});
    const points=new T.Points(geo,material);points.frustumCulled=false;points.renderOrder=3;scene.add(points);
    const shardGeo=new T.TetrahedronGeometry(1,0),ringGeo=new T.TorusGeometry(1,.025,5,60);
    function puff(p,v,c,size,life,opacity,growth=1,gravity=0,hot=false){
      if(pool.length>=max)return;
      pool.push({p:p.clone(),v,c,size,life,age:0,opacity,growth,gravity,hot,seed:rand(0,7)});
    }
    function trail(r){
      r.smokeClock+=U.dt;
      const coast=r.phase==='coast',period=(coast?.065:.026)/U.cfg.density;
      if(r.smokeClock<period)return;
      r.smokeClock%=period;
      const p=r.p.clone().addScaledVector(r.velocity,-.008);
      const life=U.cfg.smoke*rand(.85,1.12)*(coast?.63:1);
      const near=Math.min(1,.08+r.age*1.55);
      puff(p,vec(rand(.55,.90),rand(.28,.43),rand(-.10,.08)),palette.trail[Math.floor(rand(0,3))],
        coast?.34:.47,life,(coast?.055:.125)*near,coast?2.9:3.5);
    }
    function ring(p,water,size=1){
      const m=new T.Mesh(ringGeo,new T.MeshBasicMaterial({color:water?0xe0ebe1:0xffdaa2,transparent:true,depthWrite:false}));
      m.position.copy(p);if(water){m.position.y+=.13;m.rotation.x=-Math.PI/2}else m.lookAt(U.origin);
      scene.add(m);rings.push({m,age:0,life:water?.88:.39,water,size});
    }
    function burst(event){
      const {type,p,water}=event,hit=type==='hit',crash=type==='crash',strength=U.cfg.effects;
      if(type==='launch'){
        puff(p,vec(),palette.white,.35,.07,.85,2,0,true);return;
      }
      if(water) {
        ring(p,true);
        for(let i=0;i<(crash?31:12)*strength;i++)
          puff(p,vec(rand(-3.6,3.6),rand(2,crash?9:5),rand(-3.6,3.6)),palette.water,rand(.25,.7),rand(.55,1.0),.82,1.8,-12);
        return;
      }
      if(!hit&&!crash){
        for(let i=0;i<12*strength;i++)puff(p,vec(rand(-1.4,1.4),rand(.4,3),rand(-1.4,1.4)),palette.dust,.55,rand(.45,1.2),.7,3);
        return;
      }
      const size=hit?U.cfg.blastSize:1;
      const sparkWidth=Math.sqrt(size);
      ring(p,false,size);
      for(let i=0;i<20*strength;i++)
        puff(p,vec(rand(-4,4),rand(-2,5),rand(-3,3)).multiplyScalar(size),palette.fire[i%3],rand(.9,2.0)*size,rand(.18,.57),.95,2.5,0,true);
      for(let i=0;i<28*strength;i++)
        puff(p,vec(rand(-10,10),rand(-5,10),rand(-9,9)).multiplyScalar(size),palette.white,rand(.10,.25)*sparkWidth,rand(.24,.85),1,-.25,-4,true);
      for(let i=0;i<13*strength;i++)
        puff(p,vec(rand(-2,2),rand(.5,3),rand(-2,2)),palette.ash[i%2],rand(.8,1.6),rand(1.15,2.45),.71,3.3);
      for(let i=0;i<8*strength;i++){
        const m=U.mesh(scene,shardGeo,i%3?0x343c3b:0xee8644,p.x,p.y,p.z,rand(.13,.38),rand(.09,.22),rand(.12,.43));
        pieces.push({m,v:vec(rand(-7,7),rand(-2,8),rand(-6,6)),age:0,spin:rand(-6,6)});
      }
      puff(p,vec(),palette.white,3*size,.14,1,1.4,0,true);
    }
    let wreckClock=0;
    function update(){
      const dt=U.dt,w=U.world;
      for(const r of w.rockets){smoke.sample(r);trail(r)}
      if(w.wasHit&&!w.respawn){
        wreckClock+=dt;
        if(wreckClock>.034/U.cfg.density){
          wreckClock=0;puff(w.target,vec(rand(-.5,.5),1.7,0),palette.ash[0],1.2,1.8,.76,2.1);
          puff(w.target,vec(0,.7,0),palette.fire[1],.88,.33,.88,.3,0,true);
        }
      }
      for(let i=pool.length-1;i>=0;i--){
        const o=pool[i];o.age+=dt;if(o.age>=o.life){pool.splice(i,1);continue}
        o.v.y+=o.gravity*dt;o.p.addScaledVector(o.v,dt);
      }
      for(let i=rings.length-1;i>=0;i--){
        const r=rings[i];r.age+=dt;const u=r.age/r.life;r.m.scale.setScalar(r.size*((r.water?6:5.3)*Math.sqrt(u)+.2));
        r.m.material.opacity=.69*(1-u);if(u>=1){scene.remove(r.m);r.m.material.dispose();rings.splice(i,1)}
      }
      for(let i=pieces.length-1;i>=0;i--){
        const o=pieces[i];o.age+=dt;o.v.y-=10*dt;o.m.position.addScaledVector(o.v,dt);o.m.rotation.x+=dt*o.spin;o.m.rotation.z+=dt*3;
        if(o.age>3.2||o.m.position.y<U.floorHeight(o.m.position.x,o.m.position.z)){scene.remove(o.m);pieces.splice(i,1)}
      }
    }
    function draw(camera,height){
      smoke.draw();
      material.uniforms.pixelScale.value=height/(2*Math.tan(camera.fov*Math.PI/360));
      for(let i=0;i<pool.length;i++){
        const o=pool[i],u=o.age/o.life;o.p.toArray(positions,i*3);o.c.toArray(colors,i*3);
        meta[i*4]=o.size*(1+u*o.growth);meta[i*4+1]=o.opacity*(1-u)**1.24;meta[i*4+2]=o.hot?1:0;meta[i*4+3]=o.seed+u*.6;
      }
      geo.setDrawRange(0,pool.length);
      if(pool.length)for(const attr of Object.values(geo.attributes)){
        attr.clearUpdateRanges();attr.addUpdateRange(0,pool.length*attr.itemSize);attr.needsUpdate=true;
      }
    }
    function clear(){
      smoke.clear();pool.length=0;wreckClock=0;geo.setDrawRange(0,0);
      for(const {m} of rings){scene.remove(m);m.material.dispose()}
      for(const {m} of pieces)scene.remove(m);
      rings.length=pieces.length=0;
    }
    return {burst,update,draw,clear};
  }
  function audio(){
    let ac,master,fx,ambient,noise,wind,drone,muted=false,motorGain,motorPan;
    function connectNoise(bus,freq,level,loop=true){
      const n=ac.createBufferSource(),filter=ac.createBiquadFilter(),gain=ac.createGain();
      n.buffer=noise;n.loop=loop;filter.type='lowpass';filter.frequency.value=freq;gain.gain.value=level;
      n.connect(filter).connect(gain).connect(bus);return {n,gain,filter};
    }
    function levels(){
      if(!ac)return;
      master.gain.setTargetAtTime(muted?0:.66,ac.currentTime,.025);
      fx.gain.value=U.cfg.sfx;ambient.gain.value=U.cfg.ambience;
    }
    function start(){
      try{
        if(!ac){
          ac=new AudioContext();master=ac.createGain();fx=ac.createGain();ambient=ac.createGain();
          master.connect(ac.destination);fx.connect(master);ambient.connect(master);
          noise=ac.createBuffer(1,Math.floor(ac.sampleRate*2),ac.sampleRate);
          const data=noise.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=rand(-1,1);
          wind=connectNoise(ambient,760,.13);wind.n.start();
          motorPan=ac.createStereoPanner();motorPan.connect(ambient);motorGain=ac.createGain();motorGain.connect(motorPan);
          drone=ac.createOscillator();drone.type='triangle';drone.frequency.value=88;drone.connect(motorGain);drone.start();
        }
        levels();ac.resume().catch(()=>{});
      }catch{}
    }
    function sound(e,pan){
      if(!ac||ac.state!=='running')return;
      const launch=e.type==='launch',big=e.type==='hit',crash=e.type==='crash';
      const delay=crash?.025:launch?0:.09;
      const t=ac.currentTime+delay,len=launch?.96:big?.92:.44;
      const stereo=ac.createStereoPanner();stereo.pan.value=pan;stereo.connect(fx);
      const {n,gain,filter}=connectNoise(stereo,launch?1750:e.water?1300:780,.001,false);
      gain.gain.setValueAtTime(.001,t);gain.gain.exponentialRampToValueAtTime(launch?.86:big?.97:.43,t+.012);
      if(launch)gain.gain.exponentialRampToValueAtTime(.19,t+.11);
      gain.gain.exponentialRampToValueAtTime(.001,t+len);filter.frequency.exponentialRampToValueAtTime(launch?440:230,t+len);
      n.start(t);n.stop(t+len);n.onended=()=>{n.disconnect();gain.disconnect();filter.disconnect();stereo.disconnect()};
      const osc=ac.createOscillator(),g=ac.createGain();
      const toneLength=crash?.22:.42;
      osc.type='sine';osc.frequency.setValueAtTime(crash?76:launch?160:100,t);
      osc.frequency.exponentialRampToValueAtTime(launch?46:28,t+toneLength-.02);
      g.gain.setValueAtTime(crash?.75:big?.68:.43,t);g.gain.exponentialRampToValueAtTime(.001,t+toneLength);
      osc.connect(g).connect(stereo);osc.start(t);osc.stop(t+toneLength);osc.onended=()=>{osc.disconnect();g.disconnect()};
    }
    function update(pan){if(motorGain){motorGain.gain.value=U.world.wasHit?0:.038;motorPan.pan.value=pan;drone.frequency.value=81+8*Math.cos(U.world.targetPhase)}}
    return {start,sound,update,levels,pause:()=>{if(ac)ac.suspend().catch(()=>{})},mute:v=>{muted=v;levels()}};
  }
  Object.assign(U,{particles,audio,launchMotion});
})();
