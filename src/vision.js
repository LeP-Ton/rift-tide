'use strict';

// 视野边界只用于表现，发现与射击仍由固定模拟步的 Tactics.canSee 判定。
(() => {
  const {width,height}=Port;
  const edges=[];
  function boundary(points) {
    points.forEach(({x,y},i)=>{
      const b=points[(i+1)%points.length];
      edges.push({x,y,dx:b.x-x,dy:b.y-y,left:Math.min(x,b.x),right:Math.max(x,b.x),
        top:Math.min(y,b.y),bottom:Math.max(y,b.y)});
    });
  }
  boundary(Port.shore.map(([x,y])=>Port.point(x,y)));
  for (const [x,y,w,h] of Port.structures) {
    boundary([{x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h}]);
  }

  function polygon(g,u) {
    if (!u?.hp) return [];
    const r=u.blind>g.time?115:Infinity,half=Tactics.halfAngle(g,u);
    const angles=[],lines=[],circles=[];
    for (let i=0;i<=96;i++) angles.push(half*(i/48-1));
    // 在墙角的内外各补一条射线，窄门和直角掩体不随角色转向忽明忽暗。
    function corner(angle) {
      const a=angle-u.angle;
      const rel=Math.atan2(Math.sin(a),Math.cos(a));
      if (Math.abs(rel)<half-.0001) angles.push(rel-.0001,rel+.0001);
    }
    const lx=Math.cos(u.angle-half),ly=Math.sin(u.angle-half);
    const rx=Math.cos(u.angle+half),ry=Math.sin(u.angle+half);
    function edge(x,y,dx,dy) {
      // 仅剔除两个端点都在同一边界外的线段，保留横跨整个扇区的长墙。
      if (lx*y<ly*x && lx*(y+dy)<ly*(x+dx)) return;
      if (rx*y>ry*x && rx*(y+dy)>ry*(x+dx)) return;
      lines.push({x,y,dx,dy,cross:x*dy-y*dx});
      corner(Math.atan2(y,x));
      corner(Math.atan2(y+dy,x+dx));
    }
    for (const e of edges) {
      if (e.left>u.x+r || e.right<u.x-r || e.top>u.y+r || e.bottom<u.y-r) continue;
      edge(e.x-u.x,e.y-u.y,e.dx,e.dy);
    }
    function circle(p,min) {
      const x=p.x-u.x,y=p.y-u.y;
      const d=Math.hypot(x,y);
      if (d>p.radius) {
        const a=Math.atan2(y,x),tangent=Math.asin(p.radius/d);
        corner(a-tangent);
        corner(a+tangent);
      }
      circles.push({x,y,min,sq:x*x+y*y-p.radius*p.radius});
    }
    for (const p of Port.circles) circle(p,0);
    for (const f of g.fields) circle(f,u.role===4?115:45);
    for (const d of g.devices) {
      if (d.hp<=0 || d.until<=g.time) continue;
      if (d.kind==='cover') circle(d,0);
      if (d.kind==='curtain' && d.on) {
        const x=d.ny*d.radius,y=-d.nx*d.radius;
        edge(d.x-u.x-x,d.y-u.y-y,x*2,y*2);
      }
    }
    angles.sort((a,b)=>a-b);
    const points=[{x:u.x,y:u.y}];
    let prev;
    for (const angle of angles) {
      if (angle===prev) continue;
      prev=angle;
      const x=Math.cos(u.angle+angle),y=Math.sin(u.angle+angle);
      let length=r;
      for (const e of lines) {
        const det=x*e.dy-y*e.dx;
        if (Math.abs(det)<1e-9) continue;
        const d=e.cross/det;
        if (d<0 || d>=length) continue;
        const t=(e.x*y-e.y*x)/det;
        if (t>=0 && t<=1) length=d;
      }
      for (const f of circles) {
        const dot=f.x*x+f.y*y,disc=dot*dot-f.sq;
        if (disc<=0 || dot<0 && f.sq>=0) continue;
        length=Math.min(length,Math.max(f.min,dot-Math.sqrt(disc)));
      }
      points.push({x:u.x+x*length,y:u.y+y*length});
    }
    return points;
  }
  function trace(c,points) {
    c.beginPath();
    for (const p of points) c.lineTo(p.x,p.y);
    c.closePath();
  }
  function shade(c,points,u) {
    if (!points.length) return;
    c.save();
    trace(c,points);
    c.rect(-5000,-5000,width+10000,height+10000);
    c.fillStyle='rgba(4,14,31,.48)';
    c.fill('evenodd');
    trace(c,points);
    c.strokeStyle='#a9f6e455';
    c.lineWidth=1.5;
    c.stroke();
    for (const p of [points[1],points.at(-1)]) Paint.line(c,u.x,u.y,p.x,p.y,'#b9ffef88',2);
    c.restore();
  }
  // 声源提示只画扇区，不跟踪敌人，也不把声音转成红点。
  function sound(c,g,u) {
    const h=u?.heard;
    if (!u?.hp || !h || h.until<=g.time) return;
    c.save();
    c.globalAlpha=Math.min(1,(h.until-g.time)*4);
    c.beginPath();
    c.arc(u.x,u.y,64,h.angle-Math.PI/12,h.angle+Math.PI/12);
    c.lineWidth=7;
    c.strokeStyle='#111e30be';
    c.stroke();
    c.lineWidth=3;
    c.strokeStyle=h.shot?'#ff9b66':'#ffe59d';
    c.stroke();
    c.restore();
  }
  globalThis.Vision={polygon,shade,sound,trace};
})();
