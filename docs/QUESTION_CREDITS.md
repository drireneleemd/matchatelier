# Question credits

Question credits: 1–6 selector and atomic start/reserve + abandon/release implemented. Additive 000021 preserves historical ledger units; existing pilot+admin100 converts to 606 total credits before historical usage, no duplicate grant. Publication settles delivered answers and releases unreached credits; summary only at 6 completed. Migration NOT applied live; exact-head CI pending. No activation/merge/deploy/provider calls.

session_allowance remains issuance units. Generated question_credits multiplies by six for existing AND future grants. Legacy ledger quantities/IDs/timestamps remain unchanged (unit=session); new rows use unit=question_credit. Mixed units require conversion. Legacy reservations retain six-credit consumption; v2 reserves selected length and settles delivered answer count. Director grant conversion is automatic, not a new grant; PM must reconcile the existing pilot and admin100 rows and historical usage before migration. No identity hard-coded.

Start snapshots and reserves atomically under owner lock. Abandon rejects queued/running/delivered analysis. Publication is lease-fenced and atomic with feedback, unused-credit release and settlement. Failed jobs retain reservations for audited recovery. Provider cost holds are independent and remain conservative.
