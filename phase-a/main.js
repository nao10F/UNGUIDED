(() => {
  'use strict';
  const $=id=>document.getElementById(id),canvas=$('world'),T=window.THREE,U=window.UG;
  const campaign=U.campaign;
  function unavailable(error){
    document.body.dataset.mode='error';
    $('brief').hidden=$('settings').hidden=$('pause').hidden=true;
    campaign?.display('error');
    $('error').hidden=false;$('retry').onclick=()=>location.reload();
    $('configure').disabled=$('mute').disabled=true;
    console.error('UNGUIDED could not render the range.',error);
  }
  let renderer;
  try{
    renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
    renderer.outputColorSpace=T.SRGBColorSpace;
  }catch(error){unavailable(error);return}
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(U.cfg.fov,1,.045,1050);
  camera.rotation.order='YXZ';camera.position.copy(U.origin);scene.add(camera);
  const water=U.landscape(scene),gun=U.launcher(camera),target=U.drone(scene);
  const fx=U.particles(scene),audio=U.audio(),rocketViews=new Map(),spareViews=[];
  const {world:w,cfg,vec}=U,forward=vec(0,0,-1);
  let mode='standby',settingsReturn='standby',yaw=0,pitch=.055,adsHeld=false,ads=0;
  let lastShotTime=-Infinity,lastShotSpeed=cfg.launch;
  let accumulator=0,previous=performance.now(),idleTime=0,muted=false,fallback=false,drag=null,lockAttempt=0;
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  function resize(){
    renderer.setPixelRatio(Math.min(1.65,window.devicePixelRatio||1));
    renderer.setSize(innerWidth,innerHeight,false);
    camera.aspect=innerWidth/Math.max(1,innerHeight);camera.updateProjectionMatrix();
  }
  window.addEventListener('resize',resize);resize();
  const compass=$('compass-tape'),ticks=[];
  for(let i=-9;i<=9;i++){const el=document.createElement('span');compass.append(el);ticks.push(el)}
  function hud(){
    const heading=((-yaw*180/Math.PI)%360+360)%360,base=Math.floor(heading/5);
    for(let i=0;i<ticks.length;i++){
      const notch=base+i-9;
      ticks[i].style.left=(50+(notch*5-heading)*1.55)+'%';
      ticks[i].className=notch%3===0?'major':'';
    }
    $('heading').textContent=String(Math.round(heading)%360).padStart(3,'0')+'°';
    const empty=w.reloadLeft>.00001;
    $('ammo').textContent=empty?'00':'01';
    $('load').textContent=empty?'装填中':'装填済';
    $('tally').textContent='撃墜 '+w.hits+(campaign?.quota?' / '+campaign.quota:'');
  }
  const settings=[
    ['標的',[['speed','横断速度',.45,1.65,.05],['distance','飛行距離',48,92,2],['size','機体サイズ',.75,1.6,.05]]],
    ['飛翔・演出',[['launch','ロケット初速',U.launchRange.min,U.launchRange.max,1],['recoil','発射反動',0,2,.05],['shake','画面の振動',0,2,.05],['reload','装填時間',.9,3,.05],['smoke','煙の寿命',1,4.5,.1],['density','煙の密度',.5,1.5,.05],['blastSize','爆発の大きさ',1,5,.1],['effects','粒子の量',.45,1.5,.05]]],
    ['視点・音声',[['fov','視野角',44,78,1],['sensitivity','視点感度',.4,1.8,.05],['sfx','効果音',0,1,.05],['ambience','環境音',0,1,.05]]]
  ];
  const fields=[];
  function applyValues(key){
    if((key==='distance'||key==='all')&&!w.wasHit)U.placeTarget();
    audio.levels();
    for(const {key,input,output} of fields){
      input.value=cfg[key];
      const suffix=key==='launch'?' u/s':key==='reload'||key==='smoke'?' s':key==='fov'?'°':['speed','size','density','effects','blastSize','recoil','shake','sensitivity'].includes(key)?'×':'';
      output.value=['sfx','ambience'].includes(key)?Math.round(cfg[key]*100)+'%':Number(cfg[key].toFixed(2))+suffix;
    }
  }
  for(const [group,rows] of settings){
    const h=document.createElement('h3');h.textContent=group;$('controls').append(h);
    for(const [key,name,min,max,step] of rows){
      const label=document.createElement('label'),input=document.createElement('input'),output=document.createElement('output');
      label.className='setting';label.append(document.createTextNode(name),input,output);
      Object.assign(input,{type:'range',min,max:campaign&&key==='distance'?140:max,step,id:'set-'+key});output.htmlFor=input.id;
      input.addEventListener('input',()=>{cfg[key]=Number(input.value);applyValues(key);campaign?.rememberSettings()});
      fields.push({key,input,output});$('controls').append(label);
    }
  }
  applyValues('all');
  function setMode(next){
    mode=next;document.body.dataset.mode=next;
    $('brief').hidden=next!=='standby';$('pause').hidden=next!=='paused';$('settings').hidden=next!=='settings';
    $('fallback-hint').hidden=next!=='play'||!fallback;
    $('station-status').textContent={standby:'STANDBY',play:'RANGE LIVE',paused:'PAUSED',settings:'PRACTICE'}[next];
    campaign?.display(next);
    if(next!=='play'){
      ++lockAttempt;adsHeld=false;drag=null;audio.pause();
      if(document.pointerLockElement===canvas) document.exitPointerLock();
    }
    accumulator=0;previous=performance.now();hud();
  }
  function pause(reason){
    if(mode!=='play')return;
    $('pause-reason').textContent=reason||'射撃場の時間を停止しています。';
    setMode('paused');$('resume').focus({preventScroll:true});
  }
  function start(){
    if(mode!=='standby'&&mode!=='paused')return;
    fallback=false;setMode('play');audio.start();
    const attempt=++lockAttempt;
    function dragMode(){if(attempt===lockAttempt&&mode==='play'&&!document.pointerLockElement){fallback=true;$('fallback-hint').hidden=false}}
    try{
      if(canvas.requestPointerLock){
        const promise=canvas.requestPointerLock();
        if(promise)promise.catch(dragMode);
      }else dragMode();
    }catch{dragMode()}
  }
  $('start').onclick=$('resume').onclick=start;
  document.addEventListener('pointerlockchange',()=>{
    if(document.pointerLockElement===canvas){
      if(mode!=='play'){document.exitPointerLock();return}
      fallback=false;$('fallback-hint').hidden=true;
    }else if(mode==='play'&&!fallback)pause('ポインターロックを解除しました。');
  });
  document.addEventListener('pointerlockerror',()=>{if(mode==='play'&&!document.pointerLockElement){fallback=true;$('fallback-hint').hidden=false}});
  function openSettings(){if(mode==='settings'||campaign?.finishing)return;settingsReturn=mode==='standby'?'standby':'paused';setMode('settings');$('close-settings').focus()}
  $('configure').onclick=$('pause-settings').onclick=openSettings;
  $('close-settings').onclick=()=>{setMode(settingsReturn);$(settingsReturn==='paused'?'resume':'start').focus()};
  $('defaults').onclick=()=>{Object.assign(cfg,U.defaults,campaign?.defaults());applyValues('all');campaign?.rememberSettings()};
  $('mute').onclick=()=>{muted=!muted;audio.mute(muted);$('audio-label').textContent=muted?'音声 OFF':'音声 ON';$('mute').setAttribute('aria-pressed',String(muted))};
  function look(dx,dy){
    const amount=.00225*cfg.sensitivity*(1-.35*ads);
    yaw-=dx*amount;pitch=clamp(pitch-dy*amount,-1.41,1.47);
  }
  const reticle=$('reticle');
  function cameraPose(){
    const motion=U.launchMotion(w.time-lastShotTime,lastShotSpeed,cfg.recoil,cfg.shake);
    const adsScale=1-.26*ads;
    camera.rotation.set(clamp(pitch+motion.pitch*adsScale,-1.55,1.55),
      yaw+motion.yaw*adsScale,motion.roll*adsScale,'YXZ');
    gun.pose(motion.kick,ads,camera.aspect);
    reticle.style.opacity=String(.84*(1-ads));
    const fov=cfg.fov*adsScale;
    if(Math.abs(camera.fov-fov)>.001){camera.fov=fov;camera.updateProjectionMatrix()}
    camera.updateMatrixWorld(true);
  }
  function shoot(){
    if(mode!=='play'||w.reloadLeft>0||campaign?.finishing)return;
    cameraPose();
    const muzzle=gun.muzzle.getWorldPosition(vec());
    const direction=camera.localToWorld(gun.aimPoint.clone()).sub(muzzle).normalize();
    const bore=forward.clone().applyQuaternion(gun.muzzle.getWorldQuaternion(new T.Quaternion()));
    if(U.fire(muzzle,direction,bore)){
      lastShotTime=w.time;
      lastShotSpeed=cfg.launch;
    }
  }
  function buttonDown(e,id){
    if(mode!=='play')return;
    if(e.button===2)adsHeld=true;
    else if(e.button!==0)return;
    e.preventDefault();
    if(e.button===0&&(document.pointerLockElement===canvas||(fallback&&adsHeld))){shoot();return}
    if(fallback)drag={id,button:e.button,x:e.clientX,y:e.clientY,total:0};
  }
  function moveDrag(e,id){
    if(!drag||drag.id!==id)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    drag.total+=Math.hypot(dx,dy);drag.x=e.clientX;drag.y=e.clientY;
    if(drag.total>3)look(dx,dy);
  }
  function buttonUp(e,id){
    if(e.button===2)adsHeld=false;
    if(!drag||drag.id!==id||drag.button!==e.button)return;
    const click=drag.button===0&&drag.total<=3;
    drag=null;if(click)shoot();
  }
  // Mouse events report each button transition, including left presses while right is held.
  canvas.addEventListener('mousedown',e=>buttonDown(e,'mouse'));
  window.addEventListener('mouseup',e=>buttonUp(e,'mouse'));
  window.addEventListener('mousemove',e=>{
    if(mode!=='play')return;
    if(document.pointerLockElement===canvas)look(e.movementX,e.movementY);
    else moveDrag(e,'mouse');
  });
  canvas.addEventListener('pointerdown',e=>{
    if(mode!=='play')return;
    if(fallback)canvas.setPointerCapture(e.pointerId);
    if(e.pointerType!=='mouse')buttonDown(e,e.pointerId);
  });
  canvas.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse')moveDrag(e,e.pointerId)});
  window.addEventListener('pointerup',e=>{if(e.pointerType!=='mouse')buttonUp(e,e.pointerId)});
  canvas.addEventListener('pointercancel',()=>{drag=null;adsHeld=false});
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  window.addEventListener('keydown',e=>{
    if(e.key==='Escape'){
      if(mode==='settings')$('close-settings').click();
      else if(mode==='play')pause();
    }
  });
  window.addEventListener('blur',()=>pause('ウィンドウが非アクティブになりました。'));
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();pause();mode='error';unavailable('WebGL context lost')});
  function panFor(p){const rel=p.clone().sub(U.origin).normalize();return clamp(rel.x*Math.cos(yaw)-rel.z*Math.sin(yaw),-1,1)}
  function tick(){
    U.step();
    for(const e of w.events){fx.burst(e);audio.sound(e,panFor(e.p))}
    campaign?.observe(w);
    w.events.length=0;fx.update();
    ads+=(Number(adsHeld)-ads)*(1-Math.exp(-U.dt*17));
  }
  function objects(){
    target.g.visible=!w.respawn;target.g.position.copy(w.target);target.g.scale.setScalar(cfg.size);
    target.g.rotation.set(0,w.yaw,0);
    target.shell.rotation.set(w.wasHit?w.wreckRoll:0,0,w.wasHit?-w.wreckPitch:0,'ZXY');
    target.exhaust.visible=!w.wasHit;
    for(const rotor of target.rotors){
      let spinTime=w.time+idleTime;
      if(w.wasHit){
        const stopTime=Math.sign(rotor.position.z)===w.wreckSide ? .12 : .65;
        const coast=Math.min(w.wreckAge,stopTime);
        // Integrate the decreasing speed so the blades stop at their actual angle.
        spinTime+=coast*(1-.5*coast/stopTime)-w.wreckAge;
      }
      rotor.rotation.y=Math.sign(rotor.position.x*rotor.position.z)*spinTime*38;
    }
    for(const [id,v] of rocketViews){
      if(!w.rockets.some(r=>r.id===id)){scene.remove(v.g);rocketViews.delete(id);spareViews.push(v)}
    }
    for(const r of w.rockets){
      let v=rocketViews.get(r.id);
      if(!v){v=spareViews.pop()||U.rocketModel(scene);scene.add(v.g);rocketViews.set(r.id,v)}
      const heading=r.velocity.clone().addScaledVector(r.ejection,Math.exp(-r.age*5.2)).normalize();
      v.g.position.copy(r.p);v.g.quaternion.setFromUnitVectors(forward,heading);
      v.glow.visible=r.phase!=='coast';
      v.glow.material.opacity=r.phase==='drive'?.68+.14*Math.sin(r.age*77):.39;
      v.flames.visible=r.phase!=='coast';v.flames.scale.z=(r.phase==='drive'?1.27:.47)+.12*Math.sin(r.age*66);
    }
    water.value=w.time+idleTime;
  }
  let hudTime=0;
  function frame(now){
    if(mode==='error')return;
    const elapsed=clamp((now-previous)/1000,0,.25);previous=now;
    if(mode==='play'){
      accumulator+=elapsed;
      while(mode==='play'&&accumulator+1e-10>=U.dt){accumulator-=U.dt;tick()}
      audio.update(panFor(w.target));
    }else if(mode==='standby')idleTime+=elapsed;
    cameraPose();objects();fx.draw(camera,canvas.height);hudTime+=elapsed;
    if(hudTime>=.04){hudTime=0;hud()}
    renderer.render(scene,camera);requestAnimationFrame(frame);
  }
  campaign?.connect({
    setMode,
    begin(config,route){
      Object.assign(cfg,U.defaults,config);
      fx.clear();U.resetWorld(route);applyValues('all');
      yaw=0;pitch=.055;ads=0;adsHeld=false;drag=null;idleTime=0;lastShotTime=-Infinity;
      setMode('standby');start();
    }
  });
  try{cameraPose();objects();hud();renderer.compile(scene,camera);requestAnimationFrame(frame)}catch(error){unavailable(error)}
})();
