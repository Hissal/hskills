# shell-lint

Reads a shell script and prints the commands that are easy to regret.

```
npx shell-lint deploy.sh
```

| Rule | Flags |
| --- | --- |
| `rm-root` | `rm -rf /` |
| `chmod-open` | `chmod 777` |
| `curl-pipe` | `curl ... \| sh` |
