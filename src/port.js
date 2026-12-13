'use strict';

(() => {
  // 平面图的每格对应两个世界单位。扩图只改布局，不改变角色半径和移动速度。
  const scale=2, width=1600, height=960, dockY=770, thickness=9;
  const point=(x,y)=>({x:x*scale,y:y*scale});
  const rect=([x,y,w,h])=>[x*scale,y*scale,w*scale,h*scale];
  const sites=[{name:'A',...point(334,319)},{name:'B',...point(1252,326)}];
  const fountain=[881,655];
  // 出生区两侧为可穿行的街区。岸线只保留小型亭台、栈桥和护栏。
  const quays=[[0,172,12,616],[1590,130,10,668]];
  const blocks=[
    [0,0,152,58,[1,0]], [0,58,60,114,[2]], [12,393,88,114,[0]],
    [0,788,68,172,[1]], [68,922,78,38,[2]],
    [1496,0,104,64,[6]],[1558,64,42,66,[7]], [1488,408,102,122,[8]],
    [1532,798,68,162,[7]], [1466,922,66,38,[6]],
    [632,204,73,166,[0,2]], [544,274,88,96,[1]]
  ];
  const props=[
    [178,280,46,46,'parasol'], [208,339,46,46,'parasol'], [392,226,48,42,4], [409,345,39,42,4],
    [1183,300,36,48,7], [1348,293,62,66,7], [1360,359,50,43,6],
    [70,228,45,45,4], [103,619,47,47,'parasol'], [58,697,44,44,5],
    [1458,207,49,54,6], [1421,623,57,45,7], [1478,623,50,45,6],
    [fountain[0]-36,fountain[1]-36,72,72,8]
  ];

  // 内外墙都按边、门中心与净宽分段。分区只定义铺地和地名，碰撞由实墙、家具决定。
  const rooms=[
    {
      id:'hall', title:'市政厅', box:[500,8,602,196], cut:['SE',928,158], floor:2,
      doors:{S:[[575,70],[792,86],[1019,82]], W:[[109,72]], E:[[90,72]]},
      dividers:[['W',647,17,195,[[111,80]]],['E',919,17,149,[[89,72]]]],
      zones:[
        {title:'档案室',box:[509,17,138,178],floor:3,roof:1},
        {title:'议事厅',box:[656,17,263,178],floor:2,roof:4},
        {title:'东阅览室',box:[928,17,165,132],floor:3,roof:0}
      ],
      items:[[510,18,47,28,3],[564,18,65,28,3],[509,162,29,29,9],
        [931,18,61,25,2],[1027,18,63,27,3],[1062,121,29,27,9],
        [663,26,61,28,2],[845,28,62,26,2],[666,157,27,27,4],[878,157,27,27,4]]
    },
    {
      id:'freight', title:'货运站', box:[504,754,601,198], cut:['NW',654,812], floor:3,
      doors:{N:[[576,78],[766,94],[990,82]], W:[[871,74]], E:[[895,68]]},
      dividers:[['W',654,821,943,[[874,74]]],['S',851,884,1096,[[989,86]]],
        ['E',884,860,943,[[902,66]]]],
      zones:[
        {title:'西装卸台',box:[513,821,141,122],floor:3,roof:6},
        {title:'分拣长厅',box:[663,763,221,180],floor:1,roof:8},
        {title:'快运口',box:[884,763,212,88],floor:1,roof:6},
        {title:'调度室',box:[893,860,203,83],floor:3,roof:7}
      ],
      items:[[513,910,58,33,14],[599,914,53,29,12],[666,765,50,35,15],
        [834,766,40,32,14],[663,914,58,28,12],[776,914,52,29,14],
        [900,764,36,36,14],[1050,763,45,34,15],[971,915,72,28,13]]
    },
    {
      id:'market', title:'滨海商铺', box:[212,433,292,289], cut:['NE',439,510], floor:0,
      doors:{N:[[259,70],[374,70]], S:[[345,78]], W:[[563,72]], E:[[471,58],[567,76]]},
      dividers:[['W',300,442,624,[[526,78]]],['S',624,300,495,[[395,80]]]],
      zones:[
        {title:'临海拱廊',box:[221,442,79,191],floor:2,roof:5},
        {title:'集市厅',box:[309,519,186,105],floor:0,roof:0},
        {title:'南前厅',box:[221,633,274,80],floor:3,roof:2},
        {title:'花市门廊',box:[309,442,121,77],floor:0,roof:1}
      ],
      items:[[309,443,31,32,0],[453,519,41,20,1],[450,597,45,26,0],
        [442,673,52,40,1],[221,685,28,28,9],[256,687,22,24,9]]
    },
    {
      id:'depot', title:'船坞仓库', box:[1044,440,282,294], cut:['SW',1118,634], floor:1,
      doors:{N:[[1161,74]], S:[[1180,80]], W:[[496,70]], E:[[571,76]]},
      dividers:[['E',1228,449,725,[[541,76],[676,66]]],['S',625,1118,1228,[[1169,70]]]],
      zones:[
        {title:'吊装长廊',box:[1237,449,80,276],floor:2,roof:6},
        {title:'备货厅',box:[1053,449,175,176],floor:1,roof:8},
        {title:'理货前厅',box:[1127,634,101,91],floor:3,roof:7}
      ],
      items:[[1237,449,80,32,12],[1192,449,36,43,14],[1053,557,40,67,15],
        [1196,590,32,35,14],[1285,703,32,22,13],[1053,449,35,18,14]]
    },
    {
      id:'garden', title:'玻璃花园', box:[556,424,214,252], roof:[5], floor:2,
      doors:{N:[[653,68]], S:[[680,68]], W:[[486,64]], E:[[552,64]]},
      items:[[566,434,48,26,9],[712,434,48,30,10],[631,489,42,34,11],
        [566,630,52,36,8],[717,634,43,32,9]]
    },
    {
      id:'tower', title:'钟楼大厅', box:[830,278,214,272], roof:[3], floor:2,
      doors:{N:[[947,68]], S:[[932,68]], W:[[360,64]], E:[[496,70]]},
      items:[[844,288,51,31,3],[1000,292,26,26,4],[933,390,48,48,5],
        [850,506,26,26,4],[850,469,26,26,4]]
    },
    {
      id:'charts', title:'海图馆', box:[152,0,280,194], floor:3, roof:[0,4],
      doors:{E:[[108,78]],W:[[115,68]],S:[[226,74],[355,76]]},
      items:[[162,10,72,31,3],[254,10,44,27,2],[365,10,57,33,3],[268,139,37,44,9]]
    },
    {
      id:'signal', title:'信号站', box:[1170,0,326,186], floor:1, roof:[7,8],
      doors:{W:[[89,72]],S:[[1258,78],[1419,70]],E:[[127,70]]},
      items:[[1180,11,65,30,14],[1292,10,78,29,12],[1451,10,34,56,15],
        [1321,111,42,65,13],[1180,146,32,30,14]]
    },
    {
      id:'fish', title:'鱼市行栈', box:[146,788,290,172], floor:0, roof:[2,1],
      doors:{E:[[871,74]],N:[[207,76],[345,78]],W:[[854,70]]},
      items:[[249,798,43,35,0],[381,918,44,32,1],[156,906,68,44,0],[277,919,72,31,1]]
    },
    {
      id:'works', title:'机修车间', box:[1166,792,300,168], floor:1, roof:[6,7],
      doors:{W:[[890,74]],N:[[1228,74],[1396,78]],E:[[854,68]]},
      items:[[1276,802,70,38,12],[1237,915,55,35,15],[1399,907,56,43,13]]
    }
  ];
  const walls=[...blocks,...props,...quays].map(rect);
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
  for (const room of rooms) {
    room.segments=[];
    room.entries=[];
    room.passages=[];
    exterior(room);
    for (const divider of room.dividers || []) divide(room,room.passages,...divider);
    walls.push(...room.segments.map(rect),...room.items.map(rect));
  }
  function contains(p,[x,y,w,h]) {
    return p.x>=x*scale && p.x<=(x+w)*scale && p.y>=y*scale && p.y<=(y+h)*scale;
  }
  function roomAt(p) {
    return rooms.find(room=>contains(p,room.box) && room.parts.some(box=>contains(p,box)));
  }
  function zoneAt(p,room=roomAt(p)) {
    return room?.zones?.find(zone=>contains(p,zone.box));
  }
  function place(p) {
    const room=roomAt(p), zone=zoneAt(p,room);
    return zone ? room.title+' · '+zone.title : room?.title || '室外';
  }

  // 路线只指定必要的转折点。入口和最后一段可能分别重合，分路时单独估计两处的拥挤程度。
  const marketLobby=[[345,746],[345,669]];
  const depotLobby=[[1180,753],[1180,676]];
  const clockEntry=[[975,581],[932,572],[932,491]];
  const fishEntry=[[467,871],[370,871]];
  const worksEntry=[[1137,891],[1226,887]];
  const lanes={
    A:[
      {title:'前厅直达',group:'南门',exit:'商铺北',points:[...marketLobby,[395,667],[395,582],[374,483],[374,410]]},
      {title:'西廊穿行',group:'南门',exit:'商铺北',points:[...marketLobby,[259,671],[259,526],[355,526],[374,480],[374,410]]},
      {title:'海滨拱廊',group:'南门',exit:'海滨',points:[...marketLobby,[259,669],[259,415]]},
      {title:'渔市西街',group:'行栈',coast:true,exit:'西街',points:[...fishEntry,[188,861],[187,752],[179,676],[153,549],[153,374],[273,398]]},
      {title:'海堤侧门',group:'行栈',coast:true,exit:'海滨',points:[...fishEntry,[198,857],[109,854],[90,766],[38,748],[37,665],[60,563],[255,563],[259,407]]},
      {title:'集市横廊',group:'东街',exit:'海滨',points:[[529,711],[529,567],[399,567],[344,526],[259,526],[259,415]]},
      {title:'集市街',group:'东街',exit:'东街',points:[[530,704],[530,407],[446,406]]},
      {title:'花园北门',group:'花园',exit:'东街',points:[[680,705],[680,607],[712,553],[712,485],[653,466],[653,396],[513,396]]},
      {title:'花市门廊',group:'中街',exit:'商铺北',points:[[800,719],[800,552],[710,552],[595,561],[595,486],[526,486],[468,471],[391,471],[374,401]]},
      {title:'钟楼西街',group:'钟楼',exit:'东街',points:[...clockEntry,[886,407],[886,360],[773,360],[748,396],[510,396]]}
    ],
    B:[
      {title:'前厅直达',group:'南门',exit:'仓库北',points:[...depotLobby,[1169,676],[1169,578],[1161,474],[1161,402]]},
      {title:'东廊穿行',group:'南门',exit:'仓库北',points:[...depotLobby,[1270,676],[1270,541],[1153,541],[1161,405]]},
      {title:'车间北廊',group:'车间',coast:true,exit:'东岸',points:[...worksEntry,[1410,871],[1410,754],[1374,596],[1436,456],[1346,423],[1260,419]]},
      {title:'东堤环道',group:'车间',coast:true,exit:'东堤',points:[...worksEntry,[1412,875],[1504,852],[1559,734],[1556,569],[1443,559],[1440,270],[1316,259]]},
      {title:'沿海栈道',group:'东岸',exit:'东岸',points:[[1354,752],[1354,424],[1261,417],[1257,363]]},
      {title:'仓库东门',group:'东岸',exit:'仓库北',points:[[1354,762],[1354,571],[1271,571],[1271,541],[1154,541],[1161,406]]},
      {title:'钟楼连廊',group:'钟楼',exit:'仓库北',points:[...clockEntry,[1014,496],[1117,496],[1160,411]]},
      {title:'钟楼北门',group:'钟楼',exit:'钟楼北',points:[...clockEntry,[886,415],[891,335],[947,313],[947,249],[1042,249]]},
      {title:'喷泉街',group:'中街',exit:'钟楼北',points:[[800,716],[800,360],[885,360],[946,338],[947,249],[1035,249]]},
      {title:'花园北街',group:'花园',exit:'北街',points:[[680,710],[680,582],[711,552],[800,552],[791,244],[978,244],[1041,249]]}
    ]
  };
  // 钟楼连廊的两端各留一个集合点，减少队员在仓库北门扎堆。
  const hold={A:[[336,316],[309,350],[287,271],[274,305],[319,400]],
    B:[[1014,490],[1069,492],[1161,398],[1246,353],[1250,325]]};
  // 两翼交替借道海图馆和信号站，未接到目标信号时不按对方的分路调整。
  const westSplit=[[512,469],[812,302],[897,380],[1097,476]];
  const eastSplit=[[456,298],[600,478],[812,302],[947,229]];
  // 同一侧再次分守时轮换南门和尽头侧门，避免两个大厅只有靠近出生点的一半被用到。
  const posts=[
    [[160,231],...westSplit], [...eastSplit,[1425,222]],
    [[122,161],...westSplit], [...eastSplit,[1519,159]]
  ];
  const attackSpawns=[[577,873],[702,840],[808,871],[945,889],[1035,812]];
  const defenseSpawns=[[572,108],[711,106],[784,126],[856,93],[1016,92]];
  function spawn(attacking,slot) {
    return point(...(attacking?attackSpawns:defenseSpawns)[slot]);
  }
  globalThis.Port={width:width*scale,height:height*scale,marginX:560,marginY:260,scale,point,spawn,
    walls,sites,rooms,roomAt,zoneAt,place,blocks,quays,props,dockY,fountain,thickness,lanes,hold,posts};
})();
