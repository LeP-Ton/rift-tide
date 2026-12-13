'use strict';

(() => {
  const thickness=9;
  // 建筑在自己的平面图中定义。门洞记中心和净宽，分室依次记名称、矩形、地面和屋面模组。
  // 拼装只允许平移，扩大一栋建筑时显式增减开间，门宽、家具和邻室都保持原来的尺寸。
  const plans={
    hall:{
      title:'市政厅', size:[602,240], floor:2, cut:['SE',428,196],
      doors:{S:[[75,70],[292,86],[519,82]],W:[[122,78]],E:[[100,76]]},
      dividers:[['W',147,9,231,[[117,82]]],['E',419,9,187,[[100,76]]]],
      zones:[
        ['档案室',[9,9,138,222],3,'archive'],
        ['议事厅',[156,9,263,222],2,'dome'],
        ['东阅览室',[428,9,165,178],3,'library']
      ],
      items:[[10,10,47,28,'archive'],[64,10,65,28,'archive'],[9,198,29,29,'flowerBox'],
             [431,10,61,25,'desk'],[527,10,63,27,'archive'],[562,155,29,27,'flowerBox'],
             [163,18,61,28,'desk'],[345,18,62,26,'desk'],[166,193,27,27,'column'],
             [378,193,27,27,'column']]
    },
    freight:{
      title:'货运站', size:[601,242], floor:3, cut:['NW',150,60],
      doors:{N:[[72,78],[262,94],[486,82]],W:[[137,76]],E:[[158,74]]},
      dividers:[['W',150,69,233,[[137,74]]],['S',119,380,592,[[485,88]]],['E',380,128,233,[[189,72]]]],
      zones:[
        ['西装卸台',[9,69,141,164],3,'loading'],
        ['分拣长厅',[159,9,221,224],1,'sorting'],
        ['快运口',[380,9,212,110],1,'express'],
        ['调度室',[389,128,203,105],3,'dispatch']
      ],
      items:[[9,200,58,33,'pallet'],[95,204,53,29,'tools'],[162,11,50,35,'turbine'],
             [330,12,40,32,'pallet'],[159,204,58,28,'tools'],[272,204,52,29,'pallet'],
             [396,10,36,36,'pallet'],[546,9,45,34,'turbine'],[467,205,72,28,'console']]
    },
    market:{
      title:'滨海商铺', size:[328,349], floor:0, cut:['NE',266,93],
      doors:{N:[[77,76],[206,78]],S:[[183,78]],W:[[161,76]],E:[[45,66],[163,76]]},
      dividers:[['W',120,9,231,[[121,80]]],['S',231,120,319,[[233,80]]]],
      zones:[
        ['临海拱廊',[9,9,111,231],2,'arcade'],
        ['集市厅',[129,102,190,129],0,'bazaar'],
        ['南前厅',[9,240,310,100],3,'awning'],
        ['花市门廊',[129,9,128,93],0,'florist']
      ],
      items:[[130,10,30,31,'produce'],[277,103,41,24,'textiles'],[283,201,35,29,'produce'],
             [266,299,52,40,'textiles'],[10,307,30,30,'flowerBox'],[45,310,26,26,'flowerBox']]
    },
    depot:{
      title:'船坞仓库', size:[326,354], floor:1, cut:['SW',74,236],
      doors:{N:[[117,74]],S:[[136,80]],W:[[76,76]],E:[[167,76]]},
      dividers:[['E',210,9,345,[[129,80],[288,74]]],['S',227,74,210,[[125,70]]]],
      zones:[
        ['吊装长廊',[219,9,98,336],2,'gantry'],
        ['备货厅',[9,9,201,218],1,'storage'],
        ['理货前厅',[83,236,127,109],3,'office']
      ],
      items:[[219,9,98,32,'tools'],[170,9,40,43,'pallet'],[9,154,40,72,'turbine'],
             [176,190,32,35,'pallet'],[282,321,32,22,'console'],[9,9,35,18,'pallet']]
    },
    garden:{
      title:'玻璃花园', size:[234,340], floor:2, roof:'atrium',
      doors:{N:[[111,72]],S:[[138,72]],W:[[81,70]],E:[[173,70]]},
      items:[[12,14,40,40,'flowerBox'],[177,14,40,40,'citrus'],[88,111,48,48,'pond'],
             [13,288,40,40,'leafPlanter'],[182,287,41,41,'flowerBox']]
    },
    tower:{
      title:'钟楼大厅', size:[212,360], floor:2, roof:'belfry',
      doors:{N:[[115,76]],S:[[100,74]],W:[[97,72]],E:[[251,76]]},
      items:[[12,12,51,31,'archive'],[168,12,30,30,'column'],[83,155,48,48,'clock'],
             [18,308,30,30,'column'],[18,260,30,30,'column']]
    },
    charts:{
      title:'海图馆', size:[292,236], floor:3, roof:'compass',
      doors:{E:[[127,78]],W:[[132,72]],S:[[86,74],[215,76]]},
      items:[[10,10,72,31,'archive'],[114,10,44,27,'desk'],[225,10,57,33,'archive'],
             [128,183,42,42,'flowerBox']]
    },
    signal:{
      title:'信号站', size:[326,228], floor:1, roof:'station',
      doors:{W:[[105,76]],S:[[88,78],[249,70]],E:[[144,74]]},
      items:[[10,11,65,30,'pallet'],[122,10,78,29,'tools'],[281,10,34,56,'turbine'],
             [151,153,42,65,'console'],[10,184,32,30,'pallet']]
    },
    fish:{
      title:'鱼市行栈', size:[301,214], floor:0, roof:'fishery',
      doors:{E:[[103,78]],N:[[72,76],[210,78]],W:[[88,76]]},
      items:[[114,10,43,35,'produce'],[246,172,44,32,'textiles'],[10,160,68,44,'produce'],
             [142,173,72,31,'textiles']]
    },
    works:{
      title:'机修车间', size:[310,210], floor:1, roof:'workshop',
      doors:{W:[[120,78]],N:[[62,74],[230,78]],E:[[81,72]]},
      items:[[110,10,70,38,'tools'],[71,165,55,35,'turbine'],[244,157,56,43,'console']]
    }
  };

  function divide(room,openings,side,edge,from,to,gaps=[]) {
    const flat=side==='N' || side==='S';
    const span=(a,b)=>flat ? [a,edge,b-a,thickness] : [edge,a,thickness,b-a];
    let start=from;
    for (const [mid,size] of gaps) {
      room.segments.push(span(start,mid-size/2));
      openings.push({side,box:span(mid-size/2,mid+size/2)});
      start=mid+size/2;
    }
    room.segments.push(span(start,to));
  }
  // 退台由缺角的方位和折点定义。室内判定、屋面和可见地板共享分块，露天部分不触发屋顶。
  function exterior(room) {
    const [x,y,w,h]=room.box, right=x+w, bottom=y+h;
    const [corner,u,v]=room.cut || [];
    const west=corner?.includes('W'), north=corner?.includes('N');
    room.parts=[room.box];
    if (corner) {
      room.yard=[west?x:u,north?y:v,west?u-x:right-u,north?v-y:bottom-v];
      const wing=[west?x:u,north?v:y,west?u-x:right-u,north?bottom-v:v-y];
      room.parts=[west?[u,y,right-u,h]:[x,y,u-x,h],wing];
    }
    for (const side of ['N','S','E','W']) {
      const flat=side==='N' || side==='S';
      const from=flat?x:y, to=flat?right:bottom;
      const edge=flat ? (side==='N'?y:bottom-thickness) : (side==='W'?x:right-thickness);
      const gaps=room.doors[side] || [];
      if (!corner?.includes(side)) {
        divide(room,room.entries,side,edge,from,to,gaps);
        continue;
      }
      // 在内凹转角叠合一段墙厚，防止碰撞边缘出现斜向缝隙。
      const turn=flat?u:v, inset=flat?(north?v:v-thickness):(west?u:u-thickness);
      const first=flat?west:north;
      divide(room,room.entries,side,first?inset:edge,from,turn+(first?thickness:0),gaps.filter(([m])=>m<turn));
      divide(room,room.entries,side,first?edge:inset,turn-(first?0:thickness),to,gaps.filter(([m])=>m>=turn));
    }
  }
  function place(id,x,y) {
    const plan=plans[id];
    const offset=([a,b,...rest])=>[x+a,y+b,...rest];
    const slide=(side,gaps)=>gaps.map(([mid,width])=>[mid+('NS'.includes(side)?x:y),width]);
    const doors=Object.fromEntries(Object.entries(plan.doors).map(([side,gaps])=>[side,slide(side,gaps)]));
    const room={
      id,title:plan.title,box:[x,y,...plan.size],floor:plan.floor,roof:plan.roof,
      doors,items:plan.items.map(offset),segments:[],entries:[],passages:[]
    };
    if (plan.cut) {
      const [corner,u,v]=plan.cut;
      room.cut=[corner,x+u,y+v];
    }
    if (plan.zones) {
      room.zones=plan.zones.map(([title,box,floor,roof])=>({title,box:offset(box),floor,roof}));
      room.dividers=plan.dividers.map(([side,edge,from,to,gaps])=>{
        const flat='NS'.includes(side), along=flat?x:y;
        return [side,edge+(flat?y:x),from+along,to+along,slide(side,gaps)];
      });
    }
    exterior(room);
    for (const divider of room.dividers || []) divide(room,room.passages,...divider);
    return room;
  }
  globalThis.BuildingKit={place,thickness};
})();
