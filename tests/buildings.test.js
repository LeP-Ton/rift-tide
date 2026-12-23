'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
for (const name of ['port','navigation','paint','roofs','fixtures','architecture']) require('../src/'+name);

test('同一模组再次拼装只平移，家具、分区和门洞不共享可变数据',()=>{
  const shifted=([x,y,...rest])=>[x+67,y-93,...rest];
  for (const room of Port.rooms) {
    const [x,y]=room.box;
    const other=BuildingKit.place(room.id,x+67,y-93);
    assert.deepEqual(other.box,shifted(room.box));
    if (room.yard) assert.deepEqual(other.yard,shifted(room.yard));
    for (const key of ['items','segments','parts']) {
      assert.deepEqual(other[key],room[key].map(shifted),room.title);
    }
    for (const key of ['entries','passages','zones']) {
      assert.deepEqual(other[key],room[key]?.map(part=>({...part,box:shifted(part.box)})),room.title);
    }
    other.items[0][2]=0;
    assert.deepEqual(BuildingKit.place(room.id,x,y),room);
  }
});

test('室内扩建保留十座可进入建筑，逐屋计算扣除墙体和家具的可走面积',()=>{
  const previous={市政厅:71451,货运站:71485,滨海商铺:56329,船坞仓库:50053,玻璃花园:35283,
    钟楼大厅:38717,海图馆:36590,信号站:38355,鱼市行栈:31379,机修车间:32788};
  assert.equal(Port.rooms.length,Object.keys(previous).length);
  for (const room of Port.rooms) {
    const [l,t,w,h]=room.box;
    let free=0;
    for (let x=l+.5;x<l+w;x++) for (let y=t+.5;y<t+h;y++) {
      const p=Port.point(x,y);
      if (Port.roomAt(p)===room && Nav.free(p.x,p.y)) free++;
    }
    assert.ok(free>previous[room.title]*1.25,room.title+' '+free);
  }
});

test('室内物品由等比顶面组成，不读斜视贴图或改变碰撞框',()=>{
  const items=Port.rooms.flatMap(r=>r.items);
  const previous=structuredClone(items);
  const noop=()=>{},gradient=()=>({addColorStop:noop});
  const forbidden=()=>assert.fail('室内物品只能使用平面旋转和平移、等比缩放及圆形开口');
  let clips=0,depth=0;
  const c=new Proxy({
    createLinearGradient:gradient,createRadialGradient:gradient,
    save(){depth++},
    restore(){assert.ok(--depth>=0)},
    scale(x,y){assert.ok(x>0 && x===y)},
    arc(x,y,r){assert.ok(Number.isFinite(x+y+r) && r>0)},
    clip(){clips++},
    transform:forbidden,setTransform:forbidden,drawImage:forbidden,ellipse:forbidden
  },{get:(obj,key)=>obj[key]??noop});
  assert.equal(items.length,57);
  assert.equal(new Set(items.map(item=>item[4])).size,15);
  for (const item of items) {
    const before=clips;
    Fixtures.draw(c,item);
    assert.equal(depth,0);
    assert.ok(clips>before,'物品应裁切在自身平面范围内');
  }
  assert.deepEqual(items,previous);
});

test('室内仅保留两处地板嵌花，屋面和室外道具沿用原图集',t=>{
  const art=new Paint.Art([]);
  for (const key of ['canopies','interiors','props']) art.images[key]={key,naturalWidth:1254};
  const counts={canopies:0,interiors:0,props:0};
  const inlays=[];
  const noop=()=>{}, gradient=()=>({addColorStop:noop});
  // 记录场地绘图路径的实际采样调用，排除屏幕像素取整和角色动画的影响。
  const c=new Proxy({
    createLinearGradient:gradient,createRadialGradient:gradient,
    scale(x,y){assert.equal(Math.abs(x),Math.abs(y))},
    drawImage(image,x,y,w,h,u,v,s,d) {
      assert.ok(x>=0 && x+w<=1254 && y>=0 && y+h<=1254);
      assert.ok(w>0 && h>0 && s>0 && d>0 && Number.isFinite(u+v));
      assert.ok(Math.abs(s/w-d/h)<1e-9,image.key+' '+[w,h,s,d]);
      if (image.key==='interiors') inlays.push([x,y]);
      counts[image.key]++;
    }
  },{get:(obj,key)=>obj[key]??noop});
  const draw=Fixtures.draw,seen=[];
  try {
    Fixtures.draw=(ctx,item)=>{seen.push(item);draw(ctx,item)};
    Architecture.paint(c,art,noop);
  } finally {
    Fixtures.draw=draw;
  }
  assert.deepEqual(seen,Port.rooms.flatMap(r=>r.items));
  assert.deepEqual(inlays,[[631,317],[945,317]]);
  const styles=new Set();
  for (const room of Port.rooms) {
    for (const {roof,box:[x,y,w,h]} of room.zones || [room]) {
      assert.ok(!styles.has(roof),roof);
      styles.add(roof);
      RoofKit.draw(c,art,[x,y,w,h,roof]);
    }
  }
  assert.equal(styles.size,20);
  for (const [key,n] of Object.entries(counts)) assert.ok(n>0,key);
  for (const key of Object.keys(counts)) {
    for (const [s,d] of [[96,21],[19,97]]) art.draw(c,key,0,0,0,s,d);
  }
  t.diagnostic(JSON.stringify(counts));
});

test('建筑名牌贴在外墙并避开门洞和盆栽',()=>{
  const roofs=new Architecture.Roofs();
  for (const [index,room] of Port.rooms.entries()) {
    const {lx,ly,size}=roofs.labels[index];
    for (const [x,y,w,h] of [...room.items,...room.entries.map(e=>e.box)]) {
      assert.ok(ly+8<=y || ly-8>=y+h || lx+size/2<=x || lx-size/2>=x+w,room.title);
    }
  }
});

test('花园四门与池心共轴，四角花台成对分布',()=>{
  const room=Port.rooms.find(r=>r.id==='garden');
  const [x,y,w,h]=room.box, cx=x+w/2,cy=y+h/2;
  for (const [side,doors] of Object.entries(room.doors)) {
    assert.equal(doors.length,1);
    assert.equal(doors[0][0],'NS'.includes(side)?cx:cy);
  }
  const [pond]=Port.circles;
  assert.deepEqual(pond,{...Port.point(cx,cy),radius:64});
  const pots=room.items.filter(i=>i[4]!==11);
  assert.equal(pots.length,4);
  for (const [l,t,s,d,id] of pots) {
    assert.ok(pots.some(([u,v,a,b,k])=>u===2*cx-l-s && v===t && a===s && b===d && id===k));
    assert.ok(pots.some(([u,v,a,b])=>u===l && v===2*cy-t-d && a===s && b===d));
  }
});

test('人行侧门、主厅入口与设备装卸口按用途分级',()=>{
  const doors=id=>Port.rooms.find(r=>r.id===id).doors;
  for (const id of ['charts','garden','tower','signal','fish','market','hall']) {
    for (const side of ['W','E']) for (const [,width] of doors(id)[side]) assert.ok(width<=48,id);
  }
  assert.ok(doors('hall').S[1][1]>=60);
  assert.ok(doors('freight').N[1][1]>=80);
  for (const width of [doors('depot').N[0][1],doors('depot').E[0][1],doors('works').N[1][1]]) {
    assert.ok(width>=64);
  }
});
