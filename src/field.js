'use strict';

(() => {
  const {clamp}=League;
  const {colors,surface}=Paint;
  class Field {
    constructor(canvas) {
      this.canvas=canvas;
      this.c=canvas.getContext('2d',{alpha:false});
      this.art=new Paint.Art();
      this.scene=new Scenery(this.art);
      this.motion=new Motion();
      this.poses=[];
      this.rects=[];
      this.labels=true;
      this.openRooms=false;
      this.routes=false;
      this.reset();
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
      this.fit = Math.min((width-2*edge)/1070, height/918) / Port.scale;
      this.fit = Math.max(0.09, this.fit);
      this.background = null;
      this.lastFrame = null;
    }
    reset() {
      this.follow = null;
      this.zoom = 1;
      this.cx = Port.width/2;
      this.cy = Port.height/2;
    }
    screen(x, y) {
      const s = this.zoom * this.fit;
      return { x: (x-this.w/2)/s + this.cx, y: (y-this.h/2)/s + this.cy };
    }
    bound() {
      const half = 1 - 1/this.zoom;
      // 放大后允许镜头移入装饰区，边线队员才不会被两侧名单盖住。
      this.cx = clamp(this.cx,Port.width/2-1630*half,Port.width/2+1630*half);
      this.cy = clamp(this.cy,Port.height/2-970*half,Port.height/2+970*half);
    }
    wheel(x,y,factor) {
      const old = this.screen(x,y);
      this.zoom = clamp(this.zoom*factor,1,4.5);
      this.follow = null;
      const next = this.screen(x,y);
      this.cx += old.x-next.x;
      this.cy += old.y-next.y;
      this.bound();
    }
    get size() {
      return clamp(.64/this.fit,1,1.84)/Math.pow(this.zoom,.22);
    }
    get labelSize() {
      return Math.max(this.size, Math.min(4.1,.895/(this.fit*this.zoom)));
    }
    track(m) {
      this.motion.update(m,this.size);
    }
    pick(x,y) {
      const p=this.screen(x,y), k=this.size;
      const label=this.rects.find(r=>Math.abs(r.x-p.x/this.labelSize)<=r.w/2 && Math.abs(r.y-p.y/this.labelSize)<=11);
      if (label) return label.p.id;
      const list=this.poses.slice().sort((a,b)=>Nav.dist(a,p)-Nav.dist(b,p));
      const near=list.find(a=>a.unit.hp>0 && Nav.dist(a,p)<25*k) || list[0];
      return near && Nav.dist(near,p)<25*k ? near.id : null;
    }
    drawMap(scale,x,y) {
      const {c,canvas}=this;
      c.setTransform(1,0,0,1,0,0);
      this.scene.build(this.w<600 ? 2 : 3);
      if (this.zoom===1) {
        if (!this.background) {
          this.background=surface(canvas.width,canvas.height);
          this.scene.paint(this.background.getContext('2d',{alpha:false}),scale,x,y);
        }
        c.drawImage(this.background,0,0);
      } else {
        this.scene.paint(c,scale,x,y);
      }
      c.setTransform(scale,0,0,scale,x,y);
    }
    drawRoutes(c) {
      c.save();
      c.setLineDash([8,6]);
      for (const p of this.poses) {
        const u=p.unit;
        if (!u.hp || !u.route.length) continue;
        c.strokeStyle=colors[u.team];
        c.lineWidth=2.8;
        c.beginPath();
        c.moveTo(p.x,p.y);
        for (const q of u.route) c.lineTo(q.x,q.y);
        c.stroke();
      }
      c.restore();
    }
    render(m,fraction=1) {
      const {c,w,h,dpr,fit,art}=this;
      if (art.pending || art.failed) {
        const msg=art.failed?'场景素材加载失败，请刷新页面或检查离线文件':'正在绘制晴湾港…';
        if (msg===this.lastFrame) return;
        this.lastFrame=msg;
        c.setTransform(dpr,0,0,dpr,0,0);
        c.fillStyle='#112539';
        c.fillRect(0,0,w,h);
        c.fillStyle='#fff';
        c.font='bold 18px "Microsoft YaHei UI",sans-serif';
        c.textAlign='center';
        c.fillText(msg,w/2,h/2);
        return;
      }
      this.track(m);
      const k=this.size;
      const t=Math.max(0,m.time-(1-fraction)*Arena.DT);
      const frameKey=[m.seed,m.round,t,this.cx,this.cy,this.zoom,this.follow,this.labels,this.routes,this.openRooms].join('/');
      if (frameKey===this.lastFrame) return;
      this.lastFrame=frameKey;
      this.poses=this.motion.sample(fraction);
      const poses=this.poses;
      if (this.follow!==null) {
        this.cx=poses[this.follow].x;
        this.cy=poses[this.follow].y;
        this.bound();
      }
      const scale=fit*this.zoom*dpr;
      this.drawMap(scale,w*dpr/2-this.cx*scale,h*dpr/2-this.cy*scale);
      this.scene.animate(c,m,poses,t,this.openRooms,this.follow);
      if (this.routes) this.drawRoutes(c);
      Effects.draw(c,art,m,poses,k,t);
      for (const alive of [false,true]) {
        for (const p of poses) {
          if (Boolean(p.unit.hp)===alive) Actors.draw(c,art,p,t,k,this.follow===p.id);
        }
      }
      this.rects=Actors.layout(poses,this.labelSize,m.carrier,this.follow,this.labels,k,t);
      Actors.names(c,this.rects,this.labelSize,this.follow);
      Effects.progress(c,m.action,poses,k);
    }
  }
  globalThis.Field=Field;
})();
