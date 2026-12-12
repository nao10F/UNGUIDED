(() => {
  'use strict';
  const W=window.Wildmark, T=window.THREE, $=id=>document.getElementById(id);
  const {vec,dt}=UG, {clamp,smoothstep}=T.MathUtils;
  const pad=n=>String(n).padStart(2,'0');

  function renderView(canvas) {
    const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
    const scene=new T.Scene();
    const field=W.buildField(scene);
    const player=new T.PerspectiveCamera(47,1,.035,1050);
    const chase=new T.PerspectiveCamera(43,1,.035,1050);
    player.position.copy(W.eye);
    scene.add(player);
    const drawAnimals=W.wildlife(scene);
    const projectiles=[];
    const fxWorld={rockets:[],time:0};
    const particles=new T.Group();
    scene.add(particles);
    const fx=UG.particles(particles,fxWorld);
    const guns=new Map();
    let gun;
    let yaw=0, pitch=0, ads=0;
    function resize() {
      renderer.setPixelRatio(Math.min(1.55,devicePixelRatio||1));
      renderer.setSize(innerWidth,innerHeight,false);
      player.aspect=chase.aspect=innerWidth/Math.max(1,innerHeight);
      player.updateProjectionMatrix();
      chase.updateProjectionMatrix();
    }
    window.addEventListener('resize',resize);
    resize();
    function equip(w) {
      if(gun) gun.g.visible=false;
      const model=w.weapon.model;
      if(!guns.has(model)) guns.set(model,W.weaponModels[model](player));
      gun=guns.get(model);
      $('weapon').textContent=w.weapon.name;
      $('slots').querySelectorAll('span').forEach((el,i)=>
        el.classList.toggle('selected',w.loadout[W.slots[i]]===w.weapon));
    }
    function reset(w) {
      equip(w);
      yaw=ads=0;
      pitch=-.073;
      fx.clear();
      field.lighting(w.stage);
      $('markers').replaceChildren();
    }
    function look(dx,dy,sensitivity) {
      const amount=.00155*sensitivity*player.fov/47;
      yaw=clamp(yaw-dx*amount,-1.22,1.22);
      pitch=clamp(pitch-dy*amount,-.94,.97);
    }
    function updatePlayer(w) {
      const age=w.ready ? (w.tick+w.after-w.ready+W.ticks(w.weapon.cycle))*dt : Infinity;
      const motion=UG.launchMotion(age,61,.65,.36);
      player.rotation.set(pitch+motion.pitch*(1-.6*ads),yaw+motion.yaw,motion.roll,'YXZ');
      player.fov=47*(1-ads+ads/w.weapon.zoom);
      player.updateProjectionMatrix();
      gun.pose(age,ads,player.aspect,w.weapon.cycle);
      player.updateMatrixWorld(true);
    }
    function shoot(w) {
      updatePlayer(w);
      const muzzle=gun.muzzle.getWorldPosition(vec());
      const direction=player.localToWorld(vec(0,0,-38)).sub(muzzle);
      const b=W.fire(w,muzzle,direction);
      if(b) {
        fx.burst({type:'launch',p:muzzle});
      }
      return b;
    }
    function update(w,zoom) {
      ads+=(Number(zoom)-ads)*(1-Math.exp(-dt*19));
      fxWorld.time=(w.tick+w.after)*dt;
      fx.update();
      for(const e of w.events) {
        if(e.type==='land' || (e.type==='miss' && e.ground) || (e.type==='hit' && e.first)) {
          fx.burst({type:'impact',p:e.p,water:e.water});
        }
      }
    }

    function follow(b,focus,frame) {
      const axis=b.v.clone().normalize();
      const side=vec(-axis.z,0,axis.x).normalize();
      const t=(frame.tick-focus.at)*dt;
      const blend=smoothstep(t,-.072,.055);
      const a=frame.animals.find(a=>a.id===focus.target);
      const point=b.p.clone();
      if(a) point.lerp(a.pose.p,blend*.83);
      chase.position.copy(point).addScaledVector(axis,-2.22-3.12*blend).addScaledVector(side,1.06+blend*1.14);
      chase.position.y+=.44+blend*.81;
      chase.position.y=Math.max(chase.position.y,UG.floorHeight(chase.position.x,chase.position.z)+.5);
      chase.lookAt(point.addScaledVector(axis,.67*(1-blend)));
      chase.updateMatrixWorld(true);
      return chase;
    }

    const tags=[];
    function marker(i) {
      if(!tags[i]) {
        const group=document.createElement('div');
        for(const name of ['tag','trail','hint','edge']) {
          const item=document.createElement('span');
          item.className=name;
          group.append(item);
        }
        tags[i]={group,items:group.children};
      }
      if(!tags[i].group.parentNode) $('markers').append(tags[i].group);
      return tags[i];
    }
    const screen=p=>p.clone().project(player).setZ(0)
      .multiply(vec(innerWidth/2,-innerHeight/2,0)).add(vec(innerWidth/2,innerHeight/2,0));
    function place(el,x,y) {
      el.style.left=x+'px';
      el.style.top=y+'px';
    }
    function markers(w,easy) {
      const width=innerWidth, height=innerHeight;
      const px=height/(2*Math.tan(player.fov*Math.PI/360));
      let i=0;
      for(const a of w.animals) {
        const {group,items:[tag,trail,hint,edge]}=marker(i++);
        group.hidden=false;
        tag.hidden=trail.hidden=hint.hidden=edge.hidden=true;
        const p=a.pose.p, c=screen(p);
        const behind=player.worldToLocal(p.clone()).z>=0;
        if(behind || c.x<20 || c.x>width-20 || c.y<15 || c.y>height-15) {
          const left=behind?c.x>width/2:c.x<width/2;
          const horizontal=behind || c.x<20 || c.x>width-20;
          const arrow=horizontal?(left?'◀':'▶'):c.y<15?'▲':'▼';
          edge.hidden=false;
          edge.textContent=arrow+' '+a.spec.name;
          place(edge,horizontal?(left?44:width-44):clamp(c.x,50,width-50),clamp(c.y,99,height-94));
          continue;
        }
        const life=Math.ceil(a.life-a.age*dt);
        const wounded=a.hp<a.spec.hp;
        const scale=px/p.distanceTo(W.eye);
        const offset=scale*a.spec.radius*.78+15;
        const state={alert:'警戒',hurt:'負傷',flee:'逃走'}[a.pose.state];
        if(easy || wounded || state || life<=3) {
          tag.hidden=false;
          const text=a.spec.name+'<i>HP '+W.health(a.hp)+'</i>'+
            (state?'<em>'+state+'</em>':'')+(life<=3?'<em>'+life+'秒</em>':'');
          if(tag.innerHTML!==text) tag.innerHTML=text;
          const minimum=c.x<470 || Math.abs(c.x-width/2)<125 ? height*.04+92 : 38;
          const below=c.y-offset<minimum && c.y+offset<height-30;
          place(tag,clamp(c.x,99,width-99),below?c.y+offset:c.y-offset);
        }
        const target=easy?W.hint(w,a):null;
        if(!target) continue;
        const lead=screen(target);
        if(lead.x<0 || lead.y<0 || lead.x>width || lead.y>height) continue;
        hint.hidden=false;
        place(hint,lead.x,lead.y);
        const d=lead.sub(c), start=Math.min(scale*a.spec.radius*.8,d.length()*.66);
        if(d.length()>start+15) {
          trail.hidden=false;
          const angle=Math.atan2(d.y,d.x);
          place(trail,c.x+start*Math.cos(angle),c.y+start*Math.sin(angle));
          trail.style.width=d.length()-start-12+'px';
          trail.style.transform='rotate('+angle+'rad)';
        }
      }
      for(;i<tags.length;i++) tags[i].group.hidden=true;
    }

    function hud(w,easy) {
      const seconds=Math.ceil((w.limit-w.tick)*dt);
      $('time-left').textContent=pad(Math.floor(seconds/60))+':'+pad(seconds%60);
      $('time-left').classList.toggle('urgent',seconds<=10);
      document.querySelector('.timer i').style.width=(1-w.tick/w.limit)*100+'%';
      $('count').textContent=w.kills+' / '+w.stage.quota;
      $('points').textContent=w.score+' / '+w.stage.score;
      $('count').classList.toggle('met',w.kills>=w.stage.quota);
      $('points').classList.toggle('met',w.score>=w.stage.score);
      const wait=Math.max(0,w.ready-w.tick)*dt;
      const ring=$('spread');
      ring.hidden=!w.weapon.spread;
      if(!ring.hidden) ring.style.width=innerHeight*w.weapon.spread/Math.tan(player.fov*Math.PI/360)+'px';
      $('ammo').textContent=wait?'装填中　'+wait.toFixed(1)+' s':'装填済　01 / ∞';
      document.querySelector('.load i').style.width=(1-wait/w.weapon.cycle)*100+'%';
      markers(w,easy);
    }
    function draw(w,easy,film,review) {
      const frame=review || {tick:w.tick+w.after,animals:w.animals.concat(w.fallen)};
      field.clock.value=frame.tick*dt;
      const cinema=!!film;
      $('live').hidden=cinema;
      $('film').hidden=!cinema;
      $('scope').hidden=cinema || ads<.74 || !!w.weapon.spread;
      let camera=player;
      if(cinema) {
        $('film').firstElementChild.textContent=review?'REPLAY　/　直前の一発':'BULLET CAM　/　命中カメラ';
        camera=follow(review?review.b:film.b,film,frame);
        gun.g.visible=false;
      } else {
        updatePlayer(w);
        hud(w,easy);
      }
      drawAnimals(frame.animals,frame.tick);
      const bullets=review?review.bullets:w.bullets;
      while(projectiles.length<bullets.length) projectiles.push(W.projectile(scene));
      projectiles.forEach((draw,i)=>draw(bullets[i]));
      particles.visible=!review;
      if(!review) fx.draw(camera,renderer.domElement.height);
      renderer.render(scene,camera);
    }
    return {reset,equip,look,shoot,update,draw};
  }
  W.renderView=renderView;
})();
