'use strict';

(() => {
  const {disc,line,poly}=Paint;
  const {PI}=Math;
  const trim='#ffde91', ink='#19273e';
  // 图集仅采样裸露表面。屋顶上的构件和穹顶均按平面轮廓单独绘制。
  const materials={
    clay:[564,240,125,159,.36], zinc:[43,855,74,133,.46],
    navy:[952,877,120,36,.55], steel:[746,1108,57,116,.57]
  };
  const fittings={
    vent:['vent',74,45], hatch:['hatch',58,62], fan:['fan',40,40],
    skylight:['skylight',77,29], inlay:['skylight',50,50],
    chimney:['chimney',24,24], shutter:['vent',32,32]
  };
  function fill(c,x,y,w,h,color) {
    c.fillStyle=color;
    c.fillRect(x,y,w,h);
  }
  function frame(c,x,y,w,h,color,width=1) {
    c.strokeStyle=color;
    c.lineWidth=width;
    c.strokeRect(x,y,w,h);
  }
  function beam(c,x,y,u,v,color=trim,width=3) {
    line(c,x+.6,y+1.3,u+.6,v+1.3,'#10193475',width+2.1);
    line(c,x,y,u,v,ink,width+1.1);
    line(c,x,y,u,v,color,width);
    line(c,x-.5,y-.6,u-.5,v-.6,'#fff6d484',width*.32);
  }
  function pin(c,x,y,color=trim) {
    disc(c,x,y,2.45,color,ink,.85);
    disc(c,x,y,.85,'#6c4c3b');
  }
  function crop(c,x,y,w,h) {
    c.beginPath();
    c.rect(x,y,w,h);
    c.clip();
  }
  function patch(c,art,part,x,y) {
    const [a,b,w,h,k]=part;
    c.drawImage(art.images.canopies,a,b,w,h,x,y,w*k,h*k);
  }
  function hardware(c,name,x,y,angle=0) {
    const [kind,w,h]=fittings[name];
    Props.draw(c,kind,x-w/2,y-h/2,w,h,angle);
  }
  // 余量只裁在铺面的边界。瓦片和波纹板的节距不随屋顶宽高变化。
  function tile(c,art,name,w,h) {
    const part=materials[name], [,,s,d,k]=part;
    for (let y=0;y<h;y+=d*k-.35) {
      for (let x=0;x<w;x+=s*k-.35) patch(c,art,part,x,y);
    }
  }
  function metal(c,art,w,h,name,tint) {
    tile(c,art,name,w,h);
    fill(c,0,0,w,h,tint);
    for (let x=23;x<w/2;x+=46) {
      for (const u of [w/2-x,w/2+x]) {
        line(c,u,0,u,h,'#10183196',1.6);
        line(c,u+1,0,u+1,h,'#c5f1ff78',.8);
        for (let y=8;y<h;y+=34) disc(c,u+3,y,.9,'#f0e9d7a1');
      }
    }
  }
  // 四坡顶的坡面分别旋转铺瓦，房屋的长边只增加屋脊长度。
  function hip(c,art,w,h,copper=false) {
    const r=Math.min(w,h)*.5, ridge=copper?'#d7af69':'#ec8851';
    for (let i=0;i<4;i++) {
      const span=i%2?h:w;
      c.save();
      c.translate([0,w,w,0][i],[0,0,h,h][i]);
      c.rotate(i*PI/2);
      c.beginPath();
      for (const p of [[0,0],[span,0],[span-r,r],[r,r]]) c.lineTo(...p);
      c.closePath();
      c.clip();
      if (copper) metal(c,art,span,r,'steel','#0b615bed');
      else tile(c,art,'clay',span,r);
      fill(c,0,0,span,r,['#ffcf7c19','#1b214764','#1c284445','#ffdc9325'][i]);
      c.restore();
    }
    const a=Math.min(w,h)/2;
    for (const x of [0,w]) for (const y of [0,h]) {
      beam(c,x,y,x?w-a:a,y?h-a:a,ridge,3.5);
    }
    beam(c,a,a,w-a,h-a,ridge,4);
    for (const [x,y] of [[a,a],[w-a,h-a]]) pin(c,x,y,ridge);
  }
  // 长条采光带按完整窗格居中排布，两端留下同样宽的金属封边。
  function ribbon(c,x,y,span,depth,vertical=false,solar=false) {
    c.save();
    c.translate(x,y);
    if (vertical) c.rotate(PI/2);
    const pitch=solar?19:22, n=Math.max(1,Math.floor((span-4)/pitch)), w=n*pitch;
    const a=-w/2,b=-depth/2;
    fill(c,a-1,b,w+6,depth+6,'#15163396');
    fill(c,a-2,b-2,w+4,depth+4,ink);
    const g=c.createLinearGradient(0,b,0,-b);
    g.addColorStop(0,solar?'#142468':'#11648d');
    g.addColorStop(1,solar?'#3763a0':'#74dbdc');
    fill(c,a,b,w,depth,g);
    for (let i=0;i<n;i++) {
      const u=a+i*pitch;
      for (let j=1;j<(solar?5:2);j++) {
        const v=b+depth*j/(solar?5:2);
        line(c,u,v,u+pitch,v,solar?'#a6d5f09e':'#153849a3',.9);
      }
      if (!solar || i%3===0) poly(c,[[u,b+depth],[u+pitch*.65,b],[u+pitch*.92,b],[u+pitch*.27,-b]],'#d9ffff4a');
      line(c,u,b,u,-b,ink,2);
      line(c,u+1,b,u+1,-b,'#d1f5ff9b',1);
    }
    frame(c,a,b,w,depth,solar?'#b2cadc':'#e3b45e',2);
    c.restore();
  }
  function canvasBays(c,w,h,colors) {
    const bay=39, n=Math.ceil(w/bay), x0=(w-n*bay)/2;
    for (let i=0;i<n;i++) {
      const x=x0+i*bay;
      fill(c,x,0,bay,h,colors[i%colors.length]);
      fill(c,x+bay*.58,0,bay*.30,h,'#ffedbd');
      const g=c.createLinearGradient(x,0,x+bay,0);
      g.addColorStop(0,'#331936aa');
      g.addColorStop(.35,'#fff1b342');
      g.addColorStop(1,'#46153480');
      fill(c,x,0,bay,h,g);
      for (const y of [0,h]) poly(c,[[x,y],[x+bay,y],[x+bay*.47,y?y-24:24]],'#54384d38');
      beam(c,x,0,x,h,'#ac7152',2.2);
    }
    for (const y of [5,h-5]) beam(c,0,y,w,y,'#c68c52',2.4);
  }
  function greenhouse(c,art,w,h) {
    const pitch=44;
    const nx=Math.ceil(w/pitch), ny=Math.ceil(h/pitch);
    const ox=(w-nx*pitch)/2,oy=(h-ny*pitch)/2;
    // 叶冠跨越多个玻璃开间。点位由序号决定，重建缓存时植被和高光不会跳动。
    fill(c,0,0,w,h,'#164749');
    for (let i=0;i<40;i++) {
      const x=i*83%w,y=i*127%h, size=52+i*19%61;
      Plants.draw(c,i%3?'leaves':'oak',x,y,size,i*2.4,337+i);
    }
    for (const [a,b,d] of [[13,45,56],[141,71,30],[54,201,44],[160,251,69],[6,292,39]]) {
      Plants.draw(c,'flowers',a+d/2,b+d/2,d,0,195+a);
    }
    const glass=c.createLinearGradient(0,0,w,h*.17);
    glass.addColorStop(0,'#075851c7');
    glass.addColorStop(.47,'#99f4dca6');
    glass.addColorStop(.5,'#30ae9cac');
    glass.addColorStop(1,'#104559d6');
    fill(c,0,0,w,h,glass);
    for (let x=24;x<w+h;x+=114) {
      for (const [dx,d] of [[0,9],[15,24]]) {
        const u=x+dx;
        poly(c,[[u,0],[u+d,0],[u+d-h*.72,h],[u-h*.72,h]],'#ccffff42');
      }
    }
    for (let i=1;i<nx;i++) beam(c,ox+i*pitch,0,ox+i*pitch,h,'#ebdfaf',2.1);
    for (let j=1;j<ny;j++) beam(c,0,oy+j*pitch,w,oy+j*pitch,'#ebdfaf',2.1);
    for (const x of [0,w]) for (const y of [0,h]) beam(c,x,y,w/2,y?h-w/2:w/2,'#76a08e',4);
    beam(c,w/2,w/2,w/2,h-w/2,'#76a08e',5);
    for (let i=1;i<nx;i++) for (let j=1;j<ny;j++) pin(c,ox+i*pitch,oy+j*pitch);
  }
  function conduit(c,points) {
    c.save();
    c.lineJoin='round';
    c.lineCap='round';
    for (const [width,color,dy] of [[13,'#172444bd',2],[10,ink,0],[8,'#da601e',0],[2.3,'#ffba52',-2]]) {
      c.beginPath();
      for (const [x,y] of points) c.lineTo(x,y+dy);
      c.strokeStyle=color;
      c.lineWidth=width;
      c.stroke();
    }
    for (let i=1;i<points.length;i++) {
      const [x,y]=points[i-1], [u,v]=points[i];
      const count=Math.ceil(Math.hypot(x-u,y-v)/43);
      for (let j=1;j<=count;j++) {
        c.save();
        c.translate(x+(u-x)*(j-.5)/count,y+(v-y)*(j-.5)/count);
        c.rotate(Math.atan2(v-y,u-x));
        fill(c,-2.5,-6.5,5,13,'#c5814a');
        frame(c,-2.5,-6.5,5,13,ink,1.25);
        c.restore();
      }
    }
    c.restore();
  }
  function hazard(c,w,y) {
    const n=Math.floor((w-16)/14), x=(w-n*14)/2;
    fill(c,x-3,y-4,n*14+6,8,'#192640');
    for (let i=0;i<n;i++) line(c,x+14*i+3,y+3,x+14*i+9,y-3,'#ffbd37',5);
  }
  // 地标只在所属的建筑中使用，四周以足尺材料收口，不用窄条拼接完整屋面。
  function lantern(c,art,w,h,tower) {
    const size=Math.min(w,h)-7, x=w/2,y=h/2;
    metal(c,art,w,h,'steel',tower?'#252b60ce':'#93553ecc');
    if (tower) {
      for (const v of [y*.22,h-y*.22]) {
        ribbon(c,x,v,w-18,30);
        for (const u of [14,w-14]) pin(c,u,v);
      }
    } else {
      for (const u of [10,w-10]) beam(c,u,0,u,h);
    }
    const left=x-size/2, top=y-size/2, r=size/2-6;
    fill(c,left-2,top-2,size+4,size+4,'#e0cc9f');
    frame(c,left-1,top-1,size+2,size+2,'#9a693c',2);
    for (const a of [left+10,left+size-10]) for (const b of [top+10,top+size-10]) {
      disc(c,a,b,6,'#dbc98e','#936943',1);
      poly(c,[[a-4,b],[a,b-4],[a+4,b],[a,b+4]],tower?'#405e98':'#45776f');
    }
    cupola(c,x,y,r,tower);
  }
  function cupola(c,x,y,r,tower) {
    const n=tower?8:12, step=PI*2/n, start=-PI/2;
    const at=(d,a)=>[x+d*Math.cos(a),y+d*Math.sin(a)];
    const outline=Array.from({length:n},(_,i)=>at(r,start+i*step));
    const rim='#f2c97e';
    c.save();
    c.beginPath();
    if (tower) {
      c.moveTo(...outline[0]);
      for (const p of outline.slice(1)) c.lineTo(...p);
      c.closePath();
    } else c.arc(x,y,r,0,PI*2);
    c.clip();
    disc(c,x,y,r,tower?'#294b88':'#257674');
    for (let i=0;i<n;i++) {
      const a=start+i*step,b=a+step;
      c.beginPath();
      c.moveTo(x,y);
      c.lineTo(...outline[i]);
      if (tower) c.lineTo(...outline[(i+1)%n]);
      else c.arc(x,y,r,a,b);
      c.closePath();
      const g=c.createLinearGradient(x,y,...at(r,(a+b)/2));
      g.addColorStop(0,tower?'#324078':'#21685f');
      g.addColorStop(.58,tower?(i%3?'#5177b0':'#6487b7'):(i%3?'#50a596':'#72b9a5'));
      g.addColorStop(1,tower?'#23385f':'#1c615f');
      c.fillStyle=g;
      c.fill();
      for (let j=1;j<(tower?9:14);j++) {
        const u=a+step*j/(tower?9:14);
        line(c,...at(r*.2,u),...at(r,u),'#b3daca43',.85);
      }
      beam(c,x,y,...outline[i],rim,3.4);
    }
    for (const f of [.36,.52,.67,.82,.96]) disc(c,x,y,r*f,null,'#182d4166',1);
    c.restore();
    if (tower) poly(c,outline,null,rim,3.7);
    else disc(c,x,y,r,null,rim,3.6);
    for (const [u,v] of outline) pin(c,u,v,rim);
    disc(c,x,y,r*.153,'#94704b','#342e3c',2);
    disc(c,x,y,r*.127,'#ffca72','#fce6a3',1.7);
    disc(c,x,y,r*.088,'#d79545','#916048',1.05);
  }
  function compass(c,art,w,h) {
    hip(c,art,w,h,true);
    const x=w/2,y=h/2,r=69;
    disc(c,x+3,y+5,r+3,'#091b2d80');
    disc(c,x,y,r,'#11344a',trim,3);
    disc(c,x,y,r-5,null,'#c19154',1.2);
    for (let i=0;i<48;i++) {
      const a=i*PI/24, b=r-(i%6===0?13:8);
      line(c,x+b*Math.cos(a),y+b*Math.sin(a),x+(r-3)*Math.cos(a),y+(r-3)*Math.sin(a),trim,1.4);
    }
    Props.draw(c,'compass',x-61,y-61,122);
    for (const u of [27,w-27]) for (const v of [27,h-27]) {
      disc(c,u,v,8,'#18515b',trim,1.3);
      poly(c,[[u-4,v],[u,v-7],[u+4,v],[u,v+7]],trim);
    }
  }
  function station(c,art,w,h) {
    metal(c,art,w,h,'navy','#173e58a3');
    const x=w*.66, y=h/2;
    for (const u of [33,82]) ribbon(c,u,y,h-25,39,true,true);
    for (const v of [18,h-18]) {
      beam(c,118,v,w-15,v,'#50b9c3',3);
      for (let u=122;u<w-14;u+=22) pin(c,u,v,'#bedce6');
    }
    disc(c,x+4,y+5,71,'#08163677');
    disc(c,x,y,71,'#bdd1dc','#11203a',3);
    disc(c,x,y,66,'#365369','#ecfaff',2);
    for (let i=0;i<12;i++) {
      const a=i*PI/6,b=a+PI/6;
      poly(c,[[x,y],[x+63*Math.cos(a),y+63*Math.sin(a)],[x+63*Math.cos(b),y+63*Math.sin(b)]],
        ['#eef6f3','#bdcfd9','#879fb3','#6583a1'][Math.floor(i/3)],'#667b94',1.2);
    }
    disc(c,x,y,46,null,'#4157718c',1.5);
    for (let i=0;i<3;i++) beam(c,x,y,x+61*Math.sin(i*PI*2/3),y+61*Math.cos(i*PI*2/3),'#4e6a81',4.5);
    disc(c,x,y,15,ink,'#9fc4d5',2);
    disc(c,x,y,9,'#57e4ed','#167489',2);
  }
  function fishery(c,art,w,h) {
    hip(c,art,w,h);
    const x=w/2, y=h/2;
    c.save();
    c.translate(0,h-55);
    canvasBays(c,w,55,['#108a93','#117788','#38adaa']);
    c.restore();
    ribbon(c,x,26,w-60,23);
    disc(c,x+3,y+3,56,'#2b1c3d6e');
    disc(c,x,y,54,'#0b4a5b','#ffde94',3);
    disc(c,x,y,48,null,'#83d4cf',1.2);
    Props.draw(c,'wheel',x-47,y-47,94);
  }
  function workshop(c,art,w,h) {
    metal(c,art,w,h,'steel','#50587234');
    conduit(c,[[0,25],[w-25,25],[w-25,h-23],[w*.55,h-23]]);
    conduit(c,[[18,h],[18,51],[w*.44,51]]);
    for (const x of [77,171]) hardware(c,'vent',x,h*.47);
    for (const x of [56,97,138]) hardware(c,'shutter',x,h-43);
    Props.draw(c,'fan',w-90,h-87,62);
  }
  function draw(c,art,[left,top,width,height,style]) {
    const w=width-7, h=height-7, x=w/2, y=h/2;
    c.save();
    c.translate(left+3.5,top+3.5);
    fill(c,-3.5,-3.5,width,height,ink);
    frame(c,-1.65,-1.65,w+3.3,h+3.3,'#ead5aa',1.65);
    c.save();
    crop(c,0,0,w,h);
    switch (style) {
      case 'compass': compass(c,art,w,h); break;
      case 'station': station(c,art,w,h); break;
      case 'fishery': fishery(c,art,w,h); break;
      case 'workshop': workshop(c,art,w,h); break;
      case 'atrium': greenhouse(c,art,w,h); break;
      case 'dome': case 'belfry': lantern(c,art,w,h,style==='belfry'); break;
      case 'archive':
        hip(c,art,w,h);
        for (const v of [27,h-27]) hardware(c,'chimney',x,v);
        ribbon(c,x,y,99,29,true);
        break;
      case 'library':
        hip(c,art,w,h);
        hardware(c,'inlay',x,y);
        for (const [a,b,d] of [[0,h-42,45],[28,h-26,28],[w-32,-3,37]]) Plants.draw(c,'flowers',a+d/2,b+d/2,d,0,413+a);
        break;
      case 'arcade':
        hip(c,art,w,h,true);
        for (const v of [h*.25,h*.5,h*.75]) ribbon(c,x,v,72,24);
        break;
      case 'bazaar':
        hip(c,art,w,h);
        ribbon(c,x,y,105,38);
        break;
      case 'florist':
        canvasBays(c,w,h,['#d86b43','#e69044']);
        for (const u of [14,w-14]) Plants.draw(c,'flowers',u,20,40,0,70+u);
        break;
      case 'awning':
        canvasBays(c,w,h,['#d79427','#df9e22','#287d9b']);
        break;
      case 'storage':
        metal(c,art,w,h,'navy','#27367059');
        for (const v of [14,h-14]) hazard(c,w,v);
        for (const u of [x-45,x+45]) Props.draw(c,'fan',u-42,y-70,84);
        ribbon(c,x,h-54,w-37,31);
        break;
      case 'gantry':
        tile(c,art,'zinc',w,h);
        for (const u of [10,w-10]) beam(c,u,0,u,h,'#99b1c9',3.3);
        for (let v=27;v<h-26;v+=44) beam(c,10,v,w-10,v,'#9bafc6',2.5);
        for (const v of [71,203]) hardware(c,'skylight',x,v,PI/2);
        break;
      case 'office':
        metal(c,art,w,h,'steel','#5f6e806e');
        conduit(c,[[0,16],[w-13,16],[w-13,h]]);
        hardware(c,'vent',x-5,y+6);
        break;
      case 'loading':
        tile(c,art,'zinc',w,h);
        fill(c,0,0,w,h,'#00717b73');
        beam(c,20,0,20,h,'#91b2cc',5);
        beam(c,w-20,0,w-20,h,'#91b2cc',5);
        for (const v of [24,h-24]) hazard(c,w,v);
        hardware(c,'vent',x,y);
        break;
      case 'sorting':
        metal(c,art,w,h,'navy','#142e5e3d');
        for (const u of [33,w-33]) ribbon(c,u,y,h-27,28,true);
        for (const v of [y-69,y+69]) {
          beam(c,0,v,w,v,'#667e98',4.5);
          for (const u of [33,w-33]) pin(c,u,v);
        }
        hardware(c,'hatch',x,y);
        for (const u of [x-22,x+22]) hardware(c,'shutter',u,h-32);
        c.save();
        c.translate(x-47,0);
        hazard(c,94,18);
        c.restore();
        break;
      case 'express':
        tile(c,art,'zinc',w,h);
        for (const u of [x-48,x+48]) hardware(c,'skylight',u,y);
        for (const v of [11,h-11]) beam(c,0,v,w,v,'#9bb2cb',3.4);
        break;
      case 'dispatch':
        metal(c,art,w,h,'steel','#29436764');
        conduit(c,[[14,h],[14,16],[w,16]]);
        for (const u of [x-40,x+43]) hardware(c,'fan',u,y+8);
        break;
      case 'pavilion': hip(c,art,w,h); break;
      case 'cabana': hip(c,art,w,h,true); break;
      case 'kiosk': canvasBays(c,w,h,['#efa821','#285799']); break;
      case 'shed': tile(c,art,'zinc',w,h); break;
      case 'intake':
        metal(c,art,w,h,'steel','#20376057');
        for (let v=20;v<h-15;v+=49) hardware(c,'shutter',x,v);
        break;
      case 'pump':
        metal(c,art,w,h,'navy','#25355187');
        hazard(c,w,13);
        break;
      default: throw new Error('未知屋面模组 '+style);
    }
    fill(c,0,0,w,h,'#25284616');
    c.restore();
    frame(c,0,0,w,h,'#231d38cc',1.4);
    for (const a of [2,w-2]) for (const b of [2,h-2]) pin(c,a,b);
    c.restore();
  }
  globalThis.RoofKit={draw};
})();
