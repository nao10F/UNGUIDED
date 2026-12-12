const $=id=>document.getElementById(id), W=Wildmark, create=W.create;
let w;
W.create=(...args)=>(w=create(...args));
const check=(ok,msg)=>{if(!ok) throw Error(msg)};
const mode=()=>document.body.dataset.screen;
const click=id=>$(id).click();
const frames=(n,ms=180)=>{for(let i=0;i<n;i++) advanceFrame(ms)};
const key=code=>window.dispatchEvent(new KeyboardEvent('keydown',{key:code,code}));
const mouse=(name,button=0,clientX=0,clientY=0)=>
  $('world').dispatchEvent(new MouseEvent('mouse'+name,{bubbles:true,button,clientX,clientY}));
function begin() {
  check($('stage-num').textContent.endsWith('01 / 03'),'stage indicator');
  click('how');
  check(mode()==='guide','guide');
  click('close');
  click('next');
  check($('start').disabled,'unearned unlock');
  click('prev');
  click('start');
  frames(1,0);
  check(mode()==='play','game did not start');
  check(document.querySelectorAll('.hint:not([hidden])').length===2,'easy markers');
}
let yaw=0,pitch=-.073;
function aim(a) {
  const p=W.hint(w,a).sub(W.eye).normalize();
  const y=Math.atan2(-p.x,-p.z), x=Math.asin(p.y);
  mouse('down');
  mouse('move',0,Math.round((yaw-y)/.00155),Math.round((pitch-x)/.00155));
  mouse('up');
  yaw=y; pitch=x;
}
function firstShot() {
  aim(w.animals[0]);
  mouse('down');mouse('up');
  check(w.shots===1 && !w.hits,'flight must start before hit');
  frames(3);
  check(w.bullets[0].age>10 && !$('film').hidden,'live flight cam');
}
function finishShot() {
  key('Escape');
  const tick=w.tick;
  frames(3);
  check(mode()==='pause' && tick===w.tick,'pause');
  click('resume');
  frames(7);
  check(w.kills===1 && w.score===125,'duck not hit');
  check($('message').textContent.includes('ONE SHOT') && $('message').textContent.includes('25 pt'),'bonus notice');
  key('Space');
  frames(1,30);
}
function zoom() {
  frames(8);
  key('Tab');
  frames(1);
  check(!$('film').hidden && $('film').textContent.includes('REPLAY'),'replay');
  key('Space');
  aim(w.animals[0]);
  mouse('down',2);
  frames(2,130);
  check(!$('scope').hidden,'scope');
}
function finishStage() {
  mouse('down'); mouse('up'); mouse('up',2);
  check(w.shots===2,'shoot during zoom');
  frames(15,190);
  check(w.score===325 && w.kills===2,'boar not hit, score '+w.score);
  const a=w.animals.find(a=>a.type==='duck');
  aim(a);
  key('Space');
  frames(24,195);
  check(w.score===450 && w.status==='clear' && mode()==='result','clear');
  check($('report').textContent.includes('+100 pt'),'bonus summary');
}
function unlocked() {
  check($('bank').textContent==='450 pt','points not saved');
  click('gear-button');
  const [scope,wide]=document.querySelectorAll('#upgrades input');
  check(!scope.disabled && wide.disabled,'gear unlock');
  scope.click();
  click('gear-close');
  click('next');
  check(!$('start').disabled,'save did not unlock stage');
  click('normal');
  click('start'); frames(1);
  check(mode()==='play' && w.stage===W.stages[1],'stage 2');
  check(!document.querySelector('.hint:not([hidden])'),'normal hint leak');
  check(w.weapon.zoom===3.5,'scope not applied');
  key('Digit2');frames(1,0);
  check(!$('spread').hidden && w.weapon.model==='reed','shotgun switch');
}
function birdshot() {
  yaw=0; pitch=-.073;
  aim(w.animals[2]);
  key('Space');
  check(w.bullets.length===19 && w.shots===1,'volley');
  key('Digit1');
  frames(3,160);
  check(w.weapon.model==='timber' && !$('film').hidden,'switched in flight');
  frames(10);
  check(w.hits===1 && w.kills===1 && w.score===125,'birdshot damage '+w.score);
  key('Numpad2');
  check(w.weapon.model==='reed','numpad');
}
function timeout() {
  w.tick=w.limit-10;
  frames(4);
  check(mode()==='result' && w.status==='timeout' && $('continue').hidden,'timeout');
}
function retryStage() {
  click('retry'); frames(1);
  check(!w.score && mode()==='play','retry');
  key('KeyP');
  document.querySelector('#pause .back').click();
  check(mode()==='home','home');
  check($('bank').textContent==='575 pt','timeout points');
}
function olderSave() {
  check($('bank').textContent==='950 pt','legacy score migration');
  click('gear-button');
  const wide=document.querySelectorAll('#upgrades input')[1];
  check(!wide.disabled,'second unlock');
  wide.click();
  click('gear-close');
  click('start');
  key('Digit2'); frames(1,0);
  key('Space');
  check(w.bullets.length===27,'wide shot');
}
function wound() {
  click('start');
  yaw=0;pitch=-.073;
  key('Digit2');
  aim(w.animals[1]);
  key('Space');
  frames(11);
  check(w.hits===1 && !w.kills,'expected injury');
  if(!$('film').hidden) key('Space');
  frames(4);
  check(document.querySelector('#markers').textContent.includes('逃走'),'flee status');
  check($('message').textContent.includes('残り HP'),'HP readout');
  check($('message').textContent.includes('散弾'),'pellet count');
}
function alertPose() {
  click('start');
  frames(24,180);
  check(w.animals[1].pose.state==='alert' && $('markers').textContent.includes('警戒'),'alert pose');
}
