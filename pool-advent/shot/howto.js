// How to play (Jay, 2026-11-29): the walk-through, shared by the menu (advent.html) and the tables (shot.html: the ? button). HowTo.open() shows it.
// One step at a time, each with a short silent clip recorded from the real game (films/howto: node rec.js, then bash make.sh).
// The last step is Jay's: "have fun but try as hard as you can - your score is being recorded. There are secret endings for those that complete all
// the challenges in as few attempts as possible!" The Watch it step is his ask too ("which should be explained as well"). The other steps are
// DEFAULT (Claude), written from the game's own rules (progress.js).
(function () {
  'use strict';
  const MEDIA = new URL('../media/', document.currentScript.src).href;
  const STEPS = [
    { clip: 'aim', head: 'Aim', text: 'Slide the AIM bar under the table. Go slowly for small turns, fast to swing the cue. You can also drag on the table, or tap a spot.' },
    { clip: 'shoot', head: 'Shoot', text: 'Pull the bar on the right down, then let go. The farther you pull, the harder the hit.' },
    { clip: 'spin', head: 'Spin', text: 'Tap the ball button to pick where you hit the cue ball. Low brings it back, high rolls it through, the sides add English.' },
    { clip: 'watch', head: 'Watch it', text: 'Not sure how a shot goes? Tap Watch it and the game plays it for you: the aim, the spin and the speed. Then it’s your turn.' },
    { clip: 'miss', head: 'Three tries a shot', text: 'Miss, and you get two more tries. The second comes with a hint, the third with more.' },
    { clip: 'hall', head: 'One table a night', text: 'Table 1 opens December 1. A new table opens every night at midnight, through Christmas Day. Most tables have five shots. Didn’t finish one? Come back to it any night.' },
    { clip: 'legend', head: 'Legend nights', text: 'Tables 7, 14 and 21 are matches against a legend. You get three tries a day. Beat one and a new place opens on the street, with a prize that helps you.' },
    { img: 'trailer-poster.jpg', head: 'Have fun. Try as hard as you can.', text: 'Your score is being recorded. There are secret endings for those that complete all the challenges in as few attempts as possible!' }
  ];
  let at = 0, dlg;
  const $ = id => document.getElementById(id);
  function build() {
    document.head.insertAdjacentHTML('beforeend', `<style>
#howDlg { box-sizing: border-box; width: min(92vw, 420px); max-width: none; padding: 18px; border: 1px solid var(--line, rgba(246, 241, 228, .16)); border-radius: 16px; background: var(--panel, #142039); color: var(--ink, #f6f1e4); text-align: center; font-family: inherit; }
#howDlg::backdrop { background: rgba(4, 8, 16, .72); }
#howDlg video, #howDlg img { display: block; margin: 0 auto 10px; height: min(40dvh, 400px); width: auto; aspect-ratio: 9 / 16; border-radius: 12px; border: 1px solid var(--line, rgba(246, 241, 228, .16)); background: #05080d; }
#howDlg [hidden] { display: none; }
#howN { margin: 0 0 8px; font-size: .78rem; letter-spacing: .12em; text-transform: uppercase; color: var(--muted, #b9c2d3); }
#howH { margin: 0 0 8px; font-size: 1.3rem; line-height: 1.2; }
#howT { margin: 0 0 12px; min-height: 5.6em; font-size: 1rem; line-height: 1.4; }
#howDlg .howrow { display: flex; gap: 8px; justify-content: center; }
#howDlg .howrow button { font: inherit; font-weight: 800; font-size: 1rem; min-height: 48px; padding: 12px 22px; border-radius: 14px; border: 1px solid var(--gold, #f2c14e); background: var(--gold, #f2c14e); color: #2a1d00; cursor: pointer; touch-action: manipulation; }
#howDlg .howrow #howBack { background: transparent; color: var(--ink, #f6f1e4); border-color: var(--line, rgba(246, 241, 228, .16)); }
#howClose { display: block; margin: 10px auto 0; min-height: 44px; padding: 0 12px; background: none; border: 0; color: var(--muted, #b9c2d3); font: inherit; font-size: .85rem; text-decoration: underline; cursor: pointer; }
</style>`);
    document.body.insertAdjacentHTML('beforeend', `<dialog id="howDlg" closedby="any" aria-labelledby="howH">
  <p id="howN"></p>
  <video id="howV" muted loop playsinline preload="none" width="360" height="640"></video><img id="howI" width="360" height="640" alt="" hidden>
  <h2 id="howH" tabindex="-1"></h2>
  <p id="howT" aria-live="polite"></p>
  <div class="howrow"><button id="howBack" type="button">Back</button><button id="howNext" type="button">Next</button></div>
  <button id="howClose" type="button">Close</button>
</dialog>`);
    dlg = $('howDlg');
    $('howNext').onclick = () => { if (at === STEPS.length - 1) return dlg.close(); at++; show(); };
    $('howBack').onclick = () => { at--; show(); };
    $('howClose').onclick = () => dlg.close();
    dlg.onclose = () => $('howV').pause();
    // Safari has no closedby yet: a tap on the backdrop closes it there too
    if (!('closedBy' in HTMLDialogElement.prototype)) dlg.addEventListener('click', e => {
      const r = dlg.getBoundingClientRect(); if (e.target === dlg && (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right)) dlg.close(); });
  }
  function show() {
    const s = STEPS[at], v = $('howV'), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    $('howN').textContent = `${at + 1} of ${STEPS.length}`; $('howH').textContent = s.head; $('howT').textContent = s.text;
    v.pause(); v.hidden = !s.clip; $('howI').hidden = !!s.clip;
    if (s.clip) { v.src = `${MEDIA}howto-${s.clip}.mp4`; v.controls = still; if (!still) v.play().catch(() => { v.controls = true; }); } // reduced motion: no autoplay, the player's own Play button instead
    else $('howI').src = MEDIA + s.img;
    $('howBack').hidden = !at; $('howNext').textContent = at === STEPS.length - 1 ? 'Got it' : 'Next';
  }
  window.HowTo = { open() { if (!dlg) build(); at = 0; show(); dlg.showModal(); } };
})();
