# echidna-kit

Shared contracts, core runtime, UI styles and tooling for the EchiDNA apps (eDNAHub,
eDNALite, eDNALabel). Vanilla ES modules, no build step; apps import the source through Vite.

## Install

    npm install github:isruDev/echidna-kit#v0.1.0

## Use

- Contracts: `import { classifyId, RECORD_SCHEMAS } from 'echidna-kit/contracts'`
- Core: `echidna-kit/core/{csv,hash,errors,events,catalog,logger,backup,fs}`
- UI: `echidna-kit/ui/<file>.js`, styles `echidna-kit/ui/styles/<file>.css`
- Config: `echidna-kit/config/{eslint.config.js,vitest.presets.js,vite-pwa.js}`
- Test helpers: `echidna-kit/test-support/{codes,timing}.js`
- Duplicate guard in your app's lint: `echidna-dup-check`

## Before you build anything

Read `SYSTEM_MAP.md` (what lives where, "look here before you build X") and
`MAP.generated.md` (every export, typedef, event, error code, CSS token and class with
file:line).

## Develop

    npm install
    npx playwright install chromium
    npm test

`npm test` runs lint first (eslint JSDoc rules, docstring check via Python 3, map
freshness). After changing an export, typedef, token or class: `npm run map` and commit
`MAP.generated.md`.

## License

MIT
