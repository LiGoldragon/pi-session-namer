# pi-session-namer

`pi-session-namer` is a Pi global extension that names a new session from the
first user prompt without blocking the first agent turn.

## Behavior

- Hooks `before_agent_start` and starts a background child `pi` process.
- Names only when `pi.getSessionName()` is empty and the active branch has no
  prior user prompt, so manual `/name` and `--name` win.
- Strips `<skill ...>...</skill>` and
  `<available_skills>...</available_skills>` blocks before naming.
- Sends text only; image inputs are represented as `[image attached]`.
- Asks the child model for a short one-line 3–6 word title that avoids secrets,
  exact private names, tokens, and long filesystem paths.
- Validates the model output and falls back to a heuristic title from the
  cleaned first prompt when the child process fails, times out, or returns an
  invalid title.
- Does not rename later after a manual change.

## Pi package

The package metadata exposes the global extension from `./index.ts`:

```json
{
  "pi": {
    "extensions": ["./index.ts"]
  }
}
```

For CriomOS-home, consume the flake package and expose its output under a stable
Home Manager path such as:

```text
$HOME/.pi/agent/packages/pi-session-namer
```

Then enable the stable package source in Pi settings as:

```text
packages/pi-session-namer
```

## Checks

```sh
nix flake check
```

The flake check type-checks the extension with local ambient declarations for
Pi and the small Node surface it uses. It does not spawn `pi`, create sessions,
or exercise live naming.
