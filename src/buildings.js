'use strict';

(() => {
  const thickness=9;
  // 建筑在自己的平面图中定义。门洞记中心和净宽，分室依次记名称、矩形、地面和屋面模组。
  // 拼装只允许平移，扩大一栋建筑时显式增减开间，门宽、家具和邻室都保持原来的尺寸。
  // 最大肩宽约 16 格。人行门留两人左右的净宽，主厅、货运通道和装卸口另按用途留宽。
  const plans={
    hall:{
      title:'市政厅', size:[602,240], floor:2, cut:['SE',428,196],
      doors:{S:[[75,40],[292,64],[519,42]],W:[[122,38]],E:[[100,38]]},
      dividers:[['W',147,9,231,[[117,46]]],['E',419,9,187,[[100,46]]]],
      zones:[
        ['档案室',[9,9,138,222],3,'archive'],
        ['议事厅',[156,9,263,222],2,'dome'],
        ['东阅览室',[428,9,165,178],3,'library']
      ],
      items:[[10,10,47,28,3],[64,10,65,28,3],[9,198,29,29,9],
             [431,10,61,25,2],[527,10,63,27,3],[562,155,29,27,9],
             [163,18,61,28,2],[345,18,62,26,2],[166,193,27,27,4],
             [378,193,27,27,4]]
    },
    freight:{
      title:'货运站', size:[601,242], floor:3, cut:['NW',150,60],
      doors:{N:[[72,70],[262,88],[486,60]],W:[[137,64]],E:[[158,38]]},
      dividers:[['W',150,69,233,[[137,62]]],['S',119,380,592,[[485,44]]],['E',380,128,233,[[189,38]]]],
      zones:[
        ['西装卸台',[9,69,141,164],3,'loading'],
        ['分拣长厅',[159,9,221,224],1,'sorting'],
        ['快运口',[380,9,212,110],1,'express'],
        ['调度室',[389,128,203,105],3,'dispatch']
      ],
      items:[[9,200,58,33,14],[95,204,53,29,12],[162,11,50,35,15],
             [330,12,40,32,14],[159,204,58,28,12],[272,204,52,29,14],
             [396,10,36,36,14],[546,9,45,34,15],[467,205,72,28,13]]
    },
    market:{
      title:'滨海商铺', size:[328,349], floor:0, cut:['NE',266,93],
      doors:{N:[[77,56],[206,40]],S:[[183,56]],W:[[161,46]],E:[[45,34],[163,38]]},
      dividers:[['W',120,9,231,[[121,44]]],['S',231,120,319,[[233,50]]]],
      zones:[
        ['临海拱廊',[9,9,111,231],2,'arcade'],
        ['集市厅',[129,102,190,129],0,'bazaar'],
        ['南前厅',[9,240,310,100],3,'awning'],
        ['花市门廊',[129,9,128,93],0,'florist']
      ],
      items:[[130,10,30,31,0],[277,103,41,24,1],[283,201,35,29,0],
             [266,299,52,40,1],[10,307,30,30,9],[45,310,26,26,8]]
    },
    depot:{
      title:'船坞仓库', size:[312,354], floor:1, cut:['SW',60,236],
      doors:{N:[[103,74]],S:[[122,44]],W:[[76,44]],E:[[167,66]]},
      dividers:[['E',196,9,345,[[129,68],[288,40]]],['S',227,60,196,[[111,42]]]],
      zones:[
        ['吊装长廊',[205,9,98,336],2,'gantry'],
        ['备货厅',[9,9,187,218],1,'storage'],
        ['理货前厅',[69,236,127,109],3,'office']
      ],
      items:[[205,9,98,32,12],[156,9,40,43,14],[9,154,40,72,15],
             [162,190,32,35,14],[268,321,32,22,13],[9,9,35,18,14]]
    },
    garden:{
      title:'玻璃花园', size:[234,340], floor:2, roof:'atrium',
      doors:{N:[[117,48]],S:[[117,48]],W:[[170,38]],E:[[170,38]]},
      items:[[14,14,40,40,9],[180,14,40,40,9],[85,138,64,64,11],
             [14,286,40,40,10],[180,286,40,40,10]]
    },
    tower:{
      title:'钟楼大厅', size:[204,360], floor:2, roof:'belfry',
      doors:{N:[[102,50]],S:[[102,50]],W:[[97,40]],E:[[251,44]]},
      items:[[12,12,51,31,3],[160,12,30,30,4],[78,156,48,48,5],
             [18,308,30,30,4],[18,260,30,30,4]]
    },
    charts:{
      title:'海图馆', size:[292,236], floor:3, roof:'compass',
      doors:{E:[[127,40]],W:[[132,36]],S:[[86,50],[215,40]]},
      items:[[10,10,72,31,3],[114,10,44,27,2],[225,10,57,33,3],
             [128,183,42,42,9]]
    },
    signal:{
      title:'信号站', size:[326,228], floor:1, roof:'station',
      doors:{W:[[105,38]],S:[[88,44],[249,38]],E:[[144,36]]},
      items:[[10,10,54,27,16],[68,10,54,27,16],[252,10,64,30,13],
             [139,188,58,30,13,Math.PI],[10,164,26,54,16]]
    },
    fish:{
      title:'鱼市行栈', size:[301,214], floor:0, roof:'fishery',
      doors:{E:[[103,48]],N:[[72,54],[210,40]],W:[[88,38]]},
      items:[[114,10,43,35,0],[246,172,44,32,1],[10,160,68,44,0],
             [142,173,72,31,1]]
    },
    works:{
      title:'机修车间', size:[310,210], floor:1, roof:'workshop',
      doors:{W:[[120,42]],N:[[62,42],[230,72]],E:[[81,38]]},
      items:[[110,10,70,38,12],[71,165,55,35,15],[244,157,56,43,13]]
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
