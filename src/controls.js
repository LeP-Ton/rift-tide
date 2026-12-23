'use strict';

(() => {
  const keys=['KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight','KeyR','KeyG','KeyF',
    'Digit1','Digit2','Digit3','Digit4','KeyQ','KeyE','KeyX'];
  const slots={Digit1:0,Digit2:1,Digit3:2};
  const skills={KeyE:0,KeyQ:1,KeyX:2};
  const el=id=>document.getElementById(id);

  function goal(g) {
    if (g.link) return g.link;
    if (g.attack===0) return g.dropped || g.site;
    return g.age>=g.alarmAt ? g.site : null;
  }
  class Controls {
    constructor(field,game,start,blocked) {
      this.game=game;
      this.field=field;
      this.canvas=field.canvas;
      this.clear();
      const available=()=>game()?.human && game().units[0].hp && !blocked();
      const press=code=>{
        if (!available()) return;
        start();
        this.down.add(code);
        if (code in slots) this.once.slot=slots[code];
        if (code in skills) this.once.skill=skills[code];
        if (code==='KeyG') this.once.drop=true;
        if (code==='KeyR') this.once.reload=true;
        if (code==='KeyF') this.once.pick=true;
      };
      document.addEventListener('keydown',e=>{
        if (!available() || !keys.includes(e.code) || e.altKey || e.metaKey || e.ctrlKey) return;
        e.preventDefault();
        if (!e.repeat) press(e.code);
      });
      document.addEventListener('keyup',e=>this.down.delete(e.code));
      const point=e=>{
        const x=e.clientX-field.w/2, y=e.clientY-field.h/2;
        if (Math.hypot(x,y)>2) this.angle=Math.atan2(y,x);
        const cursor=el('reticle');
        cursor.style.left=e.clientX+'px';
        cursor.style.top=e.clientY+'px';
        cursor.hidden=false;
      };
      const canvas=this.canvas;
      canvas.addEventListener('contextmenu',e=>{if (game().human) e.preventDefault();});
      canvas.addEventListener('pointermove',e=>{
        if (!available()) return;
        if (e.pointerType==='touch') {
          const stick=this.sticks.get(e.pointerId);
          if (!stick) return;
          const x=e.clientX-stick.x,y=e.clientY-stick.y;
          if (stick.move) { this.dx=x/34; this.dy=y/34; }
          else if (Math.hypot(x,y)>6) {
            this.angle=Math.atan2(y,x);
            this.fire=true;
          }
        } else point(e);
      });
      canvas.addEventListener('pointerdown',e=>{
        if (!game().human || blocked()) return;
        if (!game().units[0].hp) return this.nextAlly(e.button===2?-1:1);
        start();
        canvas.setPointerCapture(e.pointerId);
        if (e.pointerType==='touch') {
          e.preventDefault();
          this.sticks.set(e.pointerId,{x:e.clientX,y:e.clientY,move:e.clientX<field.w/2});
          return;
        }
        point(e);
      });
      // 同时按住左右键时只有第一次按下触发 pointerdown，逐键处理鼠标事件。
      canvas.addEventListener('mousedown',e=>{
        if (!available()) return;
        if (e.button===0) { this.fire=true; this.once.tap=true; }
        if (e.button===2) this.aim=true;
      });
      window.addEventListener('mouseup',e=>{
        if (e.button===0) this.fire=false;
        if (e.button===2) this.aim=false;
      });
      const release=e=>{
        const stick=this.sticks.get(e.pointerId);
        if (stick?.move) this.dx=this.dy=0;
        else if (stick) this.fire=false;
        this.sticks.delete(e.pointerId);
      };
      canvas.addEventListener('pointerup',release);
      canvas.addEventListener('pointercancel',()=>this.clear());
      canvas.addEventListener('pointerleave',()=>{el('reticle').hidden=true;});
      for (const b of document.querySelectorAll('[data-key]')) {
        b.addEventListener('pointerdown',e=>{
          e.preventDefault();
          b.setPointerCapture(e.pointerId);
          press(b.dataset.key);
        });
        b.addEventListener('lostpointercapture',()=>this.down.delete(b.dataset.key));
      }
    }
    clear() {
      this.down=new Set();
      this.once={};
      this.fire=this.aim=false;
      this.dx=this.dy=0;
      this.sticks=new Map();
      el('reticle').hidden=true;
    }
    sample() {
      const held=code=>this.down.has(code);
      const once=this.once;
      this.once={};
      return {...once,x:Number(held('KeyD'))-Number(held('KeyA'))+this.dx,
        y:Number(held('KeyS'))-Number(held('KeyW'))+this.dy,angle:this.angle,
        fire:this.fire || !!once.tap,aim:this.aim,use:held('Digit4'),
        walk:held('ShiftLeft')||held('ShiftRight')};
    }
    nextAlly(direction) {
      const g=this.game(), live=g.parties[0].filter(u=>u.hp);
      const index=live.findIndex(u=>u.id===this.field.follow);
      if (live.length) this.field.follow=live[(index+direction+live.length)%live.length].id;
    }
    follow(g) {
      if (!g.human) return;
      const f=this.field;
      if (g.units[0].hp) f.follow=0;
      else if (!g.units[f.follow]?.hp) {
        f.follow=g.parties[0].find(u=>u.hp)?.id ?? 0;
        this.clear();
      }
    }
    static route(c,g,enabled) {
      const me=g.units[0], dest=goal(g);
      if (!me.hp || !dest) return;
      c.save();
      if (enabled && Nav.dist(me,dest)>42) {
        c.strokeStyle='#0b303ac4';
        c.lineWidth=5;
        c.setLineDash([7,10]);
        c.beginPath();
        c.moveTo(me.x,me.y);
        for (const q of Nav.path(me,dest)) c.lineTo(q.x,q.y);
        c.stroke();
        c.strokeStyle='#f8e39a';
        c.lineWidth=2;
        c.stroke();
        c.setLineDash([]);
      }
      Paint.disc(c,dest.x,dest.y,g.link?32:dest===g.dropped?18:43,'#ffcd5325','#ffdb79',2.8);
      c.restore();
    }
    radar(g) {
      const c=el('radar').getContext('2d'), scale=c.canvas.width/Port.width;
      c.setTransform(scale,0,0,scale,0,0);
      c.clearRect(0,0,Port.width,Port.height);
      // 亮地面、暗墙体，保留海湾缺口和可穿过的门洞。
      Paint.poly(c,Port.shore.map(([x,y])=>[x*Port.scale,y*Port.scale]),'#526979','#adc2ca',16);
      c.fillStyle='#142630';
      // 小地图表示角色中心能抵达的空间，按碰撞半径收边。
      for (const [x,y,w,h] of Port.structures) c.fillRect(x-12,y-12,w+24,h+24);
      for (const p of Port.circles) Paint.disc(c,p.x,p.y,p.radius+12,'#142630');
      const target=goal(g);
      for (const site of Port.sites) {
        const hot=site===target || g.link && site===g.site;
        Paint.disc(c,site.x,site.y,142,hot?'#ffdc7e':'#314c5a',hot?'#ffdc7e':'#b7cbd2',15);
        c.fillStyle=hot?'#10202c':'white';
        c.font='bold 180px Arial';
        c.textAlign='center';
        c.fillText(site.name,site.x,site.y+64);
      }
      Vision.trace(c,this.field.sight(g));
      c.fillStyle='#6cfde766';
      c.fill();
      c.strokeStyle='#a3fff5';
      c.lineWidth=10;
      c.stroke();
      for (const u of g.units) {
        if (!u.hp) continue;
        if (!Player.onRadar(g,u)) {
          const last=g.intel[0].get(u.id);
          if (last && last.until>g.time) {
            c.globalAlpha=Math.min(1,(last.until-g.time)*1.8);
            Paint.disc(c,last.x,last.y,57,null,last.source==='sight'?'#ff908a':'#ffce6d',19);
            c.globalAlpha=1;
          }
          continue;
        }
        const focus=u.id===this.field.follow;
        if (focus) {
          c.save();
          c.translate(u.x,u.y);
          c.rotate(u.angle);
          Paint.poly(c,[[150,0],[-70,-78],[-38,0],[-70,78]],'#fff','#091724',16);
          c.restore();
        } else Paint.disc(c,u.x,u.y,55,Paint.colors[u.team],'#0b1822',14);
        if (u.id===g.carrier) Paint.disc(c,u.x,u.y,91,null,'#ffcf61',22);
      }
      if (g.dropped && !g.attack) Paint.disc(c,g.dropped.x,g.dropped.y,66,'#ffcf61');
    }
    update(g,ready,paused) {
      if (!g.human) return;
      this.follow(g);
      const u=g.units[0],p=g.player,i=p.slot;
      const end=g.phase==='done';
      const active=g.phase==='live'||g.phase==='linked';
      const channel=g.action?.id===0;
      const goalName=goal(g)?g.site.name+' 区':'A / B 区';
      el('reticle').className=(p.aim?'scope ':'')+(p.hit>g.time?'impact':'');
      if (!u.hp || paused || !active) el('reticle').hidden=true;
      document.body.classList.toggle('fallen',!u.hp);
      el('hp').textContent=u.hp;
      el('armor').textContent=u.shield;
      el('mag').textContent=i===2?'近战':p.mag[i];
      el('reserve').textContent=i===2?'':' / '+p.reserve[i];
      el('weapon').textContent=p.reload?'换弹 '+(p.reload-g.time).toFixed(1)+'s':
        p.draw>g.time?'切换中':(i===0?Arena.gear[u.grade]:Player.weapons[i].name)+(p.aim?' · 精瞄':u.quiet?' · 静步':'');
      for (const b of document.querySelectorAll('[data-skill]')) {
        const slot=Number(b.dataset.skill);
        b.classList.toggle('spent',!!(u.used & (1<<slot)));
        b.classList.toggle('charged',slot===2 && u.energy>=Roles.limit && !(u.used&4));
        b.classList.toggle('locked',g.time<u.nextCast || slot===2 && u.energy<Roles.limit);
      }
      el('charge').textContent=u.energy+'/'+Roles.limit;
      const help=el('prompt');
      let tip='';
      if (end) tip='按 Enter 开始下一场';
      else if (ready) tip=matchMedia('(pointer: coarse)').matches?'左侧滑动移动 · 右侧拖动瞄准射击':'WASD 移动  ·  鼠标瞄准  ·  左键开火  ·  右键精瞄  ·  滚轮缩放';
      else if (paused) tip='按空格或点击继续';
      else if (!u.hp) tip=g.units[this.field.follow]?.hp?'已出局 · 跟随 '+g.units[this.field.follow].name+' · 点击切换队友':'已出局 · 等待结算';
      else if (channel) tip=(g.link?'断开中':'接入中')+' · 按住 4  '+Math.ceil(g.action.spent/g.action.duration*100)+'%';
      else if (u.blind>g.time) tip='视野受限';
      else if (u.lock>0) tip='受到震击 · 暂时无法射击';
      else if (p.until>g.time) tip=p.hint;
      else if (active && Player.canOperate(g,u)) tip='按住 4 '+(g.link?'断开中继':'接入中继');
      else if (g.dropped && !g.attack && Nav.dist(u,g.dropped)<=55 && Nav.clear(u,g.dropped) && g.time>=p.dropLock) tip='F 拾取中继器';
      else if (i!==2 && !p.mag[i] && !p.reload) tip=p.reserve[i]?'R 换弹':'弹药耗尽 · 按 1 / 2 切枪';
      else if (u.lastSkill && g.time-u.lastSkill.time<.75) tip=u.lastSkill.label;
      help.textContent=tip;
      help.hidden=!tip;
      el('objective').textContent=(g.attack?'防守':'进攻')+' · '+goalName+'　'+(g.link?(g.attack?'断开中继':'保护传输'):
        !g.attack?(g.carrier===0?'携带中继 · G 丢弃':g.dropped?'回收中继':'掩护 '+g.units[g.carrier]?.name):'阻止接入');
      el('combat').hidden=!u.hp || end;
      this.radar(g);
    }
  }
  globalThis.Controls=Controls;
})();
