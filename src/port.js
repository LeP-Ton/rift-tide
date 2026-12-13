'use strict';

if (typeof module!=='undefined' && module.exports) require('./buildings.js');

(() => {
  // 平面图的每格对应两个世界单位。扩图只改布局，不改变角色半径和移动速度。
  const scale=2, width=1600, height=1104, dockY=872;
  const {thickness}=BuildingKit;
  const point=(x,y)=>({x:x*scale,y:y*scale});
  const rect=([x,y,w,h])=>[x*scale,y*scale,w*scale,h*scale];
  const sites=[{name:'A',...point(334,361)},{name:'B',...point(1252,368)}];
  const fountain=[881,757];
  // 出生区两侧为可穿行的街区。岸线只保留小型亭台、栈桥和护栏。
  const quays=[[0,172,12,718],[1590,130,10,770]];
  const blocks=[
    [0,0,140,58,'pavilion'],[0,58,60,114,'kiosk'],[12,435,88,114,'cabana'],
    [0,890,68,214,'pavilion'],[68,1066,67,38,'kiosk'],
    [1496,0,104,64,'shed'],[1558,64,42,66,'intake'],[1488,450,102,122,'pump'],
    [1532,900,68,204,'intake'],[1476,1066,56,38,'shed'],
    [632,246,73,148,'kiosk'],[544,316,88,78,'pavilion']
  ];
  const props=[
    [178,322,46,46,'parasol'], [208,381,46,46,'parasol'], [392,268,48,42,'produce'], [409,387,39,42,'produce'],
    [1183,342,36,48,'cargo'], [1348,335,62,66,'cargo'], [1360,401,50,43,'steelCrate'],
    [70,270,45,45,'produce'], [64,721,47,47,'parasol'], [58,799,44,44,'crate'],
    [1458,249,49,54,'steelCrate'], [1421,725,57,45,'cargo'], [1478,725,50,45,'steelCrate'],
    [fountain[0]-36,fountain[1]-36,72,72,'fountain']
  ];

  // 港区只确定建筑类型和西北角。地板、屋顶、房间判定和寻路都取自同一次拼装。
  const rooms=[
    ['hall',500,6],['freight',504,856],['market',162,475],['depot',1044,482],
    ['garden',542,455],['tower',832,307],['charts',140,0],['signal',1170,0],
    ['fish',135,890],['works',1166,894]
  ].map(([id,x,y])=>BuildingKit.place(id,x,y));
  const walls=[...blocks,...props,...quays,...rooms.flatMap(r=>[...r.segments,...r.items])].map(rect);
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
  const marketLobby=[[345,848],[345,771]];
  const depotLobby=[[1180,855],[1180,778]];
  const clockEntry=[[975,693],[932,648],[932,553]];
  const fishEntry=[[467,993],[370,993]];
  const worksEntry=[[1137,1013],[1226,1009]];
  const lanes={
    A:[
      {title:'前厅直达',group:'南门',exit:'商铺北',points:[...marketLobby,[395,769],[395,669],[374,545],[374,452]]},
      {title:'西廊穿行',group:'南门',exit:'商铺北',points:[...marketLobby,[235,773],[235,596],[355,596],[374,542],[374,452]]},
      {title:'海滨拱廊',group:'南门',exit:'海滨',points:[...marketLobby,[235,771],[235,457]]},
      {title:'渔市西街',group:'行栈',coast:true,exit:'西街',points:[...fishEntry,[207,983],[207,862],[131,854],[131,778],[130,625],[130,416],[273,440]]},
      {title:'海堤侧门',group:'行栈',coast:true,exit:'海滨',points:[...fishEntry,[198,979],[109,976],[90,868],[38,850],[37,767],[60,636],[235,636],[235,449]]},
      {title:'集市横廊',group:'东街',exit:'海滨',points:[[516,813],[516,643],[399,643],[344,596],[235,596],[235,457]]},
      {title:'集市街',group:'东街',exit:'东街',points:[[516,806],[516,449],[446,448]]},
      {title:'花园北门',group:'花园',exit:'东街',points:[[680,807],[680,694],[712,629],[712,547],[653,528],[653,438],[513,438]]},
      {title:'花市门廊',group:'中街',exit:'商铺北',points:[[804,821],[804,628],[710,628],[595,637],[595,548],[516,548],[468,533],[391,533],[374,443]]},
      {title:'钟楼西街',group:'钟楼',exit:'东街',points:[...clockEntry,[886,449],[886,404],[773,402],[748,438],[510,438]]}
    ],
    B:[
      {title:'前厅直达',group:'南门',exit:'仓库北',points:[...depotLobby,[1169,778],[1169,654],[1161,536],[1161,444]]},
      {title:'东廊穿行',group:'南门',exit:'仓库北',points:[...depotLobby,[1310,778],[1310,617],[1153,617],[1161,447]]},
      {title:'车间北廊',group:'车间',coast:true,exit:'东岸',points:[...worksEntry,[1410,993],[1396,858],[1404,683],[1436,518],[1346,465],[1260,461]]},
      {title:'东堤环道',group:'车间',coast:true,exit:'东堤',points:[...worksEntry,[1412,997],[1504,974],[1559,836],[1556,645],[1443,635],[1440,312],[1316,301]]},
      {title:'沿海栈道',group:'东岸',exit:'东岸',points:[[1398,854],[1398,466],[1261,459],[1257,405]]},
      {title:'仓库东门',group:'东岸',exit:'仓库北',points:[[1398,864],[1398,647],[1310,647],[1310,617],[1154,617],[1161,448]]},
      {title:'钟楼连廊',group:'钟楼',exit:'仓库北',points:[...clockEntry,[1014,558],[1117,558],[1160,453]]},
      {title:'钟楼北门',group:'钟楼',exit:'钟楼北',points:[...clockEntry,[886,457],[891,377],[947,355],[947,291],[1042,291]]},
      {title:'喷泉街',group:'中街',exit:'钟楼北',points:[[804,818],[804,404],[885,402],[946,380],[947,291],[1035,291]]},
      {title:'花园北街',group:'花园',exit:'北街',points:[[680,812],[680,669],[711,628],[804,628],[804,286],[978,286],[1041,291]]}
    ]
  };
  // 钟楼连廊的两端各留一个集合点，减少队员在仓库北门扎堆。
  const hold={A:[[336,358],[309,392],[287,313],[274,347],[319,442]],
    B:[[1014,552],[1069,554],[1161,440],[1246,395],[1250,367]]};
  // 两翼交替借道海图馆和信号站，未接到目标信号时不按对方的分路调整。
  const westSplit=[[508,529],[729,304],[968,287],[1099,434]];
  const eastSplit=[[458,352],[643,424],[804,293],[1097,538]];
  // 同一侧再次分守时轮换南门和尽头侧门，避免两个大厅只有靠近出生点的一半被用到。
  const posts=[
    [[160,273],...westSplit], [...eastSplit,[1425,264]],
    [[114,181],...westSplit], [...eastSplit,[1519,179]]
  ];
  const attackSpawns=[[577,950],[731,905],[804,936],[947,933],[1024,911]];
  const defenseSpawns=[[572,123],[711,121],[784,141],[856,108],[1016,107]];
  function spawn(attacking,slot) {
    return point(...(attacking?attackSpawns:defenseSpawns)[slot]);
  }
  globalThis.Port={width:width*scale,height:height*scale,marginX:560,marginY:260,scale,point,spawn,
    walls,sites,rooms,roomAt,zoneAt,place,blocks,quays,props,dockY,fountain,thickness,lanes,hold,posts};
})();
