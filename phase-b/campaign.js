(() => {
  'use strict';
  const U=window.UG, stages=U.stages, $=id=>document.getElementById(id);
  const progressKey='unguided.progress.v1', debugKey='unguided.practice.v1';
  const empty=()=>({version:1,records:{}});
  function warn(message){
    const notice=$('save-warning');
    notice.textContent=message;notice.hidden=false;
  }
  function read(key){
    try{
      const raw=localStorage.getItem(key);
      if(raw===null)return empty();
      const data=JSON.parse(raw);
      if(data?.version===1 && data.records && typeof data.records==='object' && !Array.isArray(data.records))return data;
      throw new Error('invalid save');
    }catch{
      warn('保存データを読み込めません。利用できる記録で続行します。');
      return empty();
    }
  }
  function save(key,data){
    try{localStorage.setItem(key,JSON.stringify(data))}
    catch{warn('このブラウザーには保存できません。記録はこのページを開いている間のみ保持します。')}
  }
  const progress=read(progressKey), profiles=read(debugKey);
  function best(stage){
    const value=progress.records[stage.saveId];
    return Number.isSafeInteger(value)&&value>=stage.quota?value:null;
  }
  // Old saves granted Low Pass immediately after First Contact.
  // Persist false on new saves so a reload cannot bypass Still Air.
  progress.legacyLowPass ??= best(stages[0])!==null;
  function unlocked(stage){
    const index=stages.indexOf(stage);
    return index>=0 && stages.slice(0,index).every(previous=>
      best(previous)!==null || (previous.saveId==='still-air' && progress.legacyLowPass===true));
  }
  const percent=(hits,shots)=>(shots?100*hits/shots:0).toLocaleString('ja-JP',{maximumFractionDigits:1})+'%';
  let control,active=null,practice=false,finishing=false,resultAt=Infinity,recordNote='';
  function profileId(){return active?.saveId||'free'}
  function profile(){
    const stored=profiles.records[profileId()]||{}, config={};
    for(const field of $('controls').querySelectorAll('input')){
      const key=field.id.slice(4),value=stored[key];
      if(Number.isFinite(value)&&value>=Number(field.min)&&value<=Number(field.max))config[key]=value;
    }
    return config;
  }
  function rememberSettings(){
    practice=true;
    const values={};
    for(const field of $('controls').querySelectorAll('input')){
      const key=field.id.slice(4);
      values[key]=U.cfg[key];
    }
    profiles.records[profileId()]=values;
    save(debugKey,profiles);
    labels();
  }
  function labels(){
    $('range-name').textContent=active?'STAGE '+active.id+' / '+active.name:'自由射撃';
    $('settings-note').textContent=(active?'ステージ '+active.id:'自由射撃')+' 用の設定です。変更後は練習扱いになり、通常の記録と解放には反映されません。';
  }
  function launch(stage,debug=false){
    if(stage&&!unlocked(stage))return;
    active=stage;practice=debug||!stage;finishing=false;resultAt=Infinity;recordNote='';
    control.begin({...stage?.config,...(practice?profile():{})},stage?.route||null);
  }
  function showCards(){
    const list=$('stage-cards');list.replaceChildren();
    for(const stage of stages){
      const open=unlocked(stage),record=best(stage);
      const row=document.createElement('article');
      row.className='stage-row';row.dataset.locked=String(!open);
      const preview=document.createElement('div');preview.className='stage-preview';
      const image=document.createElement('img');
      image.src='stage-'+stage.id+'.webp';image.alt='';image.width=112;image.height=64;
      const number=document.createElement('span');number.className='stage-number';number.textContent=stage.id;
      preview.append(image,number);
      const info=document.createElement('div'),name=document.createElement('h3'),details=document.createElement('p'),status=document.createElement('small');
      name.textContent=stage.name;details.textContent=stage.description+' · '+stage.difficulty+' · '+stage.quota+'機撃墜';
      status.textContent=record?'クリア済み　自己ベスト '+percent(stage.quota,record):open?'挑戦可能':'前のステージをクリアすると解放';
      info.append(name,details,status);
      const actions=document.createElement('div');actions.className='stage-actions';
      const enter=document.createElement('button');enter.className='primary';enter.disabled=!open;
      enter.textContent=open?(record?'再挑戦':'出撃'):'未解放';enter.onclick=()=>launch(stage);
      actions.append(enter);
      if(open){
        const debug=document.createElement('button');debug.className='secondary';debug.textContent='練習';
        debug.onclick=()=>launch(stage,true);actions.append(debug);
      }
      row.append(preview,info,actions);list.append(row);
    }
  }
  function showResult(){
    const {shots,hits}=U.world,record=best(active);
    $('result-stage').textContent='STAGE '+active.id+' / '+active.name;
    $('result-title').textContent=practice?'練習完了':'ステージクリア';
    const score=$('score');score.replaceChildren();
    for(const [label,value] of [['撃墜数',hits+' 機'],['発射数',shots+' 発'],['命中率',percent(hits,shots)],['自己ベスト',record?percent(active.quota,record):'未記録']]){
      const term=document.createElement('dt'),detail=document.createElement('dd');
      term.textContent=label;detail.textContent=value;score.append(term,detail);
    }
    $('record-note').textContent=recordNote;
    $('next-stage').hidden=practice||stages.indexOf(active)===stages.length-1;
  }
  function observe(world){
    if(!active)return;
    if(!finishing && world.hits>=active.quota){
      finishing=true;
      $('configure').hidden=true;
      const prior=best(active);
      const next=stages[stages.indexOf(active)+1];
      const opensNext=next && !unlocked(next);
      if(practice)recordNote='練習なので通常の記録は更新されません。';
      else{
        if(prior===null || world.shots<prior){
          progress.records[active.saveId]=world.shots;save(progressKey,progress);
          recordNote=prior===null?'初クリア。自己ベストを記録しました。':'自己ベストを更新しました。';
        }else recordNote='今回の挑戦を完了しました。';
        if(opensNext)recordNote+=' ステージ '+next.id+' を解放しました。';
      }
    }
    if(finishing && world.events.some(event=>event.type==='crash'))resultAt=world.time+.90;
    if(world.time>=resultAt)control.setMode('results');
  }
  function display(mode){
    $('selection').hidden=mode!=='selection';$('results').hidden=mode!=='results';
    $('configure').hidden=!['play','paused'].includes(mode)||finishing;
    $('pause-settings').hidden=finishing;
    if(mode==='selection')showCards();
    if(mode==='results')showResult();
    if(['play','paused','settings','results'].includes(mode))labels();
    else $('range-name').textContent='ステージ射撃';
    if(mode==='play')$('station-status').textContent=practice?'DEBUG / PRACTICE':'STAGE '+active.id;
    if(mode==='selection'||mode==='results')$('station-status').textContent=mode==='selection'?'STAGE SELECT':'RESULT';
    if(mode==='selection')$('stage-cards').querySelector('button:enabled')?.focus();
    if(mode==='results')$($('next-stage').hidden?'retry-stage':'next-stage').focus();
  }
  function connect(api){
    control=api;
    const select=()=>control.setMode('selection');
    $('start').onclick=$('leave-run').onclick=$('result-select').onclick=select;
    $('back-title').onclick=()=>{control.setMode('standby');$('start').focus()};
    $('reset-progress').onclick=()=>{
      if(!confirm('全ステージのクリア・解放状況と自己ベストを消去して、01から始めます。練習・自由射撃の設定は残ります。元に戻せません。リセットしますか？'))return;
      try{localStorage.removeItem(progressKey)}
      catch{warn('進捗を消去できませんでした。ブラウザーの保存設定を確認してください。');return}
      progress.records={};
      progress.legacyLowPass=false;
      select();
    };
    $('free').onclick=()=>launch(null,true);
    $('retry-stage').onclick=()=>launch(active,practice);
    $('next-stage').onclick=()=>{const next=stages[stages.indexOf(active)+1];if(next)launch(next)};
    display('standby');
  }
  U.campaign={connect,observe,display,rememberSettings,defaults:()=>active?.config,
    get finishing(){return finishing},get quota(){return active?.quota}};
})();
