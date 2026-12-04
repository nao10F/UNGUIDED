(() => {
  'use strict';
  const U=window.UG;
  function faceCourse(world,dx,dz){
    const turn=Math.atan2(-dz,dx)-world.oldYaw;
    // Keep the angle continuous for the moving hull and the first frame of a wreck.
    world.yaw=world.oldYaw+Math.atan2(Math.sin(turn),Math.cos(turn));
    world.sign=dx>=0?1:-1;
  }
  const overheadOrbit={
    entry:()=>1.0,
    position(world,{distance}){
      const phase=world.targetPhase,side=world.targetId%2?1:-1;
      const width=.30*distance,depth=.5*distance;
      // The near end passes just ahead of the player, within the existing look-up limit.
      world.target.set(side*width*Math.sin(phase),U.origin.y+12,-2.5-depth*(1+Math.cos(phase)));
      faceCourse(world,side*width*Math.cos(phase),depth*Math.sin(phase));
    }
  };
  const risingCrossing={
    entry:id=>id%2?-.18:Math.PI-.18,
    position(world,{distance}){
      const phase=world.targetPhase,side=Math.sin(phase),forward=Math.cos(phase);
      // Ease into level stretches at the crests and troughs of each crossing.
      const lift=THREE.MathUtils.smoothstep(Math.sin(3*phase),-.8,.8);
      world.target.set(.8*distance*side,U.origin.y+21.5+20.5*lift,-distance*(1+.12*forward));
      faceCourse(world,.8*distance*forward,.12*distance*side);
    }
  };
  const stillAir={
    entry:()=>0,
    position(world,{distance}){
      const range=[60,97.5,135][world.targetId-1]*distance/68;
      world.target.set(0,U.origin.y+9,-Math.sqrt(range*range-81));
      world.yaw=0;
    }
  };
  // Durations relative to the original leg (32% stationary, 68% moving).
  const hold=.32*.70, move=.68/1.20;
  const legLength=(hold+move)*Math.PI/2;
  const stopAndGo={
    cycle:4*legLength,
    entry:id=>(id-1)*legLength,
    position(world,{distance}){
      // Pause at each quarter turn, then ease into the next leg.
      const quarter=Math.PI/2,step=world.targetPhase/legLength;
      const leg=Math.floor(step);
      const travel=THREE.MathUtils.smoothstep(step-leg,hold/(hold+move),1);
      const phase=(leg+travel)*quarter;
      const x=Math.sin(phase),z=Math.cos(phase);
      world.target.set(.42*distance*x,U.origin.y+15+5*z,-distance*(1+.18*z));
      faceCourse(world,.42*z,.18*x);
    }
  };
  // saveId stays fixed when the displayed stage number changes.
  U.stages = [
    {id:'01',saveId:'01',name:'First Contact',description:'近距離の水平横断',difficulty:'初級',quota:3,config:{},route:null},
    {id:'02',saveId:'still-air',name:'Still Air',description:'近・中・遠の静止目標',difficulty:'初級',quota:3,config:{},route:stillAir},
    {id:'03',saveId:'02',name:'Low Pass',description:'頭上と沖を結ぶ低空の楕円周回',difficulty:'中級',quota:5,config:{distance:78,speed:1.4},route:overheadOrbit},
    {id:'04',saveId:'03',name:'Rise and Fall',description:'中距離で上昇・水平飛行・下降',difficulty:'上級',quota:5,config:{distance:78,speed:.85},route:risingCrossing},
    {id:'05',saveId:'stop-go',name:'Stop & Go',description:'4地点で静止と移動を繰り返す',difficulty:'中級',quota:5,config:{distance:68,speed:1.35},route:stopAndGo}
  ];
})();
