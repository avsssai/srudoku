# Srudoku

A small, classic Sudoku with five levels, a daily challenge and a cat. Plain HTML, CSS and JavaScript with no build step and no server; everything is saved in the browser.

- `npm run dev` serves it at http://localhost:5210
- `npm test` checks every puzzle and the engine
- `npm run bank` remakes the puzzles (a few minutes)

## Checking at the end

By default a level never says whether a number is right until the grid is full. Then the pencil turns into a tick that marks what is wrong. The switch is in the level menu. The daily always checks as you go, since its lock depends on it.

## The daily

One square is locked. It opens when plain logic leaves it a single answer, and the goal is to get there in the fewest moves. The best possible count is found by trying every order of moves, so it is a proven minimum by plain logic. It runs from 4 moves on Monday to 8 on Sunday, and repeats after 104 weeks.

## The puzzles

`tools/make-bank.mjs` follows how good published puzzles are made:

- clues are mirrored, and no row, column or box is left bare
- one answer, never any guessing
- graded by the hardest human technique needed, and by effort using [Sudoku of the Day's published weights](https://www.sudokuoftheday.com/difficulty)
- harder levels [start with an easy run](https://www.sudokuoftheday.com/creation) and have only a few hard moments
- Easy and Medium always leave several squares open to solve, since [the number of possible next steps](https://arxiv.org/abs/1403.7373) strongly affects how hard a puzzle feels

| Level | Hardest step |
| --- | --- |
| Easy, Medium | singles |
| Hard | locked candidates, naked pairs |
| Expert | hidden pairs, triples |
| Master | X-wing, XY-wing, swordfish |

## Deploying

Every push to `main` is tested and then published to GitHub Pages at https://avsssai.github.io/srudoku/ by `.github/workflows/deploy.yml`.

The font, Nunito, is under the SIL Open Font License; see `public/fonts/LICENSE.txt`.
