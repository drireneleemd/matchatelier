# Bundled ffprobe provenance and license
The former GPL-3.0 @ffprobe-installer/linux-x64 dependency is removed.
Replacement: FFmpeg-Builds/FFmpeg-Builds dated autobuild-2026-12-18-12-47,
ffmpeg-n8.1.4-43-gfc652537fd-linux64-lgpl-8.1.tar.xz.
Archive SHA-256: ed541c21d5b93e18357e8b445e5f23e1e55981c6ad9ccc69ccde652acd523bbf
Archive size: 56,533,072 bytes. Pin verified against upstream release asset metadata.
Build downloads only this dated URL, verifies SHA-256 before extraction/execution,
and rejects shared FFmpeg/codec libraries, non-allowlisted ELF dependencies,
GPL/nonfree configuration or a non-LGPL-3.0 notice. FFmpeg libraries
must be static (configure defaults or explicit --enable-static --disable-shared); the executable may link
base Linux runtime libraries. This is not a fully static/musl executable.
The dependency list is recorded in its manifest; Preview runtime execution
is required to confirm the deployment image supplies compatible base libraries.
The executable's own -L and -version output and SHA-256 manifest ship server-only.
No runtime download, public executable, or rolling latest URL.
Upstream: https://github.com/FFmpeg-Builds/FFmpeg-Builds
Source: https://github.com/FFmpeg/FFmpeg/commit/fc652537fd
Build recipes: upstream dated release and repository history; preserve exact build
materials and applicable dependency notices/source before any binary conveyance.
LGPL is not an absence of obligations. This change does not establish full legal
compliance or constitute a security audit. PM retains source/conveyance review,
native Chrome/Safari cold/warm Preview smoke and actual function-size acceptance.
CI must execute the pinned artifact and verify its own license before acceptance.

CI executable -L establishes LGPL-3.0-or-later, not LGPL-2.1. This corrects the former misidentification; acceptance of LGPL-3.0 conveyance obligations remains a PM release gate. Do not merge/deploy solely on green CI.

The pinned configuration enables version3, consistent with its LGPL-3.0-or-later notice. This flag does not by itself enable GPL; --enable-gpl and --enable-nonfree remain rejected. Version-3 licensing is explicit and not represented as LGPL-2.1.
