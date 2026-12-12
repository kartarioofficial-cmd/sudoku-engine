// node examples/node.js [easy|medium|hard|expert] [seed]
const Sudoku = require('../src/sudoku.js');
const level = process.argv[2] || 'hard', seed = process.argv[3] ? +process.argv[3] : undefined;
const { puzzle, solution, clues, seed: used } = Sudoku.generate(level, seed);
const show = g => g.map((v, i) => (v || '.') + (i % 9 === 8 ? '\n' : i % 3 === 2 ? ' | ' : ' ')).join('')
  .split('\n').map((r, i) => (i === 3 || i === 6 ? '------+-------+------\n' : '') + r).join('\n');
console.log(`${level}, ${clues} clues, seed ${used}\n\n${show(puzzle)}`);
const g = Sudoku.grade(puzzle);
console.log('Techniques needed:', Object.entries(g.techniques).map(([k, n]) => `${Sudoku.techniques[k]} ×${n}`).join(', '));
console.log('First hint:', Sudoku.hint(puzzle).explanation);
console.log(`\nSolution:\n${show(solution)}`);
