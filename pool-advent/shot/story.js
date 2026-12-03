// The words on the tables. The story is told by the films (the trailer, scene one), so each table carries one short plain
// line under its instruction (the instruction itself is `call` in shots.js). Nothing else is read out on a table.
// PROLOGUE is Jay's opening as four text panels. The trailer film replaced it in the game; it stays here for the record and the tests.
(function (root) {
  const W = (who, props, mood, alt, more) => Object.assign({ who, props, mood, alt }, more);
  const PROLOGUE = [
    { head: 'The detour', scene: { place: 'road', alt: 'A closed road and a detour sign in the snow' },
      text: 'Christopher Knight of Point Pleasant, West Virginia, has been winning tournaments and money games all over the region. Driving home late after another big night, he finds the main road closed by snow and takes the back roads nobody drives anymore, out past the old TNT plant, where people have reported strange things for as long as anyone can remember. “There’s not a big difference between me and the pros!” he yells. “I just need pressure!” He rolls the window down into the freezing air. “Give me a challenge! Come ON!”' },
    { head: 'The shriek', scene: { place: 'bunkers', props: ['eyes'], alt: 'Red eyes and wings over the snowy bunkers' },
      text: 'A shriek splits the night. Chris slams the brakes. Out past the old bunkers he sees it: two glowing red eyes and a shape that isn’t a person, and isn’t any animal he can name. He’s frozen. Then wings open.' },
    { head: 'The chase', scene: { place: 'mirror', alt: 'Red eyes in the rear-view mirror' },
      text: 'He floors it through the narrow streets with the red eyes in his mirror the whole way, runs into the house and dives into bed. Nothing at the window. Adrenaline, he tells himself. Then he remembers his cue in the trunk. He sprints out and pops it open. Nothing. Not in the back seat either. He always puts it in the trunk, and he drove straight home.' },
    { head: 'Challenge accepted', scene: { place: 'bedroom', note: 'CHALLENGE ACCEPTED', alt: 'A cue case and a red note on the bed' },
      text: 'He walks back up to his room, and his stomach drops. On the bed is a cue case he has never seen, and a note in red letters: CHALLENGE ACCEPTED. Tomorrow is December 1.' }
  ];
  const STORY = {
    1: { line: 'Straight in. Shoot it soft.' },
    2: { line: 'Soft. Let it roll in.' },
    3: { line: 'A long one. Aim small.' },
    4: { line: 'Hit the side of the ball, not the middle.' },
    5: { line: 'Hit the ball and the rail at the same time.' },
    6: { line: 'One ball at a time.' },
    7: { line: 'Three tries a day.' },
    8: { line: 'Watch where the line leaves the rail.' },
    9: { line: 'Line the 1 up with the 2.' },
    10: { line: 'Use the AIM bar.' },
    11: { line: 'Hit the cue ball low to pull it back.' },
    12: { line: 'Barely touch the edge of it.' },
    13: { line: 'Think about the 2 before you shoot the 1.' },
    14: { line: 'Three tries a day.' },
    15: { line: 'Put the cue ball where the 1 is easy.' },
    16: { line: 'Aim dead center between them.' },
    17: { line: 'Hit the 1 and the rail together.' },
    18: { line: 'Find the kick first. The rest is open.' },
    19: { line: 'Pick the spot that makes the 1 easy.' },
    20: { line: 'Take the easy ball. Then the next one.' },
    21: { line: 'Three tries a day.' },
    22: { line: 'Line the 1 up with the 9.' },
    23: { line: 'No hurry. One ball at a time.' },
    24: { line: 'Hit the break hard and square.' }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = { STORY, PROLOGUE }; else { root.STORY = STORY; root.PROLOGUE = PROLOGUE; }
})(this);
