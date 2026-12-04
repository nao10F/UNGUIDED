// Loaded by browser_test.py into an isolated browser profile.
const U=window.UG, w=U.world, $=id=>document.getElementById(id);
const mode=()=>document.body.dataset.mode;
function check(value,message){if(!value)throw new Error(message)}
function click(id){$(id).click()}
function frames(count,ms=250){for(let i=0;i<count;i++)advanceFrame(ms)}
function until(test,label){
  for(let i=0;i<100&&!test();i++)frames(1,100);
  check(test(),label);
}
function mouse(node,type,button=0,x=0,y=0){
  node.dispatchEvent(new MouseEvent(type,{button,clientX:x,clientY:y,bubbles:true,cancelable:true}));
}
function fire(){mouse($('world'),'mousedown');mouse(window,'mouseup')}
function look(dx,dy){
  mouse($('world'),'mousedown');mouse(window,'mousemove',0,dx,dy);mouse(window,'mouseup',0,dx,dy);
}
function pause(){window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))}
const cards=()=>Array.from($('stage-cards').children);
function enter(index,practice=false){cards()[index].querySelectorAll('button')[practice?1:0].click()}
function stageSelect(){pause();click('leave-run')}
function hit(){
  until(()=>!w.wasHit && w.reloadLeft<=0,'target available');
  const count=w.hits;
  U.fire(w.target.clone().add(U.vec(0,2,0)),U.vec(0,-1,0));
  until(()=>w.hits===count+1,'contact');
}
function complete(){
  while(w.hits<U.campaign.quota)hit();
  check(mode()==='play'&&w.wasHit,'last hit left play too early');
  const finalHit=w.time, count=w.shots;fire();
  check(w.shots===count,'extra shot after last hit');
  until(()=>w.respawn>0,'wreck reaches ground');check(mode()==='play','crash cut off');
  const crash=w.time;pause();frames(3);check(w.time===crash,'paused crash sequence advanced');click('resume');
  until(()=>mode()==='results','results');
  check(w.time-finalHit>1 && w.time-crash>.77,'missing aftermath');
  check(w.targetId===w.hits,'another target spawned before results');
}
function adjust(key,value){
  const input=$('set-'+key);input.value=value;input.dispatchEvent(new Event('input'));
}
function preview(){
  const relative=w.target.clone().sub(U.origin);
  look(Math.atan2(relative.x,-relative.z)/.00225,(.055-Math.atan2(relative.y,Math.hypot(relative.x,relative.z)))/.00225);
  frames(1,0);
  const src=$('world'),pic=document.createElement('canvas');pic.width=224;pic.height=128;
  const width=src.width*.59,height=width*pic.height/pic.width;
  pic.getContext('2d').drawImage(src,(src.width-width)/2,(src.height-height)/2,width,height,0,0,pic.width,pic.height);
  return pic.toDataURL('image/webp',.89).split(',')[1];
}
function exercise(){
  let camera,scene;
  const rocketViews=[];
  THREE.Scene.prototype.onBeforeRender=function(renderer,s,c){camera=c;scene=s};
  const makeRocket=U.rocketModel;
  U.rocketModel=function(...args){const view=makeRocket(...args);rocketViews.push(view);return view};
  frames(1);check(camera&&mode()==='standby','WebGL title');
  click('start');check(cards().length===5&&cards()[1].querySelector('button').disabled,'initial locks');
  enter(0);look(-71,-34);fire();check(w.hits===0&&w.shots===1,'UI fired and hit immediately');
  until(()=>w.hits===1,'Phase A hip-fire shot hit');
  complete();check($('score').textContent.includes('100%'),'first result');
  click('result-select');check(cards()[2].querySelector('button').disabled,'Still Air required');
  enter(1);check($('range-name').textContent.includes('Still Air'),'stage 02');
  for(const range of [60,97.5,135]){
    until(()=>!w.wasHit,'next stationary target');
    const point=w.target.clone();
    check(Math.abs(point.distanceTo(U.origin)-range)<.01,'stationary range');
    look(100,0);fire();frames(9);look(-100,0);
    check(point.equals(w.target)&&!w.wasHit,'miss moved stationary target');
    hit();
  }
  complete();
  click('next-stage');check(U.cfg.speed===1.4&&w.hits===0&&w.shots===0,'advance to 03');
  check($('range-name').textContent.includes('Low Pass'),'stage 03 title');
  frames(1,0);
  const entry=w.target.clone(),project=()=>w.target.clone().project(camera);
  check(Math.abs(project().x)<1 && Math.abs(project().y)<1,'orbit starts in view');
  until(()=>w.target.distanceTo(U.origin)<13,'orbit reaches overhead');
  check(w.target.y===entry.y && entry.distanceTo(U.origin)>4*w.target.distanceTo(U.origin),'approach at constant height');
  look(0,-570);frames(1,0);check(Math.abs(project().y)<1,'overhead pass visible looking up');
  hit();until(()=>!w.wasHit,'respawn');check(w.target.x*entry.x<0,'mirrored orbit entry');
  complete();click('next-stage');check(U.cfg.distance===78 && $('range-name').textContent.includes('Rise and Fall'),'advance to 04');
  frames(1,0);
  const startY=project().y;
  frames(16);check(project().y-startY>.3,'climb visible in the starting view');
  const crest=project().y;
  frames(30);check(crest-project().y>.3,'descent visible in the same view');
  complete();
  click('next-stage');check($('range-name').textContent.includes('Stop & Go'),'stage 05');
  const stopped=w.target.clone();frames(4);check(stopped.equals(w.target),'initial pause');
  frames(12);check(w.target.distanceTo(stopped)>5,'moves after pause');
  complete();
  check($('next-stage').hidden,'last stage navigation');click('result-select');
  check(cards().every(row=>row.querySelector('button').disabled===false),'all stages open');
  enter(0);fire();until(()=>!w.reloadLeft,'reload miss');complete();
  check($('score').textContent.includes('75%')&&$('score').textContent.includes('100%'),'worse score overwrote best');
  click('retry-stage');check(w.time===0&&w.shots===0,'replay reset');
  stageSelect();enter(1,true);pause();click('pause-settings');adjust('launch',52);
  click('close-settings');click('resume');complete();check($('result-title').textContent==='練習完了','practice results');
  click('result-select');enter(0,true);check(U.cfg.launch===38,'practice settings crossed stages');
  stageSelect();enter(1,true);check(U.cfg.launch===52,'practice settings lost');
  stageSelect();enter(1);check(U.cfg.launch===38,'practice settings leaked into normal');
  stageSelect();click('back-title');click('free');
  check(!U.campaign.quota&&U.cfg.blastSize===3&&U.cfg.launch===38,'free mode defaults');
  const start=camera.position.clone();
  window.dispatchEvent(new KeyboardEvent('keydown',{key:'w'}));
  fire();fire();check(w.shots===1,'reload gate');frames(1,150);
  const rocket=rocketViews.find(view=>view.g.parent===scene);
  const smoke=scene.children.find(obj=>obj.isMesh&&obj.geometry.attributes.color?.itemSize===4&&obj.frustumCulled===false);
  check(smoke?.geometry.drawRange.count>0&&rocket.g.parent===scene&&rocket.flames.visible,'3D rocket, flame and trail');
  const near=rocket.g.position.distanceTo(camera.position);
  const worldSample=smoke.geometry.attributes.position.array.slice(0,3);
  const before=camera.quaternion.clone();
  look(230,20);frames(1,0);
  check(camera.quaternion.angleTo(before)>.2&&worldSample.every((v,i)=>v===smoke.geometry.attributes.position.array[i]),'smoke follows camera');
  check(rocket.g.position.equals(w.rockets[0].p),'rocket follows camera');
  frames(6,250);
  check(rocket.g.position.distanceTo(camera.position)>near*3 && rocket.g.position.z<w.target.z && w.hits===0,'miss continues past target distance');
  check(camera.position.equals(start),'fixed camera translated');
  pause();const frozen=JSON.stringify(w);frames(3);check(JSON.stringify(w)===frozen,'pause advanced world');
  click('resume');frames(40);
  check(!rocket.g.parent&&!smoke.geometry.drawRange.count&&!w.rockets.length,'rocket/trail cleanup');
  mouse($('world'),'mousedown',2);frames(3,100);check(camera.fov<50,'ADS');
  fire();mouse(window,'mouseup',2);check(w.shots===2,'ADS fire');
  let previousPhase=w.targetPhase;
  frames(200);check(mode()==='play'&&w.targetPhase>previousPhase+5&&w.hits===0,'timeout or escape penalty');
  check(camera.position.equals(start),'player translated');
  function sampleRate(rate){
    stageSelect();enter(0);fire();frames(rate,1000/rate);
    return JSON.stringify([w.time,w.target,w.rockets,w.reloadLeft]);
  }
  check(sampleRate(30)===sampleRate(144),'frame cadence changed the simulated state');
  return '01-05, retry, best, practice isolation, free shooting, ADS, smoke, impact and aftermath';
}
