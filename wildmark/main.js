(() => {
  'use strict';
  const W=window.Wildmark, $=id=>document.getElementById(id);
  const {dt}=UG, canvas=$('world'), audio=UG.audio();
  const key='wildmark.progress.v1';
  const stageNumber=n=>String(n+1).padStart(2,'0');
  W.health=hp=>hp>0 && hp<.01 ? '＜0.01' : String(Number(hp.toFixed(2)));
  let records={}, saved=true;
  try {
    const data=JSON.parse(localStorage.getItem(key));
    if(data && typeof data==='object' && !Array.isArray(data)) records=data;
  } catch { saved=false }
  if(!Number.isSafeInteger(records.bank) || records.bank<0) {
    records.bank=Object.entries(records).reduce((sum,[key,n])=>
      /-(true|false)$/.test(key) && Number.isSafeInteger(n) && n>0 ? sum+n : sum,0);
  }
  function save() {
    try { localStorage.setItem(key,JSON.stringify(records)); saved=true }
    catch { saved=false }
  }
  function loadout() {
    const weapons={...W.weapons};
    for(const item of W.upgrades) if(records.bank>=item.cost && records[item.id]===true)
      weapons[item.slot]={...weapons[item.slot],...item.changes,name:item.name};
    return weapons;
  }
  function showGear() {
    $('balance').textContent='累積 '+records.bank+' pt';
    $('upgrades').replaceChildren();
    for(const item of W.upgrades) {
      const label=document.createElement('label'), input=document.createElement('input');
      input.type='checkbox';
      input.disabled=records.bank<item.cost;
      input.checked=!input.disabled && records[item.id]===true;
      label.innerHTML='<div><b>'+item.name+'</b>　'+(input.disabled?item.cost+' pt で解放':'解放済')+'<small>'+item.note+'</small></div>';
      input.onchange=()=>{records[item.id]=input.checked;save()};
      label.append(input);
      $('upgrades').append(label);
    }
    setMode('gear');
    $('gear-close').focus();
  }
  let stageIndex=0, easy=true, mode='home', view, w, improved=false;
  let zoom=false, drag, locked=false, fallback=false;
  let film, recording, review, messageEnd=0, ending=0;
  let previous=0, accumulator=0;
  const current=()=>W.stages[stageIndex];
  const best=(stage,difficulty)=>{
    const value=records[stage.id+'-'+difficulty];
    return Number.isSafeInteger(value) && value>=stage.score ? value : 0;
  };
  function cleared(stage) {
    return best(stage,true)>0 || best(stage,false)>0;
  }

  function menu() {
    $('bank').textContent=records.bank+' pt';
    const s=current(), unlocked=!stageIndex || cleared(W.stages[stageIndex-1]);
    $('stage-num').textContent='STAGE '+stageNumber(stageIndex)+' / '+String(W.stages.length).padStart(2,'0');
    $('stage-name').textContent=s.name;
    $('stage-goals').innerHTML=[['time',s.seconds+' 秒'],['tally','目標数 '+s.quota],['point',s.score+' pt']]
      .map(([icon,text])=>'<span><svg><use href="#'+icon+'"/></svg>'+text+'</span>').join('');
    $('easy').setAttribute('aria-pressed',easy);
    $('normal').setAttribute('aria-pressed',!easy);
    $('assist').textContent=easy?'黄色の◇で狙点の目安を表示します':'狙点ガイドなしで挑戦します';
    $('start').disabled=!unlocked;
    $('start').querySelector('use').setAttribute('href',unlocked?'#target':'#lock');
    $('start').querySelector('span').textContent=unlocked?'狩りを始める':'前のステージで解放';
    $('best').textContent=best(s,easy)?'自己ベスト　'+best(s,easy)+' pt':'';
  }
  function setMode(next) {
    mode=next;
    document.body.dataset.screen=mode;
    $('home').hidden=!['home','guide','gear'].includes(mode);
    $('home').inert=mode!=='home';
    $('hud').hidden=mode!=='play';
    $('overlay').hidden=['home','play'].includes(mode);
    for(const name of ['guide','gear','pause','result','error']) $(name).hidden=mode!==name;
    if(mode!=='play') {
      zoom=false;
      drag=null;
      locked=false;
      if(document.pointerLockElement===canvas) document.exitPointerLock();
      audio.pause();
    }
    if(mode==='home') menu();
    accumulator=0;
    previous=performance.now();
  }
  function controls() {
    $('help-line').textContent=(fallback?'ドラッグで視点移動　':'')+(easy?'◇ 狙点　':'')+'右長押し ズーム　 Tab 振り返り　 Esc 停止';
  }
  function useDrag() {
    if(mode!=='play' || document.pointerLockElement) return;
    fallback=true;
    controls();
  }
  function play() {
    setMode('play');
    audio.start();
    // The original mixer includes a drone channel. Keep only the wind and effects.
    UG.world.wasHit=true;
    audio.update(0);
    fallback=false;
    controls();
    if(!canvas.requestPointerLock) return useDrag();
    try { canvas.requestPointerLock()?.catch(useDrag) }
    catch { useDrag() }
  }
  function error(e) {
    console.error(e);
    setMode('error');
  }
  function start() {
    try {
      if(!view) view=W.renderView(canvas);
      w=W.create(current(),undefined,loadout());
      improved=false;
      view.reset(w);
      film=review=recording=drag=null;
      $('message').textContent='';
      $('site').textContent='STAGE '+stageNumber(stageIndex)+'　'+(easy?'EASY':'NORMAL');
      $('location').textContent=w.stage.name;
      ending=messageEnd=0;
      play();
      view.draw(w,easy,null);
    } catch(e) { error(e) }
  }
  function pause() {
    if(mode!=='play') return;
    setMode('pause');
    $('resume').focus();
  }

  function saveRun() {
    improved=w.status==='clear' && w.score>best(w.stage,easy);
    if(improved) records[w.stage.id+'-'+easy]=w.score;
    const old=records.bank;
    records.bank+=Math.max(0,w.score);
    w.unlocks=W.upgrades.filter(item=>old<item.cost && records.bank>=item.cost);
    save();
  }
  function results() {
    const s=w.stage, clear=w.status==='clear', next=stageIndex+1<W.stages.length;
    $('result-stage').textContent='STAGE '+stageNumber(stageIndex)+'　'+s.name;
    $('outcome').textContent=clear?(next?'ステージクリア':'全ステージクリア'):'タイムアップ';
    $('total').textContent=w.score+' / '+s.score+' pt';
    const rows=[
      ['仕留めた数',w.kills+' / '+s.quota],
      ...Object.entries(w.bySpecies).map(([type,n])=>[W.species[type].name,n]),
      ['命中数 / 発射数',w.hits+' / '+w.shots+'　'+(w.shots?Math.round(w.hits/w.shots*100):0)+'%'],
      ['ワンショット',w.oneShots+' 回　+'+w.bonus+' pt'],
      ['負傷後に逃走',w.escaped+'　'+(w.loss?'−'+w.loss:'0')+' pt'],
      ['残り時間',Math.ceil((w.limit-w.tick)*dt)+' 秒'],
      ['累積ポイント',records.bank+' pt']
    ];
    $('report').innerHTML=rows.map(([k,v])=>'<dt>'+k+'</dt><dd>'+v+'</dd>').join('');
    $('record').textContent=(clear?(improved?'自己ベスト更新！':'自己ベスト　'+best(s,easy)+' pt'):
      ['仕留めた数','ポイント'].filter((_,i)=>i?w.score<s.score:w.kills<s.quota).join('と')+'が目標に届きませんでした。')+
      (saved?'':'　記録はこのページ内のみ有効です。');
    $('continue').hidden=!clear || !next;
    if(w.unlocks.length) $('record').textContent+='　'+w.unlocks.map(i=>i.name).join('・')+'を解放！ タイトルの「装備」で選べます。';
    setMode('result');
    ($('continue').hidden?$('retry'):$('continue')).focus();
  }

  function sound(enabled) {
    $('audio').checked=enabled;
    $('sound').setAttribute('aria-pressed',enabled);
    $('sound').querySelector('use').setAttribute('href',enabled?'#volume':'#silent');
    audio.mute(!enabled);
  }
  $('species').innerHTML=Object.values(W.species).map(spec=>
    '<section><div>'+spec.name+'　HP '+spec.hp+'<small>'+spec.note+'</small></div><b>+'+spec.points+' pt<small>初撃 +'+spec.bonus+'</small></b></section>').join('');
  $('how').onclick=()=>{setMode('guide');$('close').focus()};
  $('gear-button').onclick=showGear;
  $('gear-close').onclick=()=>setMode('home');
  $('close').onclick=()=>setMode('home');
  $('sound').onclick=()=>sound(!$('audio').checked);
  $('audio').onchange=()=>sound($('audio').checked);
  $('follow').onchange=()=>{if(!$('follow').checked) film=null};
  $('prev').onclick=()=>{stageIndex=(stageIndex+W.stages.length-1)%W.stages.length;menu()};
  $('next').onclick=()=>{stageIndex=(stageIndex+1)%W.stages.length;menu()};
  $('easy').onclick=()=>{easy=true;menu()};
  $('normal').onclick=()=>{easy=false;menu()};
  $('start').onclick=$('retry').onclick=$('restart').onclick=start;
  $('resume').onclick=play;
  $('continue').onclick=()=>{stageIndex++;start()};
  for(const btn of document.querySelectorAll('.back')) btn.onclick=()=>setMode('home');
  menu();

  function say(message,negative=false,detail='') {
    const el=$('message');
    el.textContent=message;
    el.classList.toggle('negative',negative);
    if(detail) {
      const line=document.createElement('small');
      line.textContent=detail;
      el.append(line);
    }
    messageEnd=w.tick+W.ticks(1.6);
  }
  function events() {
    for(const e of w.events) {
      if(e.type==='escape') {
        say(e.a.spec.name+' が逃走　'+e.points+' pt',true);
      } else if(e.type==='hit') {
        const name=e.a.spec.name+'・'+(e.count>1?'散弾 '+e.count+' 粒':W.zones[e.zone]);
        if(e.bonus) {
          say('ONE SHOT　+'+e.points+' pt',false,name+'　'+e.a.spec.points+' pt ＋ ボーナス '+e.bonus+' pt');
        } else if(e.points || e.a.hp>0) {
          say(name+'　'+(e.points?'+'+e.points+' pt':'残り HP '+W.health(e.a.hp)));
        }
        if(e.first) audio.sound({type:'impact'},0);
      } else if(e.type==='land' || (e.type==='miss' && e.ground)) {
        audio.sound({type:'impact',water:e.water},0);
      }
      if(e.type==='miss' && e.id===w.shots && easy) say('ミス');
    }
    if(messageEnd<=w.tick) $('message').textContent='';
  }

  // Keep a bounded, read-only recording of the current shot. Looking back does
  // not rewind or re-run any scoring logic.
  function record() {
    if(!recording || recording.done) return;
    const {b,frames}=recording;
    const animals=w.animals.concat(w.fallen).map(a=>({
      id:a.id,spec:a.spec,hurt:a.hurt,fall:a.fall,landed:a.landed,
      pose:{p:a.pose.p.clone(),yaw:a.pose.yaw,phase:a.pose.phase,stand:a.pose.stand,scan:a.pose.scan}
    }));
    const snapshot=r=>({p:r.p.clone(),v:r.v.clone(),age:r.age,weapon:r.weapon});
    frames.push({tick:w.tick,animals,b:snapshot(b),bullets:w.bullets.filter(r=>r.id===b.id).map(snapshot)});
    recording.done=!w.bullets.includes(b);
  }
  function shoot() {
    if(mode!=='play') return;
    if(review || film?.started) {
      review=film=null;
      return;
    }
    if(w.status!=='playing') return;
    const b=view.shoot(w);
    if(!b) return;
    audio.sound({type:'launch'},0);
    const hit=W.forecast(w,b.id);
    const focus=hit || {at:w.tick+W.ticks(b.weapon.lifetime),target:null};
    const tracked=hit?w.bullets.find(r=>r.id===b.id && r.index===hit.index):b;
    recording={...focus,b:tracked,frames:[],done:false};
    if(hit && $('follow').checked && (!film || hit.at<=film.at)) film={...hit,b:tracked,started:false};
    record();
  }
  function replay() {
    if(review) { review=null; return }
    if(!recording?.done || film?.started || w.status!=='playing') return;
    review={...recording,index:0};
  }
  function look(dx,dy) {
    if(mode==='play' && !film?.started && !review) view.look(dx,dy,Number($('sensitivity').value));
  }
  document.addEventListener('pointerlockchange',()=>{
    if(document.pointerLockElement===canvas) {
      if(mode!=='play') return document.exitPointerLock();
      locked=true;
      fallback=false;
      controls();
    } else if(locked) pause();
  });
  document.addEventListener('pointerlockerror',useDrag);
  canvas.addEventListener('mousedown',e=>{
    if(mode!=='play') return;
    e.preventDefault();
    if(e.button===2) zoom=true;
    else if(e.button!==0) return;
    if(e.button===0 && (locked || zoom || review || film?.started)) return shoot();
    if(!locked) drag={x:e.clientX,y:e.clientY,d:0,button:e.button};
  });
  window.addEventListener('mousemove',e=>{
    if(locked) return look(e.movementX,e.movementY);
    if(!drag) return;
    const dx=e.clientX-drag.x, dy=e.clientY-drag.y;
    drag.d+=Math.hypot(dx,dy);
    drag.x=e.clientX; drag.y=e.clientY;
    if(drag.d>3) look(dx,dy);
  });
  window.addEventListener('mouseup',e=>{
    if(e.button===2) zoom=false;
    if(drag?.button===e.button) {
      if(drag.d<=3 && !e.button) shoot();
      drag=null;
    }
  });
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  window.addEventListener('keydown',e=>{
    if(['guide','gear'].includes(mode) && e.key==='Escape') return setMode('home');
    if(mode!=='play') return;
    const slot=/^(?:Digit|Numpad)([12])$/.exec(e.code);
    if(slot && !e.repeat && !review && W.equip(w,Number(slot[1]))) {
      drag=null;
      view.equip(w);
      return;
    }
    if(['Space','Tab','Escape','KeyP'].includes(e.code)) {
      e.preventDefault();
      if(e.repeat) return;
      if(e.code==='Space') shoot();
      else if(e.code==='Tab') replay();
      else pause();
    }
  });
  window.addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden) pause()});
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();error('WebGL context lost')});

  function tick() {
    if(w.status==='playing') {
      W.step(w);
      record();
      if(film && w.tick>=film.at-W.ticks(15/film.b.weapon.speed)) film.started=true;
      if(w.status!=='playing') saveRun();
      if(w.status!=='playing') ending=w.status==='clear'?W.ticks(1.35):W.ticks(.39);
    } else {
      w.events.length=0;
      w.after++;
      W.settle(w);
      if(!--ending) return results();
    }
    if(film?.started && w.tick+w.after>=film.at+W.ticks(.19)) film=null;
    events();
    view.update(w,zoom);
  }
  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed=Math.max(0,Math.min(.2,(now-previous)/1000));
    previous=now;
    if(mode!=='play') return;
    if(review) {
      review.index+=elapsed*.4/dt;
      if(review.index>=review.frames.length) review=null;
      else {
        view.draw(w,easy,review,review.frames[Math.floor(review.index)]);
        return;
      }
    }
    accumulator+=elapsed;
    while(mode==='play') {
      const rate=film?.started && w.tick<film.at ? 54/film.b.weapon.speed : 1;
      const period=film?.started?dt/(.34*rate):dt;
      if(accumulator<period) break;
      accumulator-=period;
      tick();
    }
    if(mode==='play') view.draw(w,easy,film?.started?film:null);
  }
  requestAnimationFrame(frame);
})();
