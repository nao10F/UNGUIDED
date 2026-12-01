/* Fixed-step state for the fictional range. Coordinates and tuning are game units. */
window.UG = {};
(() => {
  'use strict';
  const U = window.UG, T = window.THREE;
  const vec = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
  const launchRange = {min:20,max:70};
  const defaults = Object.freeze({
    speed:1, distance:68, size:1, launch:38, drive:44, ignition:.12, burn:1.22, fall:2.4,
    reload:1.75, smoke:2.6, density:1, effects:1, blastSize:3, recoil:1, shake:1, sensitivity:1, fov:58, sfx:.72, ambience:.38
  });
  const cfg = {...defaults};
  const dt = 1/120;
  const origin = vec(0,13.1,0);
  const rotorCenters = [1.13,-1.24].flatMap(x=>[-.73,.73].map(z=>[x,.10,z]));
  // These volumes follow the visible hull, canopy, lift pods and tail.
  const hull = [
    [0,0,0,1.83,.47,.57],[-.06,.34,0,.88,.34,.44],
    ...rotorCenters.map(([x,y,z])=>[x,y,z,.62,.21,.58]),
    [-1.45,.47,0,.39,.42,.15]
  ];
  const initialWorld = () => ({
    time:0, targetPhase:-.42, target:vec(), oldTarget:vec(), yaw:0, oldYaw:0, sign:1, wasHit:false,
    respawn:0, wreckVelocity:vec(), wreckSide:1, wreckRoll:0, wreckPitch:0, wreckAge:0, targetId:1,
    rockets:[], shots:0, hits:0, reloadLeft:0, events:[]
  });
  const world = initialWorld();
  let route = null;
  function positionTarget() {
    world.target.set(Math.sin(world.targetPhase)*cfg.distance*.80, origin.y+7.3, -cfg.distance);
    world.sign = Math.cos(world.targetPhase)>=0 ? 1 : -1;
    world.yaw = Math.acos(Math.max(-1,Math.min(1,Math.cos(world.targetPhase)*4)));
    if(route) route.position(world,cfg);
  }
  function placeTarget() {
    positionTarget();
    world.oldTarget.copy(world.target);
    world.oldYaw=world.yaw;
  }
  placeTarget();
  function resetWorld(nextRoute) {
    Object.assign(world,initialWorld());
    route=nextRoute;
    if(route) world.targetPhase=route.entry(world.targetId);
    placeTarget();
  }
  function fire(muzzle, direction, bore=direction) {
    if(world.reloadLeft>0) return null;
    const rocket = {id:++world.shots, p:muzzle.clone(), prev:muzzle.clone(), axis:direction.clone().normalize(),
      velocity:direction.clone().normalize().multiplyScalar(cfg.launch),
      ejection:bore.clone().normalize().sub(direction).multiplyScalar(cfg.launch), age:0, smokeClock:0, phase:'launch'};
    world.rockets.push(rocket);
    world.reloadLeft=cfg.reload;
    world.events.push({type:'launch',p:muzzle.clone(),id:rocket.id});
    return rocket;
  }
  // Sweep in the target's moving local frame so a shot cannot skip across a narrow part.
  function contact(rocket) {
    const from=rocket.prev, to=rocket.p, prior=world.oldTarget, target=world.target;
    const s=cfg.size;
    const x0=from.x-prior.x,z0=from.z-prior.z,x1=to.x-target.x,z1=to.z-target.z;
    const c0=Math.cos(world.oldYaw),s0=Math.sin(world.oldYaw),c1=Math.cos(world.yaw),s1=Math.sin(world.yaw);
    let first=Infinity;
    for(const [cx,cy,cz,rx,ry,rz] of hull) {
      const ax=(x0*c0-z0*s0-cx*s)/(rx*s+.085);
      const ay=(from.y-prior.y-cy*s)/(ry*s+.085);
      const az=(x0*s0+z0*c0-cz*s)/(rz*s+.085);
      const dx=(x1*c1-z1*s1-cx*s)/(rx*s+.085)-ax;
      const dy=(to.y-target.y-cy*s)/(ry*s+.085)-ay;
      const dz=(x1*s1+z1*c1-cz*s)/(rz*s+.085)-az;
      const a=dx*dx+dy*dy+dz*dz, b=ax*dx+ay*dy+az*dz, c=ax*ax+ay*ay+az*az-1;
      if(c<=0) { first=0; continue; }
      const disc=b*b-a*c;
      if(disc>=0 && a>1e-12) {
        const t=(-b-Math.sqrt(disc))/a;
        if(t>=0 && t<=1) first=Math.min(t,first);
      }
    }
    return first;
  }
  function destroy(rocket,t) {
    const impact=rocket.prev.clone().lerp(rocket.p,t);
    const center=world.oldTarget.clone().lerp(world.target,t);
    const yaw=T.MathUtils.lerp(world.oldYaw,world.yaw,t);
    const localZ=(impact.x-center.x)*Math.sin(yaw)+(impact.z-center.z)*Math.cos(yaw);
    world.wreckSide=localZ>=0?1:-1;
    world.wasHit=true; world.hits++; world.wreckAge=0; world.wreckRoll=0; world.wreckPitch=0;
    world.wreckVelocity.subVectors(world.target,world.oldTarget).multiplyScalar(1/dt);
    world.wreckVelocity.y=-2.6;
    world.events.push({type:'hit',p:impact,id:rocket.id});
  }
  function updateTarget() {
    world.oldTarget.copy(world.target);
    world.oldYaw=world.yaw;
    if(!world.wasHit) {
      world.targetPhase+=dt*10*cfg.speed/(cfg.distance*.80);
      positionTarget();
    } else if(world.respawn>0) {
      world.respawn=Math.max(0,world.respawn-dt);
      if(!world.respawn) {
        world.targetPhase=world.sign>0?Math.PI+.55:-.55;
        world.wasHit=false; world.targetId++;
        if(route) world.targetPhase=route.entry(world.targetId);
        placeTarget();
      }
    } else {
      world.wreckAge+=dt;
      const age=world.wreckAge;
      world.wreckRoll=world.wreckSide*(.72*(1-Math.exp(-12*age))+.54*(1-Math.exp(-2*age)));
      world.wreckPitch=1.02*(1-(1+3*age)*Math.exp(-3*age));
      world.wreckVelocity.y-=dt*21;
      world.target.addScaledVector(world.wreckVelocity,dt);
      const noseReach=1.65*cfg.size*Math.cos(world.wreckPitch);
      const noseX=world.target.x+noseReach*Math.cos(world.yaw);
      const noseZ=world.target.z-noseReach*Math.sin(world.yaw);
      const noseY=world.target.y-cfg.size*(.23+1.65*Math.sin(world.wreckPitch));
      const floor=U.floorHeight(noseX,noseZ);
      if(noseY<=floor) {
        world.events.push({type:'crash',p:vec(noseX,floor,noseZ),water:floor<=.01});
        world.respawn=1.05;
      }
    }
  }
  function step() {
    world.time+=dt;
    world.reloadLeft=Math.max(0,world.reloadLeft-dt);
    updateTarget();
    for(let i=world.rockets.length-1;i>=0;i--) {
      const r=world.rockets[i];
      r.prev.copy(r.p); r.age+=dt;
      r.phase=r.age<cfg.ignition?'launch':r.age<cfg.burn?'drive':'coast';
      if(r.phase==='drive') r.velocity.addScaledVector(r.axis,cfg.drive*dt);
      r.velocity.y-=cfg.fall*dt;
      r.p.addScaledVector(r.velocity,dt);
      r.p.addScaledVector(r.ejection,dt*Math.exp(-r.age*5.2));
      const ground=U.floorHeight(r.p.x,r.p.z);
      const hit=world.wasHit?Infinity:contact(r);
      let groundT=Infinity;
      if(r.p.y<=ground) {
        const oldGap=r.prev.y-U.floorHeight(r.prev.x,r.prev.z);
        groundT=Math.max(0,Math.min(1,oldGap/Math.max(1e-9,oldGap+ground-r.p.y)));
      }
      if(hit!==Infinity && hit<=groundT) destroy(r,hit);
      else if(groundT!==Infinity) {
        const p=r.prev.clone().lerp(r.p,groundT);
        world.events.push({type:'impact',p,water:ground<=.01});
      } else if(r.age<5.5) continue;
      world.rockets.splice(i,1);
    }
  }
  Object.assign(U,{cfg,defaults,launchRange,world,dt,origin,rotorCenters,vec,fire,step,placeTarget,resetWorld});
})();
