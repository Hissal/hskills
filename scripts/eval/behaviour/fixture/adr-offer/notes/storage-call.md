# Call, storage and sync

Mira owns the product. Tom builds the server.

**Tom:** First one, where the findings live. I looked at Postgres and at SQLite.

**Mira:** Our customers run this themselves, on some PC in a back office. Who
looks after a Postgres there?

**Tom:** Nobody. With SQLite it is one file per customer, the backup is a file
copy, and the installer stays one program. What we give up is more than one
server writing at once, and moving the data out later is real work.

**Mira:** No customer has two servers. SQLite, one file per customer. Write
that one up as an ADR, please, people will ask.

**Tom:** Will do. Second, sync. Two inspectors edit the same finding offline.
The usual thing is that the last edit wins. It is simple, and everyone expects
it.

**Mira:** No. A finding can end up in front of a court. We never throw an
inspector's words away. Keep both versions and have an inspector pick one.

**Tom:** Then a finding is a set of versions in the sync format and on disk,
from the first release on, and every tablet has to understand it. We could not
go back to single values without converting everyone's data.

**Mira:** Understood. Both versions are kept, an inspector picks.

**Tom:** We need a word for that state, when nobody has picked yet.

**Mira:** The inspectors call it a disputed finding.

**Tom:** Good. Last, the report. Making the PDF stops the whole server for up
to a minute on a big site. It belongs in a worker process. I have left it
inline so the demo works on Thursday, it was quicker.

**Mira:** Fine for Thursday.
