# Agent instructions — pi-session-namer

Read `ARCHITECTURE.md` and `README.md` before editing behavior.

This repository packages one Pi global extension. Preserve the live-extension
contract unless a brief explicitly accepts a behavior change.

Validation surfaces:

- `nix fmt -- flake.nix`
- `nix flake check`
- `nix build .#pi-session-namer --no-link`

Do not add runtime network calls, persistent session state, or secret handling
outside the existing background Pi child naming path without updating the
architecture and package checks.

## Protos estate status

Protos estate scope: out of scope
Stack: not applicable
Role: session tool
This is scope metadata, not a stack.
