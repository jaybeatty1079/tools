// Matches for the bowling alley: you against a computer bowler, racks of 8-ball, 9-ball or 10-ball, race to M.race.
// The engine plays one visit at a time (a turn: shoot until you miss or foul). This file decides what happens between
// visits: who shoots next, ball in hand after a foul, 8-ball groups, and who wins the rack. Then the bowler's stroke.
(function (root) {
  'use strict';
  const E = root.PoolEngine || require('./engine.js');
  const { R, W, L, TABLE, SOLIDS, STRIPES, FOOT } = E;

  // Simple rules, said on the card: alternate breaks; a dry break passes the table; any foul gives ball in hand anywhere;
  // a foul that pockets the 9 (or 10, or the 8 on the break) spots it again; the 8 early or in the wrong pocket loses the rack.
  function newMatch(game, race = 2, opts = {}) {
    const M = { game, race, score: [0, 0], racks: 0, breaker: 0, turn: 0, groups: [null, null], T: null, over: false, winner: -1, breakCue: opts.breakCue || [false, false] };
    startRack(M); return M;
  }
  function startRack(M) {
    M.turn = M.breaker; M.groups = [null, null];
    M.T = E.newTurn({ brk: M.game, inHand: 'kitchen', breakCue: !!M.breakCue[M.turn] });
  }
  // A visit that starts where the balls are now. hand: true for ball in hand anywhere.
  function visit(M, hand) {
    const st = M.T.st, c = st.balls[0];
    const setup = { cue: [c.x, c.y], balls: st.balls.filter(b => b.n).map(b => [b.n, b.x, b.y]), inHand: hand ? true : false, win: M.game === 8 ? 0 : M.game };
    if (hand) setup.cue = freeSpot(upBalls(st), [W / 2, L * 3 / 4]); // parked on the head string; the player drags it from there
    const ns = E.makeState(setup);
    st.balls.forEach((b, i) => { if (i && b.down) Object.assign(ns.balls[i], { down: true, pocket: b.pocket }); }); // pocketed balls stay down (8-ball counts them)
    M.T = { setup, st: ns, kind: M.game === 8 ? 'eight' : 'rot', shots: 0, balls: 0, group: M.groups[M.turn], on: null, over: false, made: false, why: '', strokes: [] };
  }
  // The nearest open spot up the long string from p (for spotting a ball or parking the cue ball).
  function freeSpot(balls, p) {
    for (let d = 0; d < L / 2; d += .25) for (const y of [p[1] - d, p[1] + d]) if (y > R + 1 && y < L - R - 1 && balls.every(b => Math.hypot(b[1] - p[0], b[2] - y) >= 2 * R + .02)) return [p[0], y];
    return p;
  }
  const upBalls = st => st.balls.filter(x => x.n && !x.down).map(x => [x.n, x.x, x.y]);
  // Call after E.endShot(M.T). Returns what happened: { next: 'same' | 'switch' | 'rack' | 'match', who, why, hand }.
  function afterShot(M) {
    const T = M.T, st = T.st, me = M.turn, other = 1 - me, brk = !!T.setup.brk && T.shots === 1;
    const potted = st.potted.filter(n => n), foul = ['scratch', 'nohit', 'foul'].includes(T.why);
    if (T.kind === 'eight' && T.group) { M.groups[me] = T.group; M.groups[other] = T.group === SOLIDS ? STRIPES : SOLIDS; }
    if (T.over && T.made) return winRack(M, me, 'made');
    if (T.kind === 'eight' && potted.includes(8) && !brk) return winRack(M, other, T.why || 'early8'); // the 8 early, in the wrong pocket or with a foul
    const money = M.game === 8 ? 8 : M.game;
    if (potted.includes(money)) { // a foul put the money ball down (or the 8 with a foul on the break): spot it, ball in hand to the other player
      const b = st.balls.find(x => x.n === money), spot = freeSpot(upBalls(st), FOOT);
      Object.assign(b, { down: false, pocket: -1, x: spot[0], y: spot[1] });
      M.turn = other; visit(M, true); return { next: 'switch', who: other, why: T.why || 'foul', hand: true };
    }
    if (!T.over && !(brk && !potted.length)) return { next: 'same', who: me }; // still shooting (a dry break passes the table)
    M.turn = other; visit(M, foul);
    return { next: 'switch', who: other, why: brk && !potted.length && !foul ? 'dry' : T.why, hand: foul };
  }
  function winRack(M, who, why) {
    M.score[who]++; M.racks++;
    if (M.score[who] >= M.race) { M.over = true; M.winner = who; return { next: 'match', who, why }; }
    M.breaker = 1 - M.breaker; startRack(M);
    return { next: 'rack', who, why };
  }

  // ---------- the bowlers ----------
  // A bowler looks for straight-in pots (the legal ball, a clear path to a pocket), likes short easy cuts, and then
  // misses the aim by a normal spread of sigma degrees. Better bowlers try their few best shots ahead (exactly, on a
  // copy of the table) and pick one that drops; the weakest just takes whatever looks easiest.
  const clone = T => JSON.parse(JSON.stringify(T));
  function segDist(b, p, q) { const sx = q[0] - p[0], sy = q[1] - p[1], u = Math.max(0, Math.min(1, ((b.x - p[0]) * sx + (b.y - p[1]) * sy) / (sx * sx + sy * sy))); return Math.hypot(b.x - p[0] - u * sx, b.y - p[1] - u * sy); }
  const clear = (st, from, to, skip) => st.balls.every(b => b.down || skip.includes(b.n) || segDist(b, from, to) >= 2 * R + .15); // a little room: a graze counts as hitting it first
  function options(T) {
    const st = T.st, c = st.balls[0], hand = E.inHand(T), list = [];
    for (const n of E.onBalls(T)) {
      const b = st.balls.find(x => x.n === n);
      TABLE.pockets.forEach((pk, p) => {
        // a ball hanging in the jaws sits past the pocket's aim point: shoot it at the hole itself, or the bowler aims it back out and never touches it
        const to = Math.hypot(pk.aim[0] - b.x, pk.aim[1] - b.y) < 2 * R ? pk.hole : pk.aim;
        const ax = to[0] - b.x, ay = to[1] - b.y, al = Math.hypot(ax, ay), ux = ax / al, uy = ay / al, g = [b.x - 2 * R * ux, b.y - 2 * R * uy];
        if (!clear(st, [b.x, b.y], to, [0, n])) return;
        const spots = hand ? [7, 11].flatMap(d => [-15, 0, 15].map(t => { const r = t * Math.PI / 180; return [g[0] - (ux * Math.cos(r) - uy * Math.sin(r)) * d, g[1] - (ux * Math.sin(r) + uy * Math.cos(r)) * d]; }))
          .filter(([x, y]) => E.canPlace(st, x, y, hand === 'kitchen')) : [[c.x, c.y]];
        for (const [cx, cy] of spots) {
          const dx = g[0] - cx, dy = g[1] - cy, dl = Math.hypot(dx, dy), cos = (dx * ux + dy * uy) / dl;
          if (cos < .3 || !clear(st, [cx, cy], g, [0, n])) continue;
          list.push({ a: Math.atan2(dy, dx), pw: Math.min(.6, .25 + (dl + al) / 260), c: hand ? [cx, cy] : null, k: p, score: cos * cos - (dl + al) / 250 });
        }
      });
    }
    return list.sort((x, y) => y.score - x.score);
  }
  // Fallback: no clear pot. Hit a legal ball it can see, full and medium hard, and hope; with ball in hand, from a spot
  // that sees one. Only if nothing is in sight, bash at the lowest legal ball anyway (a weak bowler's favourite shot).
  function bash(T) {
    const st = T.st, c = st.balls[0], hand = E.inHand(T), on = E.onBalls(T), at = (b, x, y) => ({ a: Math.atan2(b.y - y, b.x - x), pw: .45, c: hand ? [x, y] : null, k: -1 });
    for (const n of on) {
      const b = st.balls.find(x => x.n === n);
      if (!hand) { if (clear(st, [c.x, c.y], [b.x, b.y], [0, n])) return at(b, c.x, c.y); continue; }
      for (let d = 8; d < 40; d += 4) for (let k = 0; k < 12; k++) { const t = k * Math.PI / 6, x = b.x + d * Math.cos(t), y = b.y + d * Math.sin(t); if (E.canPlace(st, x, y, hand === 'kitchen') && clear(st, [x, y], [b.x, b.y], [0, n])) return at(b, x, y); }
    }
    const b = st.balls.find(x => x.n === on[0]);
    if (!hand) return at(b, c.x, c.y);
    for (let d = 8; d < 60; d += 2) for (let k = 0; k < 12; k++) { const t = k * Math.PI / 6, x = b.x + d * Math.cos(t), y = b.y + d * Math.sin(t); if (E.canPlace(st, x, y, hand === 'kitchen')) return at(b, x, y); }
    return at(b, c.x, c.y);
  }
  // The bowler's stroke for this shot. rng: () => 0..1.
  function bowlerStroke(T, bot, rng) {
    const gauss = () => Math.sqrt(-2 * Math.log(rng() + 1e-12)) * Math.cos(2 * Math.PI * rng());
    let pick;
    if (T.shots === 0 && T.setup.brk) { // the break: from the kitchen at the apex, hard, a little off line
      // a bowler breaks from somewhere near the middle; a legend has a spot (breakAt), a tip height (breakTy) and a steady arm (breakSigma, breakSpeedErr)
      const ap = T.st.balls.find(b => b.n === 1), [bx, by] = bot.breakAt || [25, 84], cx = bx + (rng() - .5) * (bot.breakSpread ?? 16), cy = by, [lo, more] = bot.breakPw || [.85, .15];
      pick = { a: Math.atan2(ap.y - cy, ap.x - cx), pw: lo + rng() * more, c: [cx, cy], k: null, ty: bot.breakTy || 0, brk: true };
    } else {
      const opts = options(T);
      if (!opts.length) pick = bash(T);
      else if (!bot.sims) pick = opts[Math.floor(rng() * Math.min(opts.length, bot.choose || 1))];
      else { // try the best few exactly, keep the first one that drops a legal ball
        pick = opts[0];
        for (const o of opts.slice(0, bot.sims)) { const U = clone(T); try { E.begin(U, rec(U, o)); } catch (e) { continue; } E.simulate(U.st); E.endShot(U); if (U.made || (!U.over && U.st.potted.some(n => n))) { pick = o; break; } }
      }
    }
    const r = rec(T, Object.assign({}, pick, { a: pick.a + gauss() * (pick.brk ? bot.breakSigma ?? bot.sigma : bot.sigma) * Math.PI / 180, pw: Math.max(.08, Math.min(1, pick.pw * (1 + gauss() * (pick.brk ? bot.breakSpeedErr ?? bot.speedErr : bot.speedErr)))) }));
    if (T.kind === 'eight' && !(T.shots === 0 && T.setup.brk)) { // the 8 goes where it's aimed, from where the cue ball will be
      const c = T.st.balls[0], was = [c.x, c.y, c.down]; if (r.c) Object.assign(c, { x: r.c[0], y: r.c[1], down: false });
      r.k = E.callFor(T.st, Math.atan2(r.dy, r.dx)); Object.assign(c, { x: was[0], y: was[1], down: was[2] });
    }
    return r;
  }
  function rec(T, o) {
    const r = E.strokeOf(o.a, o.pw, 0, o.ty || 0, E.maxSpeed(T));
    if (o.c && E.inHand(T)) r.c = o.c;
    if (T.kind === 'eight') r.k = o.k ?? -1;
    return r;
  }
  // The three bowlers, weakest first. Tuned with match-test.js: all well below a legend, a little better each time.
  const BOWLERS = [
    { name: 'Gus', shirt: '#d64545', game: 8, sigma: 3.2, speedErr: .25, choose: 3, sims: 0 },
    { name: 'Marlene', shirt: '#3f8fd6', game: 9, sigma: 1.9, speedErr: .15, choose: 1, sims: 0 },
    { name: 'Big Earl', shirt: '#f2c14e', game: 10, sigma: 1.6, speedErr: .12, choose: 1, sims: 2 }
  ];
  // The legends. Jean B: 9-ball, first to 3. A solid player known for her break: full break-cue speed from the best spot found
  // (250 breaks through this code: 1.27 balls a break and the table kept 76% of the time; the player model without the cue 0.55 and 38%).
  // Tuned with match-test.js so the careful-player model wins about 1 match in 4 (Jay, 2026-11-26, after playing her: harder, and a better break than ours).
  // The player's share with this break, over 160 matches each: aim error 0.3 deg 21%, 0.35 28%, 0.4 25%; over 120: 0.45 30%, 0.55 31%, 0.65 47%, 0.8 56%. Lower sigma = harder.
  // She still misses: she ran a rack without the player getting a shot in about 1% of racks.
  const LEGENDS = {
    jean: { name: 'Jean B', game: 9, race: 3, sigma: .4, speedErr: .1, choose: 1, sims: 4, breakCue: true,
      breakAt: [34, 84], breakTy: .3, breakPw: [1, 0], breakSpread: 1, breakSigma: .15, breakSpeedErr: .02 } // her break: right of center, follow, the whole break cue, a steady arm
  };
  const api = { newMatch, afterShot, bowlerStroke, options, BOWLERS, LEGENDS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Match = api;
})(this);
