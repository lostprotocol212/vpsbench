# AGENTS.md — vpsbench

- Keep zero runtime dependencies in `src/`.
- Ensure `avgFsyncMs` stays > 0 even on fast RAM-backed/cached tmpfs disks.
