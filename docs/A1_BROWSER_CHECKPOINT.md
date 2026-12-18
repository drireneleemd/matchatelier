# A1 browser verification checkpoint

545ede0 CI 50190133091 green: recorder integration and 5 injected-storage behavior tests.
a307432 CI 50190444878 browser package installation failed on Ubuntu 26.04.
9daeb00 CI 50190773668: lint/typecheck/168 unit tests passed; existing fragmented-MP4 probe failed on Ubuntu 24.04 FFmpeg 6.1 before browser execution.
Correction: retain original ubuntu-latest media verification environment and run native Chromium suite in a separate required Ubuntu 24.04 job. Neither test removed nor assertion weakened. This head CI pending.

Browser tests use native IndexedDB and Web Locks, real React recorder DOM; synthetic MediaRecorder and network/Storage upload. Not a live mic, Supabase, production bundling or Safari test.

Remaining acceptance: browser job green, orphan/token and cleanup-finalize races, executable SQL concurrency, scheduler wiring/activation, live Supabase/browser/deployment media validation. A1 in_progress; PR #3 draft; A0 closed. No migrations/deploy/scheduler activation performed.
