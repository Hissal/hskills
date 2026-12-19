# Music school billing

The office's command-line tool for term invoices. A family pays an invoice in
monthly instalments, by direct debit on the 1st of each month. The payment plan
lists the direct debits we will collect.

Run `node src/cli.js` for the list of commands and `npm test` for the tests.

| Folder | What it holds |
|---|---|
| `src/letters` | what we send to families |
| `src/bank` | the direct debits |
| `src/accounts` | what a family has paid and owes |
| `src/reports` | figures for the office |
| `src/portal` | what a family sees when it signs in |
| `src/store` | reads `data/` |
| `src/lib` | money, months and instalments |

Amounts are whole pence. An invoice's `paid` is the number of instalments
collected so far. `data/failures.json` lists the debits the bank returned.
