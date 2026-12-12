// The models and their hit regions share one animated set of local ellipsoids.
// put(zone, colour, centre XYZ, radii XYZ, optional rotation Z, X, Y)
window.Wildmark = {};
(() => {
  'use strict';
  const W = window.Wildmark;
  const {sin, cos, PI} = Math;

  function mallard(t, draw) {
    const put=(zone,c,x,y,z,w,h,d,...angles)=>draw(zone,c,x*.69,y*.69,z*.69,w*.69,h*.69,d*.69,...angles);
    const beat = t * 14;
    put('body', 0xb4a695, -.15, 0, 0, .96, .37, .35);
    put('body', 0xe6d9bb, -.15, -.13, 0, .81, .26, .32);
    put('body', 0x863f23, .49, .04, 0, .49, .39, .36, .16);
    put('head', 0x1a4540, .87, .21, 0, .48, .218, .203, .32);
    put('head', 0xfff8d9, .81, .199, 0, .12, .247, .235, .32);
    put('head', 0x006149, 1.18, .35, 0, .36, .305, .299, .06);
    put('head', 0xf8a91b, 1.59, .27, 0, .33, .082, .156, -.09);
    put('head', 0x372d21, 1.89, .24, 0, .055, .055, .08);
    put('body', 0x222328, -.94, .02, 0, .41, .255, .30);
    put('body', 0xe4ddc7, -1.23, .09, 0, .46, .107, .277, -.15);
    for (const s of [-1, 1]) {
      put('head', 0x101517, 1.30, .416, s*.274, .052, .054, .033);
      put('head', 0xffedb6, 1.312, .430, s*.304, .014, .014, .009);
      put('leg', 0xe47021, -1.01, -.225, s*.17, .34, .05, .101, -.12);
      const a = .26 + .95 * sin(beat);
      const b = a - .29 + .44 * cos(beat);
      const y = .11 + .99*sin(a), z = .18 + .99*cos(a);
      const wing = (color, x, r, width, thick, len, raised=0) =>
        put('wing', color, x, .11+r*sin(a)+raised*cos(a), s*(.18+r*cos(a)-raised*sin(a)),
          width, thick, len, 0, -s*a);
      wing(0x847466, -.07, .56, .57, .149, .76);
      wing(0xf8efdc, -.44, .68, .257, .113, .638);
      wing(0x284683, -.45, .68, .185, .136, .583);
      for (let j=0; j<7; j++) {
        const r = .61-.044*j, x = .16-j*.144;
        put('wing', [0x383237,0x574d47,0x64584b][j%3], x-.17, y+r*sin(b), s*(z+r*cos(b)),
          .13, .072, r+.15, 0, -s*b, -s*.25);
      }
    }
  }

  function boar(t, draw, {stand=0,scan=0}={}) {
    const put=(zone,c,x,y,z,w,h,d,roll=0,pitch=0,yaw=0)=>{
      if(zone==='head' && stand) {
        const dx=x-.77;
        x=.77+dx*cos(scan)+z*sin(scan);
        y+=.19*stand*dx;
        z=z*cos(scan)-dx*sin(scan);
        yaw+=scan;
        roll+=.19*stand;
      }
      draw(zone,c,x*1.19,y*1.19,z*1.19,w*1.19,h*1.19,d*1.19,roll,pitch,yaw);
    };
    const stride = t*14;
    put('body', 0x543529, -.24, .03, 0, 1.48, .788, .64, .075);
    put('body', 0x714632, -.98, -.025, 0, .74, .685, .604);
    put('body', 0x422c26, .56, .115, 0, .99, .922, .73, -.16);
    put('body', 0x322525, .04, .66, 0, 1.18, .37, .533, .12);
    for (let i=0; i<10; i++) {
      const x = -.99+i*.19;
      put('body', i%2?0x50352a:0x392829, x, .78+.21*cos(x*2-1), 0, .27, .097, .21, -.59);
    }
    put('head', 0x684332, 1.29, .075, 0, .826, .627, .56, -.46);
    put('head', 0x8c5b40, 1.805, -.212, 0, .594, .36, .39, -.346);
    put('head', 0x352425, 2.27, -.339, 0, .159, .276, .322, -.27);
    put('head', 0x402721, 1.767, -.487, 0, .473, .168, .327, -.075);
    for (const s of [-1,1]) {
      put('head', 0x1b1516, 2.394, -.316, s*.123, .052, .068, .066);
      put('head', 0x312021, 1.02, .669, s*.399, .15, .382, .19, .42, s*.42);
      put('head', 0xb67c57, 1.117, .683, s*.475, .085, .253, .122, .42, s*.42);
      put('head', 0x231817, 1.566, .105, s*.514, .103, .081, .048);
      put('head', 0xf1b05b, 1.595, .119, s*.554, .032, .032, .021);
      put('head', 0x493025, 1.495, .253, s*.494, .299, .102, .105, -.29);
      put('head', 0xffe7ad, 1.983, -.378, s*.358, .093, .207, .078, -.61);
      put('head', 0xffedc2, 2.085, -.188, s*.38, .056, .139, .051, -.17);
      for (const end of [-1,1]) {
        const phase = stride + s*1.04 + (end<0 ? PI : 0);
        const a = .65*sin(phase)*(1-stand), b = .83*sin(phase-.69)*(1-stand) - end*.19;
        const hip = end*.891, knee = hip+.594*sin(a), y = -.27-.594*cos(a);
        put('leg', 0x493128, hip+.274*sin(a), -.27-.274*cos(a), s*.407, .298,.481,.227, a);
        put('leg', 0x342827, knee+.325*sin(b), y-.325*cos(b), s*.418, .151,.416,.145,b);
        put('leg', 0x1c191a, knee+.641*sin(b)+.035, y-.641*cos(b), s*.42, .177,.129,.145,b*.5);
      }
    }
    const flick = .28*sin(t*9);
    put('tail', 0x392724, -1.87, .289, 0, .381, .066, .072, -.236+flick);
    put('tail', 0x261c1d, -2.194, .32-flick*.31, 0, .123, .083, .085);
  }

  // Motion samples are deterministic, including the pose shown during a stop.
  function crossing(a, u) {
    const x = (2*u-1)*a.span + a.bend * sin(2*PI*u) * sin(a.phase+u*PI*3);
    const z = -a.depth + a.bend * 1.53 * sin(u*PI*2+a.phase);
    return {x:a.sign*x,z};
  }
  function flyAcross(a,t) {
    const {x,z}=crossing(a,t/a.life);
    const y=19.65+a.altitude+a.bend*.52*sin(t*1.24+a.phase)+.11*sin(t*5);
    return {p:UG.vec(x,y,z),phase:t+a.phase,state:'flying'};
  }

  function runAcross(a,t) {
    const {pause,alarm}=a.spec.behavior;
    let x,z,phase,state,heading,stand=0,scan=0;
    if(a.flee) {
      const f=a.flee, elapsed=t-f.at, u=Math.min(1,elapsed/(a.life-f.at));
      const ease=u*(.58+.42*u);
      x=f.x+(a.sign*a.span-f.x)*ease;
      z=f.z+f.turn*(1-Math.exp(-2.2*elapsed))+2.1*sin(PI*u);
      state=elapsed<alarm?'hurt':'flee';
      stand=f.stand*Math.max(0,1-elapsed/.18);
      phase=f.phase+elapsed*1.6;
    } else {
      const runTime=a.life-pause;
      const since=t-runTime*(.6+.09*sin(a.phase));
      // Ease into and out of the stationary segment without changing the exit time.
      const ramp=.24;
      let moving=t-Math.max(0,Math.min(pause,since));
      if(since<0 && since>-ramp) moving-=.5*ramp*(1+since/ramp)**2;
      else if(since>=0 && since<pause) moving-=.5*ramp;
      else if(since>=pause && since<pause+ramp) moving-=.5*ramp*(1-(since-pause)/ramp)**2;
      const u=moving/runTime;
      ({x,z}=crossing(a,u));
      phase=moving+a.phase;
      state='running';
      if(since>=0 && since<pause) {
        state='alert';
        stand=Math.min(1,since/.14,(pause-since)/.14);
        scan=.52*stand*sin(2*PI*since/pause);
        const ahead=crossing(a,u+.001);
        heading=Math.atan2(z-ahead.z,ahead.x-x);
      }
    }
    const y=UG.floorHeight(x,z)+1.74+.11*sin(28*phase)*(1-stand);
    return {p:UG.vec(x,y,z),phase,state,heading,stand,scan};
  }

  function fleeToEdge(a,t) {
    const {p,phase,stand}=a.pose;
    const {escapeRatio,turn}=a.spec.behavior;
    a.flee={at:t,x:p.x,z:p.z,phase,stand,turn:p.z < -a.depth ? turn : -turn};
    a.life=t+Math.max(UG.dt,(a.life-t)*escapeRatio);
  }

  W.species = {
    duck: {
      name:'カモ', hp:2, points:100, bonus:25, penalty:50, parts:mallard, radius:2.15, rest:.23,
      behavior:{sample:flyAcross}, multipliers:{},
      note:'近くを素早く飛行。負傷逃走で −50 pt'
    },
    boar: {
      name:'イノシシ', hp:100, points:150, bonus:50, penalty:100, parts:boar, radius:3.32, rest:.82,
      behavior:{sample:runAcross,onWound:fleeToEdge,pause:1.25,alarm:.55,escapeRatio:.56,turn:5.2},
      multipliers:{leg:.5,tail:.5},
      note:'脚・尾はダメージ半減。負傷して逃げ切ると −100 pt'
    }
  };
  W.zones = {head:'頭',body:'胴体',wing:'翼',leg:'脚',tail:'尾'};
  W.weapons = {
    timber: {name:'ボルトアクションライフル', model:'timber', speed:108, fall:3.6, cycle:1.42,
      power:100, radius:.055, zoom:2.35, lifetime:2.55},
    reed: {name:'ショットガン（バードショット）', model:'reed', speed:78, fall:3.6, cycle:1.18,
      power:2, falloff:[[30,2],[40,1.8],[50,1.5],[60,1],[80,.5]],
      radius:.06, zoom:1.35, lifetime:1.25, pellets:19, spread:.047}
  };
  W.slots=['timber','reed'];
  W.upgrades=[
    {id:'scope',name:'高倍率スコープ',cost:350,slot:'timber',changes:{zoom:3.5},note:'ライフルのズームを 2.35 倍から 3.5 倍に変更'},
    {id:'wide',name:'ワイドバードショット',cost:900,slot:'reed',
      changes:{spread:.068,pellets:27,falloff:[[30,2],[40,1.5],[50,1],[60,.6],[80,.2]]},
      note:'広い円に 27 粒。通常の 19 粒よりも遠くでダメージが下がります'}
  ];
  W.stages = [
    {id:'lake', name:'朝霧の湖畔', seconds:75, quota:3, score:350, light:0,
      tracks:[
        {type:'duck', depth:25, life:7.5, bend:1.2, entry:.33, sign:1},
        {type:'boar', depth:70, span:62, life:22, bend:2.8, entry:.46, sign:-1}
      ]},
    {id:'pass', name:'風渡る峠', seconds:70, quota:5, score:600, light:1,
      tracks:[
        {type:'boar', depth:75, span:65, life:20, bend:4, entry:.32, sign:1},
        {type:'duck', depth:29, life:7, bend:1.85, entry:.43, sign:-1},
        {type:'duck', depth:23, life:6, bend:1.3, entry:.18, altitude:.55, sign:1}
      ]},
    {id:'cape', name:'夕映えの岬', seconds:65, quota:7, score:900, light:2,
      tracks:[
        {type:'duck', depth:28, life:6, bend:2.35, entry:.35, sign:1},
        {type:'boar', depth:79, span:68, life:18, bend:3.5, entry:.41, sign:-1},
        {type:'boar', depth:71, span:62, life:17, bend:3, entry:.19, sign:1}
      ]}
  ];
})();
