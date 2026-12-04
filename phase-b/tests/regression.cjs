// Run from any directory with Node and the Phase A checkpoint in local Git history.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {execFileSync} = require('node:child_process');
const root = path.resolve(__dirname, '../..');
function load(checkpoint) {
  const context = vm.createContext({console,AbortController});
  context.window = context;
  for (const file of ['phase-a/vendor/three.r180.min.js','phase-a/simulation.js','phase-a/range.js','phase-a/effects.js',...(!checkpoint?['phase-b/stages.js']:[])]) {
    const source = checkpoint ? execFileSync('git',['show',checkpoint+':'+file],{cwd:root,maxBuffer:5e6}) : fs.readFileSync(path.join(root,file));
    vm.runInContext(source.toString(),context,{filename:file});
  }
  return context.UG;
}
const original=load('5e793e1'), current=load();
current.resetWorld(current.stages[0].route);
function sample(U,tick) {
  const w=U.world;
  if(tick===0 || tick===900) U.fire(U.origin,U.vec(0,.2,-1));
  if(tick===500) U.fire(w.target.clone().add(U.vec(0,2,0)),U.vec(0,-1,0));
  U.step();
  const state=JSON.stringify([w,U.launchMotion(tick*U.dt,38,1,1)]);
  w.events.length=0;
  return state;
}
for(let tick=0;tick<1600;tick++) assert.equal(sample(current,tick),sample(original,tick),'tick '+tick);
assert.equal(current.world.hits,1);
console.log('Stage 01 matches the Phase A world, contacts, wreck, reload and recoil for 1600 ticks.');
for(const stage of current.stages.slice(2)) {
  Object.assign(current.cfg,current.defaults,stage.config);
  for(const id of [1,2]){
    current.resetWorld(stage.route);
    const w=current.world;w.targetId=id;w.targetPhase=stage.route.entry(id);current.placeTarget();
    const end=w.targetPhase+(stage.route.cycle??2*Math.PI);
    let clearance=Infinity,minHeight=Infinity,maxHeight=-Infinity,nearest=Infinity,farthest=0;
    let stoppedTicks=0;
    let lowAngle=90,highAngle=0,climbs=false,descends=false,cruises=false;
    while(w.targetPhase<end) {
      current.step();
      clearance=Math.min(clearance,w.target.y-current.floorHeight(w.target.x,w.target.z));
      const range=w.target.distanceTo(current.origin);
      if(stage.id==='04'){
        for(let d=1;d<range;d+=1){
          const fraction=d/range;
          const y=current.origin.y+(w.target.y-current.origin.y)*fraction;
          assert.ok(y>current.floorHeight(w.target.x*fraction,w.target.z*fraction),'Terrain obscures target from player');
        }
      }
      nearest=Math.min(nearest,range);farthest=Math.max(farthest,range);
      const angle=Math.asin((w.target.y-current.origin.y)/range)*180/Math.PI;
      lowAngle=Math.min(lowAngle,angle);highAngle=Math.max(highAngle,angle);
      minHeight=Math.min(minHeight,w.target.y);maxHeight=Math.max(maxHeight,w.target.y);
      const dy=w.target.y-w.oldTarget.y;
      climbs ||= dy>.01;descends ||= dy<-.01;cruises ||= dy===0;
      const dx=w.target.x-w.oldTarget.x,dz=w.target.z-w.oldTarget.z;
      if(stage.id==='05' && Math.hypot(dx,dz)<1e-9){stoppedTicks++;continue}
      assert.ok((Math.cos(w.yaw)*dx-Math.sin(w.yaw)*dz)/Math.hypot(dx,dz)>.99,'Drone faces along its track');
    }
    console.log('Stage',stage.id,'target',id,'range',nearest.toFixed(1),farthest.toFixed(1),'elevation',lowAngle.toFixed(1),highAngle.toFixed(1),'height change',(maxHeight-minHeight).toFixed(1));
    assert.ok(clearance>1.5,'Route crosses terrain');
    if(stage.id==='03'){
      assert.equal(maxHeight,minHeight);
      assert.ok(nearest<15 && farthest>75 && highAngle>75 && highAngle<84,'Track must pass within view overhead and recede offshore');
    }else if(stage.id==='05'){
      const stop=stoppedTicks*current.dt/4, travel=w.time/4-stop;
      console.log('Seconds per stop and movement:',stop.toFixed(2),travel.toFixed(2));
      assert.ok(Math.abs(stop-1.418)<.02 && Math.abs(travel-3.587)<.02 && farthest-nearest>15,'Stop and travel durations');
    }else{
      assert.ok(nearest>=68 && nearest<=80 && farthest<=112,'Full crossing stays within the adjusted range');
      assert.ok(maxHeight-minHeight>=20 && highAngle-lowAngle>12,'Height change must remain visible');
      assert.ok(climbs && descends && cruises,'Every target climbs, descends and levels off');
    }
  }
}
