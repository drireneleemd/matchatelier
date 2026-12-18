# Bundled ffprobe provenance and license
The server-only Linux x64 executable is from @ffprobe-installer/linux-x64 5.2.0.
npm tarball integrity is pinned in package-lock.json. No runtime download.
Upstream repository: https://github.com/SavageCore/node-ffprobe-installer
Reviewed immutable source tree: ae5cd828e363b1bef2763a7708fc3cb30c0cf2fc
Binary path: platforms/linux-x64/ffprobe
Git blob identity: 43afca94e3c3cb395c2ed5d4f3a1a61b57561021
Exact executable size: 78,926,144 bytes (about 75.27 MiB).
Upstream build: John Van Sickle 20230721-c2b3861.
Binary package license: GPL-3.0, NOT the installer's LGPL wrapper license.
Build captures the executable's own -L license notice and -version configuration
alongside an SHA-256 manifest; all are included in the /api/audio function trace.

This is a separate subprocess, not statically linked into application JavaScript.
No conclusion that the application's source must be GPL is asserted here.
PM/director must review hosted third-party binary conveyance and retain/provide
the applicable license and exact corresponding source/build material if required.
The npm package does not itself establish complete corresponding-source compliance.
Upstream source availability/build-material review remains a release gate.
Do not expose this binary through public/ or a download endpoint.
The 2023 build is old: a pinned identity is reproducibility, not a security audit.
A supported refreshed/custom minimal static build should be reviewed before broader
untrusted-media rollout. Never swap a rolling latest download into this pin.
