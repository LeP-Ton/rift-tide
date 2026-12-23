'use strict';

if (typeof module!=='undefined' && module.exports) require('./buildings.js');

(() => {
  // 平面图的每格对应两个世界单位。扩图只改布局，不改变角色半径和移动速度。
  const scale=2, width=1920, height=1416, dockY=1028;
  const {thickness}=BuildingKit;
  const point=(x,y)=>({x:x*scale,y:y*scale});
  const rect=([x,y,w,h])=>[x*scale,y*scale,w*scale,h*scale];
  const sites=[{name:'A',...point(472,480)},{name:'B',...point(1424,552)}];
  const fountain=[1041,913];
  // 横带依次给出南边界、西岸和东岸。相邻横带共边，折线围出陆地，两侧水域直接参与碰撞。
  const strips=[
    [50,660,1262],[156,592,1330],[218,300,1330],[247,242,1656],
    [315,218,1656],[369,218,1726],[402,275,1726],[435,68,1660],
    [498,0,1660],[552,0,1596],[602,68,1820],[622,68,1920],
    [693,261,1920],[751,261,1860],[840,212,1670],[914,212,1728],
    [975,275,1728],[1040,208,1728],[1092,208,1636],[1177,223,1700],
    [1213,295,1700],[1260,295,1636],[1360,596,1326],[height,664,1265]
  ];
  const water=[], west=[], east=[];
  let top=0;
  for (const [bottom,left,right] of strips) {
    for (const [bank,x] of [[west,left],[east,right]]) {
      if (bank.at(-1)?.[0]===x) bank.pop();
      else bank.push([x,top]);
      bank.push([x,bottom]);
    }
    if (left) water.push([0,top,left,bottom-top]);
    if (right<width) water.push([right,top,width-right,bottom-top]);
    top=bottom;
  }
  const shore=[...east,...west.reverse()];
  // 出生区的分流墙、内街的折角掩体和两翼的装卸箱均为实体，封住穿透多个路口的长直线。
  const barriers=[
    [73,470,114,66],[157,585,30,37],[187,585,55,37],[205,402,28,64],
    [1650,603,36,75],[1686,639,92,39],[1795,603,42,38],
    [650,856,23,52],[682,731,20,24],[1530,716,35,37],[1588,915,40,52],
    [570,988,65,43],[936,858,25,56],[1136,921,48,77],[1072,368,50,36],
    [782,246,56,98],[838,313,50,31],[1030,267,42,110],[1132,338,121,39],
    [923,345,68,36],[917,1045,66,42],[936,687,18,41],[633,352,68,45],[898,471,34,62],[603,463,38,85],
    [415,545,67,32],[445,577,24,25],[233,456,69,36],
    [1292,485,76,29],[1463,478,34,46],[1605,826,39,82],
    [736,1068,115,38],[812,1106,39,62],[1013,1014,44,92],[1132,1073,78,41],
    [410,991,38,39],[1441,992,44,54]
  ];
  const blocks=[[792,402,73,148,'kiosk'],[704,472,88,78,'pavilion']];
  const props=[
    [337,446,41,41,'parasol'],[373,521,36,36,'parasol'],[552,424,48,42,4],
    [555,551,35,36,4],[1241,531,44,56,7],[1508,541,44,62,7],
    [247,874,41,40,'parasol'],[1596,965,56,53,7],[fountain[0]-36,fountain[1]-36,72,72,8]
  ];

  // 港区只确定建筑类型和西北角。地板、屋顶、房间判定和寻路都取自同一次拼装。
  const rooms=[
    ['hall',660,6],['freight',664,1168],['market',322,631],['depot',1218,638],
    ['garden',702,611],['tower',976,463],['charts',300,156],['signal',1330,218],
    ['fish',295,1046],['works',1326,1050]
  ].map(([id,x,y])=>BuildingKit.place(id,x,y));
  // 圆池只登记圆周，避免水池外接矩形的四个角挡路或遮住视野。
  const circles=[], structures=[...barriers,...blocks,...props].map(rect);
  for (const room of rooms) {
    structures.push(...room.segments.map(rect));
    for (const item of room.items) {
      const [x,y,w,h,id]=item;
      if (id===11) circles.push({...point(x+w/2,y+h/2),radius:w*scale/2});
      else structures.push(rect(item));
    }
  }
  const walls=[...structures,...water.map(rect)];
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
  const marketLobby=[[505,1004],[505,927]];
  const depotLobby=[[1340,1011],[1340,934]];
  const clockEntry=[[1135,849],[1078,804],[1078,714]];
  const fishEntry=[[627,1149],[530,1149]];
  const worksEntry=[[1297,1169],[1386,1165]];
  const lanes={
    A:[
      {title:'前厅直达',group:'南门',exit:'商铺北',points:[...marketLobby,[555,925],[555,825],[534,701],[534,608]]},
      {title:'西廊穿行',group:'南门',exit:'商铺北',points:[...marketLobby,[395,929],[395,752],[515,752],[534,698],[534,608]]},
      {title:'海滨拱廊',group:'南门',exit:'海滨',points:[...marketLobby,[395,927],[395,613]]},
      {title:'渔市西街',group:'行栈',coast:true,exit:'西街',points:[...fishEntry,[367,1139],[367,1018],[292,1008],[306,935],[290,781],[291,660],[292,568],[212,557],[130,559],[39,493],[124,433],[190,431],[280,504],[365,500]]},
      {title:'海堤侧门',group:'行栈',coast:true,exit:'海滨',points:[...fishEntry,[358,1135],[269,1132],[250,1024],[231,1001],[305,930],[263,821],[395,792],[395,605]]},
      {title:'集市横廊',group:'东街',exit:'海滨',points:[[676,969],[676,799],[559,799],[504,752],[395,752],[395,613]]},
      {title:'集市街',group:'东街',exit:'东街',points:[[676,962],[676,605],[606,604]]},
      {title:'花园北门',group:'花园',exit:'东街',points:[[819,963],[819,850],[872,785],[872,703],[819,684],[819,594],[673,594]]},
      {title:'花市门廊',group:'中街',exit:'商铺北',points:[[964,977],[964,784],[870,784],[755,781],[676,781],[676,704],[628,689],[551,689],[534,599]]},
      {title:'钟楼西街',group:'钟楼',exit:'东街',points:[...clockEntry,[1016,605],[1016,560],[907,571],[908,594],[670,594]]}
    ],
    B:[
      {title:'前厅直达',group:'南门',exit:'仓库北',points:[...depotLobby,[1329,934],[1329,810],[1321,692],[1321,600]]},
      {title:'东廊穿行',group:'南门',exit:'仓库北',points:[...depotLobby,[1470,934],[1470,773],[1313,773],[1321,603]]},
      {title:'车间北廊',group:'车间',coast:true,exit:'东岸',points:[...worksEntry,[1570,1149],[1556,1014],[1564,839],[1555,673],[1506,621],[1420,617]]},
      {title:'东堤环道',group:'车间',coast:true,exit:'东堤',points:[...worksEntry,[1555,1142],[1555,1022],[1678,929],[1656,789],[1697,703],[1791,698],[1782,586],[1614,578],[1572,513],[1487,456]]},
      {title:'沿海栈道',group:'东岸',exit:'东岸',points:[[1558,1010],[1558,628],[1438,620],[1417,561]]},
      {title:'仓库东门',group:'东岸',exit:'仓库北',points:[[1558,1020],[1558,803],[1470,803],[1470,773],[1314,773],[1321,604]]},
      {title:'钟楼连廊',group:'钟楼',exit:'仓库北',points:[...clockEntry,[1199,714],[1277,714],[1320,609]]},
      {title:'钟楼北门',group:'钟楼',exit:'钟楼北',points:[...clockEntry,[1016,613],[1016,533],[1078,511],[1078,447],[1202,447]]},
      {title:'喷泉街',group:'中街',exit:'钟楼北',points:[[964,974],[964,560],[1045,558],[1078,536],[1078,447],[1195,447]]},
      {title:'花园北街',group:'花园',exit:'北街',points:[[819,968],[819,842],[871,784],[964,784],[964,442],[1138,442],[1201,447]]}
    ]
  };
  // 钟楼连廊的两端各留一个集合点，减少队员在仓库北门扎堆。
  const hold={A:[[496,514],[481,518],[447,469],[434,503],[479,598]],
    B:[[1199,708],[1244,710],[1321,596],[1406,551],[1410,523]]};
  // 两翼交替借道海图馆和信号站，未接到目标信号时不按对方的分路调整。
  const westSplit=[[668,685],[889,460],[1128,443],[1259,606]];
  const eastSplit=[[582,496],[803,580],[964,449],[1257,694]];
  // 同一侧再次分守时轮换南门和尽头侧门，避免两个大厅只有靠近出生点的一半被用到。
  const posts=[
    [[322,423],...westSplit], [...eastSplit,[1585,480]],
    [[274,337],...westSplit], [...eastSplit,[1679,362]]
  ];
  const attackSpawns=[[737,1262],[891,1217],[964,1248],[1107,1245],[1184,1223]];
  const defenseSpawns=[[732,123],[871,121],[944,141],[1016,108],[1176,107]];
  function spawn(attacking,slot) {
    return point(...(attacking?attackSpawns:defenseSpawns)[slot]);
  }
  globalThis.Port={width:width*scale,height:height*scale,marginX:560,marginY:260,scale,point,spawn,
    walls,sites,rooms,roomAt,zoneAt,place,blocks,shore,water,barriers,circles,structures,props,dockY,fountain,thickness,lanes,hold,posts};
})();
