(() => {
  'use strict';
  const W = window.Wildmark, T = window.THREE;
  const {vec, dt} = UG;
  const ticks = seconds => Math.round(seconds / dt);
  W.eye = vec(0, 17, 0);

  function pose(a, age) {
    const {sample}=a.spec.behavior;
    const frame=sample(a,age);
    const v=sample(a,age+.001).p.sub(frame.p).multiplyScalar(1000);
    return {...frame,v,yaw:frame.heading ?? Math.atan2(-v.z,v.x)};
  }

  function spawn(w, track) {
    const lane = track.config, spec = W.species[lane.type];
    const n = track.count++;
    const depth = lane.depth + 2*Math.sin(n*2.4);
    const a = {
      id:++w.serial, spec, type:lane.type, track, hp:spec.hp, depth,
      span:lane.span ?? depth*1.04, sign:lane.sign*(n%2?-1:1), phase:track.index*2.3+n*1.83,
      altitude:lane.altitude || 0, bend:lane.bend, life:lane.life,
      age:n===0 ? ticks(lane.life * lane.entry) : 0, hurt:-Infinity
    };
    a.pose = pose(a, a.age*dt);
    track.next = Infinity;
    w.animals.push(a);
  }

  function create(stage = W.stages[0], weapon, loadout=W.weapons) {
    weapon ??= loadout[stage.weapon || 'timber'];
    const w = {
      stage, weapon, loadout, tick:0, after:0, limit:ticks(stage.seconds), serial:0, status:'playing',
      shots:0, hits:0, kills:0, score:0, escaped:0, loss:0, oneShots:0, bonus:0, bySpecies:{},
      ready:0, cooldowns:{}, flights:{}, bullets:[], animals:[], fallen:[], events:[],
      tracks:stage.tracks.map((config,index)=>({config,index,count:0,next:0}))
    };
    for (const track of w.tracks) spawn(w,track);
    return w;
  }

  function equip(w,slot) {
    const weapon=w.loadout[W.slots[slot-1]];
    if(!weapon || weapon===w.weapon || w.status!=='playing') return false;
    w.weapon=weapon;
    w.ready=w.cooldowns[weapon.model] || 0;
    return true;
  }

  function fire(w, muzzle, direction) {
    if (w.status!=='playing' || w.tick<w.ready) return null;
    const weapon = w.weapon;
    const id=++w.shots, count=weapon.pellets || 1;
    w.flights[id]={remaining:count,connected:false,contacts:{}};
    w.ready=w.cooldowns[weapon.model]=w.tick+ticks(weapon.cycle);
    const rotation=new T.Quaternion().setFromUnitVectors(vec(0,0,-1),direction.clone().normalize());
    const start=w.bullets.length;
    for(let i=0;i<count;i++) {
      const r=i ? weapon.spread*Math.sqrt(i/(count-1)) : 0;
      const angle=i*2.4;
      const v=vec(r*Math.cos(angle),r*Math.sin(angle),-1).normalize()
        .applyQuaternion(rotation).multiplyScalar(weapon.speed);
      w.bullets.push({id,index:i,weapon,age:0,distance:0,p:muzzle.clone(),v});
    }
    return w.bullets[start];
  }

  // Pre-generate local transforms only for nearby animals. Rendering uses the
  // same part callback, including the wing tips and each individual hoof.
  const euler = new T.Euler();
  function parts(a, frame) {
    if (frame.parts) return frame.parts;
    const list = [];
    a.spec.parts(frame.phase,(zone,color,x,y,z,rx,ry,rz,roll=0,pitch=0,yaw=0)=>{
      const q = new T.Quaternion().setFromEuler(euler.set(pitch,yaw,roll)).invert();
      list.push({zone,center:vec(x,y,z),radii:vec(rx,ry,rz),q});
    },frame);
    return frame.parts=list;
  }
  const vertical = vec(0,1,0);
  function local(p, frame) {
    return p.clone().sub(frame.p).applyAxisAngle(vertical,-frame.yaw);
  }
  function relative(p, part, padding) {
    return p.clone().sub(part.center).applyQuaternion(part.q)
      .divide(part.radii.clone().addScalar(padding));
  }
  // Sweep the whole step in each region's moving local frame. First contact wins.
  function contact(from, to, a, radius) {
    if (to.distanceTo(a.pose.p)>a.spec.radius+radius+from.distanceTo(to)+a.prev.p.distanceTo(a.pose.p)) return null;
    const start = local(from,a.prev), end = local(to,a.pose);
    const oldParts = parts(a,a.prev), newParts = parts(a,a.pose);
    let best = null;
    for (let i=0; i<oldParts.length; i++) {
      const x = relative(start,oldParts[i],radius);
      const d = relative(end,newParts[i],radius).sub(x);
      const aa = d.lengthSq(), b = x.dot(d), c = x.lengthSq()-1;
      const disc = b*b-aa*c;
      if (c>0 && (disc<0 || aa<1e-12)) continue;
      const u = c<=0 ? 0 : (-b-Math.sqrt(disc))/aa;
      if (u>=0 && u<=1 && (!best || u<best.u)) best={a,u,zone:newParts[i].zone};
    }
    return best;
  }

  function moveAnimal(a) {
    a.prev = a.pose;
    a.pose = pose(a, ++a.age*dt);
  }

  function fly(b, animals) {
    const from = b.p.clone();
    b.age++;
    b.v.y -= b.weapon.fall * dt;
    b.p.addScaledVector(b.v,dt);
    let impact = null;
    const floor = UG.floorHeight(b.p.x,b.p.z);
    if (b.p.y<=floor) {
      const gap = from.y-UG.floorHeight(from.x,from.z);
      impact = {u:T.MathUtils.clamp(gap/Math.max(1e-9,gap+floor-b.p.y),0,1), water:floor<=0};
    }
    for (const a of animals) {
      const hit = contact(from,b.p,a,b.weapon.radius);
      if (hit && (!impact || hit.u<impact.u)) impact = hit;
    }
    if (impact) b.p.lerpVectors(from,b.p,impact.u);
    b.distance+=from.distanceTo(b.p);
    return impact;
  }

  function depart(w,a,delay) {
    w.animals.splice(w.animals.indexOf(a),1);
    a.track.next = w.tick+ticks(delay);
  }
  function escape(w,a) {
    depart(w,a,.2);
    if (a.hp>=a.spec.hp) return;
    const points = -a.spec.penalty;
    w.score += points;
    w.escaped++;
    w.loss -= points;
    w.events.push({type:'escape',a,points});
  }
  function damageAt(weapon,distance) {
    const curve=weapon.falloff;
    if(!curve || distance<=curve[0][0]) return weapon.power;
    for(let i=1;i<curve.length;i++) {
      const [end,low]=curve[i];
      if(distance>end) continue;
      const [start,high]=curve[i-1];
      return T.MathUtils.lerp(high,low,(distance-start)/(end-start));
    }
    return curve[curve.length-1][1];
  }
  function hit(w,b,{a,zone}) {
    // Each pellet contributes damage, while accuracy counts a volley only once.
    const flight=w.flights[b.id];
    const count=flight.contacts[a.id]=(flight.contacts[a.id] ?? 0)+1;
    const first=count===1;
    if(!flight.connected) w.hits++;
    flight.connected=true;
    a.firstShot ??= b.id;
    if(a.firstShot!==b.id) a.multiple=true;
    const damage=damageAt(b.weapon,b.distance)*(a.spec.multipliers[zone] ?? 1);
    a.hp=Math.max(0,a.hp-damage);
    if(a.hp<1e-9) a.hp=0;
    a.hurt = w.tick;
    const bonus=a.hp===0 && !a.multiple ? (a.spec.bonus ?? 0) : 0;
    const points=a.hp===0 ? a.spec.points+bonus : 0;
    w.events.push({type:'hit',id:b.id,index:b.index,p:b.p.clone(),a,zone,points,bonus,damage,first,count});
    if(a.hp>0) {
      if(first && a.firstShot===b.id) a.spec.behavior.onWound?.(a,a.age*dt);
      return;
    }
    if(bonus) w.oneShots++;
    w.bonus+=bonus;
    w.score += points;
    w.kills++;
    w.bySpecies[a.type] = (w.bySpecies[a.type]||0)+1;
    depart(w,a,.85);
    a.fall = 0;
    a.pose.v.multiplyScalar(.67);
    w.fallen.push(a);
  }
  function settle(w) {
    for (const a of w.fallen) {
      a.fall += dt;
      const {p,v} = a.pose;
      v.y -= dt*32;
      p.addScaledVector(v,dt);
      const y = UG.floorHeight(p.x,p.z)+a.spec.rest;
      if (p.y<=y) {
        if (!a.landed) {
          a.landed=a.fall;
          w.events.push({type:'land',p:p.clone(),water:y===a.spec.rest});
        }
        p.y=y;
        v.multiplyScalar(.915);
      }
    }
    w.fallen = w.fallen.filter(a=>!a.landed || a.fall-a.landed<.88);
  }

  function step(w) {
    w.events.length=0;
    if (w.status!=='playing') return;
    w.tick++;
    settle(w);
    for (const a of w.animals) moveAnimal(a);
    for (let i=w.bullets.length-1; i>=0; i--) {
      const b = w.bullets[i], impact = fly(b,w.animals);
      if(!impact && b.age<ticks(b.weapon.lifetime)) continue;
      if(impact?.a) hit(w,b,impact);
      const flight=w.flights[b.id];
      if(!--flight.remaining) {
        if(!flight.connected) w.events.push({type:'miss',id:b.id,p:b.p.clone(),ground:!!impact,water:impact?.water});
        delete w.flights[b.id];
      }
      w.bullets.splice(i,1);
    }
    // A hit on the last tick counts. Resolve all departures before testing goals.
    for (const a of [...w.animals]) if (a.age>=ticks(a.life) || w.tick>=w.limit) escape(w,a);
    if (w.kills>=w.stage.quota && w.score>=w.stage.score) w.status='clear';
    else if (w.tick>=w.limit) w.status='timeout';
    else for (const track of w.tracks) if (track.next<=w.tick) spawn(w,track);
  }

  // Forecast by running a private copy through the very same steps. Its events,
  // score, spawns and damage never reach the live game.
  function forecast(w,id) {
    const tracks = w.tracks.map(t=>({...t}));
    const copy = {...w,tracks,bySpecies:{...w.bySpecies},fallen:[],events:[],
      flights:Object.fromEntries(Object.entries(w.flights).map(([key,f])=>[key,{...f,contacts:{...f.contacts}}])),
      animals:w.animals.map(a=>({...a,track:tracks[a.track.index],pose:pose(a,a.age*dt)})),
      bullets:w.bullets.map(b=>({...b,p:b.p.clone(),v:b.v.clone()}))};
    while (copy.status==='playing' && copy.bullets.length) {
      step(copy);
      const event=copy.events.find(e=>e.id===id);
      if (event) return event.type==='hit' ? {at:copy.tick, target:event.a.id, index:event.index, p:event.p} : null;
    }
    return null;
  }

  // Easy mode has a display-only intercept marker. The projectile is independent
  // of the marker and the player's camera once fired.
  function hint(w,a) {
    const gun = w.weapon;
    let t = a.pose.p.distanceTo(W.eye)/gun.speed;
    let point;
    for (let i=0; i<6; i++) {
      point = a.spec.behavior.sample(a,a.age*dt+t).p;
      point.y += .5*gun.fall*t*(t+dt);
      t = (point.distanceTo(W.eye)-1)/gun.speed;
    }
    if (a.age+t/dt>ticks(a.life) || w.tick+t/dt>w.limit || t>gun.lifetime) return null;
    return point;
  }
  Object.assign(W,{create,equip,step,fire,forecast,hint,settle,pose,ticks,contact,damageAt});
})();
