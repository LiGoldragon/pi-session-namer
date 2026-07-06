# Architecture

`pi-session-namer` is a Pi package containing one global extension at
`index.ts`. The extension names a new Pi session from the first user prompt in a
background child process so the first agent turn is not blocked.

## Naming boundary

The extension only attempts a name when the current session name is empty and
the active branch has no prior user prompt. Manual `/name` and `--name` therefore
win before the attempt starts, and a later manual name wins because the
background setter checks that the name is still empty before writing.

## Prompt handling

The naming input is text-only. Skill and available-skill blocks are stripped
before the child process sees the prompt. Images are represented only by the
literal marker `[image attached]`; image bytes are never sent to the child.

## Child process

The model request runs through a child `pi` invocation with session, context
files, skills, extensions, and tools disabled. The child is allowed to fail or
time out; invalid or missing child output falls back to a heuristic title from
the cleaned first prompt.

## Packaging

The flake exposes `packages.<system>.pi-session-namer`, which installs the
package root below `share/pi-packages/pi-session-namer`. CriomOS-home can expose
that output through a stable Home Manager symlink such as
`$HOME/.pi/agent/packages/pi-session-namer` and enable it in Pi settings as
`packages/pi-session-namer`.
