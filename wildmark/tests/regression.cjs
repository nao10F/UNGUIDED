// Run from any directory with Node. All distances and speeds are fictional game units.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const env = vm.createContext({console,AbortController});
env.window = env;
for(const file of ['../phase-a/vendor/three.r180.min.js','../phase-a/simulation.js','../phase-a/range.js',
  'catalog.js','game.js','field.js']) {
  vm.runInContext(fs.readFileSync(path.resolve(__dirname,'..',file),'utf8'),env,{filename:file});
}
const {Wildmark:W,UG}=env, {vec}=UG;
function run(w,n) {
  for(let i=0;i<n;i++) W.step(w);
}
const wide={...W.weapons.reed,...W.upgrades.find(item=>item.id==='wide').changes};
for(const [d,standard,expanded] of [[0,2,2],[30,2,2],[35,1.9,1.75],[40,1.8,1.5],
  [50,1.5,1],[60,1,.6],[70,.75,.4],[80,.5,.2],[90,.5,.2]]) {
  assert.equal(W.damageAt(W.weapons.timber,d),100);
  assert(Math.abs(W.damageAt(W.weapons.reed,d)-standard)<1e-9);
  assert(Math.abs(W.damageAt(wide,d)-expanded)<1e-9);
}
// A controlled volley starts inside a region. Give its pellets known travelled
// distances so the integrated damage can be checked without relying on chance.
for(const gun of [W.weapons.reed,wide]) {
  const w=W.create(W.stages[0],gun);
  const a=w.animals[1];
  W.fire(w,a.pose.p,vec(0,0,-1));
  for(const pellet of w.bullets) pellet.distance=80;
  W.step(w);
  assert.equal(w.hits,1);
  assert.equal(w.events.filter(e=>e.type==='hit').length,gun.pellets);
  assert(Math.abs(a.hp-(100-gun.pellets*(gun===wide ? .2 : .5)))<1e-8);
}
{
  // Two pellets arrive on different ticks, both from the first shot.
  const w=W.create(W.stages[0],{...wide,pellets:2});
  const duck=w.animals[0];
  W.fire(w,duck.pose.p,vec(0,0,-1));
  for(const pellet of w.bullets) pellet.distance=45;
  w.bullets[1].p.z+=2.9;
  W.step(w);
  assert(duck.hp>0 && duck.hp<1);
  run(w,5);
  assert.equal(w.hits,1);
  assert.equal(w.oneShots,1);
  assert.equal(w.score,125);
}
{
  const w=W.create(W.stages[0],{...wide,pellets:1});
  const duck=w.animals[0];
  W.fire(w,duck.pose.p,vec(0,0,-1)).distance=60;
  run(w,W.ticks(6));
  assert.equal(w.escaped,1);
  assert.equal(w.score,-50);
}
for(const stage of W.stages) {
  const w=W.create(stage);
  for(const a of w.animals.filter(a=>a.type==='boar')) {
    const frames=Array.from({length:200},(_,i)=>W.pose(a,a.life*i/200));
    assert(frames.every(frame=>UG.floorHeight(frame.p.x,frame.p.z)>0),'dry land');
    const alert=frames.filter(frame=>frame.state==='alert');
    assert(alert.length>3 && alert.every(frame=>Math.hypot(frame.v.x,frame.v.z)<.001),'stationary alert');
    assert(alert.some(frame=>frame.scan>.15) && alert.some(frame=>frame.scan<-.15),'look both ways');
  }
}
function localHit(w,a,zone) {
  // Start inside the selected animated part to test region and event dispatch
  // independently from the HUD, as well as the moving hull's initial overlap.
  let point;
  a.spec.parts(a.pose.phase,(part,color,x,y,z)=>{
    if(part===zone) point=vec(x,y,z);
  },a.pose);
  if(a.type==='duck' && zone==='leg') point.x-=.25; // exposed end past the belly
  point.applyAxisAngle(vec(0,1,0),a.pose.yaw).add(a.pose.p);
  assert(W.fire(w,point,vec(0,0,-1)));
  W.step(w);
  const hit=w.events.find(e=>e.type==='hit');
  assert.equal(hit?.zone,zone);
  assert.equal(hit.a.id,a.id);
}
{
  const w=W.create();
  assert.equal(w.weapon.speed,108);
  assert(W.equip(w,2));
  const boar=w.animals[1];
  const b=W.fire(w,W.eye,W.hint(w,boar).sub(W.eye));
  assert.equal(w.bullets.length,19);
  const before=JSON.stringify(w);
  const predicted=W.forecast(w,b.id);
  assert.equal(before,JSON.stringify(w));
  assert.equal(predicted.target,boar.id);
  assert(W.equip(w,1));
  assert(w.bullets.every(b=>b.weapon.model==='reed'));
  W.equip(w,2);
  assert(!W.fire(w,W.eye,vec(0,1,0)),'switch bypassed cooldown');
  run(w,w.ready);
  assert.equal(w.hits,1);
  assert(boar.hp>90 && boar.hp<100);
  assert(boar.life<w.stage.tracks[1].life);
  const life=boar.life, hp=boar.hp;
  assert.equal(w.score,0);
  W.fire(w,W.eye,W.hint(w,boar).sub(W.eye));
  run(w,W.ticks(1.4));
  assert.equal(w.hits,2);
  assert.equal(w.kills,0);
  assert(boar.hp<hp && boar.hp>80);
  assert.equal(boar.life,life,'no repeated escape reset');
  assert.equal(w.score,0);
  assert.equal(Object.keys(w.flights).length,0);
}
{
  const w=W.create();
  W.equip(w,2);
  const b=W.fire(w,W.eye,vec(0,1,0));
  assert.equal(W.forecast(w,b.id),null);
  let misses=0;
  while(w.bullets.length) {
    W.step(w);
    misses+=w.events.filter(e=>e.type==='miss').length;
  }
  assert.equal(misses,1,'miss per volley');
}
for(const zone of ['body','head','wing','leg']) {
  const w=W.create();
  localHit(w,w.animals[0],zone);
  assert.equal(w.kills,1);
  assert.equal(w.score,125);
  assert.equal(w.bonus,25);
}
for(const zone of ['body','head']) {
  const w=W.create();
  localHit(w,w.animals[1],zone);
  assert.equal(w.kills,1);
  assert.equal(w.score,200);
  assert.equal(w.bonus,50);
}
for(const zone of ['leg','tail']) {
  const w=W.create(), a=w.animals[1];
  localHit(w,a,zone);
  assert.equal(a.hp,50);
  assert.equal(w.score,0);
  assert.equal(w.hits,1);
  assert.equal(w.kills,0);
  assert.equal(W.fire(w,W.eye,vec(0,1,0)),null,'cycle');
  run(w,w.ready-w.tick);
  localHit(w,a,zone);
  assert.equal(a.hp,0);
  assert.equal(w.oneShots,0);
  assert.equal(w.score,150);
  assert.equal(w.kills,1);
  run(w,W.ticks(15));
  assert.equal(w.escaped,0);
  assert.equal(w.score,150);
}
{
  const w=W.create(), a=w.animals[1];
  localHit(w,a,'leg');
  run(w,1);
  assert.equal(a.pose.state,'hurt');
  run(w,W.ticks(.6));
  assert.equal(a.pose.state,'flee');
  run(w,W.ticks(a.life)-a.age-1);
  assert(w.animals.includes(a));
  W.step(w);
  assert(!w.animals.includes(a));
  assert.equal(w.score,-100);
  assert.equal(w.escaped,1);
  assert.equal(w.loss,100);
  run(w,W.ticks(30));
  assert.equal(w.score,-100,'no double deduction or clean escape penalty');
  assert(w.animals.some(b=>b.type===a.type && b.hp===100),'new boar with full HP');
}
{
  const w=W.create();
  localHit(w,w.animals[1],'leg');
  run(w,w.limit);
  assert.equal(w.tick,w.limit);
  assert.equal(w.score,-100);
  assert.equal(w.status,'timeout');
  assert(!W.fire(w,W.eye,vec(1,0,0)));
}
for(const [kills,score,expected] of [[1,350,'timeout'],[3,300,'timeout'],[3,350,'clear']]) {
  const w=W.create();
  w.kills=kills; w.score=score;
  w.tick=w.limit-1;
  W.step(w);
  assert.equal(w.status,expected);
}
{
  const w=W.create();
  w.kills=2; w.score=250; w.tick=w.limit-1;
  localHit(w,w.animals[0],'wing');
  assert.equal(w.status,'clear','last-tick hit');
}
{
  const w=W.create();
  const b=W.fire(w,W.eye,vec(0,1,0));
  assert.equal(W.forecast(w,b.id),null);
  run(w,w.ready);
  assert(w.bullets.includes(b));
  const b2=W.fire(w,W.eye,vec(0,-1,0));
  assert.equal(W.forecast(w,b2.id),null);
  run(w,15);
  assert.equal(w.bullets.length,1);
  run(w,200);
  assert.equal(w.bullets.length,0);
  assert.equal(w.score,0);
}
for(const stage of W.stages) {
  // Sample many phases of each crossing. When two animals overlap, the
  // nearer one can intercept a shot intended for the animal behind it.
  for(let sample=0;sample<36;sample++) for(let lane=0;lane<stage.tracks.length;lane++) {
    const sampleWorld=W.create(stage);
    run(sampleWorld,sample*64);
    const a=sampleWorld.animals.find(a=>a.track.index===lane);
    if(!a || Math.abs(a.pose.p.x/a.pose.p.z)>.86) continue;
    const marker=W.hint(sampleWorld,a);
    if(!marker) continue;
    const axis=marker.sub(W.eye).normalize();
    const rotation=new env.THREE.Quaternion().setFromUnitVectors(vec(0,0,-1),axis);
    const muzzle=vec(.185,-.234,-1.27).applyQuaternion(rotation).add(W.eye);
    const b=W.fire(sampleWorld,muzzle,W.eye.clone().addScaledVector(axis,38).sub(muzzle));
    const preview=W.forecast(sampleWorld,b.id);
    assert(preview,'unreachable easy hint');
    run(sampleWorld,preview.at-sampleWorld.tick);
    assert.equal(sampleWorld.events.find(e=>e.type==='hit').a.id,preview.target);
  }
  const w=W.create(stage);
  let passes=0;
  while(w.status==='playing') {
    if(w.tick>=w.ready) {
      const a=w.animals.find(a=>W.hint(w,a));
      if(a) {
        const dir=W.hint(w,a).sub(W.eye).normalize();
        const b=W.fire(w,W.eye.clone().add(dir),dir);
        const before=JSON.stringify(w);
        const predicted=W.forecast(w,b.id);
        assert.equal(JSON.stringify(w),before,'forecast mutated live state');
        assert(predicted,'hint did not lead to a forecasted hit');
        const hp=a.hp;
        run(w,predicted.at-w.tick-1);
        assert.equal(a.hp,hp,'early damage');
        W.step(w);
        const hit=w.events.find(e=>e.type==='hit');
        assert(hit && hit.a.id===predicted.target);
        assert(predicted.p.distanceTo(hit.p)<1e-7);
        passes++;
        continue;
      }
    }
    W.step(w);
  }
  assert.equal(w.status,'clear');
  assert(w.score>=stage.score && w.kills>=stage.quota && w.tick<=w.limit);
  console.log(stage.id,passes,'flights,',w.kills,'kills,',w.score,'points');
}
console.log('Passed: zones, HP, cycle, escapes, respawn, timeout, both goals, misses, concurrent shots, forecasts and campaigns.');
