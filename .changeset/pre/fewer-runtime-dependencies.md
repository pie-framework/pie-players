---
"@pie-players/pie-players-shared": patch
"@pie-players/tts-server-sc": patch
---

`@pie-players/pie-players-shared` no longer depends on `semver` or `ipaddr.js`, and `@pie-players/tts-server-sc` no longer depends on `jose`, so hosts install three fewer third-party packages (PIE-1707). The loaders compare versions with their own SemVer 2.0.0 functions, which match `semver`'s strict-mode answers, and the build inlines `ipaddr.js` into the `security/private-hosts` entry. The SchoolCity provider signs its HS256 bearer token with `node:crypto`; the token carries the same header and claims.
