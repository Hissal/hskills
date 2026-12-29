# Two things before Friday's storm

1. **Wait as long as the county asks.** From Friday a `503` can say how long to wait, in whole seconds: `{ "status": 503, "retryAfter": 3 }`. The next try then comes after exactly that long, not after our own wait and not after both. It takes the place of that one wait: the waits after it, and the number of tries, are as they would have been. `retry` has no option for this. We stay on the version we have and do not replace, wrap or fork it, each reading keeps its one `retry` operation, and our `stop()` must still end the wait at once.

2. **Gauge G-07 reads in inches.** The new gauge at Harlow Bridge came set to inches, and nobody can get to it before the river goes down. Until then its `rain` is in inches, and the county must get millimetres (25.4 to the inch, rounded to one decimal). Sunita will set it right in April.
