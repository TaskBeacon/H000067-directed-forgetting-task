import { createHash } from "node:crypto";
import { expect, it } from "vitest";
import { StimBank, TaskSettings, parseCsvRows, parsePsyflowConfig, type ReducedTrialRow } from "psyflow-web";
import csv from "../assets/stimuli.csv?raw";
import yaml from "../config/config.yaml?raw";
import { build } from "../main";
import { validateItems, summary, type Item } from "../src/utils";

const items = parseCsvRows<Item>(csv);
it.each([
  ["demo", "2460bcae9de7cdfa1c44e4ccfb2598f230acc5804dd0c0fd47763b3f29b60c44"],
  ["human", "f735a6495dbc5076cfdf4e6fd5f13744479902f23c8e471d3fb1df0d4ee63166"],
])("preserves the native %s schedule and links all old words", (mode, digest) => {
  const c = parsePsyflowConfig(yaml, import.meta.url);
  const s = TaskSettings.from_dict(c.task_config) as TaskSettings & Record<string, unknown>;
  s.triggers = c.trigger_config;
  s.preview_mode = mode;
  const trials = build(s, new StimBank(c.stim_config), items);
  const rows = trials.filter(t => !t.exclude_from_reduced).map(t => t.trial_state);
  expect(rows.length).toBe(mode === "demo" ? 36 : 180);
  expect(createHash("sha256").update(rows.map(r => r.item_id).join("|")).digest("hex")).toBe(digest);
  const seen = rows.filter(r => r.phase === "study");
  expect(seen.every(r => r.correct_key === "")).toBe(true);
  expect(new Set(seen.map(r => r.item_id))).toEqual(new Set(rows.filter(r => r.correct_key === "f").map(r => r.item_id)));
});

it("rejects duplicate IDs and cues attached to distractors", () => {
  expect(() => validateItems([{...items[0],item_id:items[1].item_id}, ...items.slice(1)])).toThrow();
  expect(() => validateItems(items.map(i => i.item_role === "target" ? i : {...i,memory_cue:"forget"}))).toThrow();
});

it("excludes timeouts and reports undefined rates separately", () => {
  const rows = [
    {phase:"recognition", is_old:true, memory_cue:"remember", outcome:"hit"},
    {phase:"recognition", is_old:true, memory_cue:"remember", outcome:"timeout"},
    {phase:"recognition", is_old:true, memory_cue:"forget", outcome:"miss"},
    {phase:"recognition", is_old:false, memory_cue:"", outcome:"timeout"},
  ] as ReducedTrialRow[];
  expect(summary(rows)).toEqual({remember:1,forget:0,effect:1,false_alarm:null,timeouts:2});
  expect(summary(rows.slice(1)).effect).toBeNull();
});
