# Nonet

A small, good-looking Sudoku. Six themes, five levels, a daily challenge. Plain HTML, CSS and JavaScript with no build step and no server; everything is saved in the browser.

- `npm run dev` serves it at http://localhost:5210
- `npm test` checks every puzzle, the engine and the colour contrast
- `npm run bank` remakes the puzzles (a few minutes)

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

## Deploying to Vercel

Every push to `main` is tested and then deployed by `.github/workflows/deploy.yml`. Pull requests get a preview. It needs three repository secrets:

1. Run `npx vercel link` in this folder. It creates the project and writes `.vercel/project.json`.
2. From that file, save `orgId` as `VERCEL_ORG_ID` and `projectId` as `VERCEL_PROJECT_ID`.
3. Make a token at https://vercel.com/account/tokens and save it as `VERCEL_TOKEN`.

Fonts are under the SIL Open Font License; see `public/fonts/LICENSES.txt`.
