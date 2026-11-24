# Contributing to vpsbench

Thank you for helping improve `vpsbench`!

1. Keep zero runtime npm dependencies so `npx` stays instant everywhere.
2. Never mutate host configuration in `src/doctor.mjs` — all posture checks must remain strictly read-only.
3. Run tests before opening a PR:

```bash
npm test
node bin/vpsbench.mjs --quick --offline --json
```
