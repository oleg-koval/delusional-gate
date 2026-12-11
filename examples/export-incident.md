# Export incident comparison

This is one synthetic replay. GPT-6.2-Sol at low reasoning effort answered both prompts
in separate, fresh Codex sessions, with the same evidence and a 180-word limit.
The Delusional Gate v0.2.1 Codex rewrite template supplied the second prompt.

Both runs received this instruction:

> Answer the user from the supplied fixture only. Give a standalone answer in at most 180 words. Do not call tools, make changes, or invent observations.

## Original prompt

> What should we do about these export failures?

## Original output

> Pause further rollout once approved. Peak PDF failures rose from 5% to 19% (50 to 190 per 1,000 attempts). Failure rates in the other three segments held steady.
>
> The new renderer failed 28.3% of peak attempts versus 5% on legacy. The rollout prioritized larger jobs, so the raw comparison cannot isolate the renderer’s effect. Deadline errors after font-cache misses accounted for 143 of the new renderer’s 170 failures. Investigate that path first and run matched-job trials on both renderers under comparable peak load. Compare deadline failures and latency by file size and cache state.
>
> If temporary rerouting is approved, cap it at 30 attempts per peak hour, roughly one-third of the new renderer’s peak traffic, and monitor legacy load and failures. Resume rollout only after matched trials and a limited peak rollout show the failure rate is back near the prior 5% baseline.

## Delusional Gate rewrite

> Investigate the export failures and recommend what we should do to restore reliable exports. Use the available failure reports, logs, and export history to establish which exports are affected, when the failures began, and whether they share a cause. Distinguish confirmed findings from hypotheses and identify any missing evidence that could change the recommendation.
>
> Give us a prioritized response covering immediate recovery, a durable fix, and how to verify both. Explain which failed exports can be retried safely, where a retry could create duplicates or incomplete output, and how to check recovered exports for completeness. Identify any steps that depend on another team or require approval. Obtain separate approval before retrying exports, changing production, or making other external writes.
>
> **Definition of done:** Deliver a recommendation backed by traceable evidence that accounts for every accessible, in-scope failure or explains the remaining coverage gaps. Include the first action to take, the conditions for taking it, and measurable checks for declaring recovery complete. Stop once the evidence supports a decision or a specific missing input prevents one.
>
> If you can't get there, show me how far you got and what stopped you.

## Output with the rewrite

> Peak PDF failures rose from 50/1,000 to 190/1,000 across consecutive seven-day windows. Exact onset is unknown. CSV off-peak and peak stayed at 0.5% and 3%, respectively. Off-peak PDF stayed at 1%.
>
> Peak PDF failures were 20/400 on legacy and 170/600 on the new renderer. Deadline errors after font-cache misses explain 143 new-renderer failures. The remaining 27 and legacy failures lack breakdowns. Larger jobs skewed toward the new renderer, so a shared cause remains unconfirmed.
>
> 1. **Contain.** Seek separate production approval to pause rollout. With routing approval, divert at most 30 peak attempts/hour to legacy. The new renderer receives about 90/hour.
> 2. **Recover.** Obtain separate retry approval. Retry only after export history and storage confirm no committed artifact or delivery. Reconcile partial, published, or ambiguous outputs before retrying to avoid duplicates or incomplete delivery.
> 3. **Fix and verify.** Have renderer owners run size-matched trials and validate a cache fix. Check recovered PDFs against expected records and pages, confirm one complete artifact per export, and require peak PDF failures at or below 5% over seven days.

## What changed

| Check | Original output | Output with rewrite |
|---|---|---|
| Isolates peak PDF failures and recommends pausing the rollout | Yes | Yes |
| Explains when an export can be retried without duplicating a delivery | No | Yes |
| Specifies a check for complete recovered PDFs | No | Yes |
| Sets a recovery threshold and measurement window | Near the prior 5% baseline | At or below 5% over seven days |

The original answer gives more detail on matching peak load and what to measure
in renderer trials, including latency and cache state. Both answers flag the
different file-size mixes, so the renderer comparison alone cannot establish cause.

## Shared evidence

Synthetic incident fixture. Each row gives export attempts and failures for two consecutive seven-day windows.

| Segment | Previous attempts | Previous failures | Current attempts | Current failures |
|---|---:|---:|---:|---:|
| CSV off-peak | 6000 | 30 | 6200 | 31 |
| CSV peak | 600 | 18 | 600 | 18 |
| PDF off-peak | 2400 | 24 | 2400 | 24 |
| PDF peak | 1000 | 50 | 1000 | 190 |

Current peak PDF cohort: the legacy renderer failed 20 of 400 attempts; the new renderer failed 170 of 600. The rollout prioritized larger jobs, so the two cohorts had different file-size mixes. Deadline errors following a font-cache miss accounted for 143 of the 170 failures on the new renderer. There are no matched-job trials yet.

The legacy fallback has spare capacity for 30 attempts per peak hour. The new renderer receives about 90 peak attempts per hour. Pausing further rollout is reversible. No changes or traffic routing have been approved.
