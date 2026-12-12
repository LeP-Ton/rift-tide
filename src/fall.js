'use strict';

(() => {
  const {sin,cos,PI}=Math;
  const {line,ink}=Paint;
  // 胸背长度以头顶到髋中心计。两腿的外展角、膝弯和落地顺序分开设置。
  // 同一角色全程共用骨长，脚踝滞后于膝盖，避免落地时双脚再向后窜一截。
  const shapes=[
    [49, .97,[-8,-7],[42,-14]],
    [52,1.10,[-30,  7],[ 3, 10]],
    [49, .96,[-37, 12],[ 4, 12]],
    [51,1.04,[-14,-11],[27, -5]],
    [51, .95,[-10, -4],[36,-13]],
    [48, .98,[-45, 12],[ 5, 16]],
    [53,1.12,[-6,-12],[32,-12]],
    [48, .96,[-9,-9],[39,-13]],
    [51,1.07,[-28,  9],[ 9,  7]],
    [51,1.00,[-9,-9],[39,-14]]
  ];
  function smooth(t,a,b) {
    const f=League.clamp((t-a)/(b-a),0,1);
    return f*f*(3-2*f);
  }
  function pose(id,age) {
    const [size,build,left,right]=shapes[id];
    const bend=smooth(age,0,.18);
    const drop=smooth(age,.105,.49);
    const rise=sin(drop*PI/2);
    const hip=4+3*bend-6*rise;
    const shoulder=hip-4-(size*.7-4)*rise;
    const rad=PI/180;
    function leg(side,angles) {
      const [thigh,shin]=angles;
      const fold=Math.abs(thigh)>25;
      const t=age-(fold ? .034 : 0);
      const open=smooth(t,.145,.485), relax=smooth(t,.22,.60);
      const spread=side*.17*bend*(1-open)+thigh*.79*rad*open;
      const turn=side*.12*(1-relax)+shin*rad*relax;
      // 用肢段相对地面的角度求正投影。屈膝时大腿略向前，小腿后收。
      const upper=.465*size*cos(1.4+.13*bend-(1.53-(fold ? .39 : .09))*open);
      const lower=.393*size*cos(1.26-.28*bend-(.98-(fold ? .31 : .08))*relax);
      const x=side*6.32*build;
      const kneeX=x+upper*sin(spread), kneeY=hip+upper*cos(spread);
      const ankleX=kneeX+lower*sin(turn), ankleY=kneeY+lower*cos(turn);
      const foot=turn+side*(.06+.11*smooth(t,.33,.64));
      const sole=6+size*.121*smooth(t,.23,.63);
      const toeX=ankleX+sole*sin(foot), toeY=ankleY+sole*cos(foot);
      return {side,x,hip,kneeX,kneeY,ankleX,ankleY,toeX,toeY,spread,turn,foot,upper,lower,sole};
    }
    return {size,hip,shoulder,rise,bend,blend:smooth(age,.257,.32),
      legs:[leg(-1,left),leg(1,right)]};
  }

  function lowerBody(c,art,rig,u) {
    const {hip,rise,legs}=rig;
    c.save();
    c.globalAlpha*=.27;
    c.fillStyle=ink;
    c.beginPath();
    c.ellipse(2,hip-17*rise+3,19,16+rise*11,0,0,PI*2);
    c.fill();
    for (const l of legs) {
      line(c,l.x+2,hip+3,l.kneeX+2,l.kneeY+3,ink,14);
      line(c,l.kneeX+2,l.kneeY+3,l.toeX+1,l.toeY,ink,7);
    }
    c.restore();
    for (const l of legs) {
      line(c,l.x,hip,l.kneeX,l.kneeY,'#292939',8);
      line(c,l.kneeX,l.kneeY,l.ankleX,l.ankleY,'#232434',6);
      art.drawLeg(c,u.id,l);
    }
  }
  // 与最终姿势共用关节位置，选落地方向时同时考虑两条腿占据的空间。
  const footprint=shapes.map((_,id)=>{
    const p=pose(id,1);
    const points=[[0,p.hip-p.size],[0,p.shoulder],[-14,p.shoulder],[14,p.shoulder]];
    for (const l of p.legs) points.push([l.kneeX,l.kneeY],[l.ankleX,l.ankleY],[l.toeX,l.toeY]);
    return points;
  });
  globalThis.Fall={pose,lowerBody,footprint};
})();
