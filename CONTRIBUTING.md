# Contributing

Start with a device issue. Record the exact label and revision, connection type, VID/PID and vendor-defined collections. Compare before and after unplugging one device. Share only relevant numeric identifiers. Never submit serials, keystrokes, firmware, vendor binaries or personal paths.

1. Add detection to devices.ts first. A shared VID/PID cannot prove model identity.
2. Keep unknown hardware diagnostic-only. Never probe it with a different model's commands.
3. For protocol changes add sanitized request and response fixtures, invalid frames, checksum tests, wrong-mode and no-op tests. Document the source of each assumption.
4. Keep permanent writes manual. Restrict addresses, preserve unknown bytes, re-read before and after a single change. No automatic retries.
5. Run npm ci, npm test and npm run build. For native changes also run cargo test --manifest-path src-tauri/Cargo.toml and npm run installer on Windows.
6. In the PR distinguish mock results from tests on hardware. Include a recovery procedure.

Russian and English issues and PRs are welcome. Contributions are licensed under MIT.
