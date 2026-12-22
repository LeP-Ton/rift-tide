'use strict';

(() => {
  const {dist,clear} = Nav;
  const limit = 5;
  // 名称、职业、被动、两个主动和终结技。资料页与实战提示共用同一份定义。
  const roster = [
    ['汐影','机动突击','轻步','推进速度提高 5%。','破浪','遭遇远敌时突入，短暂闪避并加快锁定。','回身','受伤后向敌人反方向闪避撤步。','潮汐突袭','追击标记或近处目标，连续加速射击。'],
    ['岩脊','重装先锋','重甲','每回合额外获得 5 点护盾。','迎击','接敌时展开个人护盾。','护送','为附近受威胁的队友补盾，优先保护操作员。','移动壁垒','自己和附近队友同时获得护盾。'],
    ['星瞳','信息侦察','远眺','视距增加 12。','探针','标记可见的敌人，队友优先锁定。','校射','协助队友集火已标记目标。','天眼','扫描可见区域并为附近队友加速射击。'],
    ['鸣风','战地医疗','急行','赶往伤员时加速，成功缝合队友时自身获得 8 点护盾。','缝合','视线内优先治疗友军，独自重伤时少量自救。','续航','持续照护伤员，保持视线与距离时最多恢复 16 点。','急救站','为视线内的受伤友军集中治疗。'],
    ['幽弦','战术控场','穿雾','烟幕内辨认距离从 45 提升至 115。','隔岸','预判 1.2 秒走位，为操作或撤离封烟。友军进入射界时提前撤烟并提示预瞄。','掩渡','为受威胁的队友提供短时闪避，自身获得短暂掩护与 16 点护盾。','风廊','为附近队友提供突进掩护。'],
    ['绯狐','侧翼刺客','隐步','未被标记时较难被远处敌人发现，走外街时加速绕后。','潜袭','首遇敌人时快速瞄准，协助正与其交火的队友抢先开火。','逐猎','加速追击残血敌人。','狐影','针对孤立或受伤目标高速连射。'],
    ['破岳','爆破专家','破甲','对带盾敌人额外造成 3 点伤害。','震荡','打断目标及其近邻的瞄准。','裂片','削减掩体同侧敌人的护盾。','裂地','区域震荡，减速并压制敌方射击。'],
    ['霜序','防守哨卫','静守','原地架枪时锁定更快，攻击减速目标时射速提高。','冰哨','沿通道布哨，标记敌人并呼叫附近队友集火。防守时范围更大、干扰更久。','寒锁','减速近身或已标记的敌人。','霜环','在交战区域持续减速并标记敌人。'],
    ['炽阳','战斗支援','协战','身旁有可见队友时提高射速。','鼓舞','提高作战队友的射速，自身补 6 点护盾。','接力','为受伤队友补充护盾并解除减速。','烈阳','为附近全队提供限时火力强化。'],
    ['黑曜','区域封锁','压阵','优先锁定受减速的敌人，提升对其命中率。','蚀域','在敌人脚下布置短时干扰区，压低射速。','断流','压制正在操作或被标记的敌人。','黑潮','扩大干扰范围，持续削弱敌人移动和射击。']
  ].map(([name,title,...items],id)=>({
    id,name,title,passive:items.slice(0,2),
    skills:[items.slice(2,4),items.slice(4,6),items.slice(6,8)]
  }));

  function reset(u) {
    Object.assign(u,{
      used:0, nextCast:0, haste:0, slowed:0, jam:0, regen:0, nextHeal:0, medic:null, alert:null,
      retreat:0, lastSkill:null, escort:null, together:false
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
  function zone(g,u,center,kind,radius,duration) {
    g.zones.push({kind,team:u.team,unit:u.id,x:center.x,y:center.y,radius,until:g.time+duration});
  }

  function tickZones(g) {
    if (!g.zones.length) return;
    for (const f of g.zones) {
      if (f.until<=g.time) continue;
      for (const v of g.parties[1-f.team]) {
        if (!inReach(f,v,f.radius)) continue;
        if (f.kind==='alarm') {
          mark(v,2.6);
          v.slowed=Math.max(v.slowed,g.time+1.5);
          v.lock=Math.max(f.team===g.attack ? .24 : .4,v.lock);
          // 警报只提供优先级。接收人照常检查视距、烟雾和墙体，不打断中继读条。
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
        else v.jam=Math.max(v.jam,g.time+.24);
        if (f.kind!=='jam') v.slowed=Math.max(v.slowed,g.time+.32);
      }
    }
    g.zones=g.zones.filter(f=>f.until>g.time);
  }

  function tickUnit(g,u) {
    if (u.regen>g.time && u.nextHeal<=g.time) {
      // 治疗按实际可通视的时间结算。失联的恢复量不在重连时补发。
      if (u.medic?.hp && inReach(u.medic,u,300)) heal(u,4);
      u.nextHeal=g.time+.48;
    }
    if (u.retreat<=g.time) u.retreat=0;
  }

  function nearby(g,u,radius=260) {
    return g.parties[u.team].filter(v=>v!==u && inReach(u,v,radius));
  }
  function priority(g,v) {
    return (v.id===g.action?.id ? 90 : 0)+(v.id===g.carrier || v===g.runner ? 35 : 0)-v.hp;
  }

  // 不追踪敌方路线。只把友军下一段可行路径投影到已知火力线上。
  function risksShot(g,protectedAlly,threat,f) {
    for (const w of g.parties[f.team]) {
      if (!w.hp || w===protectedAlly) continue;
      if (w.target?.hp && g.intersects(w,w.target,f)) return true;
      if (w.id===g.action?.id || (!w.moving && !w.target && !(w.alert?.until>g.time))) continue;
      const next=w.moving && (w.route[0] || w.goals[0]);
      const range=340+86*w.ability+(w.role===2 ? 12 : 0);
      for (const seconds of [0,.6,1.2]) {
        if (seconds && !next) break;
        const k=next ? Math.min(1,seconds*w.speed/Math.max(1,dist(w,next))) : 0;
        const p=k ? {x:w.x+(next.x-w.x)*k,y:w.y+(next.y-w.y)*k} : w;
        if (k && !clear(w,p,12)) break;
        if (dist(p,threat)<range && clear(p,threat) && g.intersects(p,threat,f)) return true;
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
      dist(w,f.contact)<340+86*w.ability && clear(w,f.contact) && g.intersects(w,f.contact,f));
    if (v.hp && !obstructed) return true;
    for (const w of team) {
      if (w.hp && dist(w,f.contact)<430) w.alert={id:f.contact.id,until:g.time+1.25};
    }
    g.emit('clearSmoke',{unit:f.unit,x:f.x,y:f.y});
    return false;
  }

  function screen(g,u,allies) {
    for (const v of allies) {
      const t=v.target;
      if (!t?.hp || dist(v,t)<205 || t.hp<45 || !clear(v,t) || g.action?.id===t.id) continue;
      const operator=v.id===g.action?.id || v.id===g.carrier || v===g.runner;
      if (!operator && (v.hp>42 || !v.goals.length || t.hp<v.hp+28)) continue;
      if (v.id!==g.action?.id && v.evade>0) continue;
      if (v.hp>45 && v.id!==g.action?.id && t.target!==v) continue;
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

  function ultimate(g,u,t,allies) {
    const fight=t || allies.some(v=>v.target?.hp);
    if (!fight) return false;
    const squad=[u,...allies];
    switch (u.role) {
      case 0:
        if (!t || (t.marked<=0 && dist(u,t)>260)) return false;
        u.evade=.72; boost(g,u,2); break;
      case 1:
        for (const v of squad) shield(v,14);
        break;
      case 2:
        if (!t) return false;
        for (const v of g.parties[1-u.team]) if (inReach(u,v,420) && !g.fields.some(f=>g.intersects(u,v,f))) mark(v,4);
        for (const v of squad) boost(g,v,1.25);
        break;
      case 3: {
        const wounded=allies.filter(v=>v.hp<80);
        if (!wounded.length) return false;
        for (const v of wounded) heal(v,24);
        cast(g,u,2,wounded[0],'heal',260);
        return true;
      }
      case 4:
        for (const v of squad) v.evade=Math.max(v.evade,.82);
        break;
      case 5:
        if (!t || (t.hp>75 && g.parties[t.team].some(v=>v!==t && inReach(t,v,165) && inReach(u,v,380)))) return false;
        boost(g,u,2.5); u.lock=0; break;
      case 6:
        if (!t) return false;
        for (const v of g.parties[t.team]) if (inReach(t,v,145)) {
          v.slowed=g.time+1.6; v.jam=g.time+1.6;
        }
        cast(g,u,2,t,'shock',145);
        return true;
      case 7: case 9:
        if (!t) return false;
        zone(g,u,t,u.role===7?'frost':'black',138,3);
        cast(g,u,2,t,'zone',138);
        return true;
      case 8:
        for (const v of squad) boost(g,v,1.9);
        break;
    }
    cast(g,u,2,u,'pulse',u.role===0 || u.role===5 ? 52 : 260);
    return true;
  }

  function decide(g,u) {
    if (!u.ready || g.time<u.nextCast || g.action?.id===u.id) return;
    const t=u.target;
    const primary=!(u.used&1), secondary=!(u.used&2);
    if (u.energy>=limit && !(u.used&4) && ultimate(g,u,t,nearby(g,u))) return;
    if (!primary && !secondary) return;
    switch (u.role) {
      case 0:
        if (secondary && t && u.hp<55 && u.id!==g.carrier && !g.link && u.goals.length) {
          u.retreat=g.time+.55; u.evade=.6;
          cast(g,u,1,u,'dash');
        } else if (primary && t && dist(u,t)>165) {
          u.evade=.68; u.lock*=.68;
          cast(g,u,0,u,'dash');
        }
        break;
      case 1:
        if (primary && t) {
          shield(u,8); cast(g,u,0,u,'shield');
        } else if (secondary) {
          const ally=nearby(g,u).sort((a,b)=>priority(g,b)-priority(g,a)).find(v=>v.hp<85 || (v.target && (v.id===g.carrier || v===g.runner)));
          if (ally) { shield(ally,18); cast(g,u,1,ally,'shield'); }
        }
        break;
      case 2:
        if (primary && t) {
          for (const v of g.parties[t.team]) if (inReach(u,v,405) && !g.fields.some(f=>g.intersects(u,v,f))) mark(v,1.65);
          cast(g,u,0,u,'scan',405);
        } else if (secondary) {
          const ally=nearby(g,u,360).find(v=>v.target?.marked>0);
          if (ally) { boost(g,ally,2); cast(g,u,1,ally,'boost'); }
        }
        break;
      case 3: {
        const hurt=nearby(g,u,240).filter(v=>v.hp<82).sort((a,b)=>priority(g,b)-priority(g,a));
        const ally=hurt[0];
        if (primary && ally) {
          heal(ally,28); shield(u,8); cast(g,u,0,ally,'heal');
        } else if (secondary && ally && !ally.regen) {
          ally.medic=u; ally.regen=g.time+1.76; ally.nextHeal=g.time; cast(g,u,1,ally,'heal');
        } else if (primary && u.hp<32 && !ally) {
          heal(u,10); cast(g,u,0,u,'heal');
        }
        break;
      }
      case 4: {
        const allies=nearby(g,u,365).sort((a,b)=>priority(g,b)-priority(g,a));
        // 先掩渡保留火力。队友仍处于劣势且有退路时再考虑封烟。
        const ally=allies.find(v=>v.id===g.action?.id || (v.target && (v.hp<85 || v.id===g.carrier || v===g.runner)));
        if (secondary && ally) {
          shield(u,16); u.evade=Math.max(u.evade,.68); ally.evade=Math.max(ally.evade,.8);
          cast(g,u,1,ally,'dash');
        } else if (primary) screen(g,u,allies);
        break;
      }
      case 5:
        if (secondary && t && t.hp<42) {
          u.evade=.18; boost(g,u,.9); cast(g,u,1,u,'dash');
        } else if (primary && t) {
          u.lock*=.98;
          // 侧翼吸引注意后，已在正面交火的同伴可抢到一次射击机会。
          for (const v of g.parties[u.team]) {
            if (v!==u && v.hp && v.target===t && clear(v,t)) {
              v.cooldown=Math.min(v.cooldown,.06);
              v.lock=Math.min(v.lock,.16);
            }
          }
          cast(g,u,0,u,'dash');
        }
        break;
      case 6:
        if (primary && t) {
          for (const v of g.parties[t.team]) if (inReach(t,v,105)) v.lock=Math.max(.36,v.lock+.21);
          cast(g,u,0,t,'shock',105);
        } else if (secondary && t && t.shield>0) {
          for (const v of g.parties[t.team]) if (inReach(t,v,100)) v.shield=Math.max(0,v.shield-17);
          cast(g,u,1,t,'shock',100);
        }
        break;
      case 7:
        // 防守方保留冰哨至收到了位置广播，避免道具留在已经放弃的分守点。
        if (primary && (t || (u.team===g.attack
          ? g.age>6 && !u.moving && !u.goals.length
          : g.age>=g.alarmAt && dist(u,g.link || g.site)<255))) {
          const post=sentryPost(g,u,t);
          const radius=u.team===g.attack ? 258 : 276;
          zone(g,u,post,'alarm',radius,24); cast(g,u,0,post,'zone',radius);
        } else if (secondary && t && (t.marked>0 || dist(u,t)<240)) {
          t.slowed=g.time+2.4; cast(g,u,1,t,'shock',62);
        }
        break;
      case 8: {
        const allies=nearby(g,u,290);
        const injured=allies.find(v=>v.hp<75);
        const ally=allies.find(v=>v.target?.hp);
        if (secondary && injured) {
          shield(injured,18); injured.slowed=0; cast(g,u,1,injured,'shield');
        } else if (primary && ally) {
          boost(g,ally,1.75); shield(u,6); cast(g,u,0,ally,'boost');
        }
        break;
      }
      case 9:
        if (secondary && t && (t.marked>0 || t.id===g.action?.id || t.slowed>g.time)) {
          t.jam=g.time+2.4; cast(g,u,1,t,'shock',75);
        } else if (primary && t) {
          zone(g,u,t,'jam',105,2.5); cast(g,u,0,t,'zone',105);
        }
        break;
    }
  }

  globalThis.Roles={roster,limit,reset,routeCost,energy,tickZones,tickUnit,decide,keepScreen};
})();
