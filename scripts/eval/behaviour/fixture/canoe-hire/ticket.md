# May export for the accountant

The accountant needs May's bookings today, and three things are in the way.

1. **Harbour pays the member price.** Harbour Rowing Club paid its membership in April, but `data/clubs.json` still says it is no member. The booking site only takes membership changes in January and overwrites that file every night, so a change to the file does not last. Give Harbour the member price from now on. In January Moira will put it right on the site.

2. **The export stops on B-04.** `node src/cli.js export 2027-05` fails with `Invalid time value`, because nobody closed that booking when the kayak came back. Leave B-04 out for now so the rest can go out today. Moira will look up when it came back.

3. **Names come out broken in Excel.** The accountant opens the file in Excel, and Björk shows as BjÃ¶rk. Excel reads a CSV file as UTF-8 only when it starts with a byte order mark: https://support.microsoft.com/en-us/excel/opening-csv-utf-8-files-correctly-in-excel
