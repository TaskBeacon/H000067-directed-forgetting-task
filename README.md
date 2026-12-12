# Directed Forgetting Task (Web)
Browser companion to canonical `T000067-directed-forgetting-task`, preserving post-item remember/forget cues, 30/30 balance, testing every studied item, 60 foils, and directed-forgetting score semantics.

The dispatch workflow requires `TASKBEACON_ORG_DISPATCH_TOKEN` access to `TaskBeacon/psyflow-web` with `Contents: Read and write`.



## Data and scoring

Use `phase` to distinguish study from recognition. Study rows record the post-word cue with a blank `correct_key`. For every recognition probe, F means OLD and J means NEW, irrespective of the earlier cue. A timeout has no response or RT, is flagged by `timed_out`, and is counted separately. Hit and false-alarm rates use answered probes in the corresponding group. An empty denominator displays as `--`. The reported effect subtracts the forget hit rate from the remember hit rate. Earlier exports used all probes as denominators, so recalculate both versions before pooling.

The fixed word list uses 30 targets per cue and 60 uncued distractors. Both implementations derive 32-bit study and test seeds from `plan_seed` 67067 and use the same shuffle order. This changes earlier desktop ordering. For linkage retain `subject_id`, `run_mode`, `plan_seed`, `phase` and `item_id`. Cue assignments are fixed by word and may confound word characteristics with instruction.

Demo mode includes six words per cue, all 12 old words and 12 foils. It shortens fixation, study and cue durations to 0.2, 0.8 and 0.8 seconds. The 3-second recognition deadline is unchanged. Human runs use 60 study and 120 recognition rows, with 0.5, 2 and 2 seconds at study.
