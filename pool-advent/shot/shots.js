// The 25 tables in the hall (table 25, Christmas Day, is a placeholder added at the bottom of this file) (code and saved data still say 'door'). cue/balls in table inches (vertical table, 50 x 100; the shooter stands at the bottom).
// pocket: 0 TL, 1 TR, 2 BL, 3 BR, 4 left side, 5 right side.
// Optional: first (ball that must be hit first; null = any), also ([[ball, pocket]] that must drop too),
// zone ([x, y, r] where the cue ball has to stop), minRails (cue ball rails), aimAt (a point on a working line, for tests).
// run: keep shooting in rotation; inHand: true (anywhere) or 'kitchen'; win: a ball that ends the run early; bonus: points for clearing.
// brk: 8, 9 or 10 racks a full game and breaks. Difficulty climbs through the month; `node test-engine.js` checks every one can be made.
(function (root) {
  // Door 24's game. Jay picks 8, 9 or 10-ball by mid-December; the rack, rules, solver and tests all follow this one number.
  const BREAK_GAME = 9;
  const RUN = 'Lowest ball first, any pocket. Keep shooting while they drop.';
  const GEOM = [
    // 1-6: single shots
    { title: 'The 1 in the corner', call: 'Call: the 1 in the top left corner. Straight in.', cue: [30, 30], balls: [[1, 12, 12]], target: 1, pocket: 0 },
    { title: 'Soft into the side', call: 'Call: the 2 in the left side pocket. Too hard and the jaws spit it out.', cue: [30, 78], balls: [[2, 7, 53]], target: 2, pocket: 4 },
    { title: 'All the way down', call: 'Call: the 3 in the right side pocket, from the far end.', cue: [25, 92], balls: [[3, 46, 52]], target: 3, pocket: 5 },
    { title: 'The cut', call: 'Call: the 4 in the top left corner. Cut it.', cue: [30, 55], balls: [[4, 8, 30]], target: 4, pocket: 0 },
    { title: 'Frozen on the rail', call: 'Call: the 5 in the top right corner. It’s touching the rail.', cue: [40, 60], balls: [[5, 48.87, 25]], target: 5, pocket: 1 },
    { title: 'Stop it cold', call: 'Call: the 6 in the top right corner. Roll it and the cue ball follows it in.', cue: [24, 26], balls: [[6, 40, 10]], target: 6, pocket: 1 },
    // 7-12: single shots with a twist (bank, kick, combo, gap, draw to a ring, thin cut)
    { title: 'The 7 for the match', call: 'Call: the 7 in the top left corner, banked off the right rail.', cue: [15, 42], balls: [[7, 35, 30]], target: 7, pocket: 0, aimAt: [32.96, 30.95] },
    { title: 'Go around it', call: 'Call: the 1 in the top left corner. The 4 is in the way, so kick it off a rail.', cue: [30, 85], balls: [[4, 15.4, 40], [1, 3.6, 3.6]], target: 1, pocket: 0, aimAt: [17.84, 57.57] },
    { title: 'Pass it on', call: 'Call: the 2 in the top left corner. Hit the 1 first and let the 1 push the 2 in.', cue: [24, 45], balls: [[1, 13.5, 19.2], [2, 10, 14]], target: 2, pocket: 0, first: 1, aimAt: [13.14, 17.03] },
    { title: 'Thread it', call: 'Call: the 5 in the top right corner, through the gap. Touch the 2 or the 7 first and it’s a miss.', cue: [12, 85], balls: [[2, 20.5, 61], [7, 28.3, 61], [5, 40, 30]], target: 5, pocket: 1 },
    { title: 'Bring it back', call: 'Call: the 4 in the top right corner, and draw the cue ball back into the gold ring.', cue: [27.4, 27.6], balls: [[4, 40, 12]], target: 4, pocket: 1, zone: [19.9, 36.9, 4] },
    { title: 'Thin as ice', call: 'Call: the 1 in the top right corner. Just clip it.', cue: [20, 50], balls: [[1, 40, 4]], target: 1, pocket: 1 },
    // 13-18: runs. Hit the lowest ball first, any pocket, keep shooting while balls drop.
    { title: 'One, then two', call: 'Run the 1 and the 2. ' + RUN, cue: [26, 72], balls: [[1, 14, 42], [2, 38, 28]], run: true },
    { title: 'Leave yourself a shot', call: 'Run the 1, 2 and 3. Where the cue ball stops is your next shot. ' + RUN, cue: [25, 82], balls: [[1, 13, 62], [2, 36, 38], [3, 18, 16]], run: true },
    { title: 'Ball in hand', call: 'Run the 1, 2 and 3. ' + RUN, cue: [25, 75], balls: [[1, 40, 22], [2, 10, 76], [3, 30, 50]], run: true, inHand: true },
    { title: 'The split', call: 'Call: the 1 in the top left corner and the 2 in the top right. Hit them both at once.', cue: [25, 75], balls: [[1, 23.875, 40.2], [2, 26.125, 40.2]], target: 1, pocket: 0, also: [[2, 1]], first: null },
    { title: 'Off the rail', call: 'Run the 1, 2 and 3. The 1 is on the rail. ' + RUN, cue: [30, 62], balls: [[1, 3.6, 34], [2, 44, 72], [3, 24, 10]], run: true },
    { title: 'Kick, then run', call: 'Run the 1, 2 and 3. The 3 hides the 1, so kick the first one off a rail. ' + RUN, cue: [20, 85], balls: [[3, 31.8, 46.4], [1, 45, 6], [2, 10, 60]], run: true, aimAt: [33.11, 58.01], pocket: 1 },
    // 19-23: longer runs and a money ball
    { title: 'Four in a row', call: 'Run the 1 through 4. ' + RUN, cue: [25, 75], balls: [[1, 10, 20], [2, 40, 40], [3, 15, 65], [4, 42, 85]], run: true, inHand: true },
    { title: 'Standing room only', call: 'Run the 1 through 5. ' + RUN, cue: [25, 90], balls: [[1, 30, 70], [2, 8, 45], [3, 42, 30], [4, 20, 15], [5, 35, 8]], run: true },
    { title: 'The long run', call: 'The last six of a 9-ball rack: run the 4 through the 9. The 9 wins it any time. ' + RUN, cue: [25, 75], balls: [[4, 12, 30], [5, 38, 22], [6, 25, 55], [7, 8, 80], [8, 44, 70], [9, 26, 12]], run: true, inHand: true, win: 9, bonus: 3 },
    { title: 'The money ball', call: 'Call: the 9 in the top left corner. Hit the 1 first and send it into the 9.', cue: [34, 52], balls: [[1, 13.2, 19.6], [9, 6.5, 9.5], [3, 40, 20], [6, 30, 75]], target: 9, pocket: 0, first: 1 },
    { title: 'Dress rehearsal', call: 'Run the 1 through 6, no ball in hand. ' + RUN, cue: [25, 88], balls: [[1, 18, 72], [2, 40, 55], [3, 10, 40], [4, 30, 30], [5, 44, 12], [6, 12, 8]], run: true, bonus: 3 },
    // 24: Break and Run
    { title: 'Break and run', call: '', brk: BREAK_GAME, inHand: 'kitchen', cue: [25, 88], balls: [], bonus: 6 }
  ];
  const GAME_CALL = {
    9: '9-ball. Place the cue ball behind the line and break. Then run the table: hit the lowest ball first every time, and the 9 wins it.',
    10: '10-ball. Place the cue ball behind the line and break. Then run the table: hit the lowest ball first every time, and the 10 wins it.',
    8: '8-ball. Place the cue ball behind the line and break. Your group is the first ball you make after the break. Clear it, then make the 8 where you aim it.'
  };
  GEOM[23].call = GAME_CALL[BREAK_GAME];
  const STORY = root.STORY || (typeof require !== 'undefined' ? require('./story.js').STORY : {});
  const SHOTS = GEOM.map((g, i) => Object.assign({ id: 'd' + (i + 1), door: i + 1 }, g, STORY[i + 1]));
  // Legend nights (the Sundays) and Christmas Eve: no practice shot (Vincent: "a practice shot on occasion").
  // Real names are never shown. Legend nights are days 7, 14 and 21 (Jay's redesign, 2026-11-26; they were 6, 13 and 20).
  // Tables 7, 14 and 21 are matches (shot/match.js; bot names the legend there). Each was once a placeholder that couldn't be
  // played or scored. Each keeps its old shot underneath for the engine tests only.
  for (const d of [7, 14, 21]) SHOTS[d - 1].legend = true;
  SHOTS[6].match = { name: 'Jean B', bot: 'jean', game: 9, race: 3, call: '9-ball. First to win 3 games.' };
  // Ralph (Jay, 2026-12-01): straight pool to 30. The rules lines and the win line are Claude's wording (DEFAULT); Jay's rules are in match.js.
  SHOTS[13].match = { name: 'Ralph', bot: 'ralph', game: 'straight', race: 30, him: 'him', he: 'He', call: 'Straight pool. First to 30 points.',
    rules: ['Call a ball and a pocket. If that ball goes in that pocket, any way at all, it counts, and so does every other ball that drops. The call follows your aim; tap CALL to call another ball or pocket.', 'Tap SAFETY to play safe. A safety still has to be a legal hit (a ball, then a rail), or it costs 1.',
      'Every ball you make is a point. A foul costs 1; three fouls in a row cost 15 more.', 'When 14 are down they go back up. The last ball and the cue ball stay where they are.',
      'The opening break is a safety break: two balls and the cue ball have to reach a rail.'],
    beat: 'Ralph unscrews his cue and shakes your hand.' };
  // Mr. Morales (Jay, 2026-12-01): one pocket, first to win 2 games, a SAFETY button as on table 14 (a safety that is not a legal hit costs a ball).
  // Built 2026-12-02; the rules lines and the win line are Claude's wording (DEFAULT); the rules themselves are in match.js, above oneBreak.
  SHOTS[20].match = { name: 'Mr. Morales', bot: 'morales', game: 'one', race: 2, him: 'him', he: 'He', call: 'One pocket. First to win 2 games.',
    rules: ['The breaker’s pocket is the top corner on the side they break from. The other player gets the other top corner. Yours has the gold ring.',
      'A ball in your pocket counts for you, a ball in his counts for him, whoever makes it. Any other pocket: the ball goes back on the spot.',
      'Make one in your pocket and you shoot again. First to 8 balls wins the game.',
      'Tap SAFETY to play safe: your turn ends whatever drops. It still has to be a legal hit (a ball, then a rail), or it costs a ball.',
      'A foul costs one ball: one of yours goes back on the spot, or you owe it. Three fouls in a row lose the game.'],
    beat: 'Mr. Morales nods, slowly, and starts taking his cue apart.' };
  for (const d of [7, 14, 21]) SHOTS[d - 1].noPractice = true;
  // The redesigned days (Jay, 2026-11-26): five different shots on one theme, three tries at each. So far: day 1.
  // Per shot: hints = [after one miss, after two]. win = the band of the power bar that makes it with the saved stroke's spin
  // (the third try draws it). trap = pulls where a center-ball hit pots the ball and scratches. danger = the pocket the cue ball
  // scratches in. The saved strokes are in solves.json under "day.shot"; `node day-test.js` proves every number here.
  const DAYS = {
    1: { title: 'Scratch traps', line: 'Make the ball. Keep the cue ball out of the pockets.', parts: [
      { title: 'Easy does it', call: 'The 1 in the left side pocket. Keep the cue ball on the table.', cue: [20, 57.8], balls: [[1, 5, 49.9]], target: 1, pocket: 4,
        win: [.18, .53], trap: [.6, .7, .8], danger: 0, hints: ['Too hard, and the cue ball runs up to the corner pocket.', 'Center ball. Pull the bar about a third of the way.'] },
      { title: 'Stop it at the side', call: 'The 2 in the left side pocket. Don’t follow it in.', cue: [39.4, 38], balls: [[2, 14.6, 45.5]], target: 2, pocket: 4,
        win: [.30, 1], trap: [.4, .5, .6], danger: 4, hints: ['Hit low on the cue ball and it stops where the 2 was.', 'Low on the cue ball. Any pull from a third of the bar up.'] },
      { title: 'Bend the path', call: 'The 3 in the top left corner. Mind the far corner.', cue: [14.3, 18], balls: [[3, 7, 4.2]], target: 3, pocket: 0,
        win: [.17, .92], trap: [.6, .7], danger: 3, hints: ['Hard with center ball, the cue ball runs the whole table into the far corner.', 'A little high on the cue ball bends it away. Or just shoot soft.'] },
      { title: 'Draw it back', call: 'The 4 in the top right corner, from way back. Don’t follow it in.', cue: [24.9, 35], balls: [[4, 45.2, 6.1]], target: 4, pocket: 1,
        win: [.48, 1], trap: [.4, .6, .8], danger: 1, hints: ['Center ball follows it in at almost any speed. Hit low.', 'Low on the cue ball, and pull at least half the bar.'] },
      { title: 'Cut it in the side', call: 'The 5 in the right side pocket. The corner wants your cue ball.', cue: [24.9, 54.3], balls: [[5, 37, 46.8]], target: 5, pocket: 5,
        win: [.34, .74], trap: [.5, .6, .7], danger: 1, hints: ['Off this cut the cue ball heads for the top right corner. Hit low to hold it back.', 'Very low on the cue ball, about half the bar.'] }
    ] },
    2: { title: "Follow", line: "Hit high. Roll the cue ball on into the zone.", parts: [
      { title: "Roll on", call: 'The 1 in the top right corner. Follow it: roll the cue ball on into the zone.', cue: [35,35.4], balls: [[1,40.8,23.4]], target: 1, pocket: 1, zone: [36.3,5.8,11.2],
        win: [0.35,0.68], hints: ["Hit high on the cue ball. It keeps rolling after the hit."] },
      { title: "Off one rail", call: 'The 2 in the bottom right corner. Follow it: roll the cue ball on into the zone.', cue: [41.3,79], balls: [[2,45,91.7]], target: 2, pocket: 3, zone: [26.5,74.6,11.2],
        win: [0.46,0.83], hints: ["Hit high on the cue ball. It keeps rolling after the hit."] },
      { title: "Two rails round", call: 'The 3 in the bottom left corner. Follow it: roll the cue ball on into the zone.', cue: [28.2,76.6], balls: [[3,11.5,91.8]], target: 3, pocket: 2, zone: [9.9,74.4,11.6],
        win: [0.51,0.91], hints: ["Hit high on the cue ball. It keeps rolling after the hit."] },
      { title: "Up to the far end", call: 'The 4 in the left side pocket. Follow it: roll the cue ball on into the zone.', cue: [17.5,64.6], balls: [[4,5.1,53.6]], target: 4, pocket: 4, zone: [15.9,9.1,9.9],
        win: [0.45,0.69], hints: ["Hit high on the cue ball. It keeps rolling after the hit."] },
      { title: "The long follow", call: 'The 5 in the left side pocket. Follow it: roll the cue ball on into the zone.', cue: [28.4,57.4], balls: [[5,10.1,54.8]], target: 5, pocket: 4, zone: [41.1,92.5,9.8],
        win: [0.46,0.73], hints: ["Hit high on the cue ball. It keeps rolling after the hit."] }
    ] },
    3: { title: "Draw", line: "Hit low. Bring the cue ball back into the zone.", parts: [
      { title: "Pull it back", call: 'The 1 in the right side pocket. Draw the cue ball back into the zone.', cue: [27.6,70.2], balls: [[1,37.8,61.7]], target: 1, pocket: 5, zone: [0,73.8,28.9,100],
        win: [0.51,0.79], hints: ["Hit low on the cue ball. It comes back after the hit."] },
      { title: "Draw off the cut", call: 'The 2 in the left side pocket. Draw the cue ball back into the zone.', cue: [27.4,41.6], balls: [[2,14.2,47.9]], target: 2, pocket: 4, zone: [20.1,75.4,50,100],
        win: [0.49,0.77], hints: ["Hit low on the cue ball. It comes back after the hit."] },
      { title: "Back across", call: 'The 3 in the left side pocket. Draw the cue ball back into the zone.', cue: [31.6,54.3], balls: [[3,17.8,48.9]], target: 3, pocket: 4, zone: [30.6,0,50,36.9],
        win: [0.47,0.69], hints: ["Hit low on the cue ball. It comes back after the hit."] },
      { title: "Up the table", call: 'The 4 in the left side pocket. Draw the cue ball back into the zone.', cue: [21.4,60.9], balls: [[4,8.1,52]], target: 4, pocket: 4, zone: [22.7,0,50,20.2],
        win: [0.5,0.74], hints: ["Hit low on the cue ball. It comes back after the hit."] },
      { title: "The full-table draw", call: 'The 5 in the bottom left corner. Draw the cue ball back into the zone.', cue: [21.4,88.7], balls: [[5,9.2,93.6]], target: 5, pocket: 2, zone: [19.9,0,50,26.1],
        win: [0.56,0.77], hints: ["Hit low on the cue ball. It comes back after the hit."] }
    ] },
    4: { title: "Left and right english", line: "Side spin changes where the cue ball goes off a cushion.", parts: [
      { title: "Along the rail", call: 'The 1 in the bottom left corner. Use side spin to bring the cue ball into the zone.', cue: [18.5,86.2], balls: [[1,11.6,94.8]], target: 1, pocket: 2, zone: [0,23.5,10,89.5],
        win: [0.3,0.55], hints: ["Hit the right side of the cue ball. Side spin changes the angle off the cushion."] },
      { title: "Right side", call: 'The 2 in the top right corner. Use side spin to bring the cue ball into the zone.', cue: [14.6,16.5], balls: [[2,24.2,9]], target: 2, pocket: 1, zone: [38.2,15.6,50,73.6],
        win: [0.37,0.65], hints: ["Hit the right side of the cue ball. Side spin changes the angle off the cushion."] },
      { title: "Left side", call: 'The 3 in the bottom right corner. Use side spin to bring the cue ball into the zone.', cue: [25.1,65.7], balls: [[3,42.6,94.5]], target: 3, pocket: 3, zone: [42.4,27.4,50,88.4],
        win: [0.38,0.71], hints: ["Hit the left side of the cue ball. Side spin changes the angle off the cushion."] },
      { title: "Up the table", call: 'The 4 in the bottom right corner. Use side spin to bring the cue ball into the zone.', cue: [35.6,81], balls: [[4,45.1,89.5]], target: 4, pocket: 3, zone: [0.8,0,50,35.5],
        win: [0.55,0.9], hints: ["Hit the left side of the cue ball. Side spin changes the angle off the cushion."] },
      { title: "Back down the table", call: 'The 5 in the right side pocket. Use side spin to bring the cue ball into the zone.', cue: [13.7,49.2], balls: [[5,26,45.9]], target: 5, pocket: 5, zone: [0,61.6,24,100],
        win: [0.62,0.88], hints: ["Hit the right side of the cue ball. Side spin changes the angle off the cushion."] }
    ] },
    // Table 5 was rebuilt on 2026-11-27 (Jay, after playing it: "Challenge 5 is too easy. The balls are pretty much in front of the pocket each time."). The balls were
    // 4 to 9 inches from a pocket; now every ball is 11 to 22 inches out. Layouts found by search and kept only where the careful model player still clears 40% or more.
    5: { title: "Run three", line: "Three balls in order. Spin gets you from ball to ball.", parts: [
      { title: "Three in a row", call: 'Run the 1, 2 and 3 in order, any pocket. Use spin to get from ball to ball.', cue: [34.6,60.8], balls: [[1,40.1,54.7],[2,11,49.8],[3,37.9,94.9]], run: true,
        hints: ["Shoot the 1 plain. The spin comes later: find the next ball before every shot."] },
      { title: "Come back for it", call: 'Run the 1, 2 and 3 in order, any pocket. Use spin to get from ball to ball.', cue: [17.3,23.2], balls: [[1,8.3,19],[2,36.7,16.5],[3,19.2,5.1]], run: true,
        hints: ["Start with follow: hit the 1 high so the cue ball rolls on toward the 2."] },
      { title: "Set up the last one", call: 'Run the 1, 2 and 3 in order, any pocket. Use spin to get from ball to ball.', cue: [37.6,79], balls: [[1,14.1,95.6],[2,4,84.2],[3,36.6,95]], run: true,
        hints: ["Shoot the 1 plain. The spin comes later: find the next ball before every shot."] },
      { title: "Round the table", call: 'Run the 1, 2 and 3 in order, any pocket. Use spin to get from ball to ball.', cue: [13.4,22.6], balls: [[1,12.9,32.3],[2,14.5,44.6],[3,20.9,51.1]], run: true,
        hints: ["Start with follow: hit the 1 high so the cue ball rolls on toward the 2."] },
      { title: "Both ways", call: 'Run the 1, 2 and 3 in order, any pocket. Use spin to get from ball to ball.', cue: [23.9,34.7], balls: [[1,40.2,13.9],[2,22.6,7.1],[3,35.9,5.5]], run: true,
        hints: ["Shoot the 1 plain. The spin comes later: find the next ball before every shot."] }
    ] },
    6: { title: "Run four", line: "Four balls in order. Same idea, one more ball.", parts: [
      { title: "Four pockets", call: 'Run the 1 through 4 in order, any pocket. Use spin to get from ball to ball.', cue: [33.4,64.3], balls: [[1,3.8,9.6], [2,44.7,3.8], [3,6,50.4], [4,44.9,52.7]], run: true,
        hints: ["Start with follow: hit the 1 high so the cue ball rolls on toward the 2."] },
      { title: "Come back for it", call: 'Run the 1 through 4 in order, any pocket. Use spin to get from ball to ball.', cue: [27.5,71.1], balls: [[1,46.3,53.4], [2,7.2,3.4], [3,3.3,47.2], [4,6,92.4]], run: true,
        hints: ["Start with draw: hit the 1 low so the cue ball comes back for the 2."] },
      { title: "Follow twice", call: 'Run the 1 through 4 in order, any pocket. Use spin to get from ball to ball.', cue: [18.5,47.1], balls: [[1,7,48.4], [2,44.2,46.1], [3,42.4,4.5], [4,3.9,8.5]], run: true,
        hints: ["Shoot the 1 plain. The spin comes later: find the next ball before every shot."] },
      { title: "Follow at both ends", call: 'Run the 1 through 4 in order, any pocket. Use spin to get from ball to ball.', cue: [33.8,61.1], balls: [[1,44.5,97], [2,5.4,50.9], [3,45.5,50.1], [4,44.2,7.1]], run: true,
        hints: ["Start with follow: hit the 1 high so the cue ball rolls on toward the 2."] },
      { title: "Follow first, then think", call: 'Run the 1 through 4 in order, any pocket. Use spin to get from ball to ball.', cue: [21.7,79.1], balls: [[1,43.8,5.9], [2,6,47.2], [3,43.5,48.7], [4,7.6,4.5]], run: true,
        hints: ["Start with follow: hit the 1 high so the cue ball rolls on toward the 2."] }
    ] },
    8: { title: "Combinations", line: "Hit one ball into another.", parts: [
      { title: "The simple combination", call: "The 2 in the top left corner. Hit the 1 first and let it push the 2 in.", cue: [11.3,30.6], balls: [[1,6.7,10.8], [2,5.3,7.7]], target: 2, pocket: 0, first: 1, win: [0.23,1], hints: ["Line up the 1 with the far side of the 2, the side away from the pocket."] },
      { title: "Into the side", call: "The 2 in the right side pocket, off the 1.", cue: [22,47], balls: [[1,41.6,52.2], [2,45.7,51.4]], target: 2, pocket: 5, first: 1, win: [0.22,0.71], hints: ["Find the spot on the 2 that sends it to the pocket. Send the 1 to that spot."] },
      { title: "Frozen together", call: "The 1 and 2 are touching. Hit the 1 and the 2 goes to the bottom right corner.", cue: [24.9,75.9], balls: [[1,46.9,89.6], [2,47.3,91.9]], target: 2, pocket: 3, first: 1, win: [0.23,0.83], hints: ["Touching balls go along the line through both of them. Almost any hit on the 1 works."] },
      { title: "Three in a line", call: "The 3 in the top left corner: cue ball to the 1, the 1 to the 2, the 2 to the 3.", cue: [32.1,26.8], balls: [[1,12,6.4], [2,8.2,4.4], [3,5.3,3.4]], target: 3, pocket: 0, first: 1, win: [0.27,1], hints: ["Work backwards from the pocket: where the 3 must be hit, then the 2, then the 1."] },
      { title: "The long combination", call: "The 2 in the bottom right corner, off the 1. They are far apart.", cue: [39.2,68.4], balls: [[1,44.5,79.8], [2,46.6,89.7]], target: 2, pocket: 3, first: 1, win: [0.26,0.95], hints: ["The further apart they are, the truer the 1 has to run. Use the AIM bar."] }
    ] },
    9: { title: "Kicks", line: "Off a cushion first. The guide line runs on through the cushion.", parts: [
      { title: "Off the side rail", call: "The 1 in the bottom right corner. The 5 is in the way: go off the right cushion first.", cue: [38.6,69.2], balls: [[1,47.1,95.3], [5,42.1,80]], target: 1, pocket: 3, kick: true, win: [0.23,0.47], hints: ["Aim at the cushion, not the ball. Watch where the dotted line comes off it."] },
      { title: "The other side", call: "The 1 in the bottom left corner. Kick it in off the left cushion.", cue: [9,56.6], balls: [[1,3.5,94.4], [5,5.3,81.9]], target: 1, pocket: 2, kick: true, win: [0.25,0.48], hints: ["Move the aim along the cushion until the dotted line runs into the 1."] },
      { title: "Off the end rail", call: "The 1 in the bottom right corner. Kick it in off the bottom cushion.", cue: [20.6,84.5], balls: [[1,43.3,96.9], [5,32.6,91.1]], target: 1, pocket: 3, kick: true, win: [0.28,0.43], hints: ["A soft pull. The line changes a little with speed, so pull the bar part way and watch it."] },
      { title: "Across to the side pocket", call: "The 1 in the right side pocket. Kick it in off the left cushion, all the way across.", cue: [8.9,29.8], balls: [[1,46.8,50.5], [5,33.2,43.1]], target: 1, pocket: 5, kick: true, win: [0.59,1], hints: ["A long kick. Pull firm and watch the line come off the cushion."] },
      { title: "The long kick", call: "The 1 in the top left corner. Kick it in off the right cushion.", cue: [41.5,22.1], balls: [[1,4.3,4], [5,27.5,15.3]], target: 1, pocket: 0, kick: true, win: [0.61,0.94], hints: ["Pull the bar to the speed you will use: the line shows the path at that speed."] }
    ] },
    10: { title: "Banks", line: "The ball goes in off a cushion. The gold line shows it coming off.", parts: [
      { title: "Cross side", call: "Bank the 6 off the left cushion into the right side pocket.", cue: [20.9,31.7], balls: [[6,9.5,33.8]], target: 6, pocket: 5, bank: true, win: [0.55,1], hints: ["The gold line shows the 6 coming off the cushion. Aim until it points at the pocket."] },
      { title: "Cross corner", call: "Bank the 1 off the left cushion into the bottom right corner.", cue: [16.4,74.8], balls: [[1,5,75.2]], target: 1, pocket: 3, bank: true, win: [0.46,0.99], hints: ["Banks want a firm pull. Pull the bar part way and watch the gold line."] },
      { title: "The other way", call: "Bank the 1 off the right cushion into the top left corner.", cue: [31.1,24.8], balls: [[1,42.3,20.6]], target: 1, pocket: 0, bank: true, win: [0.48,1], hints: ["Small moves. Use the AIM bar until the gold line points at the corner."] },
      { title: "Down the table", call: "Bank the 6 off the right cushion into the bottom left corner.", cue: [21.4,87.2], balls: [[6,36,85.4]], target: 6, pocket: 2, bank: true, win: [0.59,0.86], hints: ["A harder hit comes off the cushion straighter. Find the speed first, then the aim."] },
      { title: "From the end", call: "Bank the 4 off the left cushion into the top right corner.", cue: [21.9,16.9], balls: [[4,6.9,8.1]], target: 4, pocket: 1, bank: true, win: [0.45,1], hints: ["Firm pull, fine aim. The gold line is the 4 after the cushion."] }
    ] },
    11: { title: "Safeties", line: "Hit the ball, then hide the cue ball behind another one.", parts: [
      { title: "Tuck in behind", call: "A safety. Touch the 1, and leave the cue ball where it can’t see the 1.", cue: [14.2,34.6], balls: [[1,13.8,26.2], [5,11.9,23.4], [7,9.3,22.5]], first: 1, safe: 1, ring: [8.7,24.4,8], win: [0.13,0.29], hints: ["Soft. Let the cue ball roll into the gold ring, behind the 5 and the 7."] },
      { title: "Hold it back", call: "A safety. Hit the 1 and hide the cue ball from it.", cue: [7.2,38.3], balls: [[1,9.1,31], [5,13.9,24.9], [7,18,24.5]], first: 1, safe: 1, ring: [16.3,36.2,9], win: [0.25,0.42], hints: ["Low on the cue ball holds it near the gold ring while the 1 runs away."] },
      { title: "Roll up to the wall", call: "A safety. Hit the 1 and finish behind the 5 and the 7.", cue: [7.3,39.1], balls: [[1,17,61], [5,21.6,63.3], [7,24.2,62.2]], first: 1, safe: 1, ring: [22.3,61.2,5], win: [0.21,0.36], hints: ["Center ball and a soft pull. The cue ball rolls on to the wall and stops there."] },
      { title: "Draw into cover", call: "A safety. Hit the 1 and leave it nothing to shoot at.", cue: [17.6,35.1], balls: [[1,36.9,25], [5,40.5,25.8], [7,42.8,28.5]], first: 1, safe: 1, ring: [41.6,30.6,6.5], win: [0.22,0.38], hints: ["Low on the cue ball, soft. It has to stop inside the gold ring."] },
      { title: "Send it away", call: "A safety. Send the 1 down the table and hide the cue ball.", cue: [18.8,56.7], balls: [[1,25.2,50.2], [5,30.9,51.3], [7,33.2,53.8]], first: 1, safe: 1, ring: [30.3,59.8,9], win: [0.3,0.45], hints: ["A little more pull this time: the 1 has to travel, the cue ball has to stay."] }
    ] },
    12: { title: "Frozen to the rail", line: "Hit the ball and the cushion at the same moment.", parts: [
      { title: "Down the rail", call: "The 1 is frozen to the left cushion. Run it down the rail into the top left corner.", cue: [4.7,29], balls: [[1,1.13,17.132]], target: 1, pocket: 0, win: [0.24,1], hints: ["Hit the ball and the cushion at the same moment."] },
      { title: "Along the end rail", call: "The 1 is frozen to the bottom cushion. Run it into the bottom left corner.", cue: [33.4,91.7], balls: [[1,24.701,98.87]], target: 1, pocket: 2, win: [0.31,1], hints: ["Aim so the cue ball meets the ball and the cushion together. Too full and it bounces out."] },
      { title: "A long one", call: "The 1 is frozen to the right cushion. Run it all the way into the bottom right corner.", cue: [43.1,63.1], balls: [[1,48.87,71.795]], target: 1, pocket: 3, win: [0.3,1], hints: ["Same hit, a longer run. A medium pull keeps it hugging the rail."] },
      { title: "Low and left", call: "The 1 is frozen to the top cushion. Run it into the top left corner.", cue: [26,9.7], balls: [[1,15.015,1.13]], target: 1, pocket: 0, win: [0.52,0.72], hints: ["Ball and cushion together. Low and a little left on the cue ball gives this one more room."] },
      { title: "A little english", call: "The 1 is frozen to the top cushion. Run it into the top right corner.", cue: [9.8,15.9], balls: [[1,29.129,1.13]], target: 1, pocket: 1, win: [0.29,0.97], hints: ["A little right english gives this one more than twice the room. Ball and cushion together."] }
    ] }
  };
  for (const d in DAYS) SHOTS[d - 1] = Object.assign({ id: 'd' + d, door: +d }, DAYS[d], { parts: DAYS[d].parts.map((p, i) => Object.assign({ id: `d${d}.${i + 1}`, door: +d, part: i + 1 }, p)) });
  // Day 13, the 9-ball ghost (Jay): break, take ball in hand whatever the break did, and shoot. Four balls down beats the ghost
  // (pass: 4, Jay: "let's lower it to 4 balls and leave it there"; balls made on the break count, but the 9 on the break is spotted and counts for nothing). Running the whole rack earns the PB mark. One challenge, three tries.
  SHOTS[12] = { id: 'd13', door: 13, title: 'The 9-ball ghost', call: 'Break, then take ball in hand. Four balls down beats the ghost, lowest ball first.',
    line: 'After the break, put the cue ball where the lowest ball is easy.', brk: 9, ghost: true, pass: 4, inHand: 'kitchen', cue: [25, 88], balls: [], bonus: 6 };
  // Tables 15 to 20 (Jay, 2026-11-27, "Yes, build them"): six challenges, one a table, three tries each like the ghost (DEFAULT, films session).
  // game names the rules in engine.js (endFree, and the 8-ball branch of endShot). The titles and the marks are Jay's; his words are in
  // game-redesign-2026-11-26.md. The extra rewards are not decided: the game records that one was earned and says a reward is coming.
  // The old one-shot tables 15 to 20 above are no longer in the hall.
  const HANG = [[1, 1.7, 1.7], [2, 48.3, 1.7], [3, 0.8, 50], [4, 49.2, 50], [5, 1.7, 98.3], [6, 48.3, 98.3]]; // one ball on the lip of every pocket
  const LINE = [...Array(8)].map((_, i) => [i + 1, 25, 75 - i * 50 / 7]); // the 1 on the head spot, evenly up the middle to the 8 on the foot spot
  const CHALLENGES = {
    // DEFAULT: ball in hand once, at the start. Jay: "4 shots wins the challenge. Do it in 3 or less and get a reward."
    15: { title: 'Hanging in the pocket', call: 'A ball hangs in every pocket. You have ball in hand. Make all six in four shots.', game: 'hang', inHand: true, cue: [25, 62], balls: HANG, maxShots: 4, extraShots: 3,
      hints: ['One shot can make two: clip a ball thin and let the cue ball run on to the next pocket.', 'Don’t follow a ball in. A scratch ends the try.'] },
    // Jay: "45 seconds wins the challenge, 30 seconds gets a reward." DEFAULT: any ball, any pocket; the clock starts on the break and runs in real time.
    // Eased 2026-12-03 (Jay: "Yes, ease them"): 90 seconds passes, Jay's 45 is the extra mark.
    16: { title: 'Six ball shot clock', call: 'Break, then clear the table in 90 seconds. Any ball, any pocket.', game: 'clock', brk: 6, inHand: 'kitchen', cue: [25, 88], balls: [], clock: 90, extraClock: 45,
      hints: ['A softer break stops sooner. The clock runs while the balls roll.', 'Shoot the easy ball first, and shoot it soft.'] },
    // Jay: "make 3 in a row to complete the challenge. Make 5 or more and another reward is in store." The cue ball is preset, then mirrored to the other side after each make.
    17: { title: 'Spot shot', call: 'The 1 is on the head spot. Make it three times in a row, without a scratch.', game: 'spot', cue: [33, 81], balls: [[1, 25, 75]], need: 3, top: 5, // the preset leaves about a degree of aim (challenge-test.js), the same room as the five-shot days
      hints: ['The side pocket. Aim a hair left of a full hit; from the other side, a hair right.', 'Center ball and an easy pull. Use the AIM bar.'] },
    // Jay: "make the in any pocket, but the cue ball cannot touch another ball. Make them in order, and you get another reward." DEFAULT: ball in hand in the kitchen to start.
    // Eased 2026-12-03: six of the eight passes, all eight (Jay's pass) is the extra mark; in order is no longer asked. Jay, 2026-12-22: "let's have 5 of 8 pass".
    18: { title: 'Line drill', call: 'Make five of the eight, any pocket. The cue ball may touch only the ball you are shooting.', game: 'line', inHand: 'kitchen', cue: [25, 88], balls: LINE, need: 5,
      hints: ['Soft shots. The cue ball has to stop before it reaches the line again.', 'Shoot from the side of the line, into the side pockets, and stay on that side.'] },
    // Jay: "You break 9 ball, then a shot clock of 5 mins start. You have 5 mins to make 5 bank shots, any ball counts." DEFAULT: the clock stops while balls roll.
    // Eased 2026-12-03: three banks pass, Jay's five is the extra mark.
    19: { title: 'Banks on the clock', call: 'Break. Then five minutes to make three bank shots. Any ball counts.', game: 'banks', brk: 9, inHand: 'kitchen', cue: [25, 88], balls: [], need: 3, top: 5, aimClock: 300,
      hints: ['A bank: the ball comes off a cushion and into a pocket on another rail.', 'Don’t shoot balls straight in. There are only nine, and five banks earns Red Eyes.'] },
    // Jay: "AFter you break, you pick 3 of your opponents balls to remove ... You then get ball in hand. If you miss, you don't lose, you get to take one more ball in hand."
    // Eased 2026-12-03: two misses allowed, a run-out with one miss or none (Jay's mark) is the extra mark.
    20: { title: '8-ball, three off', call: 'Break. Take three of the other balls off, then run out with ball in hand.', game: 'eight3', brk: 8, inHand: 'kitchen', cue: [25, 88], balls: [], take: 3, misses: 2,
      hints: ['Take off the balls that block your pockets.', 'Two misses are allowed. Each one gives you ball in hand again.'] }
  };
  for (const d in CHALLENGES) SHOTS[d - 1] = Object.assign({ id: 'd' + d, door: +d }, CHALLENGES[d]);
  // Table 23, the 10-ball ghost (Jay, 2026-11-27): "You break, take ball in hand, and try to run out. Again, if you miss you don't lose, you get one more chance."
  // and "Five in one day": five chances a calendar day (tries: 5, perDay). DEFAULT (films session): lowest ball first, the 10 on the break is spotted as the 9 is on table 13.
  // Jay, 2026-12-22: "let's add 2 spare misses instead of one" (spare: how many misses give ball in hand again).
  SHOTS[22] = { id: 'd23', door: 23, title: 'The 10-ball ghost', call: 'Break, then take ball in hand and run out, lowest ball first. The 10 wins it.',
    line: 'Two misses are allowed: each one gives you ball in hand again.', brk: 10, ghost: true, spare: 2, tries: 5, perDay: true, inHand: 'kitchen', cue: [25, 88], balls: [], bonus: 6 };
  // Table 22, the Refresh challenge (Jay, 2026-11-27): twenty preset shots, one chance at each, ten made passes, five seconds a shot, five minutes in all.
  // "Let's make sure there are plenty of easy shots to start with before things heat up!" The first eight are new warm-ups a casual player makes about nine
  // times in ten (any pull from 15% to 80% of the bar, eight degrees of aim or more). The other twelve are proven shots from days 1, 8, 9, 10 and 12, easiest
  // first by measured make rate. DEFAULT (Claude): all twenty are center-ball shots, because five seconds is too short to open the spin picker.
  // guideFrom: from this shot on the saved line is drawn in gold and the pull is banded (Jay: "As the shots get harder, ensure the guidelines are there to help").
  const POCKET = ['top left corner', 'top right corner', 'bottom left corner', 'bottom right corner', 'left side pocket', 'right side pocket'];
  const WARM = [[[8.9, 14.7], [4.9, 5.7], 0], [[36.3, 46], [44.7, 49.4], 5], [[45.8, 15.9], [46.6, 6.4], 1], [[14.9, 53.8], [5.5, 50.3], 4],
    [[40.2, 86.2], [45.8, 93.3], 3], [[6.3, 84.6], [4.4, 93.5], 2], [[11.4, 12], [4.5, 6], 0], [[34.7, 53.5], [44.9, 50.2], 5]]
    .map(([cue, ball, pocket]) => ({ title: 'Warm up', call: `The 1 in the ${POCKET[pocket]}.`, line: 'A short one. Center ball, any easy pull.', cue, balls: [[1, ball[0], ball[1]]], target: 1, pocket, win: [0.15, 0.8] }));
  const REFRESH = WARM.concat(['8.3', '1.1', '8.2', '8.1', '8.4', '9.1', '12.1', '9.2', '12.3', '12.2', '8.5', '10.1'].map(k => SHOTS[k.split('.')[0] - 1].parts[k.split('.')[1] - 1]));
  SHOTS[21] = { id: 'd22', door: 22, title: 'The Refresh challenge', call: '', game: 'refresh', need: 10, clock: 300, shotClock: 5, guideFrom: 8,
    list: REFRESH.map((sh, i) => Object.assign({}, sh, { id: `d22.${i + 1}`, door: 22, part: i + 1, from: sh.part ? `${sh.door}.${sh.part}` : null })) };
  // Table 24, Christmas Eve: Around the World (Jay, 2026-11-27): "You revisit various shots. A shot clock of 10 mins starts to countdown. You must make a spot
  // shot (if you miss, once the balls come to a stop that shot resets automatically), once you make it you progress, you must make a bank shot (a long rail bank
  // shot), you must make a difficult combo shot, you're hooked and you need to kick 2 or 3 rails to make a ball, you need to execute a safety shot, final shot is
  // a cut shot a very challenging cut shot." Confirmed: the clock runs while balls roll; the safety needs a rail after contact. Built 2026-12-03 (Jay: "build them both").
  // Jay, 2026-12-22: the rail rule stays ("a safety to be performed legally a ball must touch a rail") and is highlighted: `rule` is the gold line under the instruction.
  // The bank, the combo and the safety are tables 10, 8 and 11's own shots; the spot shot is table 17's, the kick and the cut are new. DEFAULT (Claude): three tries a visit.
  const AROUND = [
    { title: 'The spot shot', call: 'The 1 is on the spot. Make it in the left side pocket.', cue: [33, 81], balls: [[1, 25, 75]], target: 1, pocket: 4, line: 'Aim a hair left of a full hit. Center ball, an easy pull.' },
    Object.assign({}, SHOTS[9].parts[3], { title: 'The long bank' }),
    Object.assign({}, SHOTS[7].parts[4], { title: 'The long combination' }),
    { title: 'Hooked', call: 'The 7 hides the 1. Kick two rails and make the 1 in the top right corner.', cue: [12, 88], balls: [[1, 46, 5], [7, 15.5, 80]], target: 1, pocket: 1, kick: 2, line: 'Down off the bottom cushion, then the right one, and up to the 1. A firm pull.' },
    Object.assign({}, SHOTS[10].parts[4], { title: 'The safety', rule: 'A ball must touch a rail after you hit the 1.', railAfter: true }),
    { title: 'The thin cut', call: 'The 1 in the top left corner. A very thin cut.', cue: [38, 33], balls: [[1, 8, 30]], target: 1, pocket: 0, line: 'Hit just the left edge of the 1. A smooth stroke, not a hard one.' }
  ];
  SHOTS[23] = { id: 'd24', door: 24, title: 'Around the World', call: '', game: 'world', need: 6, clock: 600, retry: true,
    list: AROUND.map((sh, i) => Object.assign({}, sh, { id: `d24.${i + 1}`, door: 24, part: i + 1, from: sh.part ? `${sh.door}.${sh.part}` : null })) };
  const ALL = SHOTS.flatMap(s => s.parts || s.list || [s]); // every shot there is, one entry each (a one-shot table is its own shot; 22's twenty and 24's six are entries too)
  // Table 25, Christmas Day: the final table (Jay, 2026-11-27): "You have 2 mins. You break and must run out a game of 10 ball. Combo's count. But you have to suffer
  // through random table shaking, red eyes, the bugs... everything. As you get closer to winning, the chaos gets crazier... You get 3 tries. Again this table only
  // opens up when you've completed the other tables." Jay, 2026-12-03: "let's go with 3mins and 30secs" (2 minutes measured near impossible). Jay, 2026-12-22: 5:00 (the Dec 17 check measured 3:30 as a wall in front of every ending). The rules are E.endShot's S.final branch; the chaos is the page's (shot.html, "the final table"). DEFAULT: 3 a day.
  // Not in ALL: a run-out is proven by final-test.js, without the shakes (they move balls only between shots, on the page).
  SHOTS.push({ id: 'd25', door: 25, title: 'The final table', call: 'Break, then run out the 10-ball rack in five minutes. Combos count. A miss only costs time.',
    brk: 10, final: true, inHand: 'kitchen', cue: [25, 88], balls: [], clock: 300, tries: 3, perDay: true });
  const solKey = s => s.part ? `${s.door}.${s.part}` : String(s.door); // the shot's name in solves.json
  const api = { SHOTS, BREAK_GAME, GAME_CALL, ALL, solKey };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else Object.assign(root, api);
})(this);
