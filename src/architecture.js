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

  // 底座与碰撞范围对齐，长柜台拆成多个接近方形的陈列位。图集中每件物体独立等比居中。
  function fixture(c,art,key,[x,y,w,h,id],industrial) {
    const vertical=h>w, length=Math.max(w,h), depth=Math.min(w,h);
    const count=Math.round(length/depth);
    const base=industrial?'#374561':'#815639', edge=industrial?'#91afc3':'#deb678';
    fill(c,x,y,w,h,base);
    frame(c,x+.6,y+.6,w-1.2,h-1.2,'#2f2c42',1.2);
    frame(c,x+1.6,y+1.6,w-3.2,h-3.2,edge,1.2);
    const dx=w/(vertical?1:count),dy=h/(vertical?count:1);
    for (let i=0;i<count;i++) {
      const a=x+(vertical?0:i*dx), b=y+(vertical?i*dy:0);
      art.draw(c,key,id,a,b,dx,dy);
    }
  }
  const themes={
    hall:['#473b6585','#ffebc0','#8081a6'],freight:['#23355777','#ffdb8e','#718c9f'],
    market:['#5d37465c','#ffe492','#c28459'],depot:['#0d285a80','#a4ecff','#7596ae'],
    charts:['#44324773','#ffda95','#ba8c59'],signal:['#394f54a0','#a3ecdf','#527893'],
    fish:['#643d3660','#fff0c3','#b86646'],works:['#142e4e80','#ffdb8e','#667f9d'],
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
  // 通信机房的抗静电地板与齐平线槽可以通行，只有机柜和控制台占用地面。
  function stationFloor(c,room) {
    const [x,y,w,h]=room.box;
    c.save();
    c.translate(x,y);
    const pitch=30;
    for (let u=0;u<w;u+=pitch) for (let v=0;v<h;v+=pitch) {
      const tone=Math.sin(u*17+v*37);
      fill(c,u,v,pitch,pitch,tone>0?'#bed5cc20':'#677e8424');
      frame(c,u,v,pitch,pitch,'#182e3f68',.9);
      line(c,u+1,v+1,u+pitch-1,v+1,'#dff4ee45',.8);
      disc(c,u+2.5,v+2.5,.8,'#1425318c');
    }
    // 只在机架前布置回风格栅，穿越过道的线槽盖板与地砖齐平。
    for (const [u,v,a,b] of [[122,42,169,8],[161,50,8,139],[43,144,118,8],[43,152,8,32]]) {
      fill(c,u,v,a,b,'#66777b');
      frame(c,u,v,a,b,'#314959',.8);
      for (let i=4;i<Math.max(a,b);i+=12) {
        const x=u+(a>b?i:4),y=v+(a>b?4:i);
        disc(c,x,y,1,'#344d57','#90a5a7',.5);
      }
    }
    for (const [a,b,length,turn] of [[17,46,105,0],[47,166,44,PI/2]]) {
      c.save();
      c.translate(a,b);
      c.rotate(turn);
      fill(c,0,-4,length,8,'#304452');
      for (let i=1;i<length;i+=3) fill(c,i,-3,1.3,6,'#8298a1');
      for (const d of [-4,4]) line(c,0,d,length,d,'#d0aa70',1);
      for (let i=0;i<length;i+=30) fill(c,i,-4,2,8,'#bdc5c3');
      c.restore();
    }
    for (const [u,v,a,b,id] of room.items) {
      const l=u-x,t=v-y;
      if (id===13) {
        const top=t<h/2?t+b+3:t-26;
        fill(c,l+3,top,a-6,23,'#22343ec2');
        frame(c,l+3,top,a-6,23,'#889b9a',1.2);
        for (let i=6;i<a-6;i+=3) line(c,l+i,top+3,l+i,top+20,'#516576',.9);
      }
      fill(c,l+3,t+4,a+2,b+2,'#11233165');
      for (const dx of [-1,1]) for (const dy of [-1,1]) {
        const m=l+a/2+dx*(a/2+6),n=t+b/2+dy*(b/2+6);
        line(c,m,n,m-dx*8,n,'#ffcf78',1.6);
        line(c,m,n,m,n-dy*8,'#ffcf78',1.6);
      }
    }
    c.restore();
  }
  // 四处侧厅各有一个平面地标。纹样不占用通道，所有能挡住队员的陈设都由场地几何提供。
  function annex(c,room,cx,cy,light) {
    const [x,y,w,h]=room.box;
    c.save();
    if (room.id==='charts') {
      c.translate(cx,cy-5);
      for (const r of [47,43,30]) disc(c,0,0,r,r===47?'#164e61b0':null,'#ffe9a8',1.6);
      for (let i=0;i<32;i++) {
        c.rotate(PI/16);
        line(c,0,43,0,i%4===0?36:40,'#ffe1a6',1.3);
      }
      for (let i=0;i<8;i++) {
        const r=i%2 ? 27:39;
        poly(c,[[-7,7],[0,r],[7,7],[0,0]],'#fce2a6');
        poly(c,[[0,0],[0,r],[7,7]],i%2?'#4e9d99':'#d97247');
        c.rotate(PI/4);
      }
      disc(c,0,0,6,'#254365',light,2);
    } else if (room.id==='signal') {
      stationFloor(c,room);
    } else if (room.id==='fish') {
      fill(c,x+23,cy-30,w-46,60,'#20797987');
      frame(c,x+24,cy-30,w-48,60,'#ffebaa',1.8);
      for (let j=0;j<7;j++) {
        const l=x+45+j*33, v=cy+(j%2?6:-6);
        poly(c,[[l-8,v],[l-14,v-7],[l-14,v+7]],light);
        poly(c,[[l-10,v],[l,v-6],[l+10,v],[l,v+6]],j%2?'#ffac72':light);
        disc(c,l+5,v,1.5,'#385966');
      }
    } else {
      for (const dy of [-28,28]) {
        const top=cy+dy;
        fill(c,x+25,top-5,w-50,10,'#27395891');
        for (let l=x+26;l<x+w-33;l+=13) line(c,l,top+4,l+6,top-4,'#fac56c',4);
      }
      for (const l of [x+63,cx,x+w-63]) {
        disc(c,l,cy,20,'#254266','#91abc8',2);
        for (let i=0;i<8;i++) {
          const t=i*PI/4;
          disc(c,l+13*Math.cos(t),cy+13*Math.sin(t),3.2,'#f3c875');
        }
        disc(c,l,cy,8,null,'#ffe7ad',2);
      }
    }
    c.restore();
  }
  function flooring(c,art,room,pave,shade,light,accent) {
    const [x,y,w,h]=room.box;
    // 内庭移位后，环形铺地仍以池心或钟芯为圆心。
    const focus=room.id==='garden' ? room.items.find(item=>item[4]===11)
      : room.id==='tower' ? room.items.find(item=>item[4]===5) : null;
    const [a,b,s,d]=focus || room.zones?.[1].box || room.box;
    const cx=a+s/2, cy=b+d/2;
    const industrial=room.id==='freight'||room.floor===1;
    const pitch=room.id==='signal'?120:room.floor===1?112:95;
    const left=room.id==='garden'?cx-2*pitch:x;
    const top=room.id==='garden'?cy-2*pitch:y;
    pave(c,art,room.floor,left,top,x+w,y+h,pitch,shade);
    // 铺地和脚步声使用同一份分区。两翼的侧廊和前厅各有独立的收边。
    for (const zone of room.zones || []) {
      const [l,t,s,d]=zone.box;
      if (zone.floor!==room.floor) {
        pave(c,art,zone.floor,l,t,l+s,t+d,100,industrial?'#30476688':'#a86e5653');
      }
      // 门洞两侧的地面连续，收边在门柱处断开，避免从全景误读成实墙。
      c.save();
      c.beginPath();
      c.rect(l,t,s,d);
      for (const {box:[a,b,p,q]} of room.passages) {
        if (p>q) c.rect(a,b-9,p,q+18);
        else c.rect(a-9,b,p+18,q);
      }
      c.clip('evenodd');
      frame(c,l+4,t+4,s-8,d-8,accent,2);
      frame(c,l+7,t+7,s-14,d-14,light+'9e',1.4);
      c.restore();
      if (room.id==='market' && zone===room.zones[0]) {
        // 拱廊里的条形玻璃窗只有采光，不遮挡通向广场的视线。
        for (let row=0;row*29+22<d;row++) {
          const cy=t+15+row*29;
          fill(c,l+7,cy-7,s-14,14,'#ffea9a42');
          for (const cx of [l+14,l+s-14]) {
            poly(c,[[cx-4,cy],[cx,cy-5],[cx+4,cy],[cx,cy+5]],'#278a89','#ffdeb0');
          }
        }
      }
      if (room.id==='depot' && zone===room.zones[2]) {
        for (const v of [t+21,t+d-21]) {
          line(c,l+9,v,l+s-9,v,'#23344d94',4.4);
          line(c,l+9,v-1,l+s-9,v-1,'#f9dd90c7',1.5);
        }
        for (let cx=l+29;cx<l+s-17;cx+=32) {
          for (const v of [t+26,t+d-26]) disc(c,cx,v,1.9,'#a3bcbd','#465262');
        }
      }
      if (room.id==='depot' && zone===room.zones[0]) {
        // 吊装长廊的嵌轨是地面标记，横向通向备货厅和理货前厅。
        for (let i=0;i*15+17<d;i++) {
          const v=t+13+i*15;
          fill(c,l+18,v,s-36,4,'#3a526a69');
          line(c,l+19,v,l+s-19,v,'#ecf2ef70');
        }
        for (const u of [l+21,l+s-21]) {
          fill(c,u-2,t+3,5,d-6,'#304b5e');
          fill(c,u,t+3,2,d-6,'#abced5');
        }
      }
      if (room.id==='market' && zone===room.zones[3]) {
        const x0=l+s/2,y0=t+d/2;
        disc(c,x0,y0,28,'#567e787a','#ffdfb3',2);
        for (let j=0;j<8;j++) {
          const a=j*PI/4;
          disc(c,x0+15*Math.sin(a),y0+15*Math.cos(a),6,'#f2b783b0','#ffdfb3');
        }
        disc(c,x0,y0,8,'#5c837e','#ffdfb3',2);
      }
      if (room.id==='hall' && zone.floor===3) {
        // 两间木地板侧室的嵌花留在边缘，避开队员和姓名。
        const a=l+s/2, b=t+d/2;
        for (const i of [-1,1]) {
          for (const j of [-1,1]) {
            const x0=a+i*41, y0=b+j*37;
            line(c,x0,y0,x0-i*19,y0,'#ffdb9296',2);
            line(c,x0,y0,x0,y0-j*19,'#ffdb9296',2);
            disc(c,x0,y0,4,'#845649','#ffe9b6',1.4);
          }
        }
      }
      if (room.id==='freight' && zone.floor===1) {
        for (const x0 of [l+21,l+s-21]) {
          for (let y0=t+49;y0<t+d-48;y0+=14) line(c,x0-3,y0,x0+3,y0+6,'#aadfea8c',4);
        }
      }
    }
    if (!room.zones && room.id!=='signal') {
      frame(c,x+14,y+14,w-28,h-28,accent,3);
      frame(c,x+17,y+17,w-34,h-34,light+'8f');
    }
    if (room.id==='charts' || room.id==='signal' || room.id==='fish' || room.id==='works') {
      annex(c,room,cx,cy,light);
    } else if (room.id==='hall' || room.id==='tower') {
      const tower=room.id==='tower', r=tower?66:52;
      fill(c,cx-34,y,68,h,'#334572a9');
      for (const i of [29,32]) frame(c,cx-i,y,i*2,h,'#fde4a0',1.2);
      disc(c,cx,cy,r,'#2a456aab','#eed7a3',2);
      disc(c,cx,cy,r-6,null,'#edc27e',1.2);
      for (let i=0;i<60;i++) {
        const a=i*PI/30, d=i%5 ? 3:10;
        const u=Math.sin(a),v=Math.cos(a);
        line(c,cx+u*(r-2),cy+v*(r-2),cx+u*(r-2-d),cy+v*(r-2-d),'#fff2cb',i%5?1:3.4);
      }
      const radius=r-10;
      art.draw(c,'interiors',tower?7:6,cx-radius,cy-radius,radius*2);
    } else if (room.id==='market') {
      const [l,t,s,d]=room.zones[1].box;
      fill(c,l+9,t+10,s-18,d-20,'#9b4244b8');
      frame(c,l+11,t+12,s-22,d-24,'#ffe4ad',2);
      frame(c,l+15,t+16,s-30,d-32,'#cf9770',2);
      for (const x0 of [l+27,l+s/2,l+s-27]) {
        const a=t+d/2, r=x0===l+s/2 ? 21:10;
        poly(c,[[x0-r,a],[x0,a-r],[x0+r,a],[x0,a+r]],'#ffcd8a81','#ffe5b5',1.5);
        disc(c,x0,a,r*.48,'#8039449c','#ffe5b5',1);
      }
    } else if (room.id==='garden') {
      // 水池周围是可绕行的环形地砖，采光顶格栅只在地面投下浅影。
      for (const r of [75,68,49,42]) disc(c,cx,cy,r,null,r%2?'#30777485':'#ffedbeaa',3);
      for (let i=0;i<16;i++) {
        const a=i*PI/8;
        for (const r of [57,61]) disc(c,cx+r*Math.sin(a),cy+r*Math.cos(a),2.5,'#48847aab','#ffecae95');
      }
      for (let i=-4;i<=4;i++) line(c,x+9,cy+i*36,x+w-9,cy+i*36,'#29334b23',3);
      for (let i=-2;i<=2;i++) line(c,cx+i*39,y+9,cx+i*39,y+h-9,'#23454d23',3);
    } else if (room.id==='freight') {
      // 横向输送带贯穿分拣长厅，东侧快运口另设窄的引导线。
      const [l,t,s,d]=room.zones[1].box, v=t+d/2;
      fill(c,l+9,v-23,s-18,46,'#28415891');
      for (let u=l+15;u<l+s-12;u+=9) {
        fill(c,u,v-18,4,36,'#192f4a98');
        line(c,u+1,v-17,u+1,v+17,'#aac4ce9c',1.7);
      }
      for (const dy of [-20,20]) {
        line(c,l+9,v+dy,l+s-9,v+dy,'#eaba64',2.6);
        for (let u=l+13;u<l+s-12;u+=18) line(c,u,v+dy,u+7,v+dy,'#39465d',2.6);
      }
      for (const [u,v] of [[l+53,t+43],[l+s-53,t+43]]) {
        poly(c,[[u-14,v+6],[u,v-4],[u+14,v+6],[u+14,v-2],[u,v-12],[u-14,v-2]],'#fdeaaf99');
      }
    } else {
      const [l,t,s,d]=room.zones[1].box;
      for (const side of [-1,1]) {
        const v=t+d/2+side*23;
        line(c,l+9,v,l+s-9,v,'#f9ca727a',2);
        for (let i=l+12;i<l+s-14;i+=11) line(c,i,v,i+4,v+side*6,'#ffdc84a1',4);
      }
    }
  }
  function threshold(c,{box:[x,y,w,h]},light) {
    // 内门只画两端门柱与灯光，外门另外提供方向标记。
    lamps(c,x+w/2,y+h/2,28,light);
    const dx=w>h ? w-2:0, dy=w>h ? 0:h-2;
    for (const i of [-1,1]) {
      const a=x+w/2+i*dx/2,b=y+h/2+i*dy/2;
      disc(c,a,b,4.2,'#383240',light,1.2);
      disc(c,a,b,2.1,light);
    }
  }
  function interior(c,art,room,pave) {
    const [x,y,w,h]=room.box;
    const [shade,light,accent]=themes[room.id];
    const industrial=room.id==='freight'||room.floor===1;
    c.save();
    c.beginPath();
    for (const part of room.parts) c.rect(...part);
    c.clip();
    flooring(c,art,room,pave,shade,light,accent);
    for (const area of room.segments) cast(c,area,8);
    for (const entry of room.entries) {
      const [a,b,s,d]=entry.box;
      lamps(c,a+s/2,b+d/2,65,light);
    }
    for (const area of room.segments) wall(c,area,!industrial);
    for (const entry of room.passages) threshold(c,entry,light);
    windows(c,room);
    for (const [a,b] of [[x+12,y+12],[x+w-12,y+h-12],[x+w-12,y+12],[x+12,y+h-12]]) {
      lamps(c,a,b,50,light);
      disc(c,a,b,3.3,light,'#3d3450',1.2);
      disc(c,a,b,1.6,'#fffee6');
    }
    // 只替换房间内的陈设，街边摆件继续走原图集。
    for (const item of room.items) Fixtures.draw(c,item);
    c.restore();
    for (const entry of room.entries) portal(c,entry,industrial);
  }
  function parasol(c,x,y,w,h) {
    c.save();
    c.translate(x+w/2,y+h/2);
    // 底座仍与障碍框一致，伞沿少量外挑，收在角色中心的通行净空之内。
    const r=Math.min(w,h)*.5+5;
    fill(c,-w/2,-h/2,w,h,'#875238');
    frame(c,1-w/2,1-h/2,w-2,h-2,'#e5ab66',2.6);
    disc(c,2,3,r,'#35294387');
    disc(c,0,0,r,'#8a493c','#6a413d',1.4);
    for (let i=0;i<12;i++) {
      const col=i%2 ? '#fff1bb' : '#db523e';
      poly(c,[[0,0],[r*.966,-r*.259],[r,0],[r*.966,r*.259]],col,'#8b4439',.65);
      poly(c,[[0,0],[r,0],[r*.966,r*.259]],'#79393037');
      line(c,0,0,r-1,0,'#ffefbe98',.9);
      c.rotate(PI/6);
    }
    disc(c,0,0,4,'#f5b449','#814133',1.5);
    disc(c,-.8,-.8,1.6,'#fff5e0');
    c.restore();
  }
  function paint(c,art,pave) {
    for (const block of Port.blocks) cast(c,block,13);
    for (const room of Port.rooms) for (const part of room.parts) cast(c,part,13);
    for (const block of Port.blocks) RoofKit.draw(c,art,block);
    for (const [x,y,w,h,id] of Port.props) {
      cast(c,[x,y,w,h],7);
      if (id==='parasol') {
        parasol(c,x,y,w,h);
        continue;
      }
      fixture(c,art,'props',[x,y,w,h,id],id===6 || id===7);
    }
    for (const room of Port.rooms) interior(c,art,room,pave);
  }
  // 每个房间独立记录淡入进度。时间来自对局时钟，暂停、快放及回合重开均与人物同步。
  class Roofs {
    constructor(art) {
      this.art=art;
      this.images=[];
      this.alpha=[];
      this.labels=Port.rooms.map(room=>{
        const [x,y,w,h]=room.box;
        const bottom=['hall','market','tower','charts','signal'].includes(room.id);
        // 在实墙外侧选连续段挂名牌，避开内墙、门洞和靠墙摆件。
        const size=room.title.length*11+15;
        const edge=bottom ? y+h-Port.thickness:y;
        const spans=room.segments.filter(([,b,s])=>b===edge && s>Port.thickness);
        const [a,,s]=spans.sort((u,v)=>v[2]-u[2])[0] || [x,0,w];
        const gap=s>=size+4?1:9;
        const ly=bottom ? y+h+gap:y-gap;
        const lx=a+s/2;
        return {lx,ly,size};
      });
    }
    build(ratio) {
      this.images=Port.rooms.map(room=>{
        const [x,y,w,h]=room.box;
        const canvas=surface((w-16)*ratio,(h-16)*ratio);
        const c=canvas.getContext('2d');
        c.scale(ratio,ratio);
        if (room.zones) {
          // 内墙上方安装连续的金属压条，避免门槛从两块屋面之间露出。退台仍保持敞开。
          for (const [side,edge,from,to] of room.dividers) {
            const flat='NS'.includes(side), span=to-from;
            const l=(flat?from:edge)-x-8,t=(flat?edge:from)-y-8;
            const a=flat?span:Port.thickness,b=flat?Port.thickness:span;
            fill(c,l-.5,t-.5,a+1,b+1,'#302f46');
            fill(c,l+1,t+1,a-2,b-2,room.floor===1||room.id==='freight'?'#748fa9':'#b37b51');
            line(c,l+2,t+2,l+(flat?a-2:2),t+(flat?2:b-2),'#fff3bd',1.2);
          }
          for (const zone of room.zones) {
            const [l,t,s,d]=zone.box;
            RoofKit.draw(c,this.art,[l-x-8,t-y-8,s,d,zone.roof]);
          }
        } else {
          RoofKit.draw(c,this.art,[0,0,w-16,h-16,room.roof]);
        }
        return canvas;
      });
    }
    draw(c,game,poses,t,open,follow,cone) {
      const reset=this.match!==game || this.round!==game.round || t<this.time;
      const step=reset?1:Math.min(1,(t-this.time)/.3);
      this.match=game;
      this.round=game.round;
      this.time=t;
      const occupied=new Set();
      // 从门外看进去时，只揭开视线所及的屋面，不因敌人进屋揭开整栋建筑。
      const mask=cone?.length ? new Path2D() : null;
      if (mask) {
        for (const p of cone) mask.lineTo(p.x/Port.scale,p.y/Port.scale);
        mask.closePath();
        mask.rect(-1,-1,Port.width/Port.scale+2,Port.height/Port.scale+2);
      }
      for (const p of poses) {
        if (game.human && p.unit.team===1) continue;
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
          if (mask) c.clip(mask,'evenodd');
          c.globalAlpha=a;
          c.drawImage(this.images[index],x+8,y+8,w-16,h-16);
          c.restore();
        }
        const {lx,ly,size}=this.labels[index];
        c.save();
        c.textAlign='center';
        c.font='bold 11px "Microsoft YaHei UI",sans-serif';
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
