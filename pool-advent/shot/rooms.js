// Side room content shared by the page and the tests. The post office: three masse shots. The white has to curve
// around the blockers and touch the red 3 before it touches anything else: no blocker, no cushion first. The last two shots have no
// guide line (noGuide) and the red 3 hangs in a pocket: it has to go in (pot).
(function (root) {
  'use strict';
  const MASSE = [
    { name: 'A gentle bend', cue: [25, 86], target: 3, balls: [[3, 30, 52], [8, 26, 72], [5, 22.5, 72]] },
    { name: 'Around the corner', cue: [12, 84], target: 3, balls: [[3, 30, 66], [8, 17, 78], [5, 19.5, 76.5], [6, 14.5, 79.5]] },
    { name: 'The hook', cue: [25, 50], target: 3, balls: [[3, 33, 54], [8, 27.6, 49], [5, 27.6, 51.6], [6, 27.6, 46.4], [2, 25, 46.6]] },
    // Jay, 2026-11-29 (late): "3 shots with guide lines. After that we need the player to make 2 shots on their own. Both will have balls hanging in
    // the pocket." So the two below have no guide line (noGuide) and the red 3 has to go in (pot), with the white still on the table.
    // "One will be far away... move both the cue ball and eight ball back from the 3": the 3 hangs in the top right corner, the white 65 inches back,
    // the 8 near the white and partly across the line. About 0.8% of scanned strokes make it, from 15 degrees of cue height; none with a level cue.
    { name: 'The long one', cue: [18.91, 60.01], target: 3, pot: true, noGuide: true, balls: [[3, 48.1, 1.9], [8, 25.2, 50.85]] },
    // "let's have the cue ball on the long rail and you're hooked on shooting a ball in the side pocket that's hanging and we masse it". The white is
    // on the left long rail and the 3 hangs in the RIGHT side pocket (about 0.7% make it). Claude's pick: with the 3 in the side pocket on the white's
    // own rail and a ball on that rail between them, 0.1 to 0.2% made it, several times harder than the shot Jay called "very hard" (0.5%).
    { name: 'Off the rail', cue: [1.6, 78], target: 3, pot: true, noGuide: true, balls: [[3, 48.5, 50], [8, 10.96, 74.16]] }
  ];
  // made: the white's first contact is the target, before any cushion
  // Why a stroke didn't count, in a few words for the player ('' = made). shot: a MASSE entry, or just the target's number (the guide line's check).
  // A pot shot also needs the target in a pocket and the white still on the table (Jay, 2026-11-29: "I made the shot and scratched" and was not told why).
  const masseWhy = (st, shot) => { const t = typeof shot === 'object' ? shot.target : shot, f = st.touch[0];
    if (!f) return 'Missed everything.';
    if (f[0] !== t) return `The ${f[0]} was hit first.`;
    if (f[1] !== 0 && !shot.pot) return 'Cushion first.'; // on the two pocket shots a cushion first is fine (Jay, 2026-11-30: "if you hit the rail and make it, that should count")
    if (shot.pot && st.balls[0].down) return 'Scratch.';
    if (shot.pot && !st.balls.find(b => b.n === t).down) return `The ${t} stayed up.`;
    return ''; };
  const masseMade = (st, shot) => !masseWhy(st, shot);
  const api = { MASSE, masseMade, masseWhy };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Rooms = api;
})(this);
