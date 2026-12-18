/** Deterministic transcript observations, not acoustic disfluency detection. */
export function transcriptMetrics(text: string, durationMs: number) {
  if (!Number.isFinite(durationMs) || durationMs <= 0) throw new Error("Invalid verified media duration");
  // Unicode letter/number tokens; apostrophes remain inside words.
  const tokens = text.normalize("NFKC").match(/[\p{L}\p{N}]+(?:['\u2019][\p{L}\p{N}]+)*/gu) ?? [];
  const fillers = { um: 0, uh: 0, erm: 0 };
  for (const token of tokens) {
    const word = token.toLowerCase();
    if (word === "um" || word === "uh" || word === "erm") fillers[word]++;
  }
  const total = fillers.um + fillers.uh + fillers.erm;
  return {
    version: "transcript-metrics-v1",
    wordCount: tokens.length,
    durationMs,
    paceWordsPerMinute: tokens.length * 60_000 / durationMs,
    paceLabel: "Estimated pace (words/minute, including pauses)",
    fillerCounts: fillers,
    fillerCount: total,
    fillersPerMinute: total * 60_000 / durationMs,
    fillerLabel: "Fillers detected in transcript (um / uh / erm)",
    limitation: "Transcription may omit or misrecognize fillers; these are transcript-based estimates.",
  };
}
