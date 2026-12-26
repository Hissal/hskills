# tool-library

Runs the lending desk of a neighbourhood tool library: who has which tool, and
when it is due back. One server process answers every tablet on the desk. Data
is kept as JSON files in the folder `DATA_DIR` names (default `data/`).

| Page | What it does |
| ---- | ------------ |
| `GET /tools` | Every tool in the catalogue |
| `GET /loans` | Loans that are still out |
| `POST /loans` | Lends a tool: `{"tool", "member", "day"}` |
| `POST /returns` | Takes a tool back: `{"tool"}` |
| `POST /members` | Adds a member: `{"name", "phone"}` |
| `GET /cards` | The catalogue as printable index cards |
