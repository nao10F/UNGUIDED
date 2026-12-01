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
for(const stage of current.stages.slice(1)) {
  Object.assign(current.cfg,current.defaults,stage.config);
  for(const id of [1,2]){
    current.resetWorld(stage.route);
    const w=current.world;w.targetId=id;w.targetPhase=stage.route.entry(id);
    let clearance=Infinity,minHeight=Infinity,maxHeight=-Infinity;
    for(let t=0;t<2*Math.PI;t+=.01) {
      w.targetPhase=t;current.placeTarget();
      clearance=Math.min(clearance,w.target.y-current.floorHeight(w.target.x,w.target.z));
      minHeight=Math.min(minHeight,w.target.y);maxHeight=Math.max(maxHeight,w.target.y);
    }
    console.log('Stage',stage.id,'target',id,'clearance',clearance.toFixed(2),'altitude range',(maxHeight-minHeight).toFixed(2));
    assert.ok(clearance>1.5,'Route crosses terrain');
    assert.equal(maxHeight-minHeight>4,stage.id==='03' && id%2===1);
  }
}
