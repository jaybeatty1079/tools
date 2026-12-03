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
    const M = { game, race, score: [0, 0], racks: 0, breaker: opts.breaker || 0, turn: 0, groups: [null, null], T: null, over: false, winner: -1, breakCue: opts.breakCue || [false, false], fouls: [0, 0] };
    startRack(M); return M;
  }
  function startRack(M) {
    if (M.game === 'straight') return straightBreak(M);
    if (M.game === 'one') return oneBreak(M);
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
    if (M.game === 'straight') return straightAfter(M);
    if (M.game === 'one') return oneAfter(M);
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

  // ---------- straight pool (14.1 continuous): Ralph on table 14, first to 30 points ----------
  // Jay's rules (2026-12-01), which beat any standard rule: the opening break is a safety break; a foul costs a point; three fouls in a row cost
  // 15 more; a ball made on a scratch is spotted and costs the point; when 14 are down, the last ball and the cue ball stay where they are and the
  // 14 are racked again; a cue ball in the rack area goes in hand behind the head string. The rest is the WPA rules (2026-10-21, chapter 7), each a DEFAULT:
  // DEFAULT (7.3) the break: after the cue ball meets the rack, two object balls and the cue ball must reach a rail (a pocketed ball counts), or it is -2.
  //   A breaking foul is not counted toward three in a row (7.11). The incoming player takes the table as it lies (WPA lets them ask for the break again).
  // DEFAULT (7.10) a scratch with a breaking foul is -2 in all, not -3; the cue ball goes in hand behind the line.
  // Jay (2026-12-01): "you just need to call a ball and a pocket. If that ball gets made in that pocket, regardless of how it was done, it counts and any
  // other balls that also go in count too." So any ball may be hit first; combinations, banks and caroms count.
  // Jay (2026-12-01): "there should be a safety button for this match (and the one pocket match too). You still need to execute a legal hit and if you
  // don't it's a deduction of a point." The SAFETY button on the page; a safety is held to the same fouls as any shot (straightFoul), -1.
  // DEFAULT (7.6) balls made on a miss, a safety, a foul or the break are spotted and score nothing.
  // DEFAULT (3.1, 3.3) the fouls: a scratch, no ball hit, no rail after contact with nothing made. The cue ball stays where it stopped, except after a scratch.
  // DEFAULT (3.11) in hand behind the line, the first ball hit can't be behind the line. shortcut: a cue ball that crosses the line and comes back off a rail is still a foul.
  // DEFAULT (1.6) in hand behind the line with every object ball behind it, the one nearest the line is spotted (WPA: if asked; here always).
  // DEFAULT (3.13, 7.11) the third foul in a row also clears the count; all 15 are racked again and the fouler breaks under the break rule. Any legal shot clears the count. The page warns on two.
  // DEFAULT (1.5) spotted balls go on the foot spot or behind it toward the foot rail, lowest number first (WPA gives no order).
  // DEFAULT (7.8 Table 1) the re-rack: a break ball in the rack goes to the head spot (the center spot if the cue ball is on the head spot); a pocketed
  //   one is racked with the 14; if both balls are in the rack all 15 are racked. Jay's cue ball rule covers the cue ball in every row (WPA puts it on the head
  //   or center spot when the break ball is behind the line).
  // DEFAULT (7.4, 7.7) the game ends the moment a player reaches 30, mid-rack. A score can go below zero.
  // DEFAULT (7.1) the lag: Ralph wins it and has you break (LEGENDS.ralph.breaker; a straight pool player always makes the other one break).
  const RACK15 = E.rack(8).map(([, x, y]) => [x, y]), RACK14 = RACK15.slice(1); // [0] is the apex on the foot spot
  const HEADSPOT = [W / 2, E.HEAD_Y], CENTER = [W / 2, L / 2];
  const near = (b, p) => Math.hypot(b.x - p[0], b.y - p[1]) < 2 * R;
  const blocks = (b, spots) => spots.some(p => near(b, p));
  const turnOf = setup => ({ setup, st: E.makeState(setup), kind: 'free', shots: 0, balls: 0, group: null, on: null, over: false, made: false, why: '', strokes: [], hand: false });
  function straightBreak(M) { // all 15 racked, the breaker in hand behind the line
    M.turn = M.breaker;
    M.T = turnOf({ game: 'straight', brk: true, cue: [W / 2, 88], balls: E.rack(8), inHand: 'kitchen', breakCue: !!M.breakCue[M.turn] });
  }
  // Every stroke is its own turn, from where the balls lie. hand: false (the cue ball where it stopped) or 'kitchen'.
  function straightShot(M, hand) {
    const st = M.T.st, obj = st.balls.filter(b => b.n && !b.down);
    if (hand === 'kitchen' && obj.length && obj.every(b => b.y > E.HEAD_Y)) spotBall(st, obj.reduce((a, b) => b.y < a.y ? b : a).n);
    M.T = turnOf({ game: 'straight', cue: hand ? freeSpot(upBalls(st), [W / 2, 88]) : [st.balls[0].x, st.balls[0].y], balls: upBalls(st), inHand: hand || false });
  }
  function spotBall(st, n) { // on the foot spot, else as near it as it goes toward the foot rail, else above it
    const b = st.balls.find(x => x.n === n), free = y => st.balls.every(o => o === b || o.down || Math.hypot(o.x - FOOT[0], o.y - y) >= 2 * R);
    let y = FOOT[1]; while (y > R && !free(y)) y -= .05;
    if (!free(y)) { y = FOOT[1]; while (y < L - R && !free(y)) y += .05; }
    Object.assign(b, { x: FOOT[0], y, down: false, pocket: -1 });
  }
  // Why the stroke just played is a foul, or ''. T.setup holds where the balls started.
  function straightFoul(T) {
    const st = T.st;
    if (st.balls[0].down) return 'scratch';
    if (st.firstHit < 0) return 'nohit';
    if (T.setup.inHand === 'kitchen' && !T.setup.brk && T.setup.balls.find(b => b[0] === st.firstHit)[2] > E.HEAD_Y) return 'behind';
    if (!st.potted.some(n => n) && st.cueRails <= st.touch[0][1] && !st.balls.some(b => b.n && b.rails)) return 'norail';
    return '';
  }
  const breakOK = st => st.firstHit >= 0 && st.cueRails > st.touch[0][1] && st.balls.filter(b => b.n && (b.rails || b.down)).length >= 2;
  // After E.endShot. Returns { next: 'same' | 'switch' | 'match', who (the next shooter, or the winner), why, pts (this shot's points, - for a penalty), hand, rerack: 14 | 15, three }.
  // why: made, missed, safe, safebreak, badbreak, or the foul: scratch, nohit, norail, behind.
  function straightAfter(M) {
    const T = M.T, st = T.st, me = M.turn, other = 1 - me, r = T.strokes[T.strokes.length - 1] || {};
    const potted = st.potted.filter(n => n).sort((a, b) => a - b), foul = straightFoul(T), spotAll = () => potted.forEach(n => spotBall(st, n));
    const pass = (why, pts, hand = false) => { M.score[me] += pts; M.turn = other; straightShot(M, hand); return { next: 'switch', who: other, why, pts, hand: !!hand }; };
    if (T.setup.brk && !breakOK(st)) { spotAll(); return pass('badbreak', -2, foul === 'scratch' && 'kitchen'); }
    if (foul) {
      spotAll();
      if (++M.fouls[me] < 3) return pass(foul, -1, foul === 'scratch' && 'kitchen');
      M.score[me] -= 16; M.fouls[me] = 0; M.breaker = me; straightBreak(M); // the third in a row: 1 + 15, and the fouler breaks a new rack
      return { next: 'same', who: me, why: foul, pts: -16, hand: true, three: true };
    }
    M.fouls[me] = 0;
    if (T.setup.brk) { spotAll(); return pass('safebreak', 0); }
    const b = r.b != null && st.balls.find(x => x.n === r.b);
    if (r.safe || !b || !b.down || b.pocket !== r.k) { spotAll(); return pass(r.safe ? 'safe' : 'missed', 0); }
    M.score[me] += potted.length;
    const ev = { next: 'same', who: me, why: 'made', pts: potted.length, hand: false };
    if (M.score[me] >= M.race) { M.over = true; M.winner = me; ev.next = 'match'; return ev; }
    if (st.balls.filter(x => x.n && !x.down).length > 1) { straightShot(M, false); return ev; }
    return Object.assign(ev, straightRerack(M));
  }
  function straightRerack(M) { // the table keeps only the balls that were up, so the rack is built from the numbers
    const st = M.T.st, c = st.balls[0], last = st.balls.find(b => b.n && !b.down);
    let all = !last, lp = last && [last.x, last.y];
    const cueIn = blocks(c, all ? RACK15 : RACK14);
    if (last && blocks(last, RACK14)) { if (cueIn) all = true; else lp = near(c, HEADSPOT) ? CENTER : HEADSPOT; }
    const spots = all ? RACK15 : RACK14, nums = [...Array(15)].map((_, i) => i + 1).filter(n => all || n !== last.n);
    const balls = nums.map((n, i) => [n, spots[i][0], spots[i][1]]).concat(all ? [] : [[last.n, lp[0], lp[1]]]);
    M.racks++; M.T = turnOf({ game: 'straight', cue: cueIn ? freeSpot(balls, [W / 2, 88]) : [c.x, c.y], balls, inHand: cueIn && 'kitchen' });
    return { rerack: all ? 15 : 14, hand: !!cueIn };
  }
  // Ralph's stroke. A pot he has checked drops (exactly, on a copy of the table), and leaves him the best next shot; with no shot like that, a safety:
  // the legal stroke, of safeTries tried, that leaves the other player the worst best shot. bot.shotMin: how easy a pot must look before he tries it.
  const view = s => ({ st: s, kind: 'free', setup: {}, shots: 1 });
  const topScore = s => { const o = options(view(s)); return o.length ? o[0].score : -2; };
  function trial(T, o) {
    const c = T.st.balls[0], s = E.makeState({ cue: o.c || [c.x, c.y], balls: upBalls(T.st) });
    E.hit(s, E.strokeOf(o.a, o.pw, 0, o.ty || 0, E.maxSpeed(T))); E.simulate(s); return s;
  }
  function straightPick(T, bot, rng) {
    if (T.setup.brk) { const k = bot.safeBreak; return { a: k.a, pw: k.pw, c: k.c, ty: k.ty || 0, brk: true, safe: true }; }
    const st = T.st, c = st.balls[0], hand = E.inHand(T), opts = options(T);
    let best = null;
    for (const o of opts.filter(o => o.score >= (bot.shotMin ?? -9)).slice(0, bot.sims || 1)) {
      const s = trial(T, o), b = s.balls.find(x => x.n === o.n);
      if (s.balls[0].down || !b.down || b.pocket !== o.k) continue;
      const leave = topScore(s);
      if (!best || leave > best.leave) best = Object.assign({ leave }, o);
    }
    if (best) return best;
    if (!bot.safeTries) return opts[0] || Object.assign(bash(T), { safe: true }); // a player who just shoots
    const spots = hand ? [[W / 2, 88], [14, 86], [36, 86]].filter(p => E.canPlace(st, p[0], p[1], true)) : [[c.x, c.y]], cands = [];
    for (const p of spots) for (const b of st.balls) {
      if (!b.n || b.down || (hand && b.y > E.HEAD_Y) || !clear(st, p, [b.x, b.y], [0, b.n])) continue;
      const a = Math.atan2(b.y - p[1], b.x - p[0]), off = Math.asin(Math.min(1, 1.5 * R / Math.hypot(b.x - p[0], b.y - p[1]))); // a thin hit on either side, or full
      for (const t of [-off, 0, off]) for (const pw of [.22, .32, .45]) cands.push({ a: a + t, pw, c: hand ? p : null, safe: true });
    }
    for (let i = cands.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [cands[i], cands[j]] = [cands[j], cands[i]]; }
    for (const o of cands.slice(0, bot.safeTries)) {
      const s = trial(T, o);
      if (straightFoul({ st: s, setup: { inHand: hand, balls: upBalls(st) } })) continue;
      const v = topScore(s); if (!best || v < best.v) best = Object.assign({ v }, o);
    }
    return best || Object.assign(bash(T), { safe: true });
  }

  // ---------- one pocket: Mr. Morales on table 21, first to win 2 games (Jay, 2026-12-01) ----------
  // Jay's rules: one pocket, all 15 balls, the break; a SAFETY button as on Ralph's table, and a safety that is not a legal hit costs a ball.
  // The rest is the usual one pocket rules (BCA), each a DEFAULT:
  // DEFAULT the pockets: the two corner pockets at the foot (the rack end, the top of the screen). The breaker's is the one on the side the cue ball
  //   is placed for the break (left half: top left), so nothing has to be picked; the other player gets the other one. They stay for the whole game.
  // DEFAULT a ball in your pocket counts for you, a ball in the other player's pocket counts for them (whoever shot it), a ball in any other pocket is
  //   spotted. First to 8 wins the game, the moment it is reached, even on the other player's shot.
  // DEFAULT you shoot again after a ball in your own pocket; a called SAFETY ends the turn whatever drops (the balls still count where they land).
  // DEFAULT the fouls are straight pool's (straightFoul: scratch, no ball hit, no rail after contact with nothing made, from the kitchen a ball behind
  //   the line first). A foul spots every ball made on it and costs one ball: one of yours goes back on the foot spot, or with none you owe it (the
  //   count goes below zero, and the next ball you make is spotted to pay it). A scratch gives ball in hand behind the line; any other foul leaves the
  //   cue ball where it stopped. Three fouls in a row lose the game; any legal shot clears the count.
  // DEFAULT the break has no extra rule beyond a legal hit. Breaks alternate each game; you break the first (bot.breaker, as with Ralph).
  function oneBreak(M) {
    Object.assign(M, { turn: M.breaker, pockets: null, balls: [0, 0], won: [[], []], fouls: [0, 0] });
    M.T = turnOf({ game: 'one', brk: true, cue: [W / 2, 88], balls: E.rack(8), inHand: 'kitchen', breakCue: !!M.breakCue[M.turn] });
  }
  const pocketFor = x => x <= W / 2 ? 0 : 1; // the breaker's pocket, from where the cue ball sits for the break
  function oneShot(M, hand) { // every stroke is its own turn, as in straight pool, from where the balls lie
    const st = M.T.st, obj = st.balls.filter(b => b.n && !b.down);
    if (hand === 'kitchen' && obj.length && obj.every(b => b.y > E.HEAD_Y)) spotBall(st, obj.reduce((a, b) => b.y < a.y ? b : a).n);
    M.T = turnOf({ game: 'one', mine: M.pockets[M.turn], theirs: M.pockets[1 - M.turn], cue: hand ? freeSpot(upBalls(st), [W / 2, 88]) : [st.balls[0].x, st.balls[0].y], balls: upBalls(st), inHand: hand || false });
  }
  // After E.endShot. Returns { next: 'same' | 'switch' | 'rack' | 'match', who (the next shooter, or the game's winner), why, mine, theirs (balls that
  // counted for the shooter and for the other player), spotted (balls put back up), hand, three }. why: made, missed, safe, a foul, or 'three'.
  function oneAfter(M) {
    const T = M.T, st = T.st, me = M.turn, other = 1 - me, r = T.strokes[T.strokes.length - 1] || {};
    if (T.setup.brk) { const k = pocketFor(r.c ? r.c[0] : T.setup.cue[0]); M.pockets = []; M.pockets[me] = k; M.pockets[other] = 1 - k; }
    const potted = st.potted.filter(n => n), at = n => st.balls.find(b => b.n === n).pocket, foul = straightFoul(T);
    const ev = { who: me, mine: 0, theirs: 0, spotted: 0, hand: false, brk: !!T.setup.brk };
    const credit = (who, n) => { if (M.balls[who] < 0) { M.balls[who]++; spotBall(st, n); ev.spotted++; } else { M.balls[who]++; M.won[who].push(n); } };
    if (foul) {
      potted.forEach(n => spotBall(st, n)); ev.spotted += potted.length;
      if (M.balls[me] > 0) { // one of the fouler's balls goes back up. Each turn's table holds only the balls that were up, so it is added back first
        const n = M.won[me].pop(); if (!st.balls.some(b => b.n === n)) st.balls.push(Object.assign({}, st.balls[st.balls.length - 1], { n, down: true }));
        M.balls[me]--; spotBall(st, n); ev.spotted++;
      } else M.balls[me]--;
      if (++M.fouls[me] >= 3) return Object.assign(winRack(M, other, 'three'), { three: true, foul });
      M.turn = other; oneShot(M, foul === 'scratch' && 'kitchen');
      return Object.assign(ev, { next: 'switch', who: other, why: foul, hand: foul === 'scratch' });
    }
    M.fouls[me] = 0;
    for (const n of potted) {
      const k = at(n);
      if (k === M.pockets[me]) { credit(me, n); ev.mine++; } else if (k === M.pockets[other]) { credit(other, n); ev.theirs++; } else { spotBall(st, n); ev.spotted++; }
    }
    for (const w of [me, other]) if (M.balls[w] >= 8) return Object.assign(winRack(M, w, 'eight'), { mine: ev.mine, theirs: ev.theirs });
    if (ev.mine && !r.safe) { oneShot(M, false); return Object.assign(ev, { next: 'same', why: 'made' }); }
    M.turn = other; oneShot(M, false);
    return Object.assign(ev, { next: 'switch', who: other, why: r.safe ? 'safe' : 'missed' });
  }
  // Mr. Morales's stroke. A pot into his pocket that he has checked drops (exactly, on a copy of the table) and that leaves him the best next shot;
  // else the safety, of safeTries tried, that leaves the other player the least: their best pot into their pocket, a ball dropped in their pocket,
  // and how the balls sit (nearer his pocket is better for him). That last part is the one pocket player's game: moving balls toward his hole.
  const potsInto = (s, k) => options(view(s)).filter(o => o.k === k);
  const bestInto = (s, k) => { const o = potsInto(s, k); return o.length ? o[0].score : -2; };
  const lean = (s, mine, theirs) => { // + when the balls sit nearer his pocket than the other one
    const P = TABLE.pockets; let v = 0;
    for (const b of s.balls) if (b.n && !b.down) v += Math.hypot(b.x - P[theirs].hole[0], b.y - P[theirs].hole[1]) - Math.hypot(b.x - P[mine].hole[0], b.y - P[mine].hole[1]);
    return v / W;
  };
  const dropped = (s, k) => s.balls.filter(b => b.n && b.down && b.pocket === k).length;
  function onePick(T, bot, rng) {
    if (T.setup.brk) { const k = bot.oneBreak; return { a: k.a, pw: k.pw, c: k.c, ty: k.ty || 0, brk: true, safe: true }; }
    const st = T.st, c = st.balls[0], hand = E.inHand(T), mine = T.setup.mine, theirs = T.setup.theirs;
    let best = null;
    for (const o of options(T).filter(o => o.k === mine && o.score >= (bot.shotMin ?? -9)).slice(0, bot.sims || 1)) {
      const s = trial(T, o), b = s.balls.find(x => x.n === o.n);
      if (s.balls[0].down || !b.down || b.pocket !== mine || dropped(s, theirs)) continue;
      const leave = bestInto(s, mine) + .1 * lean(s, mine, theirs);
      if (!best || leave > best.leave) best = Object.assign({ leave }, o);
    }
    if (best) return best;
    if (bot.safeTries === 0) return options(T).find(o => o.k === mine) || bash(T); // a player who never plays safe: the best-looking pot at his pocket, or just a hit
    const spots = hand ? [[W / 2, 88], [14, 86], [36, 86]].filter(p => E.canPlace(st, p[0], p[1], true)) : [[c.x, c.y]], cands = [];
    for (const p of spots) for (const b of st.balls) {
      if (!b.n || b.down || (hand && b.y > E.HEAD_Y) || !clear(st, p, [b.x, b.y], [0, b.n])) continue;
      const a = Math.atan2(b.y - p[1], b.x - p[0]), off = Math.asin(Math.min(1, 1.5 * R / Math.hypot(b.x - p[0], b.y - p[1])));
      for (const t of [-off, -off / 2, 0, off / 2, off]) for (const pw of [.24, .34, .48]) cands.push({ a: a + t, pw, c: hand ? p : null, safe: true });
    }
    for (let i = cands.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [cands[i], cands[j]] = [cands[j], cands[i]]; }
    // each safety is also tried a little off (his aim error to one side, 10% softer); it must stay legal both ways, and counts at the worse of the two
    const off = (bot.sigma || 0) * Math.PI / 180, val = s => bestInto(s, theirs) + .6 * dropped(s, theirs) - .6 * dropped(s, mine) - (bot.lean ?? .3) * lean(s, mine, theirs);
    const foulIn = s => straightFoul({ st: s, setup: { inHand: hand, balls: upBalls(st) } });
    for (const o of cands.slice(0, bot.safeTries || 4)) {
      const s = trial(T, o); if (foulIn(s)) continue;
      const s2 = trial(T, Object.assign({}, o, { a: o.a + (rng() < .5 ? off : -off), pw: o.pw * .9 })); if (foulIn(s2)) continue;
      const v = Math.max(val(s), val(s2));
      if (!best || v < best.v) best = Object.assign({ v }, o);
    }
    return best || Object.assign(bash(T), { safe: true });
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
      if (hand === 'kitchen' && b.y > E.HEAD_Y) continue; // in hand behind the line: a ball behind it can't be shot first (straight pool, WPA 3.11)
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
          list.push({ n, a: Math.atan2(dy, dx), pw: Math.min(.6, .25 + (dl + al) / 260), c: hand ? [cx, cy] : null, k: p, score: cos * cos - (dl + al) / 250 });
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
    if (T.setup.game === 'straight') pick = straightPick(T, bot, rng);
    else if (T.setup.game === 'one') pick = onePick(T, bot, rng);
    else if (T.shots === 0 && T.setup.brk) { // the break: from the kitchen at the apex, hard, a little off line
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
    if (T.setup.game === 'straight') Object.assign(r, pick.safe ? { safe: true } : { b: pick.n, k: pick.k });
    if (T.setup.game === 'one' && pick.safe && !pick.brk) r.safe = true;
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
      breakAt: [34, 84], breakTy: .3, breakPw: [1, 0], breakSpread: 1, breakSigma: .15, breakSpeedErr: .02 }, // her break: right of center, follow, the whole break cue, a steady arm
    // Ralph: straight pool to 30 (the rules are above straightBreak). He shoots only a pot he has checked drops and that looks easy enough (shotMin),
    // else plays the safety that leaves the least. safeBreak: a thin clip on the back corner ball, the cue ball back to the head rail; found by a search
    // over the engine (2 object balls and the cue ball to a rail in 8 of 8 nudged tries, aim +-0.3 deg, speed +-5%). breaker 0: you break first (DEFAULT, the lag).
    ralph: { name: 'Ralph', game: 'straight', race: 30, breaker: 0, sigma: .75, speedErr: .1, sims: 4, shotMin: .45, safeTries: 14,
      safeBreak: { c: [42, 76], a: -1.7539, pw: .5 }, breakSigma: .15, breakSpeedErr: .03 },
    // Mr. Morales: one pocket, first to win 2 games (rules above oneBreak). A pot into his pocket he has checked drops, else the safety that leaves the
    // least and moves balls toward his pocket (lean). oneBreak: from the left of the kitchen (his pocket the top left), found by one-break-search.js
    // (legal in every nudged try, nothing in the other pocket, cue ball back up the table). breaker 0: you break the first game (DEFAULT).
    // Tuned 2026-12-02 with one-tune.js against the careful-player model (aim error 0.8, goes at its pocket, never plays safe, like most phone players),
    // 10 matches each: his aim error 0.8 -> you win 20%, 0.9 50%, 1.0 80%, 1.1 60% (10 matches swing about 15 points). 0.8 matches Jean's 1 in 4.
    // A match runs 350 to 400 strokes, about 30 minutes of rolling balls alone, longer than Ralph's. About 0.7 s a decision on a Mac (12 safeties tried twice), likely 1 to 2 s on a phone, while he "lines up".
    morales: { name: 'Mr. Morales', game: 'one', race: 2, breaker: 0, sigma: .8, speedErr: .1, sims: 4, shotMin: .3, safeTries: 12, lean: 1,
      oneBreak: { c: [10, 82], a: -1.2689, pw: .45 }, breakSigma: .15, breakSpeedErr: .03 }
  };
  const api = { newMatch, afterShot, bowlerStroke, options, straightTurn: s => turnOf(Object.assign({ game: 'straight' }, s)), oneTurn: s => turnOf(Object.assign({ game: 'one' }, s)), pocketFor, BOWLERS, LEGENDS, RACK15 };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Match = api;
})(this);
