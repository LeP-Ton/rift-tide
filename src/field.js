'use strict';

(() => {
  const {clamp}=League;
  const {colors,surface}=Paint;
  const entrances=Port.rooms.flatMap(room=>[...room.entries,...room.passages])
    .map(({box:[x,y,w,h]})=>Port.point(x+w/2,y+h/2));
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
    static framing(width,height,edge) {
      // 名单收窄释放的宽度只给地图。人物仍按上一版名单的占宽计算。
      let referenceEdge=edge;
      if (width>870 && height>545) {
        const px=n=>Math.floor(n*64)/64;
        referenceEdge=width<=1150 || height<=700 ? 12+px(clamp(.15*width,132,179))
          : px(clamp(.019*width,12,40))+px(clamp(.144*width,160,246));
      }
      // 缩放场景时保持两侧可通行的海滨小径可见，纵向为比分和播放栏留出余量。
      const fitTo=(w,h,inset)=>Math.max(.09,Math.min((width-2*inset)/w,height/h)/Port.scale);
      return {
        fit:fitTo(Port.width/Port.scale+14,Port.height/Port.scale*1.25,edge),
        // 人物沿用扩建前的全景基准，包括窄屏和超宽屏的缩放上下限。
        actorFit:fitTo(1070,918,referenceEdge)
      };
    }
    resize() {
      const { width, height } = this.canvas.getBoundingClientRect();
      this.w = width;
      this.h = height;
      this.dpr = Math.min(2, devicePixelRatio || 1);
      this.canvas.width = Math.round(width*this.dpr);
      this.canvas.height = Math.round(height*this.dpr);
      const edge = width <= 600 ? 0 : document.querySelector('#left').getBoundingClientRect().right;
      Object.assign(this,Field.framing(width,height,edge));
      this.panels=null;
      this.background = null;
      this.lastFrame = null;
    }
    reset() {
      this.follow = null;
      this.playerZoom = 1;
      this.visionKey = null;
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
      const dx=(Port.width/2+430)*half;
      this.cx = clamp(this.cx,Port.width/2-dx,Port.width/2+dx);
      this.cy = clamp(this.cy,Port.height/2-(Port.height/2+170)*half,Port.height/2+(Port.height/2+170)*half);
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
      if (this.playing) return 1.28;
      const base=clamp(.64,this.actorFit,this.actorFit*1.84)/this.fit/Math.pow(this.zoom,.22);
      // 新全景纵深更大，限制桌面全景的肩宽，保持狭窄通道中的两名队员可分辨。
      return this.w>870 ? Math.min(base,1.82*this.zoom) : base;
    }
    get labelSize() {
      return Math.max(this.size, Math.min(4.1*this.actorFit,.895/this.zoom)/this.fit);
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
        if (p.hidden) continue;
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
    sight(m) {
      const eye=m.units[this.follow];
      const key=[m.seed,m.round,m.time,this.follow,eye?.x,eye?.y,eye?.angle,m.player?.aim].join('/');
      if (this.visionKey!==key) {
        this.visionKey=key;
        this.cone=Vision.polygon(m,eye);
      }
      return this.cone;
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
      // 玩家镜头在屏幕正中，准星和世界坐标共用同一缩放比例。
      this.playing=m.human;
      if (m.human) {
        this.zoom=League.clamp(Math.min(w/1250,h/924),.46,1.35)*this.playerZoom*(m.player.aim?1.17:1)/fit;
      }
      this.track(m);
      const k=this.size;
      const t=Math.max(0,m.time-(1-fraction)*Arena.DT);
      const frameKey=[m.seed,m.round,t,this.cx,this.cy,this.zoom,this.follow,this.labels,this.routes,this.openRooms].join('/');
      if (frameKey===this.lastFrame) return;
      this.lastFrame=frameKey;
      this.poses=this.motion.sample(fraction);
      const poses=this.poses, eye=m.units[this.follow];
      if (m.human) {
        for (const p of poses) {
          p.hidden=!Player.known(m,p.unit,false,eye);
          p.weapon=p.unit.manual ? m.player.slot : 0;
        }
      } else for (const p of poses) p.hidden=false;
      const visible=poses.filter(p=>!p.hidden);
      if (this.follow!==null) {
        this.cx=poses[this.follow].x;
        this.cy=poses[this.follow].y;
        if (!m.human) this.bound();
      }
      const scale=fit*this.zoom*dpr;
      this.drawMap(scale,w*dpr/2-this.cx*scale,h*dpr/2-this.cy*scale);
      const cone=m.human ? this.sight(m) : null;
      this.scene.animate(c,m,visible,t,this.openRooms,this.follow,cone);
      if (m.human) {
        Vision.shade(c,cone,eye);
        Controls.route(c,m,this.routes);
      }
      else if (this.routes) this.drawRoutes(c);
      Effects.draw(c,art,m,poses,k,t,eye);
      for (const alive of [false,true]) {
        for (const p of visible) {
          if (Boolean(p.unit.hp)===alive) Actors.draw(c,art,p,t,k,this.follow===p.id);
        }
      }
      // 首帧时计分板已填充。仅在尺寸和回合阶段变化时重新读取遮挡范围。
      if (!this.panels || this.panelPhase!==m.phase) {
        this.panelPhase=m.phase;
        this.panels=Array.from(document.querySelectorAll('.scoreboard,.control,#phase,.roster'),el=>el.getBoundingClientRect());
      }
      const label=this.labelSize;
      const obstruction=(x,y,width)=>{
        const s=fit*this.zoom, px=w/2+(x*label-this.cx)*s, py=h/2+(y*label-this.cy)*s;
        const dx=width/2*label*s+2, dy=11*label*s+2;
        if (this.panels.some(r=>px+dx>r.left && px-dx<r.right && py+dy>r.top && py-dy<r.bottom)) return 460;
        // 优先露出门口，窄屏拥挤时仍把姓名留在对应人物附近。
        const left=x*label, top=y*label;
        const nearDoor=entrances.some(p=>Math.abs(left-p.x)<width*label/2+12 && Math.abs(top-p.y)<11*label+12);
        return nearDoor ? 36 : 0;
      };
      this.rects=Actors.layout(visible,label,m.carrier,this.follow,this.labels,k,t,obstruction);
      Actors.names(c,this.rects,this.labelSize,this.follow);
      if (m.human) Vision.sound(c,m,eye);
      if (!poses[m.action?.id]?.hidden) Effects.progress(c,m.action,poses,k);
    }
  }
  globalThis.Field=Field;
})();
