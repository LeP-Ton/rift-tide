'use strict';

(() => {
  const colors = ['#34f6e0', '#ff5969'];
  const shadows = ['#064c54', '#832137'];
  const hair = ['#274259', '#c9cbd7', '#62332c', '#fcc87a', '#1a2f54', '#e34132', '#202634', '#f3f4fa', '#342b39', '#171626'];
  const { clamp } = League;
  const tau = 2 * Math.PI;

  function disc(c, x, y, r, fill, stroke, width = 1) {
    c.beginPath();
    c.arc(x, y, r, 0, tau);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(); }
  }
  function line(c, x1, y1, x2, y2, color, width) {
    c.beginPath();
    c.moveTo(x1, y1);
    c.lineTo(x2, y2);
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke();
  }
  function poly(c, points, fill, stroke, width = 1) {
    c.beginPath();
    for (const [x, y] of points) c.lineTo(x, y);
    c.closePath();
    c.fillStyle = fill;
    c.fill();
    if (stroke) { c.lineWidth = width; c.strokeStyle = stroke; c.stroke(); }
  }
  function relay(c, x, y, scale) {
    c.save();
    c.translate(x, y);
    c.scale(scale, scale);
    poly(c, [[0,-9],[8,0],[0,9],[-8,0]], '#ffcb56','#442910',1.8);
    poly(c, [[0,-4],[3,0],[0,4],[-3,0]], '#583510');
    c.restore();
  }

  function zone(c, site) {
    c.save();
    c.translate(site.x, site.y);
    const gold = '#ffce62';
    c.strokeStyle = gold;
    c.lineWidth = 2.4;
    c.fillStyle = '#f8a3151a';
    c.fillRect(-89, -79, 178, 158);
    c.setLineDash([8, 6]);
    c.strokeRect(-89, -79, 178, 158);
    c.setLineDash([]);
    c.lineWidth = 5;
    for (const i of [1,-1]) for (const j of [1,-1]) {
      c.beginPath();
      c.moveTo(i*67,j*79);
      c.lineTo(i*89,j*79);
      c.lineTo(i*89,j*57);
      c.stroke();
    }
    c.shadowColor = '#45210880';
    c.shadowBlur = 4;
    c.fillStyle = '#fff2ba';
    c.font = '900 67px Bahnschrift,Arial';
    c.textAlign = 'center';
    c.strokeStyle = '#834d1a94';
    c.lineWidth = 3;
    c.strokeText(site.name, 0, 21);
    c.fillText(site.name, 0, 21);
    c.restore();
  }

  function drawUnit(c, u, m, k, focused) {
    const team = colors[u.team], dark = shadows[u.team], role = u.role;
    c.save();
    c.translate(u.x, u.y);
    c.scale(k, k);
    if (u.hp <= 0) {
      c.globalAlpha = 0.72;
      disc(c, 0, 0, 11, '#151f27c7', team, 1.5);
      line(c,-4,-4,4,4,team,2.4);
      line(c,-4,4,4,-4,team,2.4);
      c.restore();
      return;
    }
    if (focused || u.id === 0) {
      disc(c, 0, 0, 22 + Math.sin(m.time*4)*1.5, null, focused ? '#fff' : '#e4ffffc7', 1.8);
    }
    if (u.marked > 0) {
      c.setLineDash([5,4]);
      disc(c, 0, 0, 24, null, colors[1-u.team], 2.2);
      c.setLineDash([]);
    }
    if (u.shield > 40) disc(c, 0, 0, 26, team+'40', '#e6feffbd', 1.4);
    c.save();
    c.rotate(u.angle);
    const leg = u.moving ? Math.sin(m.age*18 + u.id)*5 : 0;
    c.shadowColor = '#090e17b8';
    c.shadowOffsetY = 3;
    c.shadowBlur = 3;
    disc(c,0,0,17, dark, '#09101d', 2.4);
    c.shadowBlur = 0;
    c.shadowOffsetY = 0;
    disc(c,0,0,16,null,team,2.8);
    poly(c, [[20,-6],[29,0],[20,6]], team,'#071828',1.4);
    line(c,-3,-6,leg-10,-6,'#101a2a',5);
    line(c,-3,6,-leg-10,6,'#101a2a',5);
    poly(c,[[-10,-9],[-4,-13],[5,-9],[6,9],[-4,13],[-10,9]],team,'#101a2b',1.8);
    for (const s of [-1,1]) {
      line(c,0,10*s,11,6*s,'#121d30',6);
      line(c,0,10*s,9,6*s,team,3);
    }
    c.fillStyle = '#131d2c';
    c.fillRect(7,-3.5,15,7);
    c.fillStyle = '#e5f8ff';
    c.fillRect(11,-1.4,10,2.8);
    if (role === 2 || u.id === 6) disc(c,-9,0,4.6,hair[u.id],'#151c25',1);
    disc(c,-1,0,8,hair[u.id],'#101b27',2);
    poly(c,[[2,-6],[7,-4],[8,4],[2,6],[4,1]],'#101c2a');
    line(c,5,-4,5.6,3.5,role === 2 ? '#ffcc57' : team,2);
    line(c,-4,-4,-6,1,'#ffffff74',2);
    if (m.time - u.hurt < 0.12) disc(c,0,0,14,'#fff9');
    c.restore();
    c.restore();
  }

  function drawLabels(c,m,k,labels,follow) {
    const live = m.units.filter(u=>u.hp>0);
    const used = [];
    for (const u of live) {
      const wide = m.carrier === u.id;
      if (!labels && follow !== u.id) {
        if (wide) relay(c,u.x,u.y-27*k,k);
        continue;
      }
      // 密集交锋时先给所有队员留出位置，再沿上下左右寻找空白区域放姓名。
      const w = wide ? 57 : 42;
      const places = [[0,-34],[0,34],[-44,-24],[44,-24],[-44,24],[44,24],[0,-58],[0,58]];
      const [dx,dy] = places.find(([a,b])=>{
        const x = u.x/k+a, y = u.y/k+b;
        return !live.some(v=>Math.abs(x-v.x/k)<w/2+15 && Math.abs(y-v.y/k)<30) &&
          !used.some(p=>Math.abs(x-p.x)<(w+p.w)/2+2 && Math.abs(y-p.y)<23);
      }) || places[0];
      used.push({x:u.x/k+dx,y:u.y/k+dy,w});
      c.save();
      c.translate(u.x,u.y);
      c.scale(k,k);
      if (dx || Math.abs(dy)>35) line(c,dx*.45,dy*.45,dx,dy,colors[u.team],1.4);
      c.translate(dx,dy);
      c.fillStyle = '#07121bf2';
      c.beginPath();
      c.roundRect(-w/2,-10,w,20,3);
      c.fill();
      c.fillStyle = '#fff';
      c.textAlign = 'center';
      c.font = 'bold 13px "Microsoft YaHei UI",sans-serif';
      c.fillText(u.name, wide ? -7 : 0, 4);
      c.fillStyle = colors[u.team];
      c.fillRect(-w/2+1,8,(w-2)*u.hp/100,2.8);
      if (wide) relay(c,16,-1,0.82);
      c.restore();
    }
  }

  function effect(c, e, m) {
    const age = m.time - e.time;
    const u = m.units[e.unit];
    if (!u || age < 0) return;
    const tint = colors[u.team];
    c.save();
    if (e.type === 'beam' && age < .17) {
      c.globalAlpha = 1-age/.17;
      const x = e.tx+(e.hit ? 0 : Math.sin(e.id)*26), y = e.ty+(e.hit ? 0 : Math.cos(e.id)*26);
      line(c,e.x,e.y,x,y,shadows[u.team],4);
      line(c,e.x,e.y,x,y,tint,2.8);
      line(c,e.x,e.y,x,y,'#fff',1.1);
      if (e.hit) {
        for (let i = 0; i < 6; i++) {
          const angle = i*tau/6+e.id;
          line(c,x,y,x+Math.cos(angle)*22,y+Math.sin(angle)*22,'#fffac0',2.2);
        }
      }
    } else if (e.type === 'ability' && age < .8) {
      const r = u.role === 2 ? 275 : 63;
      c.globalAlpha = 1-age/.8;
      disc(c,e.x,e.y,age*r/.8,tint+'29',tint,4);
      if (u.role === 3) {
        line(c,e.x-10,e.y-21,e.x+10,e.y-21,'#72ff91',6);
        line(c,e.x,e.y-31,e.x,e.y-11,'#72ff91',6);
      }
    }
    c.restore();
  }

  class Field {
    constructor(canvas) {
      this.canvas = canvas;
      this.c = canvas.getContext('2d', { alpha: false });
      this.map = new Image();
      this.map.src = 'assets/port.png';
      this.zoom = 1;
      this.cx = 600;
      this.cy = 400;
      this.follow = null;
      this.labels = true;
      this.routes = false;
      this.resize();
    }
    resize() {
      const { width, height } = this.canvas.getBoundingClientRect();
      this.w = width;
      this.h = height;
      this.dpr = Math.min(2, devicePixelRatio || 1);
      this.canvas.width = Math.round(width*this.dpr);
      this.canvas.height = Math.round(height*this.dpr);
      const edge = width <= 600 ? 0 : document.querySelector('#left').getBoundingClientRect().right;
      this.fit = Math.min((width-2*edge)/1070, height/918);
      this.fit = Math.max(0.18, this.fit);
      this.background = null;
    }
    reset() {
      this.follow = null;
      this.zoom = 1;
      this.cx = 600;
      this.cy = 400;
    }
    screen(x, y) {
      const s = this.zoom * this.fit;
      return { x: (x-this.w/2)/s + this.cx, y: (y-this.h/2)/s + this.cy };
    }
    bound() {
      const half = 1 - 1/this.zoom;
      // 放大后允许镜头移入装饰区，边线队员才不会被两侧名单盖住。
      this.cx = clamp(this.cx,600-815*half,600+815*half);
      this.cy = clamp(this.cy,400-485*half,400+485*half);
    }
    wheel(x,y,factor) {
      const old = this.screen(x,y);
      this.zoom = clamp(this.zoom*factor,1,3);
      this.follow = null;
      const next = this.screen(x,y);
      this.cx += old.x-next.x;
      this.cy += old.y-next.y;
      this.bound();
    }
    // 固定视角时缓存地面层，避免每帧缩放整幅地图。
    paintMap(c) {
      c.drawImage(this.map,-Port.marginX,-Port.marginY,1760,1060);
      c.fillStyle = 'rgba(7,22,37,.17)';
      c.fillRect(-280,-130,1760,1060);
      c.save();
      c.beginPath();
      c.rect(0,0,1200,800);
      for (const [x,y,w,h] of Port.walls) c.rect(x,y,w,h);
      c.clip('evenodd');
      for (const p of Port.sites) zone(c,p);
      c.restore();
    }
    render(m) {
      const { c, w, h, dpr, fit, map } = this;
      if (!map.naturalWidth) return;
      const frameKey = [m.seed,m.time,this.cx,this.cy,this.zoom,this.follow,this.labels,this.routes].join('/');
      if (this.background && frameKey === this.lastFrame) return;
      this.lastFrame = frameKey;
      if (this.follow !== null) {
        this.cx = m.units[this.follow].x;
        this.cy = m.units[this.follow].y;
        this.bound();
      }
      const s = fit*this.zoom;
      const unitSize = clamp(1/fit,0.88,1.46) / Math.pow(this.zoom,0.43);
      const position = ctx => ctx.setTransform(dpr*s,0,0,dpr*s,dpr*(w/2-this.cx*s),dpr*(h/2-this.cy*s));
      c.setTransform(1,0,0,1,0,0);
      if (!this.background) {
        const bg = document.createElement('canvas');
        bg.width = this.canvas.width;
        bg.height = this.canvas.height;
        const layer = bg.getContext('2d');
        layer.fillStyle = '#0c202a';
        layer.fillRect(0,0,bg.width,bg.height);
        if (fit*1760 < w || fit*1060 < h) {
          layer.globalAlpha = 0.46;
          layer.filter = 'blur(28px)';
          layer.drawImage(map,-60,-60,bg.width+120,bg.height+120);
          layer.globalAlpha = 1;
          layer.filter = 'none';
        }
        layer.setTransform(dpr*fit,0,0,dpr*fit,dpr*(w/2-600*fit),dpr*(h/2-400*fit));
        this.paintMap(layer);
        this.background = bg;
      }
      c.drawImage(this.background,0,0);
      position(c);
      if (this.zoom !== 1) this.paintMap(c);
      if (this.routes) {
        c.save();
        c.setLineDash([8,6]);
        for (const u of m.units) {
          if (!u.hp || !u.route.length) continue;
          c.strokeStyle = colors[u.team];
          c.lineWidth = 2.8;
          c.beginPath();
          c.moveTo(u.x,u.y);
          u.route.forEach(p => c.lineTo(p.x,p.y));
          c.stroke();
        }
        c.restore();
      }
      for (const f of m.fields) {
        const grad = c.createRadialGradient(f.x,f.y,10,f.x,f.y,f.radius);
        grad.addColorStop(0,'#c6e3f9f7');
        grad.addColorStop(0.65,'#617695ed');
        grad.addColorStop(1,'#42577899');
        disc(c,f.x,f.y,f.radius,grad,colors[f.team],2);
        for (let i = 0; i < 7; i++) {
          disc(c,f.x+Math.cos(i*2+m.time)*36,f.y+Math.sin(i*2+m.time)*36,30,'#e7eff923');
        }
      }
      if (m.link || m.dropped) {
        const p = m.link || m.dropped;
        disc(c,p.x,p.y,22+Math.sin(m.time*6)*4,'#ffe47563','#ffdc55',2);
        relay(c,p.x,p.y,1.6);
      }
      for (let i = m.events.length-1; i >= 0 && m.time-m.events[i].time < 1; i--) {
        const e = m.events[i];
        if (e.type === 'signal') {
          c.save();
          c.globalAlpha = 1-(m.time-e.time);
          disc(c,m.site.x,m.site.y,40+(m.time-e.time)*114,'#fbce6c32','#ffe481',3);
          c.restore();
        } else effect(c,e,m);
      }
      for (const alive of [false,true]) {
        for (const u of m.units) {
          if (Boolean(u.hp) === alive) drawUnit(c,u,m,unitSize,this.follow === u.id);
        }
      }
      drawLabels(c,m,unitSize,this.labels,this.follow);
      if (m.action) {
        const u = m.units[m.action.id];
        c.beginPath();
        c.arc(u.x,u.y,26*unitSize,-Math.PI/2,tau*m.action.spent/m.action.duration-Math.PI/2);
        c.strokeStyle = '#ffdb63';
        c.lineWidth = unitSize*5;
        c.stroke();
      }
    }
  }
  globalThis.Field = Field;
})();
