import { StimBank, SubInfo, TaskSettings, TrialBuilder, mountTaskApp, next_trial_id, parseCsvRows, parsePsyflowConfig, reset_trial_counter, set_trial_context, type CompiledTrial, type ReducedTrialRow } from "psyflow-web";
import { runTrial } from "./src/run_trial";
import { studyPlans, testPlans, summary, validateItems, type Item, type TrialPlan } from "./src/utils";
const ID = "H000067-directed-forgetting-task";
type S = TaskSettings & Record<string, unknown>;
async function text(p: string) {
    const r = await fetch(new URL(p, import.meta.url));
    if (!r.ok)
        throw new Error(`Failed ${p}`);
    return r.text();
}
function wait(b: StimBank, id: string, stim: string, i: number, d?: (r: ReducedTrialRow[]) => Record<string, unknown>): CompiledTrial {
    const t = new TrialBuilder({ trial_id: id, block_id: id, trial_index: i, condition: id }), u = t.excludeFromReduced().unit(id).addStim(d ? (_s, r) => b.get_and_format(stim, d(r.getReducedRows() as ReducedTrialRow[])) : b.get(stim));
    set_trial_context(u, {
        trial_id: id, phase: id, deadline_s: null, valid_keys: ["space"], block_id: id, condition_id: id, task_factors: { stage: id }, stim_id: stim
    });
    u.waitAndContinue({ keys: ["space"] });
    return t.build();
}
function one(s: S, b: StimBank, p: TrialPlan) {
    const t = new TrialBuilder({ trial_id: next_trial_id(), block_id: p.phase, trial_index: p.trial_index_in_block, condition: p.condition });
    t.setTrialState("subject_id", s.subject_id);
    t.setTrialState("run_mode", s.preview_mode === "demo" ? "demo" : "human");
    t.setTrialState("plan_seed", Number(s.plan_seed));
    t.setTrialState("block_idx", p.phase === "study" ? 0 : 1);
    runTrial(t, p, { settings: s, stimBank: b });
    return t.build();
}
export function build(s: S, b: StimBank, items: Item[]) {
    reset_trial_counter();
    const demo = s.preview_mode === "demo";
    const study = studyPlans(items, Number(demo ? s.demo_per_cue : s.study_items_per_cue), Number(s.plan_seed)), test = testPlans(items, study, Number(demo ? s.demo_foils : s.recognition_foils), Number(s.plan_seed)), rows = [
        wait(b, "instruction", demo ? "demo_instruction" : "instruction", -2), ...study.map(p => one(s, b, p)), wait(b, "test_instruction", "test_instruction", -1), ...test.map(p => one(s, b, p))
    ];
    rows.push(wait(b, "good_bye", "good_bye", 9999, r => {
        const x = summary(r), f = (v: number | null) => v === null ? "--" : `${(v * 100).toFixed(1)}%`;
        return {
            timeouts: x.timeouts, remember: f(x.remember), forget: f(x.forget), effect: f(x.effect), false_alarm: f(x.false_alarm)
        };
    }));
    return rows;
}
export async function main(root: HTMLElement) {
    const [y, c] = await Promise.all([text("./config/config.yaml"), text("./assets/stimuli.csv")]), p = parsePsyflowConfig(y, import.meta.url), items = validateItems(parseCsvRows<Item>(c)), s = TaskSettings.from_dict(p.task_config) as S;
    s.triggers = p.trigger_config;
    const b = new StimBank(p.stim_config);
    return mountTaskApp({
        root, task_id: ID, task_name: "Directed Forgetting Task", task_description: "Browser companion for canonical T000067 item-method task.", settings: s, subInfo: new SubInfo(p.subform_config), stimBank: b, buildTrials: () => build(s, b, items)
    });
}
export default main;
