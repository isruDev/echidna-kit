# echidna-kit - project context

Shared source for the EchiDNA apps (eDNALite, eDNALabel, eDNAHub). Contracts, core
runtime modules, UI styles, tooling config and the system map. Public, MIT. No build
step, no deploy: apps pin a git tag (`github:isruDev/echidna-kit#vX.Y.Z`).

## Before you build anything (mandatory)

1. Read `SYSTEM_MAP.md`: repos, the "need X -> look in Y first" table, app-local
   systems, and the "Pending adoption" table.
2. Read `MAP.generated.md`: every export, typedef, event, error code, CSS token and
   CSS class in the kit, each with file:line.
3. Search this repo, then the app repos listed in SYSTEM_MAP.md, before creating any
   type, style, module, error code, event name or contract.
4. One place for everything. When a second app needs an app-local system, move it into
   the kit in the same change and update SYSTEM_MAP.md.
5. After adding or renaming an export, typedef, event, code, token or class, run
   `npm run map` and commit `MAP.generated.md` (CI fails on a stale map).

## Stack

- Vanilla ES modules, no framework, no build. Entry points: `contracts/index.js`,
  `core/<area>/index.js`, `ui/*`, `config/*` (see the `exports` map in package.json).
- Runtime deps: papaparse (CSV parsing only), fflate (zip write and read).
- Tests: vitest. `node` project (in-memory folder fake), `browser` project
  (Playwright Chromium, OPFS). `npm test` runs lint first (JSDoc rules, docstring
  check, map freshness).

## Conventions

- TDD: failing test first, always.
- Full JSDoc on every function, arrow and callback; `@example` on exports; typedefs in
  one `types.js` per area; no `any` or `*`.
- Entry points (`index.js`) only re-export. Files are named by purpose.
- CSS values come from `ui/styles/tokens.css` only; dark is the base theme, light must
  stay in step (both light blocks). Compact layouts.
- Commit messages under 80 chars, no attribution. Ask before commit and push.

## Release

Bump `version`, run `npm test`, commit, tag `vX.Y.Z`, push the tag. CI installs the tag
as a git dependency in a throwaway consumer. Apps then bump their pin.
