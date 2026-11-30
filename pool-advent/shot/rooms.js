// Side room content shared by the page and the tests. The post office: three masse shots. The white has to curve
// around the blockers and touch the red 3 before it touches anything else: no blocker, no cushion first.
(function (root) {
  'use strict';
  const MASSE = [
    { name: 'A gentle bend', cue: [25, 86], target: 3, balls: [[3, 30, 52], [8, 26, 72], [5, 22.5, 72]] },
    { name: 'Around the corner', cue: [12, 84], target: 3, balls: [[3, 30, 66], [8, 17, 78], [5, 19.5, 76.5], [6, 14.5, 79.5]] },
    { name: 'The hook', cue: [25, 50], target: 3, balls: [[3, 33, 54], [8, 27.6, 49], [5, 27.6, 51.6], [6, 27.6, 46.4], [2, 25, 46.6]] }
  ];
  // made: the white's first contact is the target, before any cushion
  const masseMade = (st, target) => st.touch.length > 0 && st.touch[0][0] === target && st.touch[0][1] === 0;
  const api = { MASSE, masseMade };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Rooms = api;
})(this);
