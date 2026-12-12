'use strict';

(() => {
  const {disc,line,poly,surface}=Paint;
  const {PI}=Math;
  function fill(c,x,y,w,h,color) {
    c.fillStyle=color;
    c.fillRect(x,y,w,h);
  }
  function frame(c,x,y,w,h,color,width=1) {
    c.strokeStyle=color;
    c.lineWidth=width;
    c.strokeRect(x,y,w,h);
  }
  function cast(c,[x,y,w,h],d) {
    poly(c,[[x,y],[x+w,y],[x+w+d,y+d*.7],[x+w+d,y+h+d*.7],[x+d,y+h+d*.7],[x,y+h]],'#322f5357');
    fill(c,x+1.8,y+2.4,w,h,'#231a4161');
  }

  // 屋顶只有顶面，没有朝向屏幕下方的立面。圆顶占正方形，其余区域用对称的侧翼补齐。
  function roof(c,art,[x,y,w,h,tiles]) {
    c.save();
    fill(c,x,y,w,h,'#343349');
    frame(c,x+2,y+2,w-4,h-4,'#f6dfbd',2.4);
    const a=x+3, b=y+3, width=w-6, height=h-6;
    const block=(id,l,t,s,d)=>art.draw(c,'canopies',id,l,t,s,d);
    const main=tiles[Math.floor(tiles.length/2)];
    if (main===4 || main===3) {
      const d=Math.min(width,height);
      const dx=(width-d)/2,dy=(height-d)/2;
      if (dx) {
        for (const l of [a,a+dx+d]) block(tiles.length===1 ? 5:tiles[0],l,b,dx,height);
      }
      if (dy) {
        for (const t of [b,b+dy+d]) {
          fill(c,a,t,width,dy,'#eed9b4');
          for (let j=0;j<6;j++) {
            const l=a+j*width/6;
            frame(c,l+1,t+1,width/6-2,dy-2,'#b98956',1.6);
            art.draw(c,'interiors',7,l+4,t+(dy-16)/2,16);
          }
        }
      }
      block(main,a+dx,b+dy,d,d);
    } else {
      for (let i=0;i<tiles.length;i++) {
        const dx=width>height ? width/tiles.length:width;
        const dy=width>height ? height:height/tiles.length;
        block(tiles[i],a+(width>height?i*dx:0),b+(width>height?0:i*dy),dx,dy);
      }
    }
    // 瓦面在全景中略收暗，保持队员颜色突出。
    fill(c,a,b,width,height,'#25284619');
    c.restore();
  }
  const themes={
    hall:['#473b6585','#ffebc0','#8081a6'],freight:['#23355777','#ffdb8e','#718c9f'],
    market:['#5d37465c','#ffe492','#c28459'],depot:['#0d285a80','#a4ecff','#7596ae'],
    garden:['#17695e5c','#cdffe8','#5d9c85'],tower:['#41376b7a','#ffeaaf','#535989']
  };
  function lamps(c,x,y,r,tint) {
    const light=c.createRadialGradient(x,y,2,x,y,r);
    light.addColorStop(0,tint+'95');
    light.addColorStop(.45,tint+'44');
    light.addColorStop(1,tint+'00');
    fill(c,x-r,y-r,2*r,2*r,light);
  }
  function wall(c,[x,y,w,h],stone) {
    fill(c,x,y,w,h,'#22273c');
    fill(c,x+1.4,y+1.4,w-2.8,h-2.8,stone?'#cebca5':'#637892');
    if (w>h) line(c,x+2,y+2,x+w-2,y+2,stone?'#fff6d9':'#c0e5ee',1.6);
    else line(c,x+2,y+2,x+2,y+h-2,stone?'#fff6d9':'#c0e5ee',1.6);
    for (let i=16;i<Math.max(w,h)-5;i+=18) {
      if (w>h) line(c,x+i,y+1,x+i,y+h-1,'#2326424d');
      else line(c,x+1,y+i,x+w-1,y+i,'#2326424d');
    }
  }
  function portal(c,entry,industrial) {
    const [x,y,w,h]=entry.box;
    const length=Math.max(w,h);
    c.save();
    c.translate(x+w/2,y+h/2);
    c.rotate({N:0,S:PI,E:PI/2,W:-PI/2}[entry.side]);
    const color=industrial?'#b7eff6':'#ffdd93';
    fill(c,-length/2,-5,length,10,industrial?'#667888':'#af896c');
    for (let i=-length/2;i<length/2;i+=6) line(c,i,-4,i,4,'#31365180',1);
    for (const d of [-1,1]) {
      line(c,-length/2,d*4,length/2,d*4,'#473950',1.3);
      fill(c,d*length*.5-3.4,-6,6.8,12,'#282d42');
      fill(c,d*length*.5-2,-5,4,10,color);
    }
    poly(c,[[-8,-2],[0,2],[8,-2],[8,1],[0,5],[-8,1]],color,'#494359',.65);
    c.restore();
  }
  function windows(c,room) {
    // 采光窗嵌在完整墙段里，光束向室内投射。只有门洞允许通行。
    for (const [x,y,w,h] of room.segments) {
      if (w<55 && h<55) continue;
      const flat=w>h;
      if ((flat && y!==room.box[1]) || (!flat && x!==room.box[0])) continue;
      c.save();
      c.translate(x+w/2,y+h/2);
      if (!flat) c.rotate(-PI/2);
      const n=Math.max(1,Math.floor(Math.max(w,h)/60));
      for (let j=0;j<n;j++) {
        const l=(j-(n-1)/2)*49;
        for (const offset of [-7,2]) {
          const a=l+offset;
          poly(c,[[a,4],[a+7,4],[a+30,39],[a+23,39]],'#fff5c848');
        }
        fill(c,l-11,-3,22,6,'#112646');
        for (const offset of [-9,1]) fill(c,l+offset,-2,8,4,'#99d7da');
      }
      c.restore();
    }
  }
  function interior(c,art,room,pave) {
    const [x,y,w,h]=room.box;
    const [shade,light,accent]=themes[room.id];
    const industrial=room.id==='freight'||room.id==='depot';
    c.save();
    c.beginPath();
    c.rect(x,y,w,h);
    c.clip();
    pave(c,art,room.floor,x,y,x+w,y+h,room.floor===1?112:95,shade);
    frame(c,x+14,y+14,w-28,h-28,accent,3);
    frame(c,x+17,y+17,w-34,h-34,light+'8f');
    if (room.id==='hall' || room.id==='tower') {
      const cx=x+w/2,cy=y+h/2;
      fill(c,cx-26,y,52,h,'#334572a9');
      frame(c,cx-23,y,46,h,'#fde4a0',1.5);
      art.draw(c,'interiors',room.id==='hall'?6:7,cx-39,cy-39,78);
    } else if (room.id==='market') {
      fill(c,x+12,y+63,w-24,48,'#af6157a6');
      frame(c,x+15,y+66,w-30,42,'#ffe4ad',2);
      frame(c,x+18,y+69,w-36,36,'#a76149',2);
    } else if (room.id==='garden') {
      for (let i=0;i<6;i++) line(c,x+8,y+20+i*32,x+w-8,y+60+i*32,'#29334b35',4);
      for (let i=0;i<4;i++) line(c,x+10+i*33,y+9,x+42+i*33,y+h-9,'#23454d30',3);
    } else {
      for (const d of [-1,1]) {
        const t=y+h/2+d*18;
        line(c,x+13,t,x+w-13,t,'#f9ca727a',2);
        for (let i=x+20;i<x+w-30;i+=11) line(c,i,t,i+4,t+d*6,'#ffdc84a1',4);
      }
    }
    for (const area of room.segments) cast(c,area,8);
    for (const entry of room.entries) {
      const [a,b,s,d]=entry.box;
      lamps(c,a+s/2,b+d/2,65,light);
    }
    for (const area of room.segments) wall(c,area,!industrial);
    windows(c,room);
    for (const item of room.items) {
      const [a,b,s,d,id]=item;
      cast(c,item,5);
      art.draw(c,'interiors',id,a-1,b-1,s+2,d+2);
    }
    for (const [a,b] of [[x+12,y+12],[x+w-12,y+h-12],[x+w-12,y+12],[x+12,y+h-12]]) {
      lamps(c,a,b,50,light);
      disc(c,a,b,3.3,light,'#3d3450',1.2);
      disc(c,a,b,1.6,'#fffee6');
    }
    c.restore();
    for (const entry of room.entries) portal(c,entry,industrial);
  }
  function paint(c,art,pave) {
    for (const block of Port.blocks) cast(c,block,13);
    for (const room of Port.rooms) cast(c,room.box,13);
    for (const block of Port.blocks) roof(c,art,block);
    for (const [x,y,w,h,id] of Port.props) {
      cast(c,[x,y,w,h],7);
      fill(c,x,y,w,h,'#454156');
      frame(c,x,y,w,h,'#343344',1.6);
      art.draw(c,'props',id,x-2,y-2,w+4,h+4);
    }
    for (const room of Port.rooms) interior(c,art,room,pave);
  }
  // 每个房间独立记录淡入进度。时间来自对局时钟，暂停、快放及回合重开均与人物同步。
  class Roofs {
    constructor(art) {
      this.art=art;
      this.images=[];
      this.alpha=[];
    }
    build(ratio) {
      this.images=Port.rooms.map(room=>{
        const [, ,w,h]=room.box;
        const canvas=surface((w-16)*ratio,(h-16)*ratio);
        const c=canvas.getContext('2d');
        c.scale(ratio,ratio);
        roof(c,this.art,[0,0,w-16,h-16,room.roof]);
        return canvas;
      });
    }
    draw(c,game,poses,t,open,follow) {
      const reset=this.match!==game || this.round!==game.round || t<this.time;
      const step=reset?1:Math.min(1,(t-this.time)/.3);
      this.match=game;
      this.round=game.round;
      this.time=t;
      const occupied=new Set();
      for (const p of poses) {
        if (p.unit.hp || t-p.fallen<Actors.bodyLife || follow===p.id) {
          occupied.add(Port.roomAt(p.unit));
          occupied.add(Port.roomAt(p));
        }
      }
      for (const [index,room] of Port.rooms.entries()) {
        const [x,y,w,h]=room.box;
        const previous=this.alpha[index]??1;
        const a=occupied.has(room) ? Math.max(0,previous-step) : Math.min(1,previous+step);
        this.alpha[index]=a;
        if (!open && a>0) {
          c.save();
          c.globalAlpha=a;
          c.drawImage(this.images[index],x+8,y+8,w-16,h-16);
          c.restore();
        }
        const bottom=room.id==='hall' || room.id==='market' || room.id==='tower';
        const ly=bottom ? y+h-5:y+5;
        const lx=x+(w>400 ? w*.26:room.id==='garden'?w-37:36);
        c.save();
        c.textAlign='center';
        c.font='bold 11px "Microsoft YaHei UI",sans-serif';
        const size=room.title.length*11+15;
        fill(c,lx-size/2,ly-8,size,16,'#172337ec');
        line(c,lx-size/2,ly-8,lx+size/2,ly-8,open||occupied.has(room)?'#6ef3dc':'#ecd5a0',1.3);
        c.fillStyle='#fff6d9';
        c.fillText(room.title,lx,ly+3.8);
        c.restore();
      }
    }
  }
  globalThis.Architecture={paint,Roofs};
})();
