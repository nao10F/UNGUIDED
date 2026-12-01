(() => {
  'use strict';
  const alternateEntry = id => id % 2 ? -.82 : Math.PI - .82;
  // The range already computes the horizontal track, heading and turnaround.
  function track(height,diagonalHeight=0,depthFraction=0){
    return {
      entry:alternateEntry,
      position(world,config){
        world.target.y+=height;
        if(!diagonalHeight || world.targetId % 2 === 0) return;
        const along=Math.sin(world.targetPhase);
        world.target.y+=diagonalHeight*along;
        world.target.z-=depthFraction*config.distance*along;
        world.yaw+=Math.atan(depthFraction/.80)*Math.cos(world.yaw);
      }
    };
  }
  window.UG.stages = [
    {id:'01',name:'First Contact',description:'近距離の水平横断',difficulty:'初級',quota:3,config:{},route:null},
    {id:'02',name:'Crossing',description:'左右からの高速横断',difficulty:'中級',quota:5,config:{distance:78,speed:1.4},route:track(5)},
    {id:'03',name:'Distant Skies',description:'遠距離の斜め・水平横断',difficulty:'上級',quota:5,config:{distance:106,speed:1.15},route:track(21,5.5,.14)}
  ];
})();
