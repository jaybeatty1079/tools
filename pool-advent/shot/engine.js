// Pool shot physics for the A Cold Christmas Challenge doors. Units: inches and seconds.
// The table is vertical: x runs across (0..50), y runs the long way down (0..100),
// z points down into the cloth. Balls slide, then roll; spin carries through contact,
// so draw, follow, stun and English come out of the friction model on their own.
(function (root) {
  'use strict';
  const R = 1.125, G = 386.09, W = 50, L = 100;
  const MU_SLIDE = 0.2, MU_ROLL = 0.012, SPIN_DECAY = 2.5 * 0.044 * G / R;
  const E_BALL = 0.95, E_CUSH = 0.78, MU_CUSH = 0.18, CUSH_ROLL_KEEP = 0.4;
  const CM = 3.25, SM = 2.55, CD = 1.6, TAPER_C = 0.22, TAPER_S = 0.35;
  const DT = 1 / 1500, S2 = Math.SQRT1_2;
  const ELEV_MAX = 0.99, MIN_SPEED = 10, MAX_SPEED = 300, BREAK_SPEED = 450, BREAK_CUE_SPEED = 600, TIP_MAX = 0.5 * R; // a break hits harder than any other shot
  // The physics uses only + - * / and sqrt (exact in IEEE), never Math.hypot/cos/sin/pow inside a shot, so a phone
  // and the server's replay land every ball in the same place. Strokes carry their direction and speed as numbers.
  const hyp = (x, y) => Math.sqrt(x * x + y * y);
  // shortcut: no squirt, swerve or throw yet; add them if good players say shots feel too clean.
  // Masse: a stroke may carry e, the sine of the cue's elevation (0 level .. ELEV_MAX). The page works out the sine;
  // the engine only takes a sqrt, so replays stay exact. A level stroke carries no e, so the saved strokes and the legends' shots are unchanged; the MASSE button's strokes carry it and the server replays it the same way.

  // Cushion noses, pocket facings (jaws) and drop zones. Pockets: 0 TL, 1 TR, 2 BL, 3 BR, 4 left side, 5 right side.
  function buildTable() {
    const segs = [], pockets = [], cushions = [];
    const corners = [[0, 0, 1, 1, 'top left corner'], [W, 0, -1, 1, 'top right corner'], [0, L, 1, -1, 'bottom left corner'], [W, L, -1, -1, 'bottom right corner']]
      .map(([cx, cy, sx, sy, name]) => {
        const fl = CD / S2 + TAPER_C, dx = -sx * S2, dy = -sy * S2;
        const a = [cx + sx * CM, cy], b = [cx, cy + sy * CM];
        const ea = [a[0] + fl * dx - TAPER_C * sx * S2, a[1] + fl * dy + TAPER_C * sy * S2];
        const eb = [b[0] + fl * dx + TAPER_C * sx * S2, b[1] + fl * dy - TAPER_C * sy * S2];
        segs.push([a, ea], [b, eb]);
        pockets.push({ name, x: cx - sx * 1.2, y: cy - sy * 1.2, ox: cx, oy: cy, nx: sx * S2, ny: sy * S2, mouth: CM * S2, drop: 1.0, hole: [cx - sx * 0.95, cy - sy * 0.95], hr: 2.55, aim: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] });
        return { a, b, ea, eb };
      });
    const sides = [[0, 1, 'left side pocket'], [W, -1, 'right side pocket']].map(([cx, sx, name]) => {
      const cy = L / 2, a = [cx, cy - SM], b = [cx, cy + SM];
      const ea = [cx - sx * CD, cy - SM + TAPER_S], eb = [cx - sx * CD, cy + SM - TAPER_S];
      segs.push([a, ea], [b, eb]);
      pockets.push({ name, x: cx - sx * 2.1, y: cy, ox: cx, oy: cy, nx: sx, ny: 0, mouth: 0, drop: 0.7, hole: [cx - sx * 1.7, cy], hr: 2.45, aim: [cx, cy] });
      return { a, b, ea, eb };
    });
    const [tl, tr, bl, br] = corners, [ls, rs] = sides;
    for (const [p, q, ep, eq] of [[tl.a, tr.a, tl.ea, tr.ea], [bl.a, br.a, bl.ea, br.ea], [tl.b, ls.a, tl.eb, ls.ea],
      [ls.b, bl.b, ls.eb, bl.eb], [tr.b, rs.a, tr.eb, rs.ea], [rs.b, br.b, rs.eb, br.eb]]) {
      segs.push([p, q]);
      cushions.push([ep, p, q, eq]);
    }
    return { segs, pockets, cushions };
  }
  const TABLE = buildTable();
  // The side rooms' carom table: the same cloth, four straight cushions, no pockets.
  const CAROM = { segs: [[[0, 0], [W, 0]], [[W, 0], [W, L]], [[W, L], [0, L]], [[0, L], [0, 0]]], pockets: [], cushions: [] };

  function makeState(setup) {
    const balls = [{ n: 0, x: setup.cue[0], y: setup.cue[1] }].concat(setup.balls.map(([n, x, y]) => ({ n, x, y })));
    for (const b of balls) Object.assign(b, { vx: 0, vy: 0, wx: 0, wy: 0, wz: 0, q: [1, 0, 0, 0], down: false, pocket: -1, rails: 0, cush: 0 });
    return { balls, t: 0, firstHit: -1, cueRails: 0, potted: [], touch: [], carom: !!setup.carom };
  }

  // A stroke record is what a shot is: unit direction, cue ball speed and tip offset (tipX -1 left .. 1 right English,
  // tipY -1 draw .. 1 follow), plus c (cue ball placement, ball in hand) and k (called pocket) when they apply.
  function strokeOf(angle, power, tipX = 0, tipY = 0, max = MAX_SPEED, elev = 0) {
    const r = { dx: Math.cos(angle), dy: Math.sin(angle), v: MIN_SPEED + (max - MIN_SPEED) * Math.pow(power, 1.8), tx: tipX, ty: tipY };
    if (elev) r.e = elev;
    return r;
  }
  const num = x => typeof x === 'number' && isFinite(x);
  function validStroke(r, max = MAX_SPEED) {
    return !!r && [r.dx, r.dy, r.v, r.tx, r.ty].every(num) && Math.abs(r.dx * r.dx + r.dy * r.dy - 1) < 1e-6 &&
      r.v >= MIN_SPEED - 1e-9 && r.v <= max + 1e-9 && r.tx * r.tx + r.ty * r.ty <= 1.0001 &&
      (r.e === undefined || (num(r.e) && r.e >= 0 && r.e <= ELEV_MAX));
  }
  function hit(st, r) {
    const b = st.balls[0], V = r.v, dx = r.dx, dy = r.dy, k = 2.5 * V / (R * R), h = r.ty * TIP_MAX, s = r.e || 0;
    const c = s ? Math.sqrt(1 - s * s) : 1, side = k * r.tx * TIP_MAX; // a raised cue drives part of the hit into the cloth
    b.vx = V * c * dx; b.vy = V * c * dy;
    b.wx = k * h * dy + side * s * dx; b.wy = -k * h * dx + side * s * dy; // English on a raised cue tips the spin axis toward
    b.wz = -side * c; // the line of aim, the cloth grips it and the ball curves. Right English spins it counterclockwise from above
    st.t = 0; st.firstHit = -1; st.cueRails = 0; st.potted = []; st.touch = []; for (const b of st.balls) { b.rails = 0; b.cush = 0; } // rails: cushions and jaws each ball has touched this shot (a bank needs one); cush: which of the six cushions, as bits
    return V;
  }
  const strike = (st, angle, power, tipX, tipY) => hit(st, strokeOf(angle, power, tipX, tipY));

  function turn(b, dt) {
    const q = b.q, ox = b.wx, oy = b.wy, oz = b.wz;
    if (!ox && !oy && !oz) return;
    const h = 0.5 * dt, [w, x, y, z] = q;
    q[0] = w + h * (-ox * x - oy * y - oz * z);
    q[1] = x + h * (ox * w + oy * z - oz * y);
    q[2] = y + h * (oy * w + oz * x - ox * z);
    q[3] = z + h * (oz * w + ox * y - oy * x);
    const m = Math.hypot(q[0], q[1], q[2], q[3]);
    q[0] /= m; q[1] /= m; q[2] /= m; q[3] /= m;
  }

  function bodyToWorld(q, v) {
    const [w, x, y, z] = q;
    const tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]);
    return [v[0] + w * tx + (y * tz - z * ty), v[1] + w * ty + (z * tx - x * tz), v[2] + w * tz + (x * ty - y * tx)];
  }

  function step(st, dt, ev) {
    const B = st.balls, TB = st.carom ? CAROM : TABLE;
    for (const b of B) {
      if (b.down) continue;
      const ux = b.vx + R * b.wy, uy = b.vy - R * b.wx, us = hyp(ux, uy);
      if (us > 1e-4) { // sliding: friction opposes the slip at the cloth
        const k = MU_SLIDE * G * dt;
        const fx = 3.5 * k >= us ? -ux / 3.5 : -ux / us * k, fy = 3.5 * k >= us ? -uy / 3.5 : -uy / us * k;
        b.vx += fx; b.vy += fy; b.wx -= 2.5 * fy / R; b.wy += 2.5 * fx / R;
      } else { // rolling
        const sp = hyp(b.vx, b.vy);
        if (sp > 0) { const ns = Math.max(0, sp - MU_ROLL * G * dt); b.vx *= ns / sp; b.vy *= ns / sp; }
        b.wx = b.vy / R; b.wy = -b.vx / R;
      }
      if (b.wz) { const d = SPIN_DECAY * dt; b.wz = Math.abs(b.wz) <= d ? 0 : b.wz - Math.sign(b.wz) * d; }
      b.x += b.vx * dt; b.y += b.vy * dt;
      turn(b, dt);
    }
    for (let i = 0; i < B.length; i++) {
      const a = B[i];
      if (a.down) continue;
      for (let j = i + 1; j < B.length; j++) {
        const c = B[j];
        if (c.down) continue;
        const dx = c.x - a.x, dy = c.y - a.y, d2 = dx * dx + dy * dy;
        if (d2 >= 4 * R * R || d2 === 0) continue;
        const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, push = (2 * R - d) / 2;
        a.x -= nx * push; a.y -= ny * push; c.x += nx * push; c.y += ny * push;
        const vn = (a.vx - c.vx) * nx + (a.vy - c.vy) * ny;
        if (vn <= 0) continue;
        const J = (1 + E_BALL) / 2 * vn;
        a.vx -= J * nx; a.vy -= J * ny; c.vx += J * nx; c.vy += J * ny;
        if (i === 0) { if (st.firstHit < 0) st.firstHit = c.n; st.touch.push([c.n, st.cueRails]); } // what the cue ball touched, and how many cushions it had by then
        ev && ev.push({ t: 'ball', s: vn });
      }
      for (let si = 0; si < TB.segs.length; si++) {
        const [p, q] = TB.segs[si];
        const sx = q[0] - p[0], sy = q[1] - p[1];
        const u = Math.max(0, Math.min(1, ((a.x - p[0]) * sx + (a.y - p[1]) * sy) / (sx * sx + sy * sy)));
        const dx = a.x - (p[0] + u * sx), dy = a.y - (p[1] + u * sy), d = hyp(dx, dy);
        if (d >= R || d === 0) continue;
        const nx = dx / d, ny = dy / d;
        a.x += nx * (R - d); a.y += ny * (R - d);
        const vn = a.vx * nx + a.vy * ny;
        if (vn >= 0) continue;
        const Jn = -(1 + E_CUSH) * vn;
        a.vx += Jn * nx; a.vy += Jn * ny;
        const tx = -ny, ty = nx, s = a.vx * tx + a.vy * ty - R * a.wz;
        const Jt = -Math.sign(s) * Math.min(MU_CUSH * Jn, Math.abs(s) / 3.5);
        a.vx += Jt * tx; a.vy += Jt * ty; a.wz -= 2.5 * Jt / R;
        const k = (a.wx * tx + a.wy * ty) * (1 - CUSH_ROLL_KEEP); // the rail eats most of the roll into it
        a.wx -= k * tx; a.wy -= k * ty;
        if (i === 0) st.cueRails++;
        a.rails++; if (si >= 12) a.cush |= 1 << (si - 12); // the pool table's segments 12 to 17 are the six cushions; the first twelve are pocket jaws
        ev && ev.push({ t: 'rail', s: -vn });
      }
      // a ball drops once its center is this deep past the mouth line (only the throat between the jaws reaches that far)
      let pi = TB.pockets.findIndex(pk => pk.mouth - ((a.x - pk.ox) * pk.nx + (a.y - pk.oy) * pk.ny) > pk.drop);
      if (pi < 0 && (a.x < -0.5 || a.y < -0.5 || a.x > W + 0.5 || a.y > L + 0.5)) { // past a jaw: count it in the nearest pocket
        let best = Infinity;
        TB.pockets.forEach((pk, k) => { const d = hyp(a.x - pk.x, a.y - pk.y); if (d < best) { best = d; pi = k; } });
      }
      if (pi >= 0) {
        Object.assign(a, { down: true, pocket: pi, vx: 0, vy: 0, wx: 0, wy: 0, wz: 0 });
        st.potted.push(a.n);
        ev && ev.push({ t: 'pocket', i, p: pi });
      }
    }
    st.t += dt;
  }

  function moving(st) {
    for (const b of st.balls) {
      if (b.down) continue;
      const sp = hyp(b.vx, b.vy), us = hyp(b.vx + R * b.wy, b.vy - R * b.wx);
      if (sp > 0.05 || us > 0.05) return true;
    }
    return false;
  }

  function settle(st) { for (const b of st.balls) if (!b.down) Object.assign(b, { vx: 0, vy: 0, wx: 0, wy: 0, wz: 0 }); }

  const MAX_T = 30;
  const running = st => moving(st) && st.t < MAX_T; // the page steps while this is true, exactly like simulate
  function simulate(st) {
    while (running(st)) step(st, DT, null);
    settle(st);
    return st;
  }

  // A door shot is made when every called ball drops in its pocket, the cue ball stays up,
  // the right ball is hit first, and (when the door asks) the cue ball touches enough rails and stops in the zone.
  // Is ball n hidden from the cue ball? Nine straight lines are tried, from a full hit to the thinnest hit either side; the ball is
  // hidden when the cue ball would run into some other ball first on every one of them. (Only + - * / and sqrt, like the physics.)
  function hidden(st, n) {
    const c = st.balls[0], b = st.balls.find(x => x.n === n);
    if (!b || b.down || c.down) return false;
    const bx = b.x - c.x, by = b.y - c.y, d = Math.sqrt(bx * bx + by * by);
    if (d <= 2 * R) return false;
    const px = -by / d, py = bx / d, reach = (x, y, ux, uy) => { // how far along the line the cue ball travels before touching a ball at (x, y); Infinity if it passes
      const along = x * ux + y * uy, perp2 = x * x + y * y - along * along;
      return along > 0 && perp2 < 4 * R * R ? along - Math.sqrt(4 * R * R - perp2) : Infinity;
    };
    for (let k = -4; k <= 4; k++) {
      const tx = bx + px * k * 0.485 * R, ty = by + py * k * 0.485 * R, tl = Math.sqrt(tx * tx + ty * ty), ux = tx / tl, uy = ty / tl;
      const toIt = reach(bx, by, ux, uy);
      if (toIt === Infinity) continue; // this line misses it anyway
      if (!st.balls.some(o => o.n && o.n !== n && !o.down && reach(o.x - c.x, o.y - c.y, ux, uy) < toIt)) return false; // a clear line to it
    }
    return true;
  }
  // Where the cue ball has to stop: [x, y, r] is a circle, [x0, y0, x1, y1] a rectangle (the redesigned days use big rectangles).
  const inZone = (z, x, y) => z.length === 4 ? x >= z[0] && x <= z[2] && y >= z[1] && y <= z[3] : hyp(x - z[0], y - z[1]) <= z[2];
  function outcome(st, setup) {
    const cue = st.balls[0], first = 'first' in setup ? setup.first : setup.target; // first: null lets any ball be hit first (splits)
    if (cue.down) return { made: false, why: 'scratch' };
    if (st.firstHit >= 0 && first != null && st.firstHit !== first) return { made: false, why: 'foul' };
    if (setup.kick && st.touch.length && st.touch[0][1] < setup.kick) return { made: false, why: 'nokick' }; // a kick: the cue ball has to find setup.kick cushions (true = 1) before the ball
    if (setup.safe != null) { // a safety: a legal hit on ball `safe`, nothing of it left in the cue ball's sight
      const b = st.balls.find(x => x.n === setup.safe);
      if (st.firstHit < 0) return { made: false, why: 'nohit' };
      if (b.down) return { made: false, why: 'sank' };
      // Table 24 (Jay, 2026-11-27, "You're correct on the safety"): a ball has to reach a cushion after the cue ball's first contact
      if (setup.railAfter && !(st.cueRails > st.touch[0][1] || st.balls.some(x => x.n && x.rails))) return { made: false, why: 'norail' };
      return hidden(st, setup.safe) ? { made: true, why: 'made' } : { made: false, why: 'open' };
    }
    const calls = setup.target == null ? [] : [[setup.target, setup.pocket]].concat(setup.also || []);
    for (const [n, p] of calls) {
      const b = st.balls.find(x => x.n === n);
      if (!b.down) return { made: false, why: st.firstHit < 0 ? 'nohit' : 'stayed' };
      if (b.pocket !== p) return { made: false, why: 'wrong' };
      if (setup.bank && n === setup.target && b.rails < 1) return { made: false, why: 'nobank' }; // a bank: the ball has to come off a cushion
    }
    if (setup.minRails && st.cueRails < setup.minRails) return { made: false, why: 'rails' };
    if (setup.zone && !inZone(setup.zone, cue.x, cue.y)) return { made: false, why: 'zone' };
    return { made: true, why: 'made' };
  }

  // Where the cue ball would first touch something on this line (for the aim guide).
  function aim(st, angle) {
    const c = st.balls[0], dx = Math.cos(angle), dy = Math.sin(angle);
    let best = Infinity, hit = null;
    for (const b of st.balls) {
      if (b === c || b.down) continue;
      const ox = c.x - b.x, oy = c.y - b.y, bq = ox * dx + oy * dy, disc = bq * bq - (ox * ox + oy * oy - 4 * R * R);
      if (disc < 0) continue;
      const t = -bq - Math.sqrt(disc);
      if (t > 0 && t < best) { best = t; hit = b; }
    }
    const tx = dx > 0 ? (W - R - c.x) / dx : dx < 0 ? (R - c.x) / dx : Infinity;
    const ty = dy > 0 ? (L - R - c.y) / dy : dy < 0 ? (R - c.y) / dy : Infinity;
    const tw = Math.min(tx, ty);
    if (!hit || tw < best) {
      const end = [c.x + dx * tw, c.y + dy * tw], bounce = tx < ty ? [-dx, dy] : [dx, -dy];
      return { hit: null, end, bounce };
    }
    const g = [c.x + dx * best, c.y + dy * best], nx = (hit.x - g[0]) / (2 * R), ny = (hit.y - g[1]) / (2 * R);
    const dot = dx * nx + dy * ny, cx = dx - dot * nx, cy = dy - dot * ny, cl = Math.hypot(cx, cy) || 1;
    return { hit, end: g, objDir: [nx, ny], cueDir: [cx / cl, cy / cl], cut: Math.acos(Math.min(1, dot)) };
  }

  // The dead-center line for the called ball and pocket (used by the tests and the opening aim).
  function perfectAngle(st, setup) {
    const c = st.balls[0];
    if (setup.aimAt) return Math.atan2(setup.aimAt[1] - c.y, setup.aimAt[0] - c.x);
    if (setup.target == null) return -Math.PI / 2;
    const b = st.balls.find(x => x.n === setup.target), pk = TABLE.pockets[setup.pocket];
    const ax = pk.aim[0] - b.x, ay = pk.aim[1] - b.y, al = Math.hypot(ax, ay);
    return Math.atan2(b.y - 2 * R * ay / al - c.y, b.x - 2 * R * ax / al - c.x);
  }


  // ---------- racks, ball in hand and turns (runs and the break) ----------
  const HEAD_Y = L * 3 / 4, FOOT = [W / 2, L / 4], HEAD = [W / 2, HEAD_Y]; // HEAD: the head spot (Jay: "Break spot is head spot")
  // Apex on the foot spot, rows stacking up the table. The 9 or 10 sits in the middle, the 8 in the middle of row 3.
  const RACKS = {
    6: { rows: [1, 2, 3], order: [1, 2, 3, 4, 5, 6] }, // table 16's six ball rack
    9: { rows: [1, 2, 3, 2, 1], order: [1, 2, 3, 4, 9, 5, 6, 7, 8] },
    10: { rows: [1, 2, 3, 4], order: [1, 2, 3, 4, 10, 5, 6, 7, 8, 9] },
    8: { rows: [1, 2, 3, 4, 5], order: [1, 9, 2, 10, 8, 3, 11, 4, 12, 5, 6, 13, 14, 7, 15] }
  };
  function rack(game) {
    const { rows, order } = RACKS[game], g = 0.004, out = [];
    let k = 0;
    rows.forEach((n, i) => { for (let j = 0; j < n; j++) out.push([order[k++], FOOT[0] + (j - (n - 1) / 2) * (2 * R + g), FOOT[1] - i * Math.sqrt(3) * (R + g / 2)]); });
    return out;
  }
  // Where a ball in hand may go: on the cloth, clear of the pockets and the other balls (behind the head string on a break).
  function canPlace(st, x, y, kitchen) {
    if (!num(x) || !num(y) || x < R || x > W - R || y < R || y > L - R || (kitchen && y < HEAD_Y)) return false;
    if (TABLE.pockets.some(pk => hyp(x - pk.hole[0], y - pk.hole[1]) < pk.hr + R)) return false;
    return st.balls.every(b => b.n === 0 || b.down || hyp(x - b.x, y - b.y) >= 2 * R);
  }
  const SOLIDS = [1, 2, 3, 4, 5, 6, 7], STRIPES = [9, 10, 11, 12, 13, 14, 15];
  // A door's turn. Single-shot doors take one stroke. Runs (setup.run) and the break (setup.brk: 8, 9 or 10) keep going
  // while you legally pocket a ball: rotation (hit the lowest ball first) for runs, 9-ball and 10-ball; groups for 8-ball.
  function newTurn(setup) {
    const brk = setup.brk, s = brk ? Object.assign({}, setup, { balls: rack(brk), cue: setup.cue || [W / 2, 88] }) : setup;
    const kind = setup.game && setup.game !== 'eight3' ? 'free' : !(brk || setup.run) ? 'single' : brk == 8 ? 'eight' : 'rot'; // free: the challenge tables (setup.game), any ball first
    return { setup: s, st: makeState(s), kind, shots: 0, balls: 0, group: null, on: null, over: false, made: false, full: false, why: '', strokes: [],
      extra: false, hand: false, misses: 0, took: null, order: [], roll: 0 }; // extra: the extra mark was reached. hand: ball in hand on the next shot. roll: seconds the balls have rolled

  }
  const left = T => T.st.balls.filter(b => b.n && !b.down).map(b => b.n);
  // Balls you may hit first this shot.
  function onBalls(T) {
    const up = left(T), S = T.setup;
    if (T.kind === 'single') return 'first' in S ? (S.first == null ? up : [S.first]) : [S.target];
    if (T.kind === 'free') return up;
    if (T.kind === 'rot') return up.length ? [Math.min(...up)] : [];
    if (T.shots === 0 && T.setup.brk) return up; // 8-ball break: anything (a match visit that starts mid-rack has no brk)
    if (!T.group) return up.filter(n => n !== 8);
    const mine = up.filter(n => T.group.includes(n));
    return mine.length ? mine : [8];
  }
  const winBall = T => T.setup.win || (T.setup.brk == 9 ? 9 : T.setup.brk == 10 ? 10 : 0);
  const maxSpeed = T => T.shots === 0 && T.setup.brk ? (T.setup.breakCue ? BREAK_CUE_SPEED : BREAK_SPEED) : MAX_SPEED; // the bowling alley's prize breaks harder
  // true: ball in hand anywhere, 'kitchen': behind the line. The ghost (setup.ghost) gives ball in hand anywhere after the break, whatever the break did.
  // T.hand: a challenge table gave ball in hand (a scratch on the timed tables; after the break and after the one allowed miss on the 8-ball table).
  const inHand = T => T.shots === 0 && T.setup.inHand ? T.setup.inHand : (T.hand || (T.setup.ghost && T.shots === 1)) && !T.over ? true : false;
  function begin(T, r) {
    if (T.over || !validStroke(r, maxSpeed(T))) throw new Error('bad stroke');
    const c = T.st.balls[0];
    if (T.setup.take && T.shots === 1 && !T.took) take(T, r.x); // the 8-ball table: three of the other group come off before the second stroke
    if (r.c) {
      if (!inHand(T) || !canPlace(T.st, r.c[0], r.c[1], inHand(T) === 'kitchen')) throw new Error('bad placement');
      c.x = r.c[0]; c.y = r.c[1]; c.down = false; c.pocket = -1; // (a cue ball scratched on a ghost break comes back up here)
    }
    if (c.down) throw new Error('bad placement');
    T.on = onBalls(T); T.strokes.push(r); T.shots++; T.hand = false;
    hit(T.st, r);
  }
  // Rules after the balls stop. Sets T.over, T.made, T.why; T.balls counts balls you legally pocketed.
  function endShot(T) {
    const st = T.st, S = T.setup, r = T.strokes[T.strokes.length - 1];
    settle(st);
    if (T.kind === 'single') {
      const o = outcome(st, S);
      return Object.assign(T, { over: true, made: o.made, why: o.why, balls: o.made ? 1 : 0 });
    }
    const down = st.potted.filter(n => n), foul = st.balls[0].down ? 'scratch' : st.firstHit < 0 ? 'nohit' : !T.on.includes(st.firstHit) ? 'foul' : '';
    const end = (made, why) => Object.assign(T, { over: true, made, why });
    T.roll += st.t;
    if (T.kind === 'free') return endFree(T, down, end);
    if (T.kind === 'rot') {
      const ghostBreak = !!S.ghost && !!S.brk && T.shots === 1; // the ghost: a foul on the break costs nothing, the player takes ball in hand anyway
      // setup.pass (the ghost: 4): that many balls down makes the try, even if a miss or a foul ends it afterwards. T.full marks the whole rack.
      const wb = winBall(T);
      // setup.spare (the 10-ball ghost, Jay): "if you miss you don't lose, you get one more chance. You get another ball in hand to try to complete the run out."
      // DEFAULT (films session): a scratch or a foul is a miss too. A money ball that drops on the foul comes back up.
      // setup.spare is how many misses are forgiven (true: one; Jay, 2026-12-22: two on table 23); the next one ends the try.
      const spare = () => { if (T.misses >= +(S.spare || 0)) return false; if (down.includes(wb)) spot(st, wb); T.misses++; T.hand = true; return true; };
      // Table 25, the final table (Jay, 2026-11-27): "You can miss on table 25... you just need to make all the balls by the time the clock runs out."
      // Only the clock ends the try (the page keeps it: clocked, timeUp). "A 10 on the break spots, does not win"; combos count, so the 10 made legally after
      // the break wins. DEFAULT (Claude): a foul gives ball in hand anywhere and play goes on; balls made on a foul stay down, the 10 comes back up.
      if (S.final) {
        if (down.includes(wb) && (foul || T.shots === 1)) { spot(st, wb); down.splice(down.indexOf(wb), 1); }
        T.balls += down.length; if (foul) T.hand = true;
        if (down.includes(wb) || !left(T).length) { T.balls += left(T).length; T.full = true; return end(true, 'made'); }
        return T;
      }
      if (foul && !ghostBreak) return spare() ? T : end(!!S.pass && T.balls >= S.pass, foul);
      // The ghost (Jay, 2026-11-26): "No 9 on the break for this challenge." It comes back up on the foot spot and counts for nothing;
      // after the break an early combination or a fluke still wins the rack.
      if (ghostBreak && down.includes(wb)) { spot(st, wb); down.splice(down.indexOf(wb), 1); }
      T.balls += down.length;
      if (!(foul && ghostBreak) && ((wb && down.includes(wb)) || !left(T).length)) { T.balls += left(T).length; T.full = true; return end(true, 'made'); }
      return down.length || T.shots === 1 && S.brk || spare() ? T : end(!!S.pass && T.balls >= S.pass, 'stayed'); // a dry break doesn't end the run (Jay can make it real-rules here)
    }
    // 8-ball
    const three = !!S.take, isDown = n => st.balls.find(b => b.n === n).down;
    if (three && T.shots === 1) { // table 20 (Jay): break, take three of the other group off, then ball in hand. Nothing the break does loses the try.
      if (down.includes(8)) spot(st, 8); // DEFAULT (Claude): the 8 on the break comes back up on the foot spot and counts for nothing, like the ghost's 9
      const sol = SOLIDS.filter(isDown).length, str = STRIPES.filter(isDown).length;
      T.group = str > sol ? STRIPES : SOLIDS; // DEFAULT (films session): the group with more balls down on the break, solids on a tie
      T.balls = Math.max(sol, str); T.hand = true;
      return T;
    }
    if (down.includes(8)) {
      const legal = !foul && T.on.length === 1 && T.on[0] === 8 && st.balls.find(b => b.n === 8).pocket === r.k;
      if (legal) { T.balls = 8; T.extra = three && T.misses < S.misses; return end(true, 'made'); } // table 20: the run-out with Jay's one miss or none is the extra mark
      if (T.shots === 1 && S.brk && !foul) { T.balls = 8; return end(true, 'made'); } // the 8 on the break wins
      return end(false, foul || (T.on[0] === 8 ? 'wrong' : 'early8'));
    }
    if (three) { // Jay: "If you miss, you don't lose, you get to take one more ball in hand to try to complete the runout." DEFAULT: a scratch or a foul is that one miss; a second ends the try
      T.balls = T.group.filter(isDown).length;
      if (!foul && down.some(n => T.group.includes(n))) return T;
      if (T.misses >= S.misses) return end(false, foul || 'stayed'); // eased 2026-12-03: S.misses (two) balls in hand after a miss
      T.misses++; T.hand = true; return T;
    }
    if (foul) return end(false, foul);
    if ((T.shots > 1 || !S.brk) && !T.group && down.length) T.group = SOLIDS.includes(down[0]) ? SOLIDS : STRIPES;
    const mine = T.group ? down.filter(n => T.group.includes(n)) : down;
    if (T.group) T.balls = T.group.filter(n => st.balls.find(x => x.n === n).down).length; // your group, break balls included
    return mine.length || T.shots === 1 && S.brk ? T : end(false, 'stayed'); // a dry break doesn't end the run
  }
  // ---------- the challenge tables, 15 to 20 (Jay, 2026-11-27). setup.game names the rules. Any ball may be hit first. ----------
  // A bank: the ball dropped after touching a cushion that does not border its pocket, so a ball run down a rail or rattled in the jaws is not one.
  const BORDER = [5, 17, 10, 34, 12, 48]; // per pocket, the bits of the two cushions beside it (cushion order: top, bottom, left upper, left lower, right upper, right lower)
  const banked = b => b.down && b.pocket >= 0 && (b.cush & ~BORDER[b.pocket]) !== 0;
  function endFree(T, down, end) {
    const st = T.st, S = T.setup, c = st.balls[0], scratch = c.down, missed = scratch ? 'scratch' : st.firstHit < 0 ? 'nohit' : 'stayed';
    if (S.game === 'hang') { // every ball down in maxShots shots passes, in extraShots the extra mark. DEFAULT (Claude): a scratch ends the try
      if (scratch) return end(false, 'scratch');
      T.balls += down.length;
      if (!left(T).length) { T.extra = T.shots <= S.extraShots; return end(true, 'made'); }
      return T.shots >= S.maxShots ? end(false, 'shots') : T;
    }
    if (S.game === 'spot') { // make it, the ball goes back on the head spot and the cue ball to the other side. need in a row passes; the try ends at top (the extra mark) or the first miss
      const b = st.balls[1];
      if (scratch || !b.down) return end(T.balls >= S.need, missed);
      if (++T.balls >= S.top) { T.extra = true; return end(true, 'made'); }
      const still = { down: false, pocket: -1, vx: 0, vy: 0, wx: 0, wy: 0, wz: 0 };
      Object.assign(b, still, { x: HEAD[0], y: HEAD[1] }); Object.assign(c, still, { x: T.balls % 2 ? W - S.cue[0] : S.cue[0], y: S.cue[1] });
      return T;
    }
    if (S.game === 'line') { // all the balls, any pocket; the cue ball may touch only one ball a shot. DEFAULT (films session): a miss, a scratch or a second ball ends the try
      // Eased 2026-12-03 (Jay: "Yes, ease them"): need balls pass, all eight (Jay's pass) is the extra mark
      if (scratch) return end(T.balls >= S.need, 'scratch');
      if (new Set(st.touch.map(t => t[0])).size > 1) return end(T.balls >= S.need, 'touch');
      if (!down.length) return end(T.balls >= S.need, missed);
      T.order.push(...down); T.balls += down.length;
      if (!left(T).length) { T.extra = true; return end(true, 'made'); }
      return T;
    }
    if (S.game === 'banks') { // T.balls counts banks. DEFAULT: the break counts for nothing; a scratch gives ball in hand and the shot's banks don't count
      if (scratch) T.hand = true; else if (T.shots > 1) T.balls += st.balls.filter(b => b.n && down.includes(b.n) && banked(b)).length;
      // Eased 2026-12-03: need banks pass, top (Jay's five) is the extra mark; the try runs on to top, the clock or the last ball
      if (T.balls >= S.top) { T.extra = true; return end(true, 'made'); }
      const can = left(T).length + T.balls; // the most banks still possible
      return can < S.need ? end(false, 'out') : can < S.top && T.balls >= S.need ? end(true, 'made') : T;
    }
    // 'clock': clear the table; the page keeps the time (clocked, timeUp). DEFAULT: a miss costs only time, a scratch gives ball in hand
    if (scratch) T.hand = true;
    T.balls += down.length;
    return left(T).length ? T : end(true, 'made');
  }
  // The timed tables. timeUp: the clock ran out before the table was done. clocked: the seconds on the clock when a real-time table (setup.clock) was cleared.
  function timeUp(T) { if (!T.over) Object.assign(T, { over: true, made: T.setup.game === 'banks' && T.balls >= T.setup.need, why: 'time' }); return T; }
  function clocked(T, sec) {
    T.time = sec;
    if (T.made && sec > T.setup.clock) Object.assign(T, { made: false, why: 'time' });
    T.extra = T.made && T.setup.extraClock != null && sec <= T.setup.extraClock;
    return T;
  }
  // Table 20: after the break the player takes setup.take balls of the other group off the table (all of them if fewer are left).
  function take(T, list = []) {
    const S = T.setup, opp = S.take && T.group ? (T.group[0] === 1 ? STRIPES : SOLIDS).filter(n => !T.st.balls.find(b => b.n === n).down) : [], need = Math.min(S.take || 0, opp.length);
    if (!S.take || T.shots !== 1 || T.took || !Array.isArray(list) || list.length !== need || new Set(list).size !== need || !list.every(n => opp.includes(n))) throw new Error('bad pick');
    for (const n of list) Object.assign(T.st.balls.find(b => b.n === n), { down: true, pocket: -1 });
    T.took = list.slice();
  }
  // Puts a pocketed ball back on the foot spot, or the nearest clear place behind it on the way to the foot rail (in front of it if the rail is reached).
  function spot(st, n) {
    const b = st.balls.find(x => x.n === n), clear = y => st.balls.every(o => o === b || o.down || hyp(FOOT[0] - o.x, y - o.y) >= 2 * R);
    let y = FOOT[1];
    for (const d of [-0.25, 0.25]) { y = FOOT[1]; while (y > R && y < L - R && !clear(y)) y += d; if (clear(y)) break; }
    Object.assign(b, { x: FOOT[0], y, down: false, pocket: -1, vx: 0, vy: 0, wx: 0, wy: 0, wz: 0 });
  }
  // The ghost: once the pass mark is reached the player may stop there. Ends the turn as made; does nothing otherwise.
  function stop(T) { if (!T.over && T.setup.pass && T.balls >= T.setup.pass) Object.assign(T, { over: true, made: true, why: 'made' }); return T; }
  // Red Eye (Jay, 2026-12-03): "that trouble shot was made no matter what and they're shooting the next ball from an optimal place."
  // No stroke is played: the ball the shot needs drops in its nearest pocket, the table's own rules (endShot) score it as a legal make
  // (a bank on table 19, in order on 18), and the cue ball is set straight behind the easiest next ball. Never on a break or table 20's pick.
  // Returns T, or null where it can't be used. A turn that used one carries T.eye (the score leaves it out).
  const nearest = b => TABLE.pockets.reduce((k, pk, i) => hyp(b.x - pk.hole[0], b.y - pk.hole[1]) < hyp(b.x - TABLE.pockets[k].hole[0], b.y - TABLE.pockets[k].hole[1]) ? i : k, 0);
  const sink = (b, p) => Object.assign(b, { down: true, pocket: p, rails: 1, cush: 63, vx: 0, vy: 0, wx: 0, wy: 0, wz: 0 });
  function redEye(T) {
    const st = T.st, S = T.setup;
    if (T.over || st.carom || (T.shots === 0 && S.brk) || (S.take && T.shots === 1 && !T.took)) return null;
    T.eye = true; T.shots++; T.hand = false;
    if (T.kind === 'single') { // a door shot: made, whatever it asked for (a zone, a safety, a split)
      for (const [n, p] of S.target == null ? [] : [[S.target, S.pocket]].concat(S.also || [])) sink(st.balls.find(x => x.n === n), p);
      T.strokes.push({ eye: true });
      return Object.assign(T, { over: true, made: true, why: 'made', balls: 1 });
    }
    const up = onBalls(T), o = T.order;
    const n = S.game === 'spot' ? st.balls[1].n : S.game === 'line' && o.length && o[0] === 8 ? Math.max(...up) : Math.min(...up); // the line drill keeps its order
    const b = st.balls.find(x => x.n === n), p = nearest(b), c = st.balls[0];
    if (c.down) Object.assign(c, { down: false, pocket: -1 }); // a ghost break that scratched: the cue ball comes back up first
    T.on = up; T.strokes.push({ eye: true, k: p });
    st.t = 0; st.firstHit = n; st.cueRails = 0; st.potted = [n]; st.touch = [[n, 0]]; for (const x of st.balls) { x.rails = 0; x.cush = 0; }
    sink(b, p);
    endShot(T);
    if (!T.over && S.game !== 'spot') { const at = bestSpot(T); if (at) Object.assign(c, { x: at[0], y: at[1] }); else T.hand = true; } // nowhere clean: ball in hand
    return T;
  }
  // The cue ball's place after a Red Eye: straight behind a ball it may hit, on the line to a pocket, both paths clear. The shortest shot wins.
  function bestSpot(T) {
    const st = T.st, c = st.balls[0], clear = (a, z, skip) => st.balls.every(o => o.down || skip.includes(o.n) || segDist(o.x, o.y, a, z) >= 2 * R + 0.1);
    let best = null;
    for (const n of onBalls(T)) {
      const b = st.balls.find(x => x.n === n);
      TABLE.pockets.forEach((pk, i) => {
        const ax = b.x - pk.aim[0], ay = b.y - pk.aim[1], d = hyp(ax, ay), ux = ax / d, uy = ay / d;
        if (i > 3 && Math.abs(ux) < 0.7) return; // a side pocket takes a ball only from across the table
        if (!clear([b.x, b.y], pk.aim, [0, n])) return;
        for (const back of [8, 11, 6, 15]) {
          const x = b.x + ux * back, y = b.y + uy * back;
          if (!canPlace(st, x, y, false) || !clear([x, y], [b.x, b.y], [0, n])) continue;
          if (!best || d + back < best[2]) best = [x, y, d + back];
          break;
        }
      });
    }
    return best;
  }
  function segDist(px, py, a, z) {
    const vx = z[0] - a[0], vy = z[1] - a[1], t = Math.max(0, Math.min(1, ((px - a[0]) * vx + (py - a[1]) * vy) / (vx * vx + vy * vy)));
    return hyp(px - a[0] - t * vx, py - a[1] - t * vy);
  }
  // Every stroke in order, as the server replays them. Throws on a stroke that isn't allowed.
  function replay(setup, strokes) {
    const T = newTurn(setup);
    for (const r of strokes) { begin(T, r); simulate(T.st); endShot(T); }
    stop(T); // a ghost try that stopped at the pass mark or past it
    if (!T.over) throw new Error('turn not finished');
    return T;
  }
  // Points: a single shot is 1. A run is 1 a ball plus a bonus for clearing it.
  const points = T => T.kind === 'single' ? (T.made ? 1 : 0) : T.balls + (T.made && (!T.setup.pass || T.full) ? (T.setup.bonus ?? 2) : 0); // the clearing bonus needs the whole rack
  // The pocket a shot calls: the one the object ball is headed for on the aim line.
  function callFor(st, angle) {
    const g = aim(st, angle);
    if (!g.hit) return -1;
    let best = -2, k = -1;
    TABLE.pockets.forEach((pk, i) => { const ax = pk.aim[0] - g.hit.x, ay = pk.aim[1] - g.hit.y, c = (ax * g.objDir[0] + ay * g.objDir[1]) / hyp(ax, ay); if (c > best) { best = c; k = i; } });
    return k;
  }

  // A carom point: the cue ball touches both other balls. Three cushion also needs 3 cushions before it touches the second one.
  function caromPoint(st, three) {
    const seen = new Set();
    for (const [n, rails] of st.touch) { seen.add(n); if (seen.size === 2) return !three || rails >= 3; }
    return false;
  }

  const api = { R, W, L, CD, DT, ELEV_MAX, BREAK_SPEED, BREAK_CUE_SPEED, SOLIDS, STRIPES, FOOT, HEAD_Y, TABLE, makeState, strokeOf, validStroke, hit, strike, step, moving, running, settle, simulate, outcome, aim, perfectAngle, bodyToWorld,
    rack, canPlace, inZone, hidden, CAROM, caromPoint, newTurn, onBalls, inHand, maxSpeed, begin, endShot, stop, replay, redEye, points, callFor, left, HEAD, banked, timeUp, clocked, take };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PoolEngine = api;
})(this);
