# Director-only recording smoke gate (not activated)

Set server-only DIRECTOR_RECORDING_SMOKE_ENABLED=true and DIRECTOR_RECORDING_SMOKE_USER_ID to the director's exact verified auth.users UUID only after PM release review. Never expose these through NEXT_PUBLIC. No global recording enable flag is introduced. Leave PILOT_OPEN and public recording gate closed. Disable the smoke flag to block new starts/begins/feedback requests; owned stop/upload/finalize/playback remain available for recovery. Existing allowance/consent/ownership/budget checks still apply; this is not an entitlement grant.

This slice does not implement 1–6 question selection or question-credit accounting. Do not run the requested one-question provider smoke until that implementation and its CI pass. No production env, provider call, migration, merge or deployment performed.
