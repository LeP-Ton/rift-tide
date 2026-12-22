'use strict';

(() => {
  const clamp = (x, low, high) => Math.min(high, Math.max(low, x));
  const levels = ['新锐', '熟练', '精英', '专家', '大师'];
  const strengths = [840, 1120, 1400, 1680, 1960];
  const levelOf = value => clamp(Math.round((value - 840) / 280), 0, 4);
  const tierOf = value => ['青铜', '白银', '黄金', '铂金', '钻石', '超凡'][clamp(Math.floor((value - 650) / 250), 0, 5)];
  const fresh = () => ({ rating: 1400, games: 0, wins: 0, recent: [] });

  // 离线天梯使用固定的一万席分布，避免一次本地试验改变所有档案的参照系。
  const rankOf = points => Math.round(1 + 9998 / (1 + Math.exp((points - 1400) / 230)));
  function evaluate(profile) {
    const { rating, recent } = profile;
    const rank = rankOf(rating);
    const won = recent.filter(m => m.won).length;
    // 加入对称先验，避免首场胜负让系统直接跨档。
    const rate = (won + 4) / (recent.length + 8);
    const form = recent.slice(-6).reduce((sum, m) => sum + m.form, 0) / (Math.min(6, recent.length) + 2);
    const rankBonus = Math.round(105 * (5000 - rank) / 5000);
    const winBonus = Math.round(280 * (rate - 0.5));
    const formBonus = Math.round(90 * form);
    const base = 1400 + Math.round((rating - 1400) * 0.82);
    const target = clamp(base + rankBonus + winBonus + formBonus, 800, 2000);
    return { rank, won, rate, rankBonus, winBonus, formBonus, base, target };
  }

  function lineup(profile, skill, rng, fixed = false) {
    const estimate = evaluate(profile);
    const center = fixed ? 1400 : estimate.target;
    // 两边的偏移和都为零，同一个位置不会长期分到更强的队友。
    const spread = offsets => {
      for (let i = offsets.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [offsets[i], offsets[j]] = [offsets[j], offsets[i]];
      }
      return offsets.map(v => center + v);
    };
    const values = [strengths[skill], ...spread([-160, -55, 55, 160]), ...spread([-180, -85, 0, 85, 180])];
    return { values, estimate, center };
  }

  // 旧档案只存了表现系数。按比赛序号还原定级倍率，积分触顶或触底时单列截断量。
  function points(won, form, games) {
    const base = won ? 18 : -18;
    const performance = 42 * form;
    const multiplier = games < 6 ? 1.55 : 1;
    const raw = Math.round((base + performance) * multiplier);
    // 个人表现调节幅度，胜负决定方向。实际入账仍受天梯上下限约束。
    const delta = won ? Math.max(1, raw) : Math.min(-1, raw);
    return {base, performance, multiplier, raw, delta};
  }

  // 对局完成才入账。用个人净淘汰和相对贡献抵消部分队友、角色与赛程带来的噪声。
  function settle(profile, match) {
    const p = match.units[0];
    const [left, right] = match.score;
    const rounds = left + right;
    const won = left > right;
    const share = (p.damage - match.units.filter(u=>u.team===p.team).reduce((s, u) => s + u.damage, 0) / 5) / (100 * rounds);
    const form = clamp((p.kills - p.deaths) / rounds + share * 0.65, -1, 1);
    const {delta} = points(won, form, profile.games);
    const rating = clamp(profile.rating + delta, 650, 2150);
    const record = {
      rating, change: rating - profile.rating, scoring: 2, won, form, left, right, center: match.pair.center,
      kills: p.kills, deaths: p.deaths, assists: p.assists, seed: match.seed
    };
    return { rating, games: profile.games + 1, wins: profile.wins + Number(won), recent: [...profile.recent.slice(-19), record] };
  }

  globalThis.League = { levels, strengths, levelOf, tierOf, rankOf, fresh, evaluate, lineup, points, settle, clamp };
})();
