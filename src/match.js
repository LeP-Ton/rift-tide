'use strict';

if (typeof module !== 'undefined' && module.exports) {
  require('./tactics.js');
  require('./roles.js');
  require('./player.js');
}

(() => {
  const { clamp } = League;
  const { dist, path, clear, free } = Nav;
  const DT = 1 / 25;
  const CONNECT = 2.6, DISCONNECT = 3.6;
  // 从目标同侧到远侧依次分配近点、交叉掩护和增援位。坐标沿用平面图网格。
  const guard = {
    A: [[457,472],[521,470],[433,503],[479,598],[545,515]],
    B: [[1442,471],[1405,519],[1488,575],[1321,596],[1300,468]]
  };
  const names = Roles.roster.map(r=>r.name);
  const teams = ['苍潮', '赤焰'];
  const defaultSquad = [0,1,2,3,4];
  function validSquad(ids) {
    return Array.isArray(ids) && ids.length===5 && ids[0]===0 && new Set(ids).size===5 &&
      ids.every(id=>Number.isInteger(id) && id>=0 && id<10);
  }
  const gear = ['微光', '流星', '极昼'];
  const { point: fromPlan, lanes, posts, hold } = Port;
  const copy = p => ({ x:p.x, y:p.y });
  function random(seed) {
    let x = seed >>> 0;
    return () => {
      x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
      return x / 4294967296;
    };
  }

  // 用寻路后的路程估时。五个出生位和场地固定，整场共用这份距离表。
  function distanceVia(start, goals) {
    let length = 0, prev = start;
    for (const goal of goals) {
      for (const p of path(prev, goal)) {
        length += dist(prev, p);
        prev = p;
      }
    }
    return length;
  }
  // 墙另一侧的队员可能直线最近，却要绕完整栋建筑。仅在任务转交时计算一次。
  function firstToReach(units, goal) {
    let best, earliest = Infinity;
    for (const u of units) {
      const eta = distanceVia(u, [goal]) / u.speed;
      if (eta < earliest) {
        best = u;
        earliest = eta;
      }
    }
    return best;
  }
  const routes = {};
  for (const site of Port.sites) {
    routes[site.name] = lanes[site.name].map(({title,group,exit,points,coast}) => {
      const via = points.map(([x,y]) => fromPlan(x,y));
      const tail = distanceVia(via[0], [...via.slice(1), site]);
      const lengths = Array.from({length:5}, (_,i) => distanceVia(Port.spawn(true,i), [via[0]]) + tail);
      return {title,group,exit,via,lengths,coast};
    });
  }

  function obscured(a, b, field) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const t = clamp(((field.x - a.x) * dx + (field.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    return (a.x + t * dx - field.x) ** 2 + (a.y + t * dy - field.y) ** 2 < field.radius ** 2;
  }

  class Match {
    constructor(profile, skill, seed, fixed = false, squad = defaultSquad, human = false) {
      this.human=human;
      this.seed = seed >>> 0;
      this.rng = random(seed);
      this.pair = League.lineup(profile, skill, this.rng, fixed);
      // 队员编号始终指向同一份肖像、美术与职业，匹配实力按阵营席位分配。
      if (!validSquad(squad)) throw Error('阵容需要汐影与四名不同队友');
      this.squad = squad.slice();
      const seats = [...squad,...names.map((_,i)=>i).filter(i=>!squad.includes(i))];
      this.units = names.map((name,id)=>{
        const index=seats.indexOf(id), value=this.pair.values[index];
        return {
          id,name,team:index<5 ? 0 : 1,seat:index%5,role:id,value,energy:0,
          ability:clamp((value-600)/1600,0,1),
          kills:0,deaths:0,assists:0,damage:0,credits:0,hp:0,grade:0
        };
      });
      this.parties = [0,1].map(team=>this.units.filter(u=>u.team===team));
      this.time = 0;
      this.score = [0, 0];
      this.losses = [0, 0];
      this.rounds = [];
      this.lastRoutes = [{},{}];
      this.events = [];
      this.serial = 0;
      this.startRound();
    }

    emit(type, data = {}) {
      if (type==='beam' || type==='shot' && data.slot!==2 || type==='deviceHit' && !this.units[data.unit].manual) {
        Tactics.noise(this,this.units[data.unit],true);
      }
      this.events.push({ type, time: this.time, id: ++this.serial, ...data });
      if (this.events.length > 80) this.events.shift();
    }

    scatter(pos, radius) {
      for (let i = 0; i < 8; i++) {
        // pos 已是世界坐标，随机偏移不再经过平面图的比例转换。
        const p = {x:pos.x+(this.rng()*2-1)*radius, y:pos.y+(this.rng()*2-1)*radius};
        if (free(p.x, p.y, 14)) return p;
      }
      return copy(pos);
    }

    plan(u, goals) {
      u.escort=null;
      u.goals = goals;
      u.route = [];
      u.moving = false;
    }

    prepare(u) {
      // 跨半场重置经济。存活者保留已有装备，资金不足时降低本轮投入。
      if (this.round === 1 || this.round === 7 || this.round === 13) {
        u.credits = this.round === 13 ? 4500 : 900;
        u.grade = 0;
        this.losses[u.team] = 0;
      } else if (u.hp <= 0) u.grade = 0;
      if (u.grade < 2 && u.credits >= 3000) {
        u.grade = 2;
        u.credits -= 2700;
      } else if (!u.grade && u.credits >= 1750) {
        u.grade = 1;
        u.credits -= 1450;
      }
      u.shield = u.credits >= 950 ? 40 : u.credits >= 350 ? 20 : 0;
      u.credits -= u.shield === 40 ? 950 : u.shield ? 350 : 0;
    }

    assignRoutes() {
      const name = this.site.name;
      const previous = this.lastRoutes[this.attack][name] || [];
      const party = this.units.filter(u => u.team === this.attack);
      const used = new Set(), traffic = new Map(), exits = new Map();
      // 持有中继器的队员优先选路，其他队员从靠近目标一侧的出生位依次分流。
      party.sort((a,b) => Number(b.id===this.carrier) - Number(a.id===this.carrier)
        || dist(a,this.site) - dist(b,this.site));
      let escort;
      for (const u of party) {
        const carrying = u.id === this.carrier;
        let best, min = Infinity;
        for (const option of routes[name]) {
          if (used.has(option)) continue;
          const occupied = traffic.get(option.group) || 0;
          if (occupied >= 2) continue;
          // 分开估计入口和出口的等待。同一支队伍再次访问本区时优先换路。
          const waiting = occupied * 1.5 + (exits.get(option.exit) || 0) * 1.8;
          // 靠近外街的非携带队员可分担绕行，入口已有人时恢复完整路程代价。
          const nearCoast = name==='A' ? u.slot<=1 : u.slot>=3;
          const detour = option.coast && nearCoast && !carrying && !occupied;
          const cost = (carrying ? 0 : Roles.routeCost(u,option,escort))
            + option.lengths[u.slot] / u.speed * (detour ? .65 : 1) + waiting
            + (previous.includes(option) ? 6 : 0) + (u.lastApproach === option ? 3 : 0)
            + this.rng() * (carrying ? 3 : 7);
          if (cost < min) {
            min = cost;
            best = option;
          }
        }
        if (carrying) escort=best;
        used.add(best);
        traffic.set(best.group, (traffic.get(best.group) || 0) + 1);
        exits.set(best.exit, (exits.get(best.exit) || 0) + 1);
        u.approach = best.title;
        u.lastApproach = best;
        const route = best.via.map(p => this.scatter(p, 17));
        route.push(carrying ? copy(this.site) : this.scatter(fromPlan(...hold[name][u.lane]), 23));
        this.plan(u, route);
      }
      this.lastRoutes[this.attack][name] = [...used];
    }

    startRound() {
      this.phase = 'buy';
      this.clock = 3.2;
      this.round = this.rounds.length + 1;
      this.attack = this.round === 13 ? Number(this.rng() < 0.5) : Number(this.round > 6);
      this.site = Port.sites[Number(this.rng() < 0.5)];
      this.carrier = this.parties[this.attack][Math.floor(this.rng()*5)].id;
      if (this.human && this.round===1) this.carrier=0;
      this.dropped = this.link = null;
      this.runner = null;
      this.entryAt=0;
      this.reviewAt=0;
      this.withdrawing = false;
      // 首次中继脉冲会广播目标区。防守队开局分守，接收信号后才开始支援。
      this.alarmAt = 9.15 + this.rng() * 2.4;
      this.fields = [];
      this.zones = [];
      Tactics.reset(this);
      this.action = null;
      this.age = 0;
      this.tick = 0;
      this.alive = [5, 5];
      const off = Math.floor(this.rng() * 5);
      const flip = this.rng() < 0.5;
      // 两套开局站位轮换。防守方只按出生位分配，在收到信号前不读取目标区。
      const defense = posts[(this.seed + this.round - 1) % posts.length];
      for (const u of this.units) {
        this.prepare(u);
        const attacking = u.team === this.attack;
        const lane = (u.seat + off) % 5;
        const slot = flip ? 4 - lane : lane;
        Object.assign(u, {
          lane, slot, approach:null, ...Port.spawn(attacking,slot),
          angle: attacking ? -Math.PI / 2 : Math.PI / 2, speed: 94 + this.rng() * 16 + 8 * u.ability,
          target: null, hp: 100, cooldown: 0, lock: 0, ready: true, evade: 0, marked: 0,
          manual:false,quiet:false,heard:null,nextStep:0,flankWatch:false, rotation: false, task: attacking ? '分路推进' : '开局分守',
          hurt: -10, hits: new Set(), wait: 0.1 + this.rng() * 0.6
        });
        Roles.reset(u);
        if (!attacking) this.plan(u, [this.scatter(fromPlan(...defense[slot]), 39)]);
      }
      this.player=null;
      if (this.human) Player.reset(this);
      this.assignRoutes();
      this.emit('round', { round: this.round });
    }

    see(u) {
      let enemy = null, best = Infinity;
      for (const other of this.parties[1-u.team]) {
        if (other.hp <= 0) continue;
        const d = dist(u, other);
        if (!Tactics.canSee(this,u,other)) continue;
        Tactics.report(this,u,other);
        // 已锁定的目标有少量优先级，避免相邻两名对手导致反复重置反应计时。
        // 只对视野内的操作员提高优先级，墙后和云幕后的目标仍不可锁定。
        const priority = this.action?.id === other.id ? 220 :
          u.alert?.until>this.time && u.alert.id===other.id ? 95 : 0;
        const cost = d + other.hp * (u.role===5 ? 1.1 : .23) - (other === u.target ? 90 : 0) - (other.marked > 0 ? 32 : 0) - priority - (u.role===9 && other.slowed>this.time ? 45 : 0);
        if (cost < best) {
          best = cost;
          enemy = other;
        }
      }
      if (enemy !== u.target) {
        u.target = enemy;
        u.lock = (0.82 - 0.56 * u.ability + this.rng() * 0.23) * (enemy?.marked > 0 ? 0.72 : 1);
        if (enemy && u.alert?.until>this.time && u.alert.id===enemy.id) u.lock*=.65;
        if (enemy && u.order?.until>this.time && dist(enemy,u.order)<100 && u.order.id!==-1) {
          u.lock*=.91;
          this.emit('follow',{unit:u.id,to:enemy.id,kind:u.order.kind});
        }
        if (u.role===7 && !u.moving) u.lock*=.61;
        // 远眺和隐步改为影响远端交火的准备时间，不再改变看得见谁。
        if (enemy && dist(u,enemy)>400) {
          if (u.role===2) u.lock*=.85;
          if (enemy.role===5 && enemy.marked<=0) u.lock*=1.12;
        }
      }
    }

    intersects(a,b,field) { return obscured(a,b,field); }

    move(u, budget) {
      u.moving = false;
      while (budget > 0 && u.goals.length) {
        if (!u.route.length) u.route = path(u, u.goals[0]);
        const p = u.route[0], d = dist(u, p);
        u.moving = true;
        if (budget < d) {
          u.x += (p.x - u.x) * budget / d;
          u.y += (p.y - u.y) * budget / d;
          break;
        }
        budget -= d;
        u.x = p.x;
        u.y = p.y;
        u.route.shift();
        if (!u.route.length) {
          u.goals.shift();
          u.escort=null;
        }
      }
    }

    duel(u) {
      const t = u.target, d = dist(u, t);
      const aim=Math.atan2(t.y-u.y,t.x-u.x);
      Tactics.turn(u,aim);
      if (u.lock>0 || u.cooldown>0 || Math.cos(aim-u.angle)<.997) return;
      u.cooldown = [0.39, 0.32, 0.28][u.grade] + this.rng() * 0.06;
      if (u.haste>this.time) u.cooldown*=.79;
      if (u.jam>this.time) u.cooldown*=1.24;
      if (u.together) u.cooldown*=.88;
      if (u.role===7 && t.slowed>this.time) u.cooldown*=.83;
      const bonus = u.role===9 && t.slowed>this.time ? .065 : 0;
      const chance = clamp(bonus + 0.41 + 0.39 * u.ability - d / 1160 - (t.evade > 0 ? 0.46 : 0) + (t.marked > 0 ? 0.04 : 0), 0.14, 0.89);
      const hit = this.rng() < chance;
      this.emit('beam', { unit: u.id, to: t.id, hit, x: u.x, y: u.y, tx: t.x, ty: t.y });
      if (!hit) return;
      const critical = this.rng() < 0.055 + u.ability * 0.1;
      const power = [26, 29, 34][u.grade] * (critical ? 2 : 1) + (u.role===6 && t.shield>0 ? 3 : 0);
      this.damage(u,t,power,critical);
    }

    damage(u,t,power,critical=false) {
      if (!t.hp || t.team===u.team) return;
      if (t.guard>this.time) {
        t.guard=0;
        this.emit('guard',{unit:t.id,to:u.id});
        return;
      }
      if (t.exposed>this.time) power+=2;
      if (t.bond>this.time && power>=t.hp+t.shield && t.rescuer?.hp &&
          dist(t,t.rescuer)<280 && Tactics.visible(this,t.rescuer,t)) {
        t.bond=0;
        power=t.hp+t.shield-1;
        this.emit('rescue',{unit:t.rescuer.id,to:t.id});
      }
      const absorbed = Math.min(power, t.shield);
      u.damage += Math.min(power, t.hp + t.shield);
      t.shield -= absorbed;
      t.hp = Math.max(0, t.hp - power + absorbed);
      t.hurt = this.time;
      t.hits.add(u.id);
      if (t.hp > 0) return;
      this.intel[u.team].delete(t.id);
      if (u.challenge===t.id && u.deadline>this.time && u.hp) u.guard=this.time+1;
      t.deaths++;
      u.kills++;
      Roles.energy(u);
      u.credits = Math.min(9000, u.credits + 200);
      for (const id of t.hits) if (id !== u.id) this.units[id].assists++;
      this.alive[t.team]--;
      this.emit('out', { unit: u.id, to: t.id, critical });
      if (this.carrier === t.id) {
        this.dropped = copy(t);
        this.carrier = null;
      }
    }

    rotate(u) {
      // 广播后由同侧队员先落位，远端留人防绕后，接入读条时立即增援。
      const side = this.site.name;
      const post = side === 'A' ? u.slot : 4 - u.slot;
      // 和四组出生阵形错开轮换，每三轮有一轮留远端哨。减员或接入时提前回防。
      const reserve = post === 4 && (this.seed + this.round) % 3 === 0;
      if (reserve && !this.action && this.age < 16 && this.alive[u.team] >= 4) {
        u.task = '留守侧翼';
        return;
      }
      u.rotation = true;
      // 远侧增援先卡住侧门，接入、减员或到时再从另一角度回防，避免全队同挤一点。
      if (post===4 && !this.action && this.alive[u.team]>=4 && this.age<12) {
        u.flankWatch=true;
        u.task='侧门接应';
        this.plan(u,[this.scatter(side==='A' ? fromPlan(676,605) : fromPlan(1202,447),20)]);
        return;
      }
      u.flankWatch=false;
      u.task = post >= 3 ? '支援目标区' : '近点架枪';
      this.plan(u, [this.scatter(fromPlan(...guard[side][post]), 24)]);
    }

    support(u) {
      // 医疗只做短程接应，不抢占带包、回收、断开和撤离任务。
      if (this.carrier===u.id || this.link ||
          (this.dropped && u.goals[0]===this.dropped) || (!u.rotation && u.team!==this.attack)) return;
      const patient=this.parties[u.team].find(v=>v!==u && v.hp>0 && v.hp<72 &&
        dist(u,v)>215 && dist(u,v)<385 && clear(u,v,12));
      if (!patient || (u.used&3)===3) return;
      this.plan(u,[copy(patient),...u.goals.slice(u.escort ? 1 : 0)]);
      u.escort=patient;
    }

    advance(u) {
      const defending = u.team !== this.attack;
      const doing = this.action?.id === u.id;
      u.lock -= DT;
      u.cooldown -= DT;
      u.marked -= DT;
      u.evade -= DT;
      u.wait -= DT;
      Roles.tickUnit(this,u);
      if (u.manual) return Player.advance(this,u);
      if (u.escort && (!u.goals.length || !u.escort.hp || u.escort.hp>=82 || dist(u,u.escort)<180 || dist(u,u.goals[0])<9)) {
        this.plan(u,u.goals.slice(1));
      }
      if (u.wait > 0) return;
      if (u.target && !Tactics.canSee(this,u,u.target)) u.target=null;
      Tactics.look(this,u);
      if (u.target?.hp <= 0 || (this.tick + u.id) % 3 === 0) {
        this.see(u);
        Roles.decide(this,u);
        if (u.role===8) u.together=this.parties[u.team].some(v=>v!==u && v.hp && dist(u,v)<215 && clear(u,v));
        if (!doing && u.role===3 && this.tick%15===0 && !u.target) this.support(u);
      }
      u.moving=false;
      if (doing) return;
      if (defending && this.age>=this.alarmAt && !this.link &&
          (!u.rotation || u.flankWatch && (this.action || this.age>=12 || this.alive[u.team]<4))) this.rotate(u);
      if (u.target && !Tactics.canSee(this,u,u.target)) u.target = null;
      if (!u.target && this.devices.length && (this.tick+u.id)%3===0) Tactics.engageDevice(this,u);
      if (u.target) this.duel(u);
      if (!u.goals.length && !u.target && this.phase === 'live' && (!defending || (this.age > (u.role===7 ? 20 : 17) && u.rotation && !u.flankWatch))) {
        u.task = defending ? '巡守目标区' : '接应携带者';
        const radius = u.role===1 || u.role===3 ? 72 : u.role===5 || u.role===7 ? 155 : 110;
        this.plan(u, [this.scatter(this.site, radius)]);
      }
      if ((this.waves.length || this.zones.length) && Tactics.dodge(this,u)) return;
      u.dodging=false;
      const rushing = u.id===this.carrier && (dist(u,this.site)<305 || this.clock<8);
      const reinforce=defending && !this.link && this.action && dist(u,this.site)>325;
      const retake = this.link && defending && this.clock >= DISCONNECT &&
        ((u===this.runner && (this.clock<=this.entryAt || this.covered(u))) ||
          (this.clock<5 && !this.action));
      const deploying = this.link && u.goals.length && !this.withdrawing && u!==this.runner &&
        !this.action && (!defending || dist(u,this.link)>260);

      const saving = defending && this.withdrawing;
      // 远距离交火时保持推进，尤其避免携带者在远端视线交叉处停下耗尽回合。
      const advancing=u.target && u.goals.length && dist(u,u.target)>(u.id===this.carrier?340:545);
      if (!u.target || advancing || saving || Tactics.advanceOrder(this,u) || rushing || reinforce || retake || deploying || (u.evade > 0.6 && dist(u, u.target) > 215)) {
        const flank = u.role===5 && !defending && u.lastApproach.coast && !this.link && !u.target;
        // 收到前方的探测或破点报告后，进攻梯队短时提速跟进。
        const push=!defending && !this.link && u.order?.until>this.time &&
          ['突破','破点','侦察','协进'].includes(u.order.kind);
        const pace = (push ? 1.12 : 1)*(flank ? 1.15 : 1)*(u.evade>0 ? 1.48 : 1)*(u.slowed>this.time ? .62 : 1)*(u.escort ? 1.12 : 1);
        this.move(u, u.speed*DT*pace);
      }
    }

    covered(u) {
      return this.parties[u.team].some(w=>w!==u && w.hp && dist(w,this.link)<300 &&
        Tactics.visible(this,w,this.link) && (!u.target || Tactics.visible(this,w,u.target)));
    }

    assignRunner() {
      // 估算到达和读条的余量。距离接近时优先留有护盾、未被压制的队员。
      let best=Infinity;
      this.runner=null;
      for (const v of this.parties[1-this.attack]) {
        if (!v.hp || v.manual) continue;
        const eta=distanceVia(v,[this.link])/v.speed;
        const margin=this.clock-DISCONNECT-eta;
        const risk=(v.target?.hp ? .55 : 0)+(v.slowed>this.time ? .4 : 0)+
          Math.max(0,155-v.hp-v.shield)/145;
        const cost=eta+Math.min(Math.max(0,margin),risk);
        if (cost<best) {
          this.runner=v;
          this.entryAt=DISCONNECT+eta+1.8;
          best=cost;
        }
      }
      if (this.runner) {
        this.runner.task='前往断开';
        this.plan(this.runner,[this.link]);
      }
    }

    canRetake() {
      // 估算到达交互半径的最短耗时。只在全部队员连最大移速也赶不上时提前保枪。
      const available=this.clock-DISCONNECT;
      return this.parties[1-this.attack].some(v=>{
        if (!v.hp) return false;
        const dash=v.evade>0 || (v.ready && (v.role===0 || v.role===5 || v.role===4)) ||
          this.parties[v.team].some(w=>w.hp && w.role===4 && w.ready);
        const skip=v.ready && v.role===0 && !(v.used&1) ? 85 : 0;
        const reach=32+skip+Math.max(0,available)*v.speed*(dash ? 1.48 : 1);
        return dist(v,this.link)<=reach && distanceVia(v,[this.link])<=reach;
      });
    }

    withdraw() {
      this.withdrawing=true;
      for (const u of this.parties[1-this.attack]) {
        if (!u.hp) continue;
        u.task='撤离保枪';
        this.plan(u,[Port.spawn(false,u.slot)]);
      }
    }

    coverPost(u,posts) {
      // 靠自身来路落位，惩罚同线重叠。守方要能看见断开点，攻方可先在掩体后等读条。
      const guard=u.team!==this.attack;
      const base=Math.atan2(u.y-this.link.y,u.x-this.link.x);
      const radius=guard ? (u.role===1 || u.role===3 ? 110 : 175) : (u.role===1 ? 185 : 280);
      let best=Infinity, post;
      for (const r of [radius,radius*.7,72]) for (const turn of [0,1,-1,2,-2,3,-3,4]) {
        const angle=base+turn*Math.PI/4;
        const p={x:this.link.x+r*Math.cos(angle),y:this.link.y+r*Math.sin(angle)};
        if (!free(p.x,p.y,14)) continue;
        const sight=clear(p,this.link);
        if (guard && !sight) continue;
        const overlap=posts.some(q=>dist(q,p)<100);
        const cost=dist(u,p)*.35+Math.abs(radius-r)+(overlap ? 175 : 0)+
          (clear(u,p,12) ? 0 : 100)+(!guard && sight && u.role!==1 ? 65 : 0);
        if (cost<best) { best=cost; post=p; }
      }
      post=post || copy(this.link);
      posts.push(post);
      return post;
    }

    coverRelay() {
      this.assignRunner();
      const posts=[[],[]];
      for (const u of this.units) {
        u.rotation=true;
        u.flankWatch=false;
        if (!u.hp || u===this.runner) continue;
        u.task=u.team===this.attack ? '掩护传输' : '交叉掩护';
        this.plan(u,[this.coverPost(u,posts[u.team])]);
      }
    }

    contestRelay() {
      // 只根据已广播的断开动作出掩体，不追踪墙后的操作员。
      for (const u of this.parties[this.attack]) {
        if (!u.hp || (dist(u,this.link)<340 && clear(u,this.link))) continue;
        u.task='阻止断开';
        this.plan(u,[copy(this.link)]);
      }
    }

    objective() {
      if (this.human) Player.objective(this,this.units[0]);
      if (this.dropped) {
        const attackers = this.units.filter(u => !u.manual && u.hp > 0 && u.team === this.attack);
        let next = attackers.find(u => u.goals[0] === this.dropped);
        if (!next) {
          next = firstToReach(attackers, this.dropped);
          if (!next) return;
          next.task = '回收中继器';
          this.plan(next, [this.dropped, copy(this.site)]);
        }
        if (dist(next, this.dropped) <= 14 && clear(next, this.dropped)) {
          this.dropped = null;
          this.carrier = next.id;
          this.plan(next, [copy(this.site)]);
          this.emit('pickup', { unit: next.id });
        }
      }
      if (this.action && this.units[this.action.id].hp <= 0) this.action = null;
      if (!this.action) {
        if (!this.link) {
          const carrier = this.units[this.carrier];
          if (carrier && !carrier.manual && this.clock >= CONNECT && dist(carrier, this.site) <= 43 && clear(carrier,this.site) && (!carrier.target || this.clock < 5 || dist(carrier, this.site) < 36)) {
            this.action = { id: carrier.id, spent: 0, duration: CONNECT };
          }
        } else if (this.withdrawing) {
          return;
        } else if (this.clock >= DISCONNECT) {
          if (this.time>=this.reviewAt) {
            this.reviewAt=this.time+.4;
            if (!this.canRetake()) { this.withdraw(); return; }
          }
          if (!this.runner?.hp) this.assignRunner();
          // 无掩护时尽量先清理威胁。预留十步操作余量，避免最后一次射击拖过读条截止。
          const ready = v => {
            if (v.manual || v.team===this.attack || !v.hp || dist(v,this.link)>32 || !clear(v,this.link)) return false;
            if (!v.target?.hp || this.clock<=DISCONNECT+10*DT) return true;
            if (v!==this.runner || this.alive[v.team]<2) return false;
            return v.evade>0 || (this.covered(v) && (v.shield>=40 || this.clock<5));
          };
          const u = this.runner && ready(this.runner) ? this.runner : this.units.find(ready);
          if (u) {
            if (this.runner && this.runner!==u) {
              this.runner.task='交叉掩护';
              this.plan(this.runner,[this.coverPost(this.runner,[])]);
            }
            this.runner = u;
            this.action = { id: u.id, spent: 0, duration: DISCONNECT };
            this.contestRelay();
          }
        } else this.withdraw();
      }
      if (!this.action) return;
      const op = this.action;
      op.spent += DT;
      if (op.spent + 1e-9 < op.duration) return;
      this.action = null;
      Roles.energy(this.units[op.id]);
      if (this.link) return this.finish(1 - this.attack, '中继已断开');
      this.phase = 'linked';
      this.clock = 13;
      this.link = copy(this.units[op.id]);
      this.carrier = null;
      this.emit('link', { unit: op.id, site: this.site.name });
      this.coverRelay();
    }

    finish(team, reason) {
      this.score[team]++;
      this.losses[team] = 0;
      this.losses[1 - team]++;
      for (const u of this.units) {
        Roles.energy(u);
        const reward = u.team === team ? 3000 : Math.min(2900, 1500 + 450 * this.losses[u.team]);
        u.credits = Math.min(9000, u.credits + reward + (this.link && this.attack === u.team ? 250 : 0));
      }
      const result = { team, reason, seconds: Math.round(this.age * 10) / 10, attack: this.attack, site: this.site.name, linked: !!this.link };
      this.rounds.push(result);
      this.emit('win', result);
      this.phase = this.score[team] === 7 ? 'done' : 'round';
      this.action = null;
      this.clock = this.phase === 'done' ? 0 : 3.1;
    }

    step() {
      if (this.phase === 'done') return;
      this.time += DT;
      this.clock -= DT;
      if (this.phase === 'buy') {
        if (this.clock <= 0) {
          this.phase = 'live';
          this.clock = 75;
          this.emit('start');
        }
        return;
      }
      if (this.phase === 'round') {
        if (this.clock <= 0) this.startRound();
        return;
      }
      this.age += DT;
      this.tick++;
      if (this.age >= this.alarmAt && this.age - DT < this.alarmAt) this.emit('signal', { site: this.site.name });
      if (this.fields.length) this.fields=this.fields.filter(f=>f.until>this.time && Roles.keepScreen(this,f));
      Tactics.tick(this);
      Roles.tickZones(this);
      // 每帧随机选择先处理哪一方，避免同时交锋时数组前五名总有优先权。
      const base = this.rng() < 0.5 ? 0 : 5;
      for (let i = 0; i < 10; i++) {
        const u = this.parties[(base + i) % 10 < 5 ? 0 : 1][i % 5];
        if (u.hp<=0) continue;
        this.advance(u);
        if (u.moving && !u.quiet && u.nextStep<=this.time) {
          Tactics.noise(this,u,false);
          u.nextStep=this.time+.34;
        }
      }
      if (!this.alive[1 - this.attack]) return this.finish(this.attack, '全员压制');
      if (!this.link && !this.alive[this.attack]) return this.finish(1 - this.attack, '全员压制');
      if (this.clock <= 0) return this.finish(this.link ? this.attack : 1 - this.attack, this.link ? '中继传输完成' : '守住目标');
      this.objective();
    }
  }

  globalThis.Arena = { DT, CONNECT, DISCONNECT, Match, teams, names, defaultSquad, validSquad, gear, random };
})();
