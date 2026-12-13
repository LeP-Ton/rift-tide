'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
for (const name of ['port','navigation','paint','plants','props','fixtures','roofs','architecture']) require('../src/'+name);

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

test('室内外陈设只按平面几何绘制，所有屋面只等比采样裸材',()=>{
  const art=new Paint.Art([]);
  const allowed=[[564,240,125,159],[43,855,74,133],[952,877,120,36],[746,1108,57,116]];
  art.images.canopies={naturalWidth:1254};
  let samples=0;
  const noop=()=>{}, gradient=()=>({addColorStop:noop});
  // 记录静态场景的采样及缩放。旧道具贴图和整个屋面都不应出现在这条绘制路径中。
  const c=new Proxy({
    createLinearGradient:gradient,createRadialGradient:gradient,
    scale(x,y){assert.ok(x>0 && x===y)},
    arc(x,y,r){assert.ok(Number.isFinite(x+y+r) && r>=0)},
    ellipse(){assert.fail('圆形道具不能因投影成为椭圆')},
    drawImage(image,x,y,w,h,u,v,s,d) {
      assert.equal(image,art.images.canopies);
      assert.ok(allowed.some(p=>p.every((a,i)=>a===[x,y,w,h][i])));
      assert.ok(Number.isFinite(u+v) && Math.abs(s/w-d/h)<1e-9);
      samples++;
    }
  },{get:(obj,key)=>obj[key]??noop});
  Architecture.paint(c,art,noop);
  const styles=new Set();
  for (const room of Port.rooms) {
    for (const {roof,box:[x,y,w,h]} of room.zones || [room]) {
      assert.ok(!styles.has(roof),roof);
      styles.add(roof);
      RoofKit.draw(c,art,[x,y,w,h,roof]);
    }
  }
  assert.equal(styles.size,20);
  assert.ok(samples>0);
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
