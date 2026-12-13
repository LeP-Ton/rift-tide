'use strict';

(() => {
  // 平面图的每格对应两个世界单位。扩图只改布局，不改变角色半径和移动速度。
  const scale=2, width=1200, height=960, dockY=770, thickness=9;
  const point=(x,y)=>({x:x*scale,y:y*scale});
  const rect=([x,y,w,h])=>[x*scale,y*scale,w*scale,h*scale];
  const sites=[{name:'A',...point(208,319)},{name:'B',...point(948,326)}];
  const fountain=[681,655];
  // 西岸的步道穿过商铺，东岸保留露天栈道。中路的折角连廊和钟楼错开。
  const quays=[[0,250,12,550],[1190,265,10,535]];
  const blocks=[
    [0,0,246,190,[1,0]], [0,190,98,60,[2]], [0,800,228,160,[0,1]],
    [954,0,246,190,[6,7]], [1128,190,72,75,[8]], [972,800,228,160,[8,6]],
    [432,204,73,166,[0,2]], [344,274,88,96,[1]]
  ];
  const props=[
    [52,280,46,46,'parasol'], [82,339,46,46,'parasol'], [253,218,48,42,4], [262,345,39,42,4],
    [879,300,36,48,7], [1044,293,62,66,7], [1056,359,50,43,6],
    [fountain[0]-36,fountain[1]-36,72,72,8]
  ];

  // 内外墙都按边、门中心与净宽分段。分区只定义铺地和地名，碰撞由实墙、家具决定。
  const rooms=[
    {
      id:'hall', title:'市政厅', box:[300,8,602,196], cut:['SE',728,158], floor:2,
      doors:{S:[[375,70],[592,86],[819,82]], W:[[109,72]], E:[[90,72]]},
      dividers:[['W',447,17,195,[[111,80]]],['E',719,17,149,[[89,72]]]],
      zones:[
        {title:'档案室',box:[309,17,138,178],floor:3,roof:1},
        {title:'议事厅',box:[456,17,263,178],floor:2,roof:4},
        {title:'东阅览室',box:[728,17,165,132],floor:3,roof:0}
      ],
      items:[[310,18,47,28,3],[364,18,65,28,3],[309,162,29,29,9],
        [731,18,61,25,2],[827,18,63,27,3],[862,121,29,27,9],
        [463,26,61,28,2],[645,28,62,26,2],[466,157,27,27,4],[678,157,27,27,4]]
    },
    {
      id:'freight', title:'货运站', box:[304,754,601,198], cut:['NW',454,812], floor:3,
      doors:{N:[[376,78],[566,94],[790,82]], W:[[871,74]], E:[[895,68]]},
      dividers:[['W',454,821,943,[[874,74]]],['S',851,684,896,[[789,86]]],
        ['E',684,860,943,[[902,66]]]],
      zones:[
        {title:'西装卸台',box:[313,821,141,122],floor:3,roof:6},
        {title:'分拣长厅',box:[463,763,221,180],floor:1,roof:8},
        {title:'快运口',box:[684,763,212,88],floor:1,roof:6},
        {title:'调度室',box:[693,860,203,83],floor:3,roof:7}
      ],
      items:[[313,910,58,33,14],[399,914,53,29,12],[466,765,50,35,15],
        [634,766,40,32,14],[463,914,58,28,12],[576,914,52,29,14],
        [700,764,36,36,14],[850,763,45,34,15],[771,915,72,28,13]]
    },
    {
      id:'market', title:'滨海商铺', box:[12,433,292,289], cut:['NE',239,510], floor:0,
      doors:{N:[[59,70],[174,70]], S:[[145,78]], E:[[471,58],[567,76]]},
      dividers:[['W',100,442,624,[[526,78]]],['S',624,100,295,[[195,80]]]],
      zones:[
        {title:'临海拱廊',box:[21,442,79,191],floor:2,roof:5},
        {title:'集市厅',box:[109,519,186,105],floor:0,roof:0},
        {title:'南前厅',box:[21,633,274,80],floor:3,roof:2},
        {title:'花市门廊',box:[109,442,121,77],floor:0,roof:1}
      ],
      items:[[109,443,31,32,0],[253,519,41,20,1],[250,597,45,26,0],
        [242,673,52,40,1],[21,685,28,28,9],[56,687,22,24,9]]
    },
    {
      id:'depot', title:'船坞仓库', box:[844,440,282,294], cut:['SW',918,634], floor:1,
      doors:{N:[[961,74]], S:[[980,80]], W:[[496,70]], E:[[571,76]]},
      dividers:[['E',1028,449,725,[[541,76],[676,66]]],['S',625,918,1028,[[969,70]]]],
      zones:[
        {title:'吊装长廊',box:[1037,449,80,276],floor:2,roof:6},
        {title:'备货厅',box:[853,449,175,176],floor:1,roof:8},
        {title:'理货前厅',box:[927,634,101,91],floor:3,roof:7}
      ],
      items:[[1037,449,80,32,12],[992,449,36,43,14],[853,557,40,67,15],
        [996,590,32,35,14],[1085,703,32,22,13],[853,449,35,18,14]]
    },
    {
      id:'garden', title:'玻璃花园', box:[356,424,214,252], roof:[5], floor:2,
      doors:{N:[[453,68]], S:[[480,68]], W:[[486,64]], E:[[552,64]]},
      items:[[366,434,48,26,9],[512,434,48,30,10],[431,489,42,34,11],
        [366,630,52,36,8],[517,634,43,32,9]]
    },
    {
      id:'tower', title:'钟楼大厅', box:[630,278,214,272], roof:[3], floor:2,
      doors:{N:[[747,68]], S:[[732,68]], W:[[360,64]], E:[[496,70]]},
      items:[[644,288,51,31,3],[800,292,26,26,4],[733,390,48,48,5],
        [650,506,26,26,4],[650,469,26,26,4]]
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
  const marketLobby=[[145,746],[145,669]];
  const depotLobby=[[980,753],[980,676]];
  const clockEntry=[[775,581],[732,572],[732,491]];
  const lanes={
    A:[
      {title:'前厅直达',group:'南门',exit:'商铺北',points:[...marketLobby,[195,667],[195,582],[174,483],[174,410]]},
      {title:'西廊穿行',group:'南门',exit:'商铺北',points:[...marketLobby,[59,671],[59,526],[155,526],[174,480],[174,410]]},
      {title:'海滨拱廊',group:'南门',exit:'海滨',points:[...marketLobby,[59,669],[59,415]]},
      {title:'集市横廊',group:'东街',exit:'海滨',points:[[329,711],[329,567],[199,567],[144,526],[59,526],[59,415]]},
      {title:'集市街',group:'东街',exit:'东街',points:[[330,704],[330,407],[246,406]]},
      {title:'花园北门',group:'花园',exit:'东街',points:[[480,705],[480,607],[512,553],[512,485],[453,466],[453,396],[313,396]]},
      {title:'花市门廊',group:'中街',exit:'商铺北',points:[[600,719],[600,552],[510,552],[395,561],[395,486],[326,486],[268,471],[191,471],[174,401]]},
      {title:'钟楼西街',group:'钟楼',exit:'东街',points:[...clockEntry,[686,407],[686,360],[573,360],[548,396],[310,396]]}
    ],
    B:[
      {title:'前厅直达',group:'南门',exit:'仓库北',points:[...depotLobby,[969,676],[969,578],[961,474],[961,402]]},
      {title:'东廊穿行',group:'南门',exit:'仓库北',points:[...depotLobby,[1070,676],[1070,541],[953,541],[961,405]]},
      {title:'沿海栈道',group:'东岸',exit:'东岸',points:[[1154,752],[1154,423],[1022,422],[1010,360]]},
      {title:'仓库东门',group:'东岸',exit:'仓库北',points:[[1154,762],[1154,571],[1071,571],[1071,541],[954,541],[961,406]]},
      {title:'钟楼连廊',group:'钟楼',exit:'仓库北',points:[...clockEntry,[814,496],[917,496],[960,411]]},
      {title:'钟楼北门',group:'钟楼',exit:'钟楼北',points:[...clockEntry,[686,415],[691,335],[747,313],[747,249],[842,249]]},
      {title:'喷泉街',group:'中街',exit:'钟楼北',points:[[600,716],[600,360],[685,360],[746,338],[747,249],[835,249]]},
      {title:'花园北街',group:'花园',exit:'北街',points:[[480,710],[480,582],[511,552],[600,552],[591,244],[778,244],[841,249]]}
    ]
  };
  // 钟楼连廊的两端各留一个集合点，减少队员在仓库北门扎堆。
  const hold={A:[[210,316],[183,350],[161,271],[148,305],[193,400]],
    B:[[814,490],[869,492],[961,398],[942,353],[946,325]]};
  // 两翼一起轮换，东侧分别从仓库和船坞广场出发，避免每回合都穿进仓库再折返。
  const posts=[
    [[290,290],[312,469],[612,302],[697,380],[897,476]],
    [[256,298],[400,478],[612,302],[697,380],[953,286]]
  ];
  const attackSpawns=[[377,873],[502,840],[608,871],[745,889],[835,812]];
  const defenseSpawns=[[372,108],[511,106],[584,126],[656,93],[816,92]];
  function spawn(attacking,slot) {
    return point(...(attacking?attackSpawns:defenseSpawns)[slot]);
  }
  globalThis.Port={width:width*scale,height:height*scale,marginX:560,marginY:260,scale,point,spawn,
    walls,sites,rooms,roomAt,zoneAt,place,blocks,quays,props,dockY,fountain,thickness,lanes,hold,posts};
})();
