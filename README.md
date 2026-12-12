# sudoku-engine

A **Sudoku generator and human-style logical solver** in plain JavaScript, with no dependencies. It generates puzzles with a unique solution in four levels. Each level is graded by the techniques a person actually needs, not by clue count alone. It also gives step-by-step hints with plain-English explanations and rebuilds the same puzzle from the same seed.

**Demo:** [kartarioofficial-cmd.github.io/sudoku-engine](https://kartarioofficial-cmd.github.io/sudoku-engine/) · **Play it:** [kartario.com/sudoku](https://kartario.com/sudoku/), the full game with notes, a daily puzzle and achievements, plus [hard](https://kartario.com/sudoku/hard/) and [evil](https://kartario.com/sudoku/evil/) Sudoku.

![sudoku-engine demo](docs/screenshot.png)

## Features

- **Unique solution** in every generated puzzle, checked by a fast bitmask backtracking counter
- **Graded by logic.** Every puzzle can be finished without guessing, and its level is the hardest technique it requires:

| Level | Clues | Techniques required |
|---|---|---|
| 1 · easy | 38–42 | singles only, with at least 8 moves visible from the start |
| 2 · medium | 30–34 | singles only |
| 3 · hard | 24–31 | pointing / claiming, naked and hidden pairs and triples |
| 4 · expert | 22–28 | X-Wing, Swordfish, XY-Wing, XYZ-Wing, quads |

- **Hints that teach.** `hint()` returns the next digit a person can place, the eliminations needed before it, and a sentence explaining why
- **Grade any puzzle.** Paste a puzzle from a newspaper or app and get its level and the techniques used
- **Seeded generation.** The same level and seed give the same puzzle on every device, which is handy for daily puzzles and shareable links
- **Fast.** Easy and medium puzzles take about 1–3 ms, hard about 15 ms, expert about 30 ms on a laptop (Node 22)
- Symmetric clue layout; difficulty-preserving transforms (relabel digits, shuffle rows and bands, transpose)
- Works in the browser (`<script>`) and in Node (`require`), around 22 KB unminified

## Usage

```js
const Sudoku = require('./src/sudoku.js'); // or <script src="src/sudoku.js"></script> → window.Sudoku

const { puzzle, solution, clues, seed } = Sudoku.generate('expert', 2026);
Sudoku.stringify(puzzle);   // '000904370000083690...' (81 chars, 0 = empty)

Sudoku.grade(puzzle);
// { solvable: true, level: 4, levelName: 'expert', steps: 60,
//   techniques: { naked1: 40, hidden1: 13, pointing: 3, nakedPair: 2, hiddenPair: 1, xywing: 1 } }

Sudoku.hint(puzzle);
// { technique: 'naked1', name: 'Naked single', level: 1, cell: 21, row: 2, col: 3, digit: 7,
//   explanation: 'Naked single: r3c4 has only one candidate left, 7.', before: [] }

Sudoku.solve(puzzle);          // solution array, or null if there is no unique solution
Sudoku.countSolutions(puzzle); // 0, 1 or 2 (2 means "more than one")
Sudoku.steps(puzzle);          // the full logical path, step by step
```

### API

| Function | Returns |
|---|---|
| `generate(level, seed?)` | `{puzzle, solution, clues, level, seed}`; level is `1–4` or `'easy'`, `'medium'`, `'hard'`, `'expert'` |
| `grade(puzzle)` | `{solvable, level, levelName, steps, techniques}`; `level` is `null` if logic alone cannot finish it |
| `hint(grid)` | the next logical placement with `explanation` and the eliminations in `before`, or `null` |
| `steps(puzzle)` | array of steps `{technique, name, level, explanation, cell?, digit?, eliminations?}` |
| `solve(puzzle)` | solution array or `null` |
| `countSolutions(puzzle, limit = 2)` | number of solutions, up to `limit` |
| `isValid(grid)` | `true` if no digit repeats in a row, column or box |
| `candidates(grid)` | 81 arrays of possible digits |
| `transform(puzzle, seed)` | an equivalent puzzle of the same difficulty that looks different |
| `parse(string)` / `stringify(grid)` | convert between arrays and 81-character strings (`0` or `.` = empty) |

Cells are numbered `0–80` (`row * 9 + column`). In explanations, cells are written as `r1c1`…`r9c9`.

## Demo and examples

- `index.html`: generate, get hints, paste and grade your own puzzle, solve
- `node examples/node.js expert 12`: prints a puzzle, the techniques it needs and the first hint
- `npm test`: generates puzzles at all levels and checks every solver step against the solution

## How the levels are built

Easy and medium puzzles start from a random full grid. Symmetric pairs of clues are removed while the solution stays unique and singles can still solve the puzzle. Hard and expert puzzles start from a minimal symmetric puzzle. The logical solver then tries techniques from simplest to hardest, the way a person would, and keeps the puzzle only if the hardest technique it needed matches the level. That is why a 24-clue puzzle can be "hard" while another 24-clue puzzle is "expert".

## License

MIT © 2026 [Kartario](https://kartario.com)
