# A faster generator and an unfinished deployment goal

A deployment took 18m 21s. Cutting that by 80% left about 3m 40s for the
whole job. Publishing the two sites alone took 4m 45s. Even a generator
that finished instantly would leave publishing 65 seconds over budget.

This is an anonymized account of one manual `/delusional` session in Codex.
It illustrates how the rewrite shaped the acceptance test. We did not run
a separate trial with the original prompt alone.

## Original request, condensed

> The current deploy takes too much time and uses too many resources.
> Make it 80% faster without losing anything.

## What changed after Regenerate

The first preview scored 85/100. It proposed comparing production medians,
but access to comparable measurements was uncertain. The user chose
**Regenerate**. The second preview scored 100/100 and the user chose **Run**.
The score described how clearly the task could be tested. The speedup still
had to be measured.

These lines from the approved rewrite determined what counted as evidence.

> Benchmark the original and optimized paths on the same revision and runner class.
> Compare cold builds, repeat builds, and builds with changed inputs.
> Check output equivalence and verify that failed checks still block release.
> Count work moved into other jobs. Where production measurements are unavailable,
> label local results separately.

## Which clock counts?

The two generators already ran in parallel. Together they occupied 8m 22s of
the production job. Removing that entire stage would still leave 9m 59s.
That calculation gave us two separate questions.

1. How much work could we eliminate from generation?
2. How quickly could the complete release finish, including publication and verification?

A CPU profile pointed to the first answer. The slower generator spent about
79% of sampled CPU time rebuilding redirect rules. Looking up price history
for one product triggered a scan of the entire catalog. Each builder now
reuses the rules for its snapshot. The change also buffered page writes and
stopped collecting related products once four preferred matches were found.

## Local result

Both versions ran on the same Mac with a fixed clock and the same catalog
snapshot. Both omitted live shop probes and production API exports. Each
version ran the two generators together once.

| Measurement | Before | After |
| --- | ---: | ---: |
| Site A elapsed time | 106.63 s | 16.90 s |
| Site B elapsed time | 353.09 s | 40.16 s |
| Combined CPU time | 461 s | 59 s |
| Site B peak memory | 1,029 MiB | 223 MiB |

Site B finished last in both runs. Its elapsed time fell **88.6%**.
Adding the two elapsed times would double-count overlapping work.

All 16,031 file paths matched. Of those, 16,025 files matched byte for byte.
The other six contained the same variant rows in a different order. The
existing sort left ties on price and title unresolved. Both stock states
were preserved. Smaller fixtures matched byte for byte across fresh, repeat
and changed-input builds. Simulated failures in either generator blocked
publication.

## What remains open

The production target still needs a comparable run from job start through
the final release check, with total runner time across all jobs. The next
place to investigate is publishing. Compare the files whose contents changed
with the files actually uploaded.

For a similar task, put this question in the brief before choosing **Run**.

> If the slowest step took zero seconds, would the whole workflow meet the target?
