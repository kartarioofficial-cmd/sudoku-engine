/* node test/test.js
   1) generated puzzles have a unique solution and the requested level;
   2) every solver step is correct (placed digits match the solution, eliminations never remove the right digit);
   3) transforms keep the difficulty; 4) hints always lead to a correct digit; 5) seeds reproduce puzzles. */
const S = require('../src/sudoku.js'), I = S._internal;
let bad = 0, steps = 0;
const fail = m => { bad++; if (bad < 20) console.log('FAIL', m); };
function checkSteps(p, sol, tag) {
  const g = p.slice(), c = I.sdCands(g);
  for (let s = I.sdStep(g, c); s; s = I.sdStep(g, c)) {
    steps++;
    if (s.t === 'bad') return fail(tag + ': contradiction');
    if (s.set) { if (sol[s.set[0]] !== s.set[1]) fail(tag + ': wrong digit by ' + s.t); }
    else s.elim.forEach(e => { if (e[1] & (1 << (sol[e[0]] - 1))) fail(tag + ': removed the correct digit by ' + s.t); });
    I.sdApply(g, c, s);
  }
  if (g.some((v, i) => v !== sol[i])) fail(tag + ': not solved to the end');
}
const N = +process.argv[2] || 60;
for (const lv of [1, 2, 3, 4]) {
  const L = I.SD_LEVELS[lv], n = lv === 4 ? Math.ceil(N / 3) : N;
  for (let k = 1; k <= n; k++) {
    const seed = k * 31 + lv, r = S.generate(lv, seed), tag = 'level ' + lv + ' seed ' + seed;
    if (S.countSolutions(r.puzzle) !== 1) fail(tag + ': solution not unique');
    const gr = I.sdGrade(r.puzzle);
    if (gr.lv > L.maxLv || gr.lv < (L.minLv || 1)) fail(tag + ': technique level ' + gr.lv);
    if (r.clues < L.clues[0] || r.clues > L.clues[1]) fail(tag + ': clues ' + r.clues);
    if (r.puzzle.some((v, i) => v && v !== r.solution[i])) fail(tag + ': clue not from solution');
    if (S.solve(r.puzzle).join('') !== r.solution.join('')) fail(tag + ': solve() mismatch');
    checkSteps(r.puzzle, r.solution, tag);
    if (k <= 5 && S.stringify(S.generate(lv, seed).puzzle) !== S.stringify(r.puzzle)) fail(tag + ': seed does not reproduce');
    const t = S.transform(r.puzzle, k), gt = I.sdGrade(t);
    if (S.countSolutions(t) !== 1 || gt.lv !== gr.lv) fail(tag + ': transform changed difficulty');
    const rnd = I.sdRng(k), g = r.puzzle.slice();
    for (let i = 0; i < 81; i++) if (!g[i] && rnd() < .3) g[i] = r.solution[i];
    const h = S.hint(g);
    if (!h) fail(tag + ': no hint'); else if (r.solution[h.cell] !== h.digit) fail(tag + ': wrong hint');
  }
}
if (S.solve('1'.repeat(81)) !== null) fail('invalid grid solved');
if (S.countSolutions('0'.repeat(81)) !== 2) fail('empty grid should have many solutions');
console.log(bad ? 'FAILED: ' + bad : 'OK', `(${steps} solver steps checked)`);
process.exit(bad ? 1 : 0);
