# A2 pinned ffprobe packaging and deployed smoke
Status: implementation checkpoint; exact-head CI pending. No merge/deploy/activation.

## Packaging
npm optional dependency pins ONLY @ffprobe-installer/linux-x64 5.2.0 with tarball SRI.
Linux x64 builds fail if it is omitted; other local platforms require an explicit
AUDIO_FFPROBE_PATH. Vercel architecture other than Linux x64 fails the build.
npm run build prebuild verifies exact 78,926,144-byte Git blob, static ELF
(no PT_INTERP), version/license and executable mode, then copies to
vendor/ffprobe/linux-x64. No download at function invocation.
Next outputFileTracingIncludes targets /api/audio only, including notice/version/hash.
postbuild verifies the actual route NFT includes every asset and counts unique
real traced files; rejects >=240,000,000 bytes (below standard 250 MB path).
Do not rely on Vercel large-function beta or enable it to bypass a failure.
Vercel can regroup routes: its actual emitted function size is an additional
PM deployment check, not proven by the NFT estimate.

AUDIO_FFPROBE_PATH may be blank (packaged Linux x64 default), or explicitly
vendor/ffprobe/linux-x64/ffprobe. Relative paths resolve from process.cwd().
Do not set a build-host absolute path such as /vercel/path0 or /usr/bin/ffprobe.
An invalid explicit override does NOT fall back. AUDIO_FFMPEG_PATH is used only
to generate synthetic CI fixtures; FFMPEG_PATH is not read. No ffmpeg bundle needed.
Probe reads one local tempfile, file protocol only, bounded child timeout/output.
It never trusts client duration or merely a container-duration header.
Existing packet-duration, digest, atomic caps and billing semantics unchanged.
Generated executable is server-only; not public. License/provenance gate:
docs/FFPROBE_THIRD_PARTY.md.

## CI evidence requirements
CI prepares the binary before integration tests and sets AUDIO_FFPROBE_PATH to
the packaged relative path, NOT /usr/bin/ffprobe. Existing 24-minute streaming
WebM/no-duration-header and fragmented MP4 cases therefore run the shipped binary.
Added path resolution/missing-binary fail-closed and exact-binary/license tests.
Every production Next build runs trace/size verification via postbuild.
Synthetic media is not native Chrome/Safari or deployed Vercel proof.

## PM-owned deployed smoke (not executed by engineering)
1. Review licenses/source and old-build security risk; record acceptance or block.
   Keep A0, both workers, monitor and scheduler disabled. Use isolated Preview
   Supabase/test identities, no real applicant data or production service secrets.
2. Deploy only after approval. Record commit/deployment ID, Linux x64 Node runtime,
   actual function uncompressed bytes, and successful prebuild/postbuild output.
   Confirm executable/notice included in Vercel function assets and no public URL.
3. Set AUDIO_FFPROBE_PATH=vendor/ffprobe/linux-x64/ffprobe or remove stale override;
   redeploy. Never assume env change affects an existing deployment.
4. In an authorized isolated test session, use existing authenticated /api/audio
   begin/stop/upload/finalize flow; do not open A0 globally or add a public probe
   endpoint. If closed begin gate prevents fixture setup, PM may seed an isolated
   synthetic owned stopped attempt via trusted existing DB tools, upload fixture
   to its immutable private path, then use normal authenticated finalize.
   Use Chrome native WebM and Safari native fragmented MP4; verify measured
   duration and SHA-256 persisted. Test cold then warm invocation; no ENOENT,
   EACCES, ELF/shared-library errors, timeout or 413. Direct storage upload remains
   required; do not POST media bytes through Vercel.
5. Test one 24-minute no-duration-header fixture; then six takes totaling <=24m,
   partial final take/time-cap and finalize retry. Check cumulative ledger does
   not double-charge or accept excess capture. Record elapsed time/max memory;
   route default deadline must cover both bounded child processes + storage/DB.
6. Malformed bytes/video/multiple streams/missing or invalid probe path must fail
   without finalization, billed-duration persistence or provider dispatch.
   A configured-invalid-path negative test belongs on separate isolated Preview;
   restore and redeploy before continuing. Confirm local capture is retained.
7. Two-user unauthorized finalize and expired-media behavior unchanged. Record
   only IDs/status/duration/hash/size, never audio/transcript/secrets in logs.
8. Restore gates off; append deployment receipt/results to handoff. Separate
   explicitly approved provider/billing smoke follows; bundling alone is not
   permission to activate paid workers. Rollback: prior app build + gates disabled,
   preserve recordings, audit, schema and dispatched holds.

## Limits and fallback decision
Standard Vercel function path is 250 MB; larger Fluid functions are optional beta.
https://vercel.com/docs/functions/limitations
https://vercel.com/changelog/vercel-functions-can-now-be-up-to-5-gb-in-package-size
Next route tracing: https://nextjs.org/docs/app/api-reference/config/next-config-js/output
Static binary alone fits; final measured trace/deployment must prove app fit.
Pure-JS WebM/MP4 parser is NOT added in parallel while bundling remains feasible.
If actual Vercel combined function exceeds limits or native execution fails, stop
release and implement separately reviewed fail-closed parser + WebM lacing/Opus
and MP4 sample-table/fragment tests; never substitute metadata-only duration.
