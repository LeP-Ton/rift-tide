'use strict';

(() => {
  const {dist,clear} = Nav;
  const limit = 5;
  // 名称、职业、被动、两个主动和终结技。资料页与实战提示共用同一份定义。
  const roster = [
    ['汐影','机动突击','轻步','移动速度提高 5%。','破浪','接敌时沿可通行方向突进。看到标记后突得更远，带中继时优先靠近目标。','回身','生命低于 55 时向后撤步，短暂闪避。执行中继任务时保留。','潮汐突袭','横切到近敌或标记目标侧面，短时提高射速并指引队友补枪。'],
    ['岩脊','对枪先锋','重甲','回合开始时多 5 点护盾。','迎击','短暂架起单次屏障，挡下第一段伤害。','破绽','锁定一名对手，短时增加其所受伤害。亲手击倒该目标可再获一次屏障。','孤峰','向眼前的对手发起挑战，同时加快瞄准并架起屏障。'],
    ['星瞳','远程侦察','远眺','超过 400 单位时，锁定时间缩短 15%。','探针','向接敌方向或目标区投出可破坏探针，间歇标记未被遮挡的敌人。','校射','引导队友集火被标记或刚被探测的目标，加快同伴瞄准与射击。','穿潮回声','沿最近一次报告的方位发射穿墙脉冲，延迟造成伤害并标记命中者。'],
    ['鸣风','救护哨卫','急行','接应伤员时加速，缝合队友时自身补 5 点护盾。','缝合','优先为视线内的操作员恢复 28 点生命，独自重伤时可自救 10 点。','续航','保持视线和距离可再恢复至多 16 点生命。射界允许时架设可击碎的挡弹屏。','系命','为受伤队友恢复 14 点生命。维持近距离通视时，可让其承受一次致命伤并保留 1 点生命。'],
    ['幽弦','暗幕控场','穿雾','烟中辨认距离从 45 提升至 115。','隔岸','预判友方射线，远程封烟保护操作或撤离。阻碍队友补枪时提前撤烟。','掩渡','掩护受威胁的队友，向来敌方向发出短暂压缩视距的暗波。','折光','尝试换到侧面，从新角度发出宽幅暗波。无法换位时原地闪避。'],
    ['绯狐','欺敌游击','隐步','未被标记且相距超过 400 单位时，敌方电脑锁定耗时增加 12%，走外街时加速。','虚步','留下归点和移动诱饵，向侧方切入。正面队友获得一次快速补枪机会。','归迹','受伤后返回尚未被摧毁的归点。带中继或负责断开时不回撤。','狐影','有同伴能补枪时侧切夹击，独自接敌时保留原射线。短时加快瞄准和射击。'],
    ['破岳','震击先锋','破甲','对带盾敌人射击时额外造成 3 点伤害。','震荡','向接敌方向发出有预警的直线震波，命中后打断瞄准并减速。','裂片','轰击最近报告的位置，削减落点附近且与落点通视的敌方护盾。','裂地','宽幅震波穿过墙体，延迟干扰敌人的移动、瞄准和射击。'],
    ['霜序','装置哨卫','静守','原地架枪时锁定更快，对减速目标提高射速。','冰哨','前投可破坏的警戒器，触发后减速、标记并呼叫补枪。转场时可回收重布一次。','寒锁','进一步减速已标记或靠近的敌人。','霜环','展开延迟启动的范围装置，持续减速和标记敌人。击毁核心可提前终止。'],
    ['炽阳','火力指挥','协战','有队友在附近通视时提高射速。','鼓舞','以交火中的队友为中心，短时提高附近小队的射速。','接力','为伤员或减速队友补盾解缓，射线允许时在威胁处布置短烟。','烈阳','按已知敌情请求火力覆盖，预警结束后持续灼烧落点，逼迫敌人离开。'],
    ['黑曜','区域封锁','压阵','优先锁定减速目标，对其射击更准。','蚀幕','放置可破坏的直线幕墙。根据接敌和中继操作自动开关，关闭时恢复燃料。','断流','干扰已受控、操作中或幕前近敌的射速，并在原地留下侵蚀区。','黑潮','在已知敌情处展开浓雾和侵蚀区，持续伤害、减速并干扰射击。']
  ].map(([name,title,...items],id)=>({
    id,name,title,passive:items.slice(0,2),
    skills:[items.slice(2,4),items.slice(4,6),items.slice(6,8)]
  }));

  // 角色简介只描述观战时能识别的行动和应对方法。
  const guide=[
    ['汐影习惯第一个冲过门口。她会借侦察标记抢下侧面，也能在回防时直奔中继。','守住突进落点，等她交出回身再追。'],
    ['岩脊擅长在狭窄通道接下第一枪。他会点出一个对手，让身后的队友集中火力。','用小额伤害破盾，再从两个角度同时开火。'],
    ['星瞳能把队友的最后一次目击变成远程火力。守点时，探针也能提前发现绕后的对手。','击碎探针，看到回声预警后横移离开。'],
    ['鸣风跟随中继操作员，接应伤员并为撤退争取时间。她能在危急时刻保住一名队友。','用烟幕或转角切断救护视线，再追击伤员。'],
    ['幽弦在队伍失去射击优势时遮住远端火力，回防时会从侧面压缩对手视野。','横移躲开暗波，守住烟幕边缘并提防侧面。'],
    ['绯狐喜欢从外街绕后。诱饵引开注意时，她会配合正面队友交叉射击。','有真人目标时优先交火，空档再打掉她的归点。'],
    ['破岳专门处理门后和墙角的守军。他会根据队友报点提前震击，给突破手留出进场时间。','离开震波条带，避免多人排成一线。'],
    ['霜序用装置看守来路，转点时会把闲置冰哨带走。警报能引导附近队友抢先瞄准。','从警戒圈外拆哨，用烟隔断探测视线。'],
    ['炽阳围绕队友的交火位置组织推进，攻点时集中火力，守点时用持续火区拖延操作。','分散站位，绕开火区再接近中继。'],
    ['黑曜用一条幕墙把战场分成两侧。她会在操作中继时封住视野，也会为队友收起幕墙。','击毁发生器，或等燃料耗尽再穿过通道。']
  ];
  roster.forEach((r,i)=>{ [r.intro,r.counter]=guide[i]; });

  function reset(u) {
    Object.assign(u,{
      used:0, nextCast:0, haste:0, slowed:0, jam:0, regen:0, nextHeal:0, medic:null, alert:null,
      order:null,probed:0,guard:0,blind:0,bond:0,rescuer:null,anchor:null,challenge:null,deadline:0,exposed:0,dodging:false,
      lastSkill:null, escort:null, together:false
    });
    if (u.role===0) u.speed*=1.05;
    if (u.role===1) u.shield+=5;
  }

  function routeCost(u,option,escort) {
    // 治疗和支援与携带者尽量同门不同路，侧翼优先走外街。
    const same = escort && escort.group===option.group;
    switch (u.role) {
      case 0: return option.coast ? 3 : 0;
      case 1: return same ? -5 : 0;
      case 2: return option.group==='花园' || option.group==='钟楼' ? -3 : 0;
      case 3: return same ? -8 : option.coast ? 6 : 0;
      case 4: return escort && escort.exit===option.exit ? -4 : 0;
      case 5: return option.coast ? -7 : same ? 3 : 0;
      case 6: return option.group==='南门' ? -4 : 0;
      case 7: return option.coast ? 1 : 0;
      case 8: return same ? -4 : option.coast ? 4 : 0;
      case 9: return option.group==='中街' ? -4 : 0;
    }
  }

  function energy(u,amount=1) {
    u.energy=Math.min(limit,u.energy+amount);
  }

  function cast(g,u,slot,target=u,effect='pulse',radius=0) {
    u.used |= 1<<slot;
    if (slot===2) u.energy=0;
    u.nextCast=g.time+1;
    u.ready=u.used!==7;
    const label=roster[u.role].skills[slot][0];
    u.lastSkill={label,time:g.time};
    g.emit('ability',{unit:u.id,slot,label,effect,radius,to:target.id,
      heal:effect==='heal',x:target.x,y:target.y});
  }

  function inReach(a,b,r) {
    return b.hp>0 && dist(a,b)<r && clear(a,b);
  }
  function shield(u,amount) { u.shield=Math.min(70,u.shield+amount); }
  function heal(u,amount) { u.hp=Math.min(100,u.hp+amount); }
  function boost(g,u,seconds) { u.haste=Math.max(u.haste,g.time+seconds); }
  function mark(u,seconds) { u.marked=Math.max(u.marked,seconds); }
  function tickZones(g) {
    if (!g.zones.length) return;
    for (const f of g.zones) {
      if (f.until<=g.time || f.start>g.time) continue;
      const pulse=f.next<=g.time;
      if (pulse) f.next=g.time+.48;
      for (const v of g.parties[1-f.team]) {
        if (!inReach(f,v,f.radius)) continue;
        if (f.kind==='fire') {
          if (pulse) g.damage(g.units[f.unit],v,11);
          continue;
        }
        if (f.kind==='alarm') {
          if (!Tactics.visible(g,f,v)) continue;
          Tactics.report(g,g.units[f.unit],v,'alarm');
          Tactics.signal(g,g.units[f.unit],v,'警戒');
          mark(v,2.6);
          v.slowed=Math.max(v.slowed,g.time+1.5);
          v.lock=Math.max(f.team===g.attack ? .24 : .4,v.lock);
          // 警报只提供优先级。接收人照常检查朝向、烟雾和墙体，不打断中继读条。
          for (const ally of g.parties[f.team]) {
            if (ally.hp && ally.id!==f.unit && ally.id!==g.action?.id && dist(ally,f)<520) {
              ally.alert={id:v.id,until:g.time+1.8};
              if (ally.target===v) ally.lock=Math.min(ally.lock,.16);
            }
          }
          f.until=g.time;
          g.emit('trigger',{unit:f.unit,to:v.id,x:v.x,y:v.y});
          break;
        }
        if (f.kind==='frost') mark(v,1);
        else {
          v.jam=Math.max(v.jam,g.time+.24);
          if (pulse) g.damage(g.units[f.unit],v,f.kind==='black'?6:2);
        }
        if (f.kind!=='jam') v.slowed=Math.max(v.slowed,g.time+.32);
      }
    }
    g.zones=g.zones.filter(f=>f.until>g.time);
  }

  function tickUnit(g,u) {
    if (u.regen>g.time && u.nextHeal<=g.time) {
      // 治疗按实际可通视的时间结算。失联的恢复量不在重连时补发。
      if (u.medic?.hp && inReach(u.medic,u,300) && Tactics.visible(g,u.medic,u)) heal(u,4);
      u.nextHeal=g.time+.48;
    }
  }

  function nearby(g,u,radius=260) {
    return g.parties[u.team].filter(v=>v!==u && inReach(u,v,radius) && Tactics.visible(g,u,v));
  }
  function priority(g,v) {
    return (v.id===g.action?.id ? 90 : 0)+(v.id===g.carrier || v===g.runner ? 35 : 0)-v.hp;
  }

  // 不追踪敌方路线。只把友军下一段可行路径投影到已知火力线上。
  function risksShot(g,protectedAlly,threat,f) {
    for (const w of g.parties[f.team]) {
      if (!w.hp || w===protectedAlly) continue;
      if (w.target?.hp && Tactics.visible(g,w,w.target) && g.intersects(w,w.target,f)) return true;
      if (w.id===g.action?.id || (!w.moving && !w.target && !(w.alert?.until>g.time))) continue;
      const next=w.moving && (w.route[0] || w.goals[0]);
      for (const seconds of [0,.6,1.2]) {
        if (seconds && !next) break;
        const k=next ? Math.min(1,seconds*w.speed/Math.max(1,dist(w,next))) : 0;
        const p=k ? {x:w.x+(next.x-w.x)*k,y:w.y+(next.y-w.y)*k} : w;
        if (k && !clear(w,p,12)) break;
        if (clear(p,threat) && g.intersects(p,threat,f)) return true;
      }
    }
    return false;
  }

  function keepScreen(g,f) {
    if (!f.contact || g.time<f.review) return true;
    f.review=g.time+.16;
    const v=g.units[f.protect];
    // 只使用投烟前的接敌位置，不透过烟幕读取敌人实时坐标。操作中的队友优先。
    if (v.hp && v.id===g.action?.id) return true;
    const team=g.parties[f.team];
    const obstructed=team.some(w=>w!==v && w.hp && w.id!==g.action?.id &&
      clear(w,f.contact) && g.intersects(w,f.contact,f));
    if (v.hp && !obstructed) return true;
    for (const w of team) {
      if (w.hp && clear(w,f.contact)) w.alert={id:f.contact.id,until:g.time+1.25};
    }
    g.emit('clearSmoke',{unit:f.unit,x:f.x,y:f.y});
    return false;
  }

  function screen(g,u,allies) {
    for (const v of allies) {
      const t=v.target;
      if (!t?.hp || dist(v,t)<205 || !Tactics.visible(g,v,t) || t.hp<45 || g.action?.id===t.id) continue;
      const operator=v.id===g.action?.id || v.id===g.carrier || v===g.runner;
      if (!operator && (v.hp>42 || !v.goals.length || t.hp<v.hp+28)) continue;
      if (v.id!==g.action?.id && v.evade>0) continue;
      if (v.hp>45 && v.id!==g.action?.id && v.hurt<g.time-.6) continue;
      // 远端会堵住补枪时，改试靠近伤员的位置，三处都有风险就留烟。
      for (const k of [.74,.5,.32]) {
        const f={x:v.x+(t.x-v.x)*k,y:v.y+(t.y-v.y)*k,radius:62,until:g.time+3,team:u.team,protect:v.id};
        if (g.link && dist(f,g.link)<90 || risksShot(g,v,t,f)) continue;
        f.unit=u.id;
        f.contact={id:t.id,x:t.x,y:t.y};
        f.review=g.time+.36;
        g.fields.push(f);
        cast(g,u,0,f,'smoke',f.radius);
        return true;
      }
    }
    return false;
  }

  function sentryPost(g,u,t) {
    // 广播前无接触只依据己方分守方向。沿通道尝试多个落点，避免把冰哨投过墙。
    const known=g.link || (g.age>=g.alarmAt || u.team===g.attack ? g.site : null);
    const toward=t || known || {x:u.x,y:u.y+120};
    const dx=toward.x-u.x, dy=toward.y-u.y;
    const d=Math.hypot(dx,dy);
    if (d<1) return u;
    for (const step of [90,60,30]) {
      const k=Math.min(1,step/d);
      const p={x:u.x+dx*k,y:u.y+dy*k};
      if (Nav.free(p.x,p.y) && clear(u,p,12)) return p;
    }
    return u;
  }

  function hazard(g,u,p,kind,radius,duration,delay=.48) {
    g.zones.push({kind,team:u.team,unit:u.id,x:p.x,y:p.y,radius,
      start:g.time+delay,next:g.time+delay,until:g.time+delay+duration});
    Tactics.signal(g,u,p,'封锁');
  }

  function flank(g,u,p,range,kind) {
    if (u===g.runner || u.id===g.carrier || g.withdrawing) return false;
    for (const turn of [1.2,-1.2,.65,-.65]) {
      const q=Tactics.project(u,p,range,turn);
      if (q && Tactics.visible(g,q,p) && Tactics.shift(g,u,q,kind)) return true;
    }
    return false;
  }
  function challenge(g,u,t) {
    u.challenge=t.id;
    u.deadline=g.time+2.6;
    t.exposed=g.time+1.25;
    Tactics.signal(g,u,t,'集火');
  }
  function cover(g,u,v) {
    const t=v.target;
    if (!t?.hp || dist(v,t)<120 || !Tactics.visible(g,v,t)) return;
    const p=Tactics.project(v,t,66);
    if (!p || dist(v,p)<40 || (g.link && dist(g.link,p)<50)) return;
    const f={...p,team:u.team,radius:31};
    if (risksShot(g,v,t,f)) return;
    Tactics.deploy(g,u,p,'cover',2,2.6,31);
  }
  function ultimate(g,u,t,allies) {
    const p=t || Tactics.contact(g,u);
    if (!p && !allies.some(v=>v.target?.hp && Tactics.visible(g,v,v.target))) return false;
    switch (u.role) {
      case 0:
        if (!t || (t.marked<=0 && dist(u,t)>260)) return false;
        flank(g,u,t,74,'cross');
        u.evade=.64; boost(g,u,1.6);
        Tactics.signal(g,u,t,'突破');
        break;
      case 1:
        if (!t) return false;
        challenge(g,u,t);
        u.guard=g.time+1.12;
        u.lock*=.7;
        break;
      case 2:
        if (!p) return false;
        Tactics.wave(g,u,p,'echo',39,.52);
        cast(g,u,2,p,'scan',65);
        return true;
      case 3: {
        const v=allies.filter(a=>a.hp<82).sort((a,b)=>priority(g,b)-priority(g,a))[0];
        if (!v) return false;
        v.rescuer=u; v.bond=g.time+2.4;
        heal(v,14);
        cast(g,u,2,v,'heal',60);
        return true;
      }
      case 4:
        if (!p) return false;
        // 朝已报告的交火点侧移换线，禁止把中继带离任务点。
        if (!flank(g,u,p,114,'fold')) u.evade=.55;
        Tactics.wave(g,u,p,'blind',58,.38);
        cast(g,u,2,p,'shock',58);
        return true;
      case 5:
        if (!t) return false;
        // 孤身换角容易丢失原本的火力优势，先确认有队友能接枪。
        if (allies.some(v=>v.target===t && Tactics.visible(g,v,t))) {
          flank(g,u,t,86,'ambush');
        }
        u.evade=.52;
        boost(g,u,1.8);
        Tactics.signal(g,u,t,'夹击');
        u.lock*=.35;
        break;
      case 6:
        if (!p) return false;
        Tactics.wave(g,u,p,'quake',86,.56);
        Tactics.signal(g,u,p,'破点');
        cast(g,u,2,p,'shock',86);
        return true;
      case 7: {
        if (!p) return false;
        const post=sentryPost(g,u,p);
        const f=Tactics.deploy(g,u,post,'frost',3,4,236);
        f.start=g.time+.64;
        g.zones.push(f);
        cast(g,u,2,post,'zone',236);
        return true;
      }
      case 8:
        if (!p) return false;
        hazard(g,u,p,'fire',102,2.3,.74);
        cast(g,u,2,p,'zone',102);
        return true;
      case 9:
        if (!p) return false;
        hazard(g,u,p,'black',138,3.4);
        g.fields.push({x:p.x,y:p.y,radius:92,until:g.time+3.4,team:u.team,unit:u.id});
        cast(g,u,2,p,'zone',138);
        return true;
    }
    cast(g,u,2,u,'pulse',54);
    return true;
  }

  function decide(g,u) {
    if (!u.ready || g.time<u.nextCast || g.action?.id===u.id || g.withdrawing && u.team!==g.attack) return;
    const t=u.target;
    const primary=!(u.used&1), secondary=!(u.used&2);
    if (u.energy>=limit && !(u.used&4) && ultimate(g,u,t,nearby(g,u))) return;
    if (!primary && !secondary) return;
    switch (u.role) {
      case 0:
        if (secondary && t && u.hp<55 && u.id!==g.carrier && u!==g.runner &&
            Tactics.shift(g,u,Tactics.project(u,t,53,Math.PI),'retreat')) {
          u.evade=.6;
          cast(g,u,1,u,'dash');
        } else if (primary && t && dist(u,t)>165) {
          const dest=u===g.runner ? g.link : u.id===g.carrier ? g.site : t;
          const p=Tactics.project(u,dest,Math.min(dist(u,dest),t.marked>0 ? 85 : 56));
          if (!Tactics.shift(g,u,p,'dash')) return;
          u.evade=.76; u.lock*=.52;
          Tactics.signal(g,u,t,'突破');
          cast(g,u,0,u,'dash');
        }
        break;
      case 1:
        if (primary && t && u.guard<=g.time) {
          u.guard=g.time+.68;
          cast(g,u,0,u,'shield');
        } else if (secondary && t && (u.guard<=g.time || t.marked>0)) {
          challenge(g,u,t);
          cast(g,u,1,t,'shock',45);
        }
        break;
      case 2: {
        const p=t || Tactics.contact(g,u,525) || (g.age>5 && (u.team===g.attack || g.age>=g.alarmAt)
          && dist(u,g.link || g.site)<380 ? g.link || g.site : null);
        if (primary && p) {
          const post=Tactics.project(u,p,Math.min(185,dist(u,p))) || u;
          const probe=Tactics.deploy(g,u,post,'probe',1,3.5,310);
          Tactics.scan(g,probe);
          cast(g,u,0,post,'scan',310);
        } else if (secondary) {
          const ally=g.parties[u.team].find(v=>v!==u && v.hp && dist(u,v)<560 &&
            v.target?.hp && (v.target.marked>0 || v.target.probed>g.time) && Tactics.visible(g,v,v.target));
          if (ally) {
            boost(g,ally,1.8);
            ally.lock=Math.min(ally.lock,.18);
            Tactics.signal(g,u,ally.target,'校射');
            cast(g,u,1,ally,'boost');
          }
        }
        break;
      }
      case 3: {
        const hurt=nearby(g,u,240).filter(v=>v.hp<82).sort((a,b)=>priority(g,b)-priority(g,a));
        const ally=hurt[0];
        if (primary && ally) {
          heal(ally,28); shield(u,5); cast(g,u,0,ally,'heal');
        } else if (secondary && ally && !ally.regen) {
          ally.medic=u; ally.regen=g.time+1.76; ally.nextHeal=g.time;
          cover(g,u,ally);
          cast(g,u,1,ally,'heal');
        } else if (primary && u.hp<32 && !ally) {
          heal(u,10); cast(g,u,0,u,'heal');
        }
        break;
      }
      case 4: {
        const allies=nearby(g,u,460).sort((a,b)=>priority(g,b)-priority(g,a));
        const ally=allies.find(v=>v.id===g.action?.id || (v.target?.hp && Tactics.visible(g,v,v.target) && (v.hp<85 || v.id===g.carrier || v===g.runner)));
        if (secondary && ally) {
          shield(u,6); u.evade=Math.max(u.evade,.32); ally.evade=Math.max(ally.evade,.42);
          if (ally.target?.hp && Tactics.visible(g,ally,ally.target)) Tactics.wave(g,u,ally.target,'blind',30,.42);
          cast(g,u,1,ally,'dash');
        } else if (primary) screen(g,u,[...allies,u]);
        break;
      }
      case 5: {
        if (primary && t) {
          const goal=Tactics.project(u,t,198) || t;
          const d=Tactics.deploy(g,u,u,'lure',1,2.6);
          d.goal={x:goal.x,y:goal.y};
          u.anchor=Tactics.deploy(g,u,u,'anchor',1,4.5);
          if (flank(g,u,t,58,'feint')) u.evade=.62;
          for (const v of g.parties[u.team]) {
            if (v!==u && v.hp && v.target===t && Tactics.visible(g,v,t)) {
              v.cooldown=Math.min(v.cooldown,.06);
              v.lock=Math.min(v.lock,.16);
            }
          }
          cast(g,u,0,u,'dash');
        } else if (secondary && u.anchor?.hp && u.anchor.until>g.time && u.hp<75 &&
            u!==g.runner && u.id!==g.carrier && dist(u,u.anchor)<290 &&
            Tactics.shift(g,u,u.anchor,'return')) {
          u.anchor.until=g.time;
          u.evade=.32;
          cast(g,u,1,u,'dash');
        }
        break;
      }
      case 6: {
        const p=t || Tactics.contact(g,u,425);
        if (primary && p) {
          Tactics.wave(g,u,p,'shock',42,.34);
          Tactics.signal(g,u,p,'破点');
          cast(g,u,0,p,'shock',42);
        } else if (secondary && p) {
          for (const v of g.parties[1-u.team]) if (inReach(p,v,92)) v.shield=Math.max(0,v.shield-16);
          cast(g,u,1,p,'shock',92);
        }
        break;
      }
      case 7:
        if (primary && (t || (u.team===g.attack
          ? g.age>6 && !u.moving && !u.goals.length
          : g.age>=g.alarmAt && dist(u,g.link || g.site)<255))) {
          const post=sentryPost(g,u,t);
          const radius=u.team===g.attack ? 270 : 276;
          g.zones.push(Tactics.deploy(g,u,post,'alarm',1,24,radius));
          cast(g,u,0,post,'zone',radius);
        } else if (secondary && t && (t.marked>0 || dist(u,t)<240)) {
          t.slowed=g.time+2.4; cast(g,u,1,t,'shock',62);
        }
        break;
      case 8: {
        const allies=nearby(g,u,290);
        const injured=allies.find(v=>v.hp<75 || v.slowed>g.time);
        const ally=allies.find(v=>v.target?.hp && Tactics.visible(g,v,v.target));
        if (secondary && injured) {
          injured.slowed=0;
          const enemy=injured.target;
          if (enemy?.hp && Tactics.visible(g,injured,enemy) && dist(injured,enemy)>155) {
            const f={x:enemy.x,y:enemy.y,radius:55,team:u.team,unit:u.id,until:g.time+1.65};
            if (!risksShot(g,injured,enemy,f)) g.fields.push(f);
          }
          shield(injured,11);
          cast(g,u,1,injured,'shield');
        } else if (primary && ally) {
          for (const a of [u,...allies]) if (dist(a,ally)<165) boost(g,a,1.24);
          Tactics.signal(g,u,ally,'协进');
          cast(g,u,0,ally,'boost');
        }
        break;
      }
      case 9: {
        if (secondary && t && (t.marked>0 || t.id===g.action?.id || t.slowed>g.time || (!primary && dist(u,t)<245))) {
          t.jam=g.time+1.12;
          hazard(g,u,t,'jam',87,1.8);
          cast(g,u,1,t,'shock',87);
        } else if (primary && t && dist(u,t)>115) {
          const p=Tactics.project(u,t,Math.min(165,dist(u,t)*.58));
          if (!p) return;
          const d=Tactics.deploy(g,u,p,'curtain',2,9,126);
          const length=dist(u,t);
          Object.assign(d,{nx:(t.x-u.x)/length,ny:(t.y-u.y)/length,fuel:2,on:false});
          cast(g,u,0,p,'zone',126);
        }
        break;
      }
    }
  }

  globalThis.Roles={roster,limit,cast,reset,routeCost,energy,tickZones,tickUnit,decide,keepScreen};
})();
