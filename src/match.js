'use strict';

(() => {
  const { clamp } = League;
  const { dist, path, clear, free } = Nav;
  const DT = 1 / 25;
  const CONNECT = 2.6, DISCONNECT = 3.6;
  // 从目标同侧到远侧依次分配近点、交叉掩护和增援位。坐标沿用平面图网格。
  const guard = {
    A: [[297,316],[361,314],[273,347],[319,442],[385,359]],
    B: [[1282,315],[1245,363],[1328,419],[1161,440],[1140,312]]
  };
  const names = ['汐影', '岩脊', '星瞳', '鸣风', '幽弦', '绯狐', '破岳', '霜序', '炽阳', '黑曜'];
  const teams = ['苍潮', '赤焰'];
  const skills = [
    ['折跃', '交锋时沿路线突进，并短暂提高闪避。'],
    ['力场', '遭遇对手时获得一次额外护盾。'],
    ['回声', '标记附近的对手，让队友更快锁定目标。'],
    ['复苏', '为附近受伤最重的一名队员恢复生命。'],
    ['云幕', '在行进路线前方生成暂时遮挡视线的云团。']
  ];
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
    constructor(profile, skill, seed, fixed = false) {
      this.seed = seed >>> 0;
      this.rng = random(seed);
      this.pair = League.lineup(profile, skill, this.rng, fixed);
      this.units = this.pair.values.map((value, id) => ({
        id, name: names[id], team: id < 5 ? 0 : 1, role: id % 5, value,
        ability: clamp((value - 600) / 1600, 0, 1),
        kills: 0, deaths: 0, assists: 0, damage: 0, credits: 0, hp: 0, grade: 0
      }));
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
          const cost = option.lengths[u.slot] / u.speed * (detour ? .65 : 1) + waiting
            + (previous.includes(option) ? 6 : 0) + (u.lastApproach === option ? 3 : 0)
            + this.rng() * (carrying ? 3 : 7);
          if (cost < min) {
            min = cost;
            best = option;
          }
        }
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
      this.carrier = this.attack * 5 + Math.floor(this.rng() * 5);
      this.dropped = this.link = null;
      this.runner = null;
      this.withdrawing = false;
      // 首次中继脉冲会广播目标区。防守队开局分守，接收信号后才开始支援。
      this.alarmAt = 8.1 + this.rng() * 2.4;
      this.fields = [];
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
        const lane = (u.role + off) % 5;
        const slot = flip ? 4 - lane : lane;
        Object.assign(u, {
          lane, slot, approach:null, ...Port.spawn(attacking,slot),
          angle: attacking ? -Math.PI / 2 : Math.PI / 2, speed: 94 + this.rng() * 16 + 8 * u.ability,
          target: null, hp: 100, cooldown: 0, lock: 0, ready: true, evade: 0, marked: 0,
          rotation: false, task: attacking ? '分路推进' : '开局分守',
          hurt: -10, hits: new Set(), wait: 0.1 + this.rng() * 0.6
        });
        if (!attacking) this.plan(u, [this.scatter(fromPlan(...defense[slot]), 39)]);
      }
      this.assignRoutes();
      this.emit('round', { round: this.round });
    }

    see(u) {
      let enemy = null, best = Infinity;
      for (let i = 5 - u.team * 5; i < 10 - u.team * 5; i++) {
        const other = this.units[i];
        if (other.hp <= 0) continue;
        const d = dist(u, other);
        if (d > 340 + 86 * u.ability || !clear(u, other)) continue;
        if (d > 45 && this.fields.some(f => obscured(u, other, f))) continue;
        // 已锁定的目标有少量优先级，避免相邻两名对手导致反复重置反应计时。
        // 只对视野内的操作员提高优先级，墙后和云幕后的目标仍不可锁定。
        const priority = this.action?.id === other.id ? 180 : 0;
        const cost = d + other.hp * 0.23 - (other === u.target ? 90 : 0) - (other.marked > 0 ? 32 : 0) - priority;
        if (cost < best) {
          best = cost;
          enemy = other;
        }
      }
      if (enemy !== u.target) {
        u.target = enemy;
        u.lock = (0.82 - 0.56 * u.ability + this.rng() * 0.23) * (enemy?.marked > 0 ? 0.6 : 1);
      }
    }

    useSkill(u) {
      if (!u.ready) return;
      let pos = u;
      if (u.role === 3) {
        const hurt = this.units.filter(v => v.team === u.team && v.hp > 0 && v.hp < 68 && dist(u, v) < 225);
        if (!hurt.length) return;
        pos = hurt.sort((a, b) => a.hp - b.hp)[0];
        pos.hp = Math.min(100, pos.hp + 40);
      } else if (u.role === 2) {
        const found = this.units.filter(v => v.team !== u.team && v.hp > 0 && dist(u, v) < 275);
        if (!found.length) return;
        found.forEach(v => { v.marked = 4; });
      } else if (!u.target) return;
      else if (u.role === 0) {
        u.evade = 1.06;
        u.lock *= 0.45;
      } else if (u.role === 1) u.shield += 30;
      else {
        const t = u.target;
        if (dist(u, t) < 130) return;
        pos = { x: u.x * 0.43 + t.x * 0.57, y: u.y * 0.43 + t.y * 0.57, radius: 73, until: this.time + 4, team: u.team };
        this.fields.push(pos);
      }
      u.ready = false;
      // 同一位置可能有多名队员，复苏特效需要直接跟随受益者。
      this.emit('ability', { unit: u.id, ...copy(pos), ...(u.role === 3 ? { to: pos.id } : {}) });
    }

    move(u, budget) {
      u.moving = false;
      while (budget > 0 && u.goals.length) {
        if (!u.route.length) u.route = path(u, u.goals[0]);
        const p = u.route[0], d = dist(u, p);
        if (!u.target && d > 0) u.angle = Math.atan2(p.y - u.y, p.x - u.x);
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
        if (!u.route.length) u.goals.shift();
      }
    }

    duel(u) {
      const t = u.target, d = dist(u, t);
      u.angle = Math.atan2(t.y - u.y, t.x - u.x);
      if (u.lock > 0 || u.cooldown > 0) return;
      u.cooldown = [0.39, 0.32, 0.28][u.grade] + this.rng() * 0.06;
      const chance = clamp(0.41 + 0.39 * u.ability - d / 1160 - (t.evade > 0 ? 0.46 : 0) + (t.marked > 0 ? 0.06 : 0), 0.14, 0.89);
      const hit = this.rng() < chance;
      this.emit('beam', { unit: u.id, to: t.id, hit, x: u.x, y: u.y, tx: t.x, ty: t.y });
      if (!hit) return;
      const critical = this.rng() < 0.055 + u.ability * 0.1;
      const power = [26, 29, 34][u.grade] * (critical ? 2 : 1);
      const absorbed = Math.min(power, t.shield);
      u.damage += Math.min(power, t.hp + t.shield);
      t.shield -= absorbed;
      t.hp = Math.max(0, t.hp - power + absorbed);
      t.hurt = this.time;
      t.hits.add(u.id);
      if (t.hp > 0) return;
      t.deaths++;
      u.kills++;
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
      if (reserve && !this.action && this.age < 18 && this.alive[u.team] >= 4) {
        u.task = '留守侧翼';
        return;
      }
      u.rotation = true;
      u.task = post >= 3 ? '支援目标区' : '近点架枪';
      this.plan(u, [this.scatter(fromPlan(...guard[side][post]), 24)]);
    }

    advance(u) {
      const defending = u.team !== this.attack;
      const doing = this.action?.id === u.id;
      u.lock -= DT;
      u.cooldown -= DT;
      u.marked -= DT;
      u.evade -= DT;
      u.wait -= DT;
      u.moving = false;
      if (u.wait > 0) return;
      if (u.target?.hp <= 0 || (this.tick + u.id) % 3 === 0) {
        this.see(u);
        this.useSkill(u);
      }
      if (doing) return;
      if (defending && this.age >= this.alarmAt && !u.rotation) this.rotate(u);
      if (u.target && (!clear(u, u.target) || (dist(u, u.target) > 45 && this.fields.some(f => obscured(u, u.target, f))))) u.target = null;
      if (u.target) this.duel(u);
      if (!u.goals.length && !u.target && this.phase === 'live' && (!defending || (this.age > 14 && u.rotation))) {
        u.task = defending ? '巡守目标区' : '接应携带者';
        this.plan(u, [this.scatter(this.site, 110)]);
      }
      const rushing = u.id === this.carrier && (dist(u, this.site) < 110 || this.clock < 8);
      const retake = this.link && defending && this.clock >= DISCONNECT &&
        ((u === this.runner && this.clock < 7) || (this.clock < 5 && !this.action));
      if (!u.target || rushing || retake || (u.evade > 0.6 && dist(u, u.target) > 215)) {
        this.move(u, u.speed * DT * (u.evade > 0 ? 1.48 : 1));
      }
    }

    assignRunner() {
      const guards = this.units.filter(u => u.hp && u.team !== this.attack);
      this.runner = firstToReach(guards, this.link);
      if (this.runner) {
        this.runner.task = '前往断开';
        this.plan(this.runner, [this.link]);
      }
    }

    objective() {
      if (this.dropped) {
        const attackers = this.units.filter(u => u.hp > 0 && u.team === this.attack);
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
          if (carrier && this.clock >= CONNECT && dist(carrier, this.site) <= 43 && clear(carrier,this.site) && (!carrier.target || this.clock < 5 || dist(carrier, this.site) < 10)) {
            this.action = { id: carrier.id, spent: 0, duration: CONNECT };
          }
        } else if (this.clock >= DISCONNECT) {
          if (!this.runner?.hp) this.assignRunner();
          const ready = v => v.team !== this.attack && v.hp > 0 && dist(v, this.link) <= 32 &&
            clear(v, this.link) && (!v.target || this.clock < 5);
          const u = this.runner && ready(this.runner) ? this.runner : this.units.find(ready);
          if (u) {
            if (this.runner && this.runner !== u) this.runner.task = '掩护断开';
            this.runner = u;
            this.action = { id: u.id, spent: 0, duration: DISCONNECT };
          }
        } else if (!this.withdrawing) {
          // 已开始的读条仍可完成。只有无人操作且剩余时间不足时，才撤离保枪。
          this.withdrawing = true;
          for (const u of this.units) {
            if (!u.hp || u.team === this.attack) continue;
            u.task = '撤离保枪';
            this.plan(u, [Port.spawn(false,u.slot)]);
          }
        }
      }
      if (!this.action) return;
      const op = this.action;
      op.spent += DT;
      if (op.spent + 1e-9 < op.duration) return;
      this.action = null;
      if (this.link) return this.finish(1 - this.attack, '中继已断开');
      this.phase = 'linked';
      this.clock = 13;
      this.link = copy(this.units[op.id]);
      this.carrier = null;
      this.emit('link', { unit: op.id, site: this.site.name });
      for (const u of this.units) {
        u.rotation = true;
        if (u.hp <= 0) continue;
        if (u.team === this.attack) {
          u.task = '掩护传输';
          this.plan(u, [this.scatter(this.link, 235)]);
        } else {
          u.task = '掩护断开';
          this.plan(u, [this.scatter(this.link, 70)]);
        }
      }
      this.assignRunner();
    }

    finish(team, reason) {
      this.score[team]++;
      this.losses[team] = 0;
      this.losses[1 - team]++;
      for (const u of this.units) {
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
      if (this.fields.length) this.fields = this.fields.filter(f => f.until > this.time);
      // 每帧随机选择先处理哪一方，避免同时交锋时数组前五名总有优先权。
      const base = this.rng() < 0.5 ? 0 : 5;
      for (let i = 0; i < 10; i++) {
        const u = this.units[(base + i) % 10];
        if (u.hp > 0) this.advance(u);
      }
      if (!this.alive[1 - this.attack]) return this.finish(this.attack, '全员压制');
      if (!this.link && !this.alive[this.attack]) return this.finish(1 - this.attack, '全员压制');
      if (this.clock <= 0) return this.finish(this.link ? this.attack : 1 - this.attack, this.link ? '中继传输完成' : '守住目标');
      this.objective();
    }
  }

  globalThis.Arena = { DT, Match, teams, names, skills, gear, random };
})();
