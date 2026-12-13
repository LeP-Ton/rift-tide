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
      id:'hall', title:'市政厅', box:[300,8,600,196], roof:[1,4,1], floor:2,
      doors:{S:[[389,64],[600,80],[811,64]], W:[[104,68]], E:[[104,68]]},
      dividers:[['W',442,17,195,[[104,76]]],['E',749,17,195,[[104,76]]]],
      zones:[
        {title:'档案室',box:[309,17,133,178],floor:3},
        {title:'议事厅',box:[451,17,298,178],floor:2},
        {title:'阅览室',box:[758,17,133,178],floor:3}
      ],
      items:[[310,18,63,29,3],[389,18,52,29,3],[309,166,29,29,9],[764,18,50,28,2],
        [827,18,63,29,3],[862,166,29,29,9],[476,24,63,29,2],[661,24,63,29,2],
        [465,158,26,26,4],[709,158,26,26,4],[519,158,26,26,4],[655,158,26,26,4]]
    },
    {
      id:'freight', title:'货运站', box:[300,756,600,196], roof:[6,8,6], floor:3,
      doors:{N:[[389,64],[600,80],[811,64]], W:[[856,68]], E:[[856,68]]},
      dividers:[['W',442,765,943,[[856,76]]],['E',749,765,943,[[856,76]]]],
      zones:[
        {title:'分拣间',box:[309,765,133,178],floor:1},
        {title:'装卸厅',box:[451,765,298,178],floor:3},
        {title:'调度室',box:[758,765,133,178],floor:1}
      ],
      items:[[309,765,33,34,14],[309,909,60,34,14],[389,912,53,31,12],
        [858,765,33,34,15],[758,912,70,31,13],[851,909,40,34,14],
        [457,765,51,31,14],[692,765,51,31,14],[525,765,26,27,15],[649,765,26,27,15],
        [478,917,68,26,12],[654,917,68,26,13]]
    },
    {
      id:'market', title:'滨海商铺', box:[12,443,274,278], roof:[0,2], floor:0,
      doors:{N:[[59,70],[187,74]], S:[[142,78]], E:[[562,72]]},
      dividers:[['W',98,452,623,[[536,72]]],['S',623,98,277,[[206,74]]]],
      zones:[
        {title:'西廊',box:[21,452,77,180],floor:2},
        {title:'集市厅',box:[107,452,170,171],floor:0},
        {title:'南前厅',awning:true,box:[21,632,256,80],floor:3}
      ],
      items:[[107,452,38,37,0],[235,452,42,45,1],[242,598,35,25,0],
        [235,677,42,35,1],[21,684,28,28,9],[56,687,22,24,9]]
    },
    {
      id:'depot', title:'船坞仓库', box:[844,440,274,278], roof:[6,7], floor:1,
      doors:{N:[[961,74]], S:[[1010,76]], W:[[496,70]], E:[[562,74]]},
      dividers:[['E',1025,449,618,[[536,74]]],['S',618,853,1034,[[943,74]]]],
      zones:[
        {title:'东廊',box:[1034,449,75,178],floor:2},
        {title:'备货厅',box:[853,449,172,169],floor:1},
        {title:'南前厅',awning:true,box:[853,627,256,82],floor:3}
      ],
      items:[[1034,449,75,32,12],[990,449,35,43,14],[853,557,42,61,15],
        [986,591,39,27,14],[853,674,55,35,15],[1080,682,29,27,13]]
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
  for (const room of rooms) {
    const [x,y,w,h]=room.box;
    room.segments=[];
    room.entries=[];
    room.passages=[];
    for (const side of ['N','S','E','W']) {
      const flat=side==='N' || side==='S';
      const edge=flat ? (side==='N'?y:y+h-thickness) : (side==='W'?x:x+w-thickness);
      divide(room,room.entries,side,edge,flat?x:y,flat?x+w:y+h,room.doors[side]);
    }
    for (const divider of room.dividers || []) divide(room,room.passages,...divider);
    walls.push(...room.segments.map(rect),...room.items.map(rect));
  }
  function contains(p,[x,y,w,h]) {
    return p.x>=x*scale && p.x<=(x+w)*scale && p.y>=y*scale && p.y<=(y+h)*scale;
  }
  function roomAt(p) {
    return rooms.find(room=>contains(p,room.box));
  }
  function zoneAt(p,room=roomAt(p)) {
    return room?.zones?.find(zone=>contains(p,zone.box));
  }
  function place(p) {
    const room=roomAt(p), zone=zoneAt(p,room);
    return zone ? room.title+' · '+zone.title : room?.title || '室外';
  }

  // 路线只指定必要的转折点。入口和最后一段可能分别重合，分路时单独估计两处的拥挤程度。
  const marketLobby=[[142,746],[142,669]];
  const depotLobby=[[1010,746],[1010,668]];
  const clockEntry=[[775,581],[732,572],[732,491]];
  const lanes={
    A:[
      {title:'前厅直达',group:'南门',exit:'商铺北',points:[...marketLobby,[206,667],[206,582],[187,483],[187,410]]},
      {title:'西廊穿行',group:'南门',exit:'商铺北',points:[...marketLobby,[59,671],[59,536],[155,536],[187,480],[187,410]]},
      {title:'海滨拱廊',group:'南门',exit:'海滨',points:[...marketLobby,[59,669],[59,415]]},
      {title:'商铺东门',group:'东街',exit:'商铺北',points:[[320,711],[320,562],[205,562],[187,411]]},
      {title:'集市街',group:'东街',exit:'东街',points:[[320,704],[320,407],[246,406]]},
      {title:'花园北门',group:'花园',exit:'东街',points:[[480,705],[480,607],[512,553],[512,485],[453,466],[453,396],[313,396]]},
      {title:'花园西门',group:'中街',exit:'东街',points:[[600,719],[600,552],[510,552],[395,561],[395,486],[320,486],[320,410]]},
      {title:'钟楼西街',group:'钟楼',exit:'东街',points:[...clockEntry,[686,407],[686,360],[573,360],[548,396],[310,396]]}
    ],
    B:[
      {title:'前厅直达',group:'南门',exit:'仓库北',points:[...depotLobby,[943,666],[943,578],[961,474],[961,402]]},
      {title:'东廊穿行',group:'南门',exit:'仓库北',points:[...depotLobby,[1070,663],[1070,536],[953,536],[961,405]]},
      {title:'沿海栈道',group:'东岸',exit:'东岸',points:[[1154,752],[1154,423],[1022,422],[1010,360]]},
      {title:'仓库东门',group:'东岸',exit:'仓库北',points:[[1154,746],[1154,562],[1071,562],[1071,536],[954,536],[961,406]]},
      {title:'钟楼连廊',group:'钟楼',exit:'仓库北',points:[...clockEntry,[814,496],[917,496],[960,411]]},
      {title:'钟楼北门',group:'钟楼',exit:'钟楼北',points:[...clockEntry,[686,415],[691,335],[747,313],[747,249],[842,249]]},
      {title:'喷泉街',group:'中街',exit:'钟楼北',points:[[600,716],[600,360],[685,360],[746,338],[747,249],[835,249]]},
      {title:'花园北街',group:'花园',exit:'北街',points:[[480,710],[480,582],[511,552],[600,552],[591,244],[778,244],[841,249]]}
    ]
  };
  const hold={A:[[210,316],[183,350],[161,271],[148,305],[193,400]],
    B:[[904,499],[956,473],[961,398],[901,364],[946,325]]};
  const eastPosts=[[612,302],[697,380],[897,476]];
  const posts=[
    [[290,290],[312,469],...eastPosts],
    [[256,298],[400,478],...eastPosts]
  ];
  function spawn(attacking,slot) {
    const inset=[84,102,112,102,84][slot];
    return point(400+100*slot,attacking?height-inset:inset);
  }
  globalThis.Port={width:width*scale,height:height*scale,marginX:560,marginY:260,scale,point,spawn,
    walls,sites,rooms,roomAt,zoneAt,place,blocks,quays,props,dockY,fountain,thickness,lanes,hold,posts};
})();
