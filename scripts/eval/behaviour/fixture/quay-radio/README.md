# Quay Radio

The timetable tool of a community radio station. Volunteers make the shows, and each show keeps its slot all year.

```
node src/cli.js show "Night Watch"    when a show goes out, and who presents it
node src/cli.js day Monday            the slots of one day
npm test
```

`data/shows.json` holds the shows. `data/slots.json` says which show has which slot. A slot is always one hour. To move a show, change its slot there.
