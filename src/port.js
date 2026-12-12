'use strict';

(() => {
  // 平面图的每格对应两个世界单位。扩图只改布局，不改变角色半径和移动速度。
  const scale=2, width=1200, height=960, dockY=770, thickness=9;
  const point=(x,y)=>({x:x*scale,y:y*scale});
  const rect=([x,y,w,h])=>[x*scale,y*scale,w*scale,h*scale];
  const sites=[{name:'A',...point(230,372)},{name:'B',...point(970,372)}];
  const fountain=[600,320];
  // 两侧沿海石栏与建筑分开画，留出贯通南北的海滨小径。
  const quays=[[0,284,22,496],[1178,284,22,496]];
  const blocks=[
    [0,0,246,190,[1,0]], [0,190,96,94,[2]], [0,780,246,180,[0,1]],
    [954,0,246,190,[6,7]], [1104,190,96,94,[8]], [954,780,246,180,[8,6]],
    [350,258,160,96,[0]], [690,258,160,96,[4]]
  ];
  const props=[
    [95,340,62,68,5], [233,246,58,50,4], [260,386,40,40,5],
    [1043,340,62,68,7], [909,246,58,50,7], [900,386,40,40,6],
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
      id:'market', title:'滨海商铺', box:[76,478,226,246], roof:[0,2], floor:0,
      doors:{N:[[222,64]], S:[[158,64]], W:[[578,64]], E:[[578,64]]},
      dividers:[['W',145,487,644,[[578,64]]],['S',644,145,293,[[222,64]]]],
      zones:[
        {title:'西廊',box:[85,487,60,166],floor:2},
        {title:'集市厅',box:[154,487,139,157],floor:0},
        {title:'南前厅',awning:true,box:[85,653,208,62],floor:3}
      ],
      items:[[85,487,60,35,1],[154,487,32,44,0],[258,487,35,44,1],
        [260,613,33,31,0],[259,680,34,35,0],[85,694,22,21,9]]
    },
    {
      id:'depot', title:'船坞仓库', box:[898,478,226,246], roof:[6,7], floor:1,
      doors:{N:[[978,64]], S:[[1042,64]], W:[[578,64]], E:[[578,64]]},
      dividers:[['E',1046,487,644,[[578,64]]],['S',644,907,1055,[[978,64]]]],
      zones:[
        {title:'东廊',box:[1055,487,60,166],floor:2},
        {title:'备货厅',box:[907,487,139,157],floor:1},
        {title:'南前厅',awning:true,box:[907,653,208,62],floor:3}
      ],
      items:[[1055,487,60,35,12],[1014,487,32,44,14],[907,487,35,44,15],
        [907,613,33,31,14],[907,680,34,35,15],[1093,694,22,21,13]]
    },
    {
      id:'garden', title:'玻璃花园', box:[356,408,214,252], roof:[5], floor:2,
      doors:{N:[[463,68]], S:[[463,68]], W:[[480,64]], E:[[588,64]]},
      items:[[366,418,48,30,9],[513,418,47,30,10],[439,515,48,38,11],
        [366,617,48,33,8],[514,618,46,32,9]]
    },
    {
      id:'tower', title:'钟楼大厅', box:[630,408,214,252], roof:[3], floor:2,
      doors:{N:[[737,68]], S:[[737,68]], W:[[588,64]], E:[[480,64]]},
      items:[[650,426,26,26,4],[798,426,26,26,4],[713,510,48,48,5],
        [650,615,26,26,4],[798,615,26,26,4]]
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

  // 两翼共用一组对称的通行点。五条路线依次经过海滨、前厅、中路、内庭与侧门。
  const mirror=points=>points.map(([x,y])=>[width-x,y]);
  const west=[
    [[272,847],[251,750],[51,749],[49,578],[51,401]],
    [[389,735],[158,747],[158,680],[115,627],[115,578],[222,575],[222,455]],
    [[600,718],[600,588],[512,588],[404,579],[404,480],[329,480]],
    [[389,725],[463,686],[463,590],[524,568],[524,481],[463,459],[463,381],[324,381]],
    [[329,736],[329,578],[222,578],[222,521],[222,437]]
  ];
  const wait=[[121,306],[325,349],[213,438],[65,328],[95,440]];
  const lanes={A:west,B:west.map(mirror)};
  const hold={A:wait,B:mirror(wait)};
  const posts=[[181,286],[402,480],[541,333],[798,480],[1019,286]];
  function spawn(attacking,slot) {
    const inset=[84,102,112,102,84][slot];
    return point(400+100*slot,attacking?height-inset:inset);
  }
  globalThis.Port={width:width*scale,height:height*scale,marginX:560,marginY:260,scale,point,spawn,
    walls,sites,rooms,roomAt,zoneAt,place,blocks,quays,props,dockY,fountain,thickness,lanes,hold,posts};
})();
