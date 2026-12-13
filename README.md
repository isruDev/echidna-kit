# echidna-kit

Shared source for the EchiDNA apps (eDNALite, eDNALabel, eDNAHub): data contracts,
core runtime modules (events, errors, logger, csv, hash chain, fs, backup), UI styles
and primitives, lint and test config, and the system map.

No build step and no deploy. Apps pin a tag and import the source through Vite:

    "echidna-kit": "github:isruDev/echidna-kit#v0.1.0"

Start with `SYSTEM_MAP.md` (what lives where), then `MAP.generated.md` (every export).

    npm install
    npx playwright install chromium
    npm test

License: MIT.
