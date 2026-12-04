// The rules of the hall, with no page and no storage in them, so the game and the tests share one copy.
// A day's record (localStorage racked-shot-d<N>). A day is one table with one or more shots on it (the redesigned days have five):
//   parts    { 0: { first, made, plays, taken }, 1: ... } one entry per shot (taken = tries until first made). first = the FIRST try ever at that shot. It never changes,
//            and it is what the leaderboard counts. made = true once the shot has been made on any try. plays = every try at it.
//   sid, at, tries, done   this session: the shot the player is on, the tries used on it, and done once the day's last shot is
//            finished (the table is then locked until the next session).
//   plays    every try at any shot of the day.
//   real     on a one-shot day, the same object as parts[0].first (the sign-in code reads it).
//   legend   { day, used, firstDay, wonDay, wins, losses } for a legend's table.
(function (root) {
  'use strict';
  const YEAR = 2026, IDLE = 30 * 60 * 1000; // a session ends after 30 minutes away (Claude's pick)

  // How many tables are open. Table N opens on December N, on the public page only; anywhere else all 25 are open. Table 25 is Christmas Day (Jay, 2026-11-27).
  function openCount(now, live) {
    if (!live) return 25;
    if (now < new Date(YEAR, 11, 1)) return 0;
    return now.getFullYear() === YEAR && now.getMonth() === 11 ? Math.min(now.getDate(), 25) : 25;
  }
  const dayKey = now => `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;

  // The session: the same id while the player keeps coming back within 30 minutes, a new one after that.
  function session(s, now) {
    const fresh = !s || !s.id || now - s.at > IDLE;
    return { id: fresh ? String(now) : s.id, at: now };
  }

  // Three tries at every shot (Jay, 2026-11-26): the second comes with a hint, the third with more. A make on any of the three earns the check (2026-11-27).
  const SHOT_TRIES = 3;
  // Saves from before the five-shot days had one shot a table: { real, plays }.
  function norm(rec) {
    if (rec && !rec.parts && rec.real) rec.parts = { 0: { first: rec.real, made: !!rec.real.made, plays: 1 } };
    return rec;
  }
  // Where the player is on a table of n shots in this session: { locked, part (0-based), tryNo (1 to 3) }.
  // Jay, 2026-11-28: "After completing a challenge successfully they cannot play that again, they can only play an old challenge they weren't able to
  // complete the first day it opened." complete(): every shot on the table made (or its legend beaten); the page then opens nothing to play there.
  // Jay, 2026-11-28: "Replay all five". A five-shot table that is not completed yet is replayed from shot 1 on a return visit, made shots included;
  // the table only locks once it is completed. Replaying a made shot adds nothing to its taken count (recordShot below).
  const complete = (rec, shot) => { const c = checks(rec, shot); return c.length > 0 && c.every(x => x === 'made'); };
  function dayState(rec, sid, n) {
    if (!rec || rec.sid !== sid) return { locked: false, part: 0, tryNo: 1 };
    const at = rec.at || 0;
    return { locked: !!rec.done || at >= n, part: Math.min(at, n - 1), tryNo: (rec.tries || 0) + 1 };
  }
  // Saves one finished try at shot `part` of a table with n shots. maxTries: 3, or 1 where a table allows a single try.
  // Returns { kind, next, tryNo }. kind: 'first' (the try that counts) or 'more'. next: 'retry' (same shot, with a hint),
  // 'shot' (on to the next one) or 'done' (the table is finished and locks until the next session).
  function recordShot(rec, sid, part, n, result, maxTries = SHOT_TRIES) {
    norm(rec);
    if (rec.sid !== sid) Object.assign(rec, { sid, at: 0, tries: 0, done: false });
    const parts = rec.parts = rec.parts || {}, p = parts[part] = parts[part] || {};
    rec.plays = (rec.plays || 0) + 1; p.plays = (p.plays || 0) + 1;
    const kind = p.first ? 'more' : 'first';
    if (!p.first) { p.first = result; if (n === 1) rec.real = result; }
    if (!p.made) p.taken = (p.taken || 0) + 1; // shots taken until it is first made; replays after that don't count against the score
    if (result.made && !p.made && result.eye) p.eye = true; // made with a Red Eye: complete, but left out of the score
    if (result.made) p.made = true;
    rec.at = part; rec.tries = (rec.tries || 0) + 1;
    const tryNo = rec.tries;
    if (!result.made && tryNo < maxTries) return { kind, next: 'retry', tryNo };
    rec.at = part + 1; rec.tries = 0;
    if (rec.at >= n) { rec.done = true; return { kind, next: 'done', tryNo }; }
    return { kind, next: 'shot', tryNo };
  }

  // Legends: three tries a calendar day until beaten (Jay, 2026-11-26; it was two). Once beaten she is not played again (Jay, 2026-11-28); `left` after that matters only in review.
  const TRIES = 3;
  function legendState(rec, day) {
    const g = (rec && rec.legend) || {};
    return { beaten: !!g.wonDay, left: g.wonDay ? TRIES : Math.max(0, TRIES - (g.day === day ? g.used || 0 : 0)) };
  }
  // Call when a match starts (walking out counts as a lost try) and again when it ends.
  function legendStart(rec, day) {
    const g = rec.legend = rec.legend || {};
    if (g.day !== day) { g.day = day; g.used = 0; }
    g.used++; g.firstDay = g.firstDay || day; rec.plays = (rec.plays || 0) + 1;
    if (!g.wonDay) g.taken = (g.taken || 0) + 1; // matches until she is beaten, for the score
  }
  function legendEnd(rec, day, won) {
    const g = rec.legend = rec.legend || {};
    if (won) { g.wins = (g.wins || 0) + 1; g.wonDay = g.wonDay || day; } else g.losses = (g.losses || 0) + 1;
  }

  // One side room opens for each legend beaten. The order is Jay's (2026-11-27, replacing his 11/26 ruling): "Let's make the bowling
  // lane challenge the last one. Let's make the masse challenge the first one and the 3 cushion challenge in the middle."
  // So Jean B (table 7) opens the post office (masse cue), Ralph (table 14) the grocery store (caroms and three cushion),
  // Mr. Morales (table 21) the bowling alley (break cue). The numbers are the legends' tables.
  const ROOM_AFTER = { post: 7, grocery: 14, bowl: 21 };
  // recs: door -> record. Returns { post, grocery, bowl }, each true once its legend is beaten. A room stays open after that.
  function roomsOpen(recs) {
    const open = {};
    for (const room in ROOM_AFTER) open[room] = !!(((recs[ROOM_AFTER[room]] || {}).legend || {}).wonDay);
    return open;
  }

  // First-try results for every shot on a table: 'made', 'missed', or '' while not tried yet. One entry per shot;
  // a legend's table is one entry; a table that can't be scored (coming) has none.
  // A legend counts as made on the first try when she is beaten on the first day played, on any of that day's tries.
  function firsts(rec, shot, day) {
    if (shot.coming) return [];
    if (shot.match) {
      const g = rec && rec.legend; if (!g || !g.firstDay) return [''];
      if (g.wonDay) return [g.wonDay === g.firstDay ? 'made' : 'missed'];
      return [g.firstDay !== day || g.used >= TRIES ? 'missed' : ''];
    }
    norm(rec);
    return Array.from({ length: shot.parts ? shot.parts.length : 1 }, (_, i) => {
      const f = rec && rec.parts && rec.parts[i] && rec.parts[i].first;
      return f ? (f.made ? 'made' : 'missed') : '';
    });
  }
  // Check marks (Jay, 2026-11-27): a shot counts as made when it is made within its tries on ANY visit, not only on the first try,
  // so a player can come back to a table and earn the check. 'made', 'missed' (tried, not made yet) or ''. A legend counts once beaten, any day.
  // firsts() above still keeps the first tries (the feathers and the server's first-try results use them).
  function checks(rec, shot) {
    if (shot.coming) return [];
    if (shot.match) { const g = rec && rec.legend; return [!g || !g.firstDay ? '' : g.wonDay ? 'made' : 'missed']; }
    norm(rec);
    return Array.from({ length: shot.parts ? shot.parts.length : 1 }, (_, i) => {
      const p = rec && rec.parts && rec.parts[i];
      return !p || !p.first ? '' : p.made ? 'made' : 'missed';
    });
  }
  // Shots taken for each shot on a table, for the score: tries until it was first made, and at least 1 (a shot never tried counts as one miss).
  function taken(rec, shot) {
    if (shot.coming) return [];
    if (shot.match) { const g = (rec && rec.legend) || {}; return [Math.max(1, g.taken || (g.wins || 0) + (g.losses || 0))]; }
    norm(rec);
    return Array.from({ length: shot.parts ? shot.parts.length : 1 }, (_, i) => {
      const p = rec && rec.parts && rec.parts[i];
      return Math.max(1, (p && (p.taken || p.plays)) || 0);
    });
  }
  // The player's numbers. recs: door -> record. It counts SHOTS (five on a five-shot day), not tables.
  // share = shots made within their tries out of the scored shots open so far; mark = the 80, 90 or 100 line reached.
  function summary(shots, recs, open, day) {
    let scored = 0, played = 0, made = 0, plays = 0, shotsTaken = 0, scoreMade = 0;
    for (const s of shots) {
      const r = recs[s.door] || {}; plays += r.plays || 0;
      if (s.door > open) continue;
      const eye = i => !!(r.parts && r.parts[i] && r.parts[i].eye);
      checks(r, s).forEach((f, i) => { scored++; if (f) played++; if (f === 'made') { made++; if (!eye(i)) scoreMade++; } });
      taken(r, s).forEach((t, i) => { if (!eye(i)) shotsTaken += t; });
    }
    const share = scored ? made / scored : 0, pct = Math.round(share * 100);
    // score: shots made ÷ shots taken (Jay, 2026-11-27), what the secret endings will go by. Every shot on the first try = 1.
    // A shot made with a Red Eye counts toward complete and the 80/90/100 bar, but neither as made nor taken in the score (DEFAULT, Claude, 2026-12-03).
    const score = shotsTaken ? scoreMade / shotsTaken : 0;
    return { scored, played, made, plays, share, pct, mark: [100, 90, 80].find(m => share * 100 >= m) || 0, shotsTaken, score };
  }

  // Which ending a player has earned (Jay, 2026-11-27, relayed by the mobile testing session). Complete = every table 1 to 25 made at some point, coming
  // back to a day counts, and every legend beaten; the side rooms are optional and do not count. Not complete = null: no ending and no discount code.
  // The ending is ranked against a fixed score (summary().score, made ÷ shots taken), never against other players.
  // The cutoffs are Jay's numbers (2026-11-27, night): Santa Chucky at 0.80 or higher, The Miz at 0.60 or higher, the regular ending below that.
  // A table that is not built yet (coming) cannot be made, so nobody is complete until table 25 is built.
  const ENDING_AT = { chucky: .8, miz: .6 };
  function ending(shots, recs) {
    if (!shots.every(s => !s.coming && checks(recs[s.door] || {}, s).every(c => c === 'made'))) return null;
    const score = summary(shots, recs, Infinity).score;
    return score >= ENDING_AT.chucky ? 'chucky' : score >= ENDING_AT.miz ? 'miz' : 'regular';
  }

  // Table 25 (Jay, 2026-11-27): "Table 25 opens only when all other tables have been completed (excluding the side challenges, those are options but the
  // rewards help you)." Returns how many of the other tables are not completed yet: 0 means table 25 is open. A table that is not built (coming) counts as
  // not completed. DEFAULT (the mobile testing session's reading): the date lock still applies on top, so 25 opens no earlier than Dec 25.
  function tablesLeft(shots, recs) {
    return shots.filter(s => s.door < shots.length && (s.coming || !checks(recs[s.door] || {}, s).every(c => c === 'made'))).length;
  }

  // Legend tables (Jay, 2026-12-01): "unless they complete the previous week of challenges, they don't get to see that Legend match... they can't see the
  // second or 3rd Legend matches unless the previous week's challenges are complete AND the other legends matches are complete." Whether they play on the
  // day or start late. Returns '' when the table is open, else the sentence to show; a table not built (coming) is never complete. Wording is a DEFAULT.
  function legendLock(shots, recs, door) {
    const left = shots.filter(s => s.door < door && (s.door >= door - 6 || s.legend) && !complete(recs[s.door] || {}, s)).map(s => s.door);
    if (!left.length) return '';
    const list = left.length > 1 ? left.slice(0, -1).join(', ') + ' and ' + left[left.length - 1] : left[0];
    return `Finish the week before${door > 7 ? ' and beat the legends before' : ''} to meet this legend. Still to finish: table${left.length > 1 ? 's' : ''} ${list}.`;
  }

  // Red Eye (Jay, 2026-12-03): a reward earned once per table, Dec 8 on. Tables 8 to 12: all five shots made on the first try (a perfect day).
  // 13: the whole rack against the ghost. 14: Ralph beaten in the first match. 15 to 18: the table's bonus mark. A try that used a Red Eye earns none.
  // rec: the table's saved record after this try; o: the finished try (none for a legend). Spent one at a time, any table but 25 (DEFAULT).
  function earnsEye(shot, rec, o) {
    const d = shot.door;
    if (d >= 8 && d <= 12) return firsts(rec, shot).every(f => f === 'made') && !Object.values(rec.parts || {}).some(p => p.eye);
    if (d === 13) return !!(o && o.full && !o.eye);
    if (d === 14) return !!(rec.legend && rec.legend.wonDay && rec.legend.taken === 1);
    return d >= 15 && d <= 20 && !!(o && o.extra && !o.eye); // 19 and 20 have bonus marks since the easing (2026-12-03)
  }
  const eyesLeft = e => Object.keys((e && e.got) || {}).length - ((e && e.used) || 0);
  const api = { earnsEye, eyesLeft, legendLock, YEAR, openCount, dayKey, session, SHOT_TRIES, norm, complete, dayState, recordShot, legendState, legendStart, legendEnd, firsts, checks, taken, summary, ENDING_AT, ending, tablesLeft, TRIES, ROOM_AFTER, roomsOpen };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Progress = api;
})(this);
