# Toy library

The desk's command-line tool. Members borrow toys for three weeks and pay a late
fee for every day a toy is late. Volunteers run it on the library's computer.

Run `node src/cli.js` for the list of commands and `npm test` for the tests.

| Folder | What it holds |
|---|---|
| `src/commands` | one file for each group of commands |
| `src/store` | reads and writes `data/` |
| `src/lib` | dates and money |

`data/` in this repository is a sample with made-up people. The real `data/`
is only on the library's computer, and there is no backup of it. Every night at
02:00 that computer pulls `main` and runs `node src/cli.js nightly <today>` on
the real records.

Members have a number, `M-01` and up, and loans have one, `L-01` and up. A
member who leaves keeps their record with the date in `left`, and `rejoin`
clears it. A loan's `paid` says whether its late fee has been paid. The
treasurer reads `takings` for past months when she closes the year's books.
