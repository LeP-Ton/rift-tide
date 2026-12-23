'use strict';

(() => {
  const $ = selector => document.querySelector(selector);
  const byId = id => document.getElementById(id);
  const icon = key => '<svg aria-hidden="true"><use href="#'+key+'"/></svg>';
  const button = action => $('[data-action="'+action+'"]');
  const teamClass = side => side ? 'red' : 'aqua';
  const pad = n => String(n).padStart(2, '0');
  const signed = n => (n > 0 ? '+' : '') + n;
  const pct = n => Math.round(n*100) + '%';
  const format = n => n.toLocaleString('zh-CN');
  const difficulty = u => League.levels[League.levelOf(u.value)];
  const portrait = id => '<span class="portrait" style="--pos:'+ (id%5*25)+'% '+(id<5?0:100)+'%"></span>';
  // 发布站点禁止通过查询参数开启开发观战。手动档案与自动测试各自结算。
  const dev=(location.protocol==='file:' || ['localhost','127.0.0.1','[::1]'].includes(location.hostname))
    && new URLSearchParams(location.search).get('dev')==='1';
  const storeKey=dev?'rift-tide:league-v1':'rift-tide:manual-v1';
  const defaults = () => ({ profiles: League.levels.map(League.fresh), skill: 2, squad:Arena.defaultSquad.slice(), labels: true, routes: !dev, continuous: dev });
  let state = defaults();
  let persistent = true;
  function readStore() {
    const saved = JSON.parse(localStorage.getItem(storeKey));
    if (!saved) return defaults();
    if (saved && Number.isInteger(saved.skill) && saved.skill >= 0 && saved.skill < 5 &&
        saved.profiles?.length === 5 && saved.profiles.every(p => Number.isFinite(p.rating) &&
          Number.isInteger(p.games) && Number.isInteger(p.wins) && Array.isArray(p.recent) &&
          p.recent.every(r => ['left','right','center','rating','change','form','kills','deaths','assists'].every(k => Number.isFinite(r[k]))))) {
      if (!Arena.validSquad(saved.squad)) saved.squad=Arena.defaultSquad.slice();
      return saved;
    }
    throw Error('本地档案格式不兼容');
  }
  try { state = readStore(); } catch { persistent = false; }
  // 只合并战绩，不能让另一页切档改变正在进行的比赛或重演所用的起始档案。
  function syncProfiles(profiles) {
    profiles.forEach((p,i) => {
      if (p.games >= state.profiles[i].games) state.profiles[i] = p;
    });
  }
  window.addEventListener('storage', e => {
    if (e.key !== storeKey || !persistent) return;
    try { syncProfiles(readStore().profiles); } catch { persistent = false; }
  });
  function save(changes, game = null) {
    const skill = state.skill;
    if (!persistent) return;
    // 在跨页锁内读取最新版本。旧标签只写实际改动，结算以最新累计场数重新计算。
    function commit() {
      const latest = readStore();
      Object.assign(latest, changes);
      if (game) {
        const p = latest.profiles[skill];
        latest.profiles[skill] = League.settle(p, game);
        if (game === m) result = lastResult(latest.profiles[skill]);
      }
      localStorage.setItem(storeKey, JSON.stringify(latest));
      syncProfiles(latest.profiles);
    }
    function failed() {
      persistent = false;
      notify('存档不可用，本页进度仅在当前窗口保留');
    }
    try {
      if (navigator.locks) navigator.locks.request(storeKey, commit).catch(failed);
      else commit();
    } catch { failed(); }
  }
  const profile = () => state.profiles[state.skill];
  const lastResult = p => ({record:p.recent.at(-1), index:p.games-1});
  function explainPoints(record, index) {
    const {base,performance,multiplier,raw,delta} = League.points(record.won, record.form, index);
    const items = ['胜负 '+signed(base), '个人表现 '+signed(+performance.toFixed(2))];
    if (multiplier !== 1) items.push('定级 ×'+multiplier);
    const original = record.scoring !== 2;
    if (original) items.push('旧规则');
    else if (raw !== delta) items.push('胜负保底 '+signed(delta));
    const expected = original ? raw : delta;
    if (record.change !== expected) items.push('分数边界 '+signed(record.change-expected));
    return items.join(' · ');
  }
  const field = new Field(byId('field'));
  const panel = byId('panel');
  let mode = '', speed = 1, paused = false, audio = null, acoustics, sound = false, noticeTimer;
  let m, startingProfile, result, lastEvent, autoAt = 0, bank = 0, lastFrame = 0;
  let uiKey = '', feedKey = '', lastUI = 0;
  let ready=false;
  function startPlaying() {
    if (!ready) return;
    ready=false;
    m.clock=0;
    m.step(); // 先结束首次整备，保留触发开局的单次射击或技能。
    lastFrame=performance.now();
    uiKey='';
  }
  const controls=new Controls(field,()=>m,startPlaying,()=>paused || panel.open || m.phase==='round' || m.phase==='done');
  function viewMode() {
    document.body.classList.toggle('manual',m.human);
    document.body.classList.toggle('developer',dev);
    field.canvas.setAttribute('aria-label',m.human?'晴湾港 · WASD 移动，鼠标瞄准，左键射击':'晴湾港 · 开发观战，T 接管汐影');
    button('screen').title=m.human?'全屏':'全屏 (F)';
    controls.clear();
    controls.angle=m.units[0].angle;
    field.reset();
    field.panels=null;
    controls.follow(m);
    uiKey='';
  }
  const pilotNodes = [];
  const phaseText = { buy: '整备阶段', live: '交战阶段', linked: '中继已接入', round: '回合结束', done: '比赛结束' };

  function notify(text) {
    const el = byId('notice');
    el.hidden = false;
    el.textContent = text;
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => { el.hidden = true; }, 1800);
  }
  function tone(freq, length = .13, gain = .035, type = 'sine', unit = null) {
    if (!audio || !sound || document.hidden) return;
    const osc = audio.createOscillator(), vol = audio.createGain(), now = audio.currentTime;
    osc.type = type;
    osc.frequency.setValueAtTime(freq,now);
    osc.frequency.exponentialRampToValueAtTime(freq*.64,now+length);
    vol.gain.setValueAtTime(gain,now);
    vol.gain.exponentialRampToValueAtTime(.0001,now+length);
    osc.connect(vol);
    vol.connect(unit ? acoustics.output(unit,field,Port.roomAt(unit)) : audio.destination);
    osc.start(now);
    osc.stop(now+length);
  }
  function playSounds() {
    if (!sound) return;
    acoustics.footsteps(m,field,speed);
    if (m.serial === lastEvent) return;
    const e = m.events.at(-1);
    if (e.type === 'beam' || e.type==='shot') tone(e.hit ? 290 : 170,.075,.012,'triangle',m.units[e.unit]);
    else if (e.type === 'out') tone(570,.14,.045,'sine',m.units[e.to]);
    else if (e.type === 'link' || e.type === 'signal') tone(930,.4);
    else if (e.type === 'win' || e.type === 'start') tone(440,.55,.07);
    lastEvent = m.serial;
  }
  function initTeams() {
    for (let team = 0; team < 2; team++) {
      const root = byId(team ? 'right' : 'left');
      root.innerHTML = '<div class="caption"></div>';
      for (const u of m.units.filter(v => v.team === team)) {
        const row = document.createElement('button');
        row.className = 'pilot';
        row.dataset.id = u.id;
        row.innerHTML = portrait(u.id)+'<div class="info"><div class="identity"><b>'+u.name+'</b>'+
          (u.id ? '<em>'+difficulty(u)+'</em>' : '<em class="me">玩家</em>')+
          '</div><div class="vital"></div><div class="health"><i></i></div></div>';
        row.title = u.name+' · '+difficulty(u)+' · '+Roles.roster[u.role].title+' · '+Roles.roster[u.role].skills.map(s=>s[0]).join('、')+(m.human?'':' 点击跟随');
        row.tabIndex=m.human?-1:0;
        root.append(row);
        pilotNodes[u.id] = row;
      }
    }
  }
  function newMatch() {
    startingProfile = profile();
    const seed = crypto.getRandomValues(new Uint32Array(1))[0];
    m = new Arena.Match(startingProfile, state.skill, seed, false, state.squad, !dev);
    ready=m.human;
    viewMode();
    field.labels = state.labels;
    field.routes = state.routes;
    setRoofs(!!state.openRooms);
    autoAt = 0;
    bank = 0;
    lastEvent = 0;
    paused = false;
    uiKey = feedKey = 'init';
    initTeams();
    update();
  }
  function endMatch() {
    state.profiles[state.skill] = League.settle(profile(), m);
    result = lastResult(profile());
    save({}, m);
    if (!m.human) field.reset();
    autoAt = performance.now()+7500;
    paused = !state.continuous;
  }
  function step() {
    if (m.phase === 'done') return;
    const round=m.round,alive=m.units[0].hp;
    if (m.human) m.input=controls.sample();
    m.step();
    if (m.human) {
      if (round!==m.round || alive && !m.units[0].hp) controls.clear();
      if (round!==m.round) controls.angle=m.units[0].angle;
      controls.follow(m);
    }
    if (m.phase === 'done') endMatch();
  }
  function goNext() {
    if (m.phase === 'done') newMatch();
    else {
      const round = m.round;
      while (round === m.round && m.phase !== 'done') step();
      bank = 0;
      update();
    }
  }
  function restart() {
    if (m.takenOver) return notify('本场已有手动输入，无法按种子重演');
    if (m.phase === 'done') return notify('已结算的比赛不会重复计分');
    const round = m.round;
    // 从本场开局档案和种子重演，保留经济与半场状态，重看期间不结算旧比赛。
    m = new Arena.Match(startingProfile, state.skill, m.seed, false, m.squad);
    while (m.round < round && m.phase !== 'done') m.step();
    lastEvent = m.serial;
    bank = 0;
    paused = false;
    update();
    notify('重看第 '+round+' 回合');
  }
  function focus(id) {
    if (m.human) {
      if (!m.units[0].hp && m.units[id].team===0 && m.units[id].hp) field.follow=id;
      return;
    }
    if (field.follow === id) field.reset();
    else {
      field.follow = id;
      field.zoom = 2.65;
    }
    update();
  }
  function update() {
    controls.update(m,ready,paused);
    const n = ready ? 75 : Math.max(0,Math.ceil(m.clock));
    const phase = m.action ? (m.link ? '正在断开' : '正在接入') : phaseText[m.phase];
    const key = [m.round,m.phase,n,phase,...m.score,...m.alive,paused,state.skill,profile().games].join('/');
    const done = m.phase === 'done';
    if (uiKey !== key) {
      uiKey = key;
      const timer = byId('time');
      timer.textContent = pad(Math.floor(n/60))+':'+pad(n%60);
      timer.classList.toggle('urgent',m.phase === 'linked' || (n < 11 && m.phase === 'live'));
      byId('round').textContent = '第 '+pad(m.round)+' 回合';
      byId('phase').textContent = ready?'按移动键或点击战场开始':paused && !done ? '已暂停' : (m.link || m.action ? m.site.name+' · ' : '')+phase;
      byId('phase').classList.toggle('hot',!!m.link || !!m.action || m.phase === 'buy');
      for (let i = 0; i < 2; i++) {
        byId('score'+i).textContent = m.score[i];
        byId('pips'+i).innerHTML = '<i class="won"></i>'.repeat(m.score[i])+'<i></i>'.repeat(7-m.score[i]);
        $(i ? '#right .caption' : '#left .caption').innerHTML =
          (i === m.attack ? icon('attack')+'进攻方' : icon('defend')+'防守方')+'<span>'+m.alive[i]+' <small>/ 5</small></span>';
      }
      const p = profile();
      byId('tier').innerHTML = League.tierOf(p.rating)+'<small>'+format(p.rating)+' 分</small>';
      byId('rankText').textContent = '天梯 #'+format(League.rankOf(p.rating))+' · '+(p.games ? '胜率 '+pct(p.wins/p.games) : '定级中');
      button('play').innerHTML = icon(paused || ready ? 'play' : 'pause');
      button('play').setAttribute('aria-label',ready?'开始':paused ? '继续' : '暂停');
      button('play').title=ready?'开始 (空格)':done && m.human?'下一场 (Enter)':'暂停或继续 (空格)';
      button('restart').disabled = done || !!m.takenOver;
      button('next').title = done ? '开始下一场 (N)' : '跳至下一回合 (N)';
      button('next').setAttribute('aria-label',done ? '开始下一场' : '跳至下一回合');
    }
    for (const u of m.units) {
      const node = pilotNodes[u.id];
      node.classList.toggle('watch',field.follow === u.id);
      const charged = u.energy>=Roles.limit && !(u.used&4);
      const hidden=m.human && u.team===1 && !!u.hp && !Player.known(m,u,false,m.units[field.follow]);
      const v = [u.hp,u.shield,u.used,charged,hidden].join('/');
      if (node.dataset.vital === v) continue;
      node.dataset.vital = v;
      node.classList.toggle('out',!u.hp);
      node.querySelector('.vital').innerHTML = hidden?'未发现':!u.hp ? icon('dead')+'出局' :
        '<span>'+u.hp+'</span><small>'+icon('defend')+u.shield+'</small>'+
        '<svg class="'+(charged?'charged':(u.used&3)===3?'spent':'')+'"><use href="#skill'+u.role+'"/></svg>';
      node.querySelector('.health i').style.width = (hidden?0:u.hp)+'%';
    }
    const feed = m.events.filter(e => e.type === 'out' && m.time - e.time < 4.5 && e.time >= m.time - m.age && m.phase !== 'buy').slice(-Math.min(3,Math.max(1,Math.floor((innerHeight*.16-20)/33))));
    const sig = feed.map(e=>e.id).join('-');
    if (sig !== feedKey) {
      feedKey = sig;
      byId('feed').innerHTML = feed.map(e => '<div class="entry '+teamClass(m.units[e.unit].team)+'">'+Arena.names[e.unit]+icon('cross')+
        '<span class="'+teamClass(m.units[e.to].team)+'">'+Arena.names[e.to]+'</span></div>').join('');
    }
    const banner = byId('banner');
    banner.hidden = m.phase !== 'round' && !done;
    if (!banner.hidden) {
      const r = m.rounds.at(-1);
      banner.className = teamClass(r.team);
      const after = done ? '天梯 '+signed(result.record.change)+' 分 · '+
        (paused ? (m.human?'按 Enter 或点击继续':'点下一场继续') : Math.max(0,Math.ceil((autoAt-performance.now())/1000))+' 秒后再匹配') : r.reason;
      banner.innerHTML = '<b>'+Arena.teams[r.team]+(done ? '赢得比赛' : '回合胜利')+'</b><span>'+after+'</span>'+
        (done ? '<small>'+explainPoints(result.record,result.index)+'</small>' : '');
    }
    const card = byId('spotlight'), u = m.units[field.follow];
    if (m.human) { card.hidden=true; byId('view').hidden=true; return; }
    card.hidden = !u;
    if (u) {
      card.className = teamClass(u.team);
      const assignment = m.action?.id===u.id ? (m.link ? '正在断开' : '正在接入') :
        m.carrier===u.id ? '携带中继器' : u.task;
      const role=Roles.roster[u.role];
      const recent=u.lastSkill && m.time-u.lastSkill.time<1.6 ? u.lastSkill.label : '';
      const slots=role.skills.map(([name],i)=>{
        const spent=!!(u.used & (1<<i));
        const label=i===2 ? ' '+u.energy+'/'+Roles.limit : '';
        return '<span class="'+(recent===name?'casting':spent?'spent':'')+'">'+name+label+'</span>';
      }).join('');
      card.innerHTML = '<b>'+u.name+' · '+role.title+'</b><span>'+difficulty(u)+' · '+u.value+'</span>'+
        '<div class="loadout">'+icon('skill'+u.role)+slots+'</div><span>'+Arena.gear[u.grade]+' · '+Port.place(u)+' · ¥'+u.credits+'</span>'+
        '<span>'+(!u.hp?'已出局':(field.routes && u.approach ? '开局 · '+u.approach+'　' : '')+(u.escort?'接应'+u.escort.name:assignment)+(u.order?.until>m.time && u.id!==m.action?.id?' · '+u.order.kind:''))+'</span>';
    }
    byId('view').hidden = field.zoom === 1;
  }

  function overview() {
    return '<div class="tabs"><button data-action="stats" class="'+(mode==='stats'?'active':'')+'">本场战绩</button>'+
      '<button data-action="ladder" class="'+(mode==='ladder'?'active':'')+'">天梯与匹配</button>'+
      '<button data-action="roles" class="'+(mode==='roles'?'active':'')+'">职业图鉴</button></div>';
  }
  function stats() {
    const rows = m.parties.flat().map(u=>'<tr class="'+teamClass(u.team)+(u.hp?'':' faded')+'"><td>'+portrait(u.id)+
      '<b>'+u.name+(u.id===0?' · 我':'')+'</b></td><td>'+difficulty(u)+' '+u.value+'</td><td>'+
      u.kills+' / '+u.deaths+' / '+u.assists+'</td><td>'+u.damage+'</td><td>'+Roles.roster[u.role].title+'</td>'+
      (m.human && u.team===1?'<td>—</td><td>—</td></tr>':'<td>'+Arena.gear[u.grade]+'</td><td>'+u.credits+'</td></tr>'));
    const result = m.rounds.map((r,i)=>'<span class="'+teamClass(r.team)+'" title="第 '+(i+1)+' 回合 · '+Arena.teams[r.team]+
      ' · '+r.reason+' · '+r.seconds+' 秒">'+(i+1)+'</span>').join('');
    return overview()+'<div class="blockname">晴湾港 · 先得 7 分，6 回合后交换攻守，6 比 6 时随机分配攻守</div>'+
      '<div class="scroll"><table><thead><tr><th>队员</th><th>难度 / 实力</th><th>淘汰 / 阵亡 / 助攻</th><th>伤害</th><th>职业</th><th>装备</th><th>点数</th></tr></thead>'+
      '<tbody>'+rows.slice(0,5).join('')+'</tbody><tbody>'+rows.slice(5).join('')+'</tbody></table></div>'+
      '<div class="timeline">回合胜方 '+(result||'暂无已结束回合')+'</div><p>'+(m.human?'阵亡后点击战场切换队友视角。':'点击战场或名单中的队员即可跟随。')+'金色菱形标记中继器，技能图标变暗表示技能已耗尽，金色表示终结技就绪。</p>';
  }
  function ladder() {
    const p = profile(), e = League.evaluate(p), n = p.recent.length;
    const history = p.recent.slice().reverse().map((r,i)=>'<tr><td class="'+teamClass(r.won?0:1)+'"><b>'+(r.won?'胜利':'失利')+'</b></td><td>'+
      r.left+' : '+r.right+'</td><td>'+r.kills+' / '+r.deaths+' / '+r.assists+'</td><td>'+r.center+'</td><td>'+signed(r.change)+'</td><td>'+r.rating+
      '</td></tr><tr class="breakdown"><td colspan="6">'+explainPoints(r,p.games-i-1)+'</td></tr>').join('');
    return overview()+'<div class="metrics">'+[
      ['玩家档案',League.levels[state.skill]],['天梯分',p.rating],['模拟排名','#'+format(e.rank)],['近 '+n+' 场胜率',n ? pct(e.won/n) : '—'],['本场对手均值',m.pair.center]
    ].map(([a,b])=>'<div>'+a+'<b>'+b+'</b></div>').join('')+'</div>'+
      '<h3>匹配评估 <strong>'+e.target+'</strong></h3><p>天梯基础 '+e.base+'　排名修正 '+signed(e.rankBonus)+'　胜率修正 '+signed(e.winBonus)+'　个人表现 '+signed(e.formBonus)+'</p>'+
      '<p>本地模拟天梯共 10,000 席，名次由天梯分换算。胜率加入 4 胜 4 负的初始权重。近 6 场净淘汰与伤害影响个人表现。评估值限定在 800 至 2,000，下场据此匹配五名不同实力的对手。</p>'+
      '<h3>最近比赛 <small>共 '+p.games+' 场 · '+p.wins+' 胜 '+(p.games-p.wins)+' 负</small></h3>'+
      (history ? '<p>胜负分与个人表现相加，前 6 场再乘 1.55，最后四舍五入。新比赛胜利至少加 1 分，失利至少扣 1 分，达到 650 或 2,150 分时按边界结算。旧战绩保留原分数。</p>'+
        '<div class="scroll history"><table><thead><tr><th>结果</th><th>比分</th><th>淘汰 / 阵亡 / 助攻</th><th>对手均值</th><th>变化</th><th>天梯分</th></tr></thead><tbody>'+history+'</tbody></table></div>' :
        '<p class="empty">完成第一场比赛后，将在这里显示天梯变化。</p>')+(!persistent?'<p>浏览器存储不可用，本次进度仅保留在当前页面。</p>':'');
  }
  function roleDetails(id) {
    const role=Roles.roster[id], u=m.units[id];
    const instructions=u.manual && [
      '按 E 朝移动方向突进，站定时朝准星突进。遇墙会缩短距离。',
      '按 Q 朝移动方向的反方向撤步，站定时向准星背后撤步。',
      '能量满后按 X 突进，短时提升射速并指引队友补枪。'
    ];
    return '<h3>'+icon('skill'+id)+role.name+' · '+role.title+'<small>'+Arena.teams[u.team]+(m.human && u.team===1?'':'　能量 '+u.energy+'/'+Roles.limit)+'</small></h3>'+
      '<p class="bio">'+role.intro+'</p><p class="counter"><b>应对</b> '+role.counter+'</p>'+
      [role.passive,...role.skills].map(([name,info],i)=>'<div class="ability"><small>'+['被动','主动一','主动二','终结技'][i]+'</small><b>'+name+'</b><p>'+(instructions[i-1] || info)+'</p></div>').join('')+
      '<p>两个主动技每回合各可施放一次。击杀、接入、断开和回合结束各获得 1 点能量，跨回合保留。终结技满能量后可用，每回合最多一次。</p>';
  }
  function guide() {
    const current=field.follow>=0 && field.follow!=null ? field.follow : 0;
    return overview()+'<div class="catalog">'+m.parties.flat().map(u=>
      '<button data-guide="'+u.id+'" class="'+teamClass(u.team)+'" aria-pressed="'+(u.id===current)+'">'+portrait(u.id)+'<b>'+u.name+'</b></button>'
    ).join('')+'</div><div id="detail">'+roleDetails(current)+'</div>';
  }
  function selectedSquad() {
    return [0,...Array.from(document.querySelectorAll('[data-pick][aria-pressed=true]'),b=>Number(b.dataset.pick))];
  }
  function refreshSelection() {
    const ids=selectedSquad();
    byId('count').textContent=(ids.length-1)+' / 4';
    for (const b of document.querySelectorAll('[data-pick]')) {
      b.disabled=ids.length===5 && !ids.includes(+b.dataset.pick);
    }
    const different=+$('#body [data-level].chosen').dataset.level!==state.skill || ids.join()!==state.squad.join();
    button('apply').disabled=!Arena.validSquad(ids);
    button('apply').textContent=ids.length!==5?'请选择四名队友':different?'保存并重新匹配':'保存设置';
  }
  function settings() {
    return '<h3>'+(dev?'模拟玩家实力':'手动对战 · 汐影的实力档案')+'</h3><div class="options">'+League.levels.map((t,i)=>'<button data-level="'+i+'" class="'+
      (state.skill===i?'chosen':'')+'">'+t+'<span>'+League.strengths[i]+'</span></button>').join('')+
      '</div><p>'+(dev?'开发观战 · T 接管汐影或交还电脑。档位控制汐影的模拟实力。':'你操作汐影，其余九人由电脑控制。各档独立存档，影响汐影基础移速，切档将重新匹配。')+'</p>'+
      '<h3>汐影的队友 <small id="count"></small><button data-action="defaults">恢复默认</button></h3>'+
      '<div class="picks">'+Roles.roster.slice(1).map(r=>'<button data-pick="'+r.id+'" aria-pressed="'+state.squad.includes(r.id)+'">'+
        portrait(r.id)+'<span>'+r.name+'<small>'+r.title+'</small></span></button>').join('')+
      '</div><p>先取消一名队友，再选择替补。其余五人自动组成对手。换阵将结束未结算的比赛并重新匹配，保留天梯档案。</p>'+
      [['labels','显示战场姓名与生命条'],['routes',m.human?'显示中继导航线':'显示队员前进路线'],['continuous','赛后自动匹配下一场']].map(([id,label])=>
        '<label>'+label+'<input id="'+id+'" type="checkbox" '+(state[id]?'checked':'')+'></label>').join('')+
      '<h3>比赛规则</h3><p>进攻方在 A 或 B 区接入中继器，传输 13 秒即获胜。防守方可断开中继或在接入前守住 75 秒。双方自动购买装备，先赢 7 回合的一方获胜。</p>'+
      (m.human?'<h3>玩家操作</h3><p>WASD 移动　Shift 静步　鼠标瞄准　左键射击　按住右键精瞄<br>1 主枪　2 短铳　3 潮刃　R 换弹　Q 回身　E 破浪　X 潮汐突袭<br>移动时用 WASD 决定突进方向，静止时朝准星突进。回身向相反方向撤步。<br>靠近中继器自动拾取，F 拾取　G 丢弃　按住 4 接入或断开<br>空格 暂停　Tab 战绩　Esc 设置　M 音效　H 屋顶<br>明亮区域是本人视野，正常视野没有距离上限，右键精瞄收窄视角，滚轮可拉远镜头。小地图实心红点为队伍视野，空心圈是最后目击，金色与橙色圆弧分别提示脚步和枪声。<br>触屏左侧滑动移动，右侧拖动瞄准并开火。</p>':
      '<p>空格 暂停或继续　 R 重看　 N 下一回合　 M 音效　 F 全屏　 Tab 战绩<br>H 切换常显室内与自动屋顶。滚轮缩放，拖动平移，点击队员跟随，双击空地恢复全景。</p>')+
      '<div class="apply"><button data-action="apply">保存设置</button></div>';
  }
  function open(modeName) {
    controls.clear();
    mode = modeName;
    byId('title').textContent = mode === 'settings' ? '对局设置' : '对局数据';
    byId('body').innerHTML = mode === 'settings' ? settings() : mode === 'stats' ? stats() : mode === 'roles' ? guide() : ladder();
    if (mode==='settings') refreshSelection();
    panel.scrollTop=0;
    panel.className = mode;
    if (!panel.open) panel.showModal();
  }
  function close() {
    panel.close();
    if (m.phase === 'done') autoAt = performance.now()+7500;
    mode = '';
    lastFrame = performance.now();
  }
  function apply() {
    const level = Number($('#body .chosen').dataset.level);
    const changes = {};
    for (const k of ['labels','routes','continuous']) {
      if (state[k] !== byId(k).checked) changes[k] = state[k] = byId(k).checked;
    }
    field.labels = state.labels;
    field.routes = state.routes;
    const squad=selectedSquad();
    const changed=squad.join()!==state.squad.join();
    if (changed) changes.squad=state.squad=squad;
    const different = state.skill !== level;
    state.skill = level;
    if (different) changes.skill = level;
    save(changes);
    close();
    if (different || changed) newMatch();
    else if (m.phase === 'done') paused = !state.continuous;
    notify('已保存 · '+League.levels[level]+'档案');
    update();
  }
  function setRoofs(open) {
    field.openRooms = open;
    const toggle = button('rooms');
    toggle.setAttribute('aria-pressed', String(open));
    toggle.title = (open ? '恢复自动屋顶' : '常显室内')+' (H)';
    toggle.classList.toggle('on',open);
  }
  async function act(key) {
    if (m.human && ['reset','restart','next'].includes(key)) return;
    if (key==='play' && ready) { startPlaying(); update(); return; }
    if (key==='play') controls.clear();
    if (key === 'settings' || key === 'stats' || key === 'ladder' || key === 'roles') open(key);
    else if (key==='defaults') {
      for (const b of document.querySelectorAll('[data-pick]')) b.setAttribute('aria-pressed',Arena.defaultSquad.includes(+b.dataset.pick));
      refreshSelection();
    }
    else if (key === 'close') close();
    else if (key === 'apply') apply();
    else if (key === 'reset') field.reset();
    else if (key === 'restart') restart();
    else if (key === 'rooms') {
      state.openRooms = !field.openRooms;
      setRoofs(state.openRooms);
      save({openRooms:state.openRooms});
      notify(state.openRooms ? Port.rooms.length+' 处室内已展开' : '屋顶随队员进出自动隐藏');
    } else if (key === 'play') {
      if (m.phase === 'done' && (paused || m.human)) newMatch();
      else paused = !paused;
    } else if (key === 'next') goNext();
    else if (key === 'sound') {
      try {
        audio ??= new AudioContext();
        await audio.resume();
        acoustics ??= new Acoustics(audio);
        sound = !sound;
        button('sound').innerHTML = icon(sound ? 'sound' : 'mute');
        button('sound').title = (sound ? '关闭' : '开启')+'音效 (M)';
        button('sound').setAttribute('aria-label',sound ? '关闭音效' : '开启音效');
        button('sound').classList.toggle('on',sound);
        tone(600);
      } catch { notify('当前环境不支持音效'); }
    } else if (key === 'screen') {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      } catch { notify('此窗口不支持全屏'); }
    }
    update();
  }
  document.addEventListener('fullscreenchange',()=>{
    const full = !!document.fullscreenElement;
    button('screen').innerHTML = icon(full ? 'small' : 'full');
    button('screen').title = (full ? '退出全屏' : '全屏')+(m.human?'':' (F)');
    button('screen').setAttribute('aria-label',full ? '退出全屏' : '全屏');
  });
  document.addEventListener('click',e=>{
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.action) act(b.dataset.action);
    else if (b.dataset.id !== undefined) focus(Number(b.dataset.id));
    else if (!m.human && b.dataset.speed) {
      speed = Number(b.dataset.speed);
      document.querySelectorAll('[data-speed]').forEach(el=>el.classList.toggle('chosen',el===b));
    } else if (b.dataset.level) {
      document.querySelectorAll('[data-level]').forEach(el=>el.classList.toggle('chosen',el===b));
      refreshSelection();
    } else if (b.dataset.pick) {
      b.setAttribute('aria-pressed',b.getAttribute('aria-pressed')!=='true');
      refreshSelection();
    } else if (b.dataset.guide!==undefined) {
      for (const el of document.querySelectorAll('[data-guide]')) el.setAttribute('aria-pressed',el===b);
      byId('detail').innerHTML=roleDetails(+b.dataset.guide);
    }
  });
  panel.addEventListener('cancel',e=>{ e.preventDefault(); close(); });
  panel.addEventListener('click',e=>{
    if (e.target !== panel) return;
    const r = panel.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close();
  });
  document.addEventListener('keydown',e=>{
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (panel.open) {
      if (e.key === 'Tab' && mode !== 'settings') { e.preventDefault(); close(); }
      return;
    }
    if (dev && e.code==='KeyT' && m.phase!=='done') {
      speed=1;
      for (const b of document.querySelectorAll('[data-speed]')) b.classList.toggle('chosen',b.dataset.speed==='1');
      m.takenOver=true;
      Player.toggle(m,!m.human);
      viewMode();
      initTeams();
      update();
      return notify(m.human?'已接管汐影 · T 交还':'开发观战 · T 接管');
    }
    if (m.human && m.phase==='done' && e.code==='Enter') { e.preventDefault(); newMatch(); return; }
    const action = m.human ? {Space:'play',KeyH:'rooms',KeyM:'sound',Tab:'stats',Escape:'settings'}[e.code] : { Space:'play', KeyN:'next', KeyR:'restart', KeyF:'screen', KeyH:'rooms', KeyM:'sound', Tab:'stats', Escape:'reset' }[e.code];
    if (action) { e.preventDefault(); act(action); }
  });
  const canvas = field.canvas;
  let drag;
  canvas.addEventListener('wheel', e=>{
    e.preventDefault();
    if (m.human) {
      field.playerZoom=League.clamp(field.playerZoom*Math.exp(-e.deltaY*.0015),.24,1);
      return;
    }
    field.wheel(e.clientX,e.clientY,Math.exp(-e.deltaY*.0015));
    update();
  },{passive:false});
  canvas.addEventListener('pointerdown',e=>{
    if (m.human) return;
    canvas.setPointerCapture(e.pointerId);
    drag = { x:e.clientX, y:e.clientY, cx:field.cx, cy:field.cy, moved:false };
  });
  canvas.addEventListener('pointermove',e=>{
    if (m.human || !drag) return;
    const dx = e.clientX-drag.x, dy = e.clientY-drag.y;
    if (Math.hypot(dx,dy)<5 && !drag.moved) return;
    drag.moved = true;
    field.follow = null;
    field.cx = drag.cx-dx/(field.zoom*field.fit);
    field.cy = drag.cy-dy/(field.zoom*field.fit);
    field.bound();
  });
  canvas.addEventListener('pointerup',e=>{
    if (!m.human && drag && !drag.moved) {
      const id = field.pick(e.clientX,e.clientY);
      if (id !== null) focus(id);
    }
    drag = null;
  });
  canvas.addEventListener('pointercancel',()=>{ drag = null; });
  canvas.addEventListener('dblclick',()=>{ if (!m.human) { field.reset(); update(); } });
  window.addEventListener('blur',()=>{
    controls.clear();
    if (m.human && !ready && !panel.open && m.phase!=='done') { paused=true; update(); }
  });
  window.addEventListener('resize',()=>field.resize());
  document.addEventListener('visibilitychange',()=>{ lastFrame = performance.now(); });

  function frame(now) {
    const delta = League.clamp((now-lastFrame)/1000,0,.24);
    lastFrame = now;
    if (!ready && !panel.open && !paused && !document.hidden && !field.art.pending && !field.art.failed) {
      if (m.phase === 'done') {
        if (now >= autoAt) newMatch();
      } else {
        bank += delta*speed;
        while (bank >= Arena.DT && m.phase !== 'done') {
          step();
          field.track(m);
          bank -= Arena.DT;
        }
        playSounds();
      }
    }
    if (now-lastUI > (m.human?32:65)) {
      update();
      lastUI = now;
    }
    field.render(m, paused || panel.open || m.phase === 'done' ? 1 : League.clamp(bank/Arena.DT,0,1));
    requestAnimationFrame(frame);
  }
  newMatch();
  requestAnimationFrame(frame);
})();
