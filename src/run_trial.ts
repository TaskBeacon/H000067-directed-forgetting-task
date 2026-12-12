import { set_trial_context, type StimUnit, type StimBank, type TaskSettings, type TrialBuilder, type TrialSnapshot } from "psyflow-web";
import type { TrialPlan } from "./utils";
type S = TaskSettings & Record<string, unknown>;
const num = (s: S, k: string, d: number) => Number.isFinite(Number(s[k])) ? Number(s[k]) : d;
function tm(s: S) {
    const c = s.triggers as Record<string, unknown>;
    return ((c?.map && typeof c.map === "object") ? c.map : c) as Record<string, number>;
}
function resp(s: TrialSnapshot, l: string) {
    const v = s.units[l]?.response;
    return typeof v === "string" && v ? v : null;
}
function rt(s: TrialSnapshot, l: string) {
    const v = s.units[l]?.rt;
    return typeof v === "number" && Number.isFinite(v) ? v : null;
}
function ctx(u: StimUnit, t: TrialBuilder, p: TrialPlan, phase: string, d: number, keys: string[], id: string) {
    set_trial_context(u, {
        trial_id: t.trial_id, phase, deadline_s: d, valid_keys: keys, block_id: t.block_id, condition_id: p.condition_id, task_factors: { ...p, stage: phase }, stim_id: id
    });
}
export function runTrial(t: TrialBuilder, p: TrialPlan, o: {
    settings: S;
    stimBank: StimBank;
}) {
    const { s, bank } = { s: o.settings, bank: o.stimBank }, g = tm(s);
    Object.entries(p).forEach(([k, v]) => t.setTrialState(k, v));
    if (p.phase === "study") {
        const scale = s.preview_mode === "demo" ? Number(s.demo_study_scale) : 1;
        const fd = scale * num(s, "fixation_duration", .5), wd = scale * num(s, "word_duration", 2), cd = scale * num(s, "cue_duration", 2), f = t.unit("study_fixation").addStim(bank.get("fixation"));
        ctx(f, t, p, "study_fixation", fd, [], "fixation");
        f.show({ duration: fd, onset_trigger: g.fixation });
        const w = t.unit("study_word").addStim(bank.rebuild("word", { text: p.word }));
        ctx(w, t, p, "study_word", wd, [], p.item_id);
        w.show({ duration: wd, onset_trigger: g.study_word });
        const c = t.unit("memory_cue").addStim(bank.get(`cue_${p.memory_cue}`));
        ctx(c, t, p, "memory_cue", cd, [], p.memory_cue);
        c.show({ duration: cd, onset_trigger: g[`cue_${p.memory_cue}`] });
        t.finalize((_x, _r, h) => h.setTrialState("outcome", p.memory_cue));
    }
    else {
        const d = num(s, "recognition_duration", 3), keys = ["f", "j"], u = t.unit("recognition_word").addStim(bank.rebuild("word", { text: p.word }));
        ctx(u, t, p, "recognition_word", d, keys, p.item_id);
        u.captureResponse({
            keys, correct_keys: [p.correct_key], duration: d, onset_trigger: g[p.is_old ? "recognition_old" : "recognition_new"], response_trigger: { f: g.old_response, j: g.new_response }, timeout_trigger: g.recognition_timeout, terminate_on_response: true
        });
        t.finalize((x, _r, h) => {
            const k = resp(x, "recognition_word"), out = k == null ? "timeout" : p.is_old ? k === "f" ? "hit" : "miss" : k === "f" ? "false_alarm" : "correct_rejection";
            h.setTrialState("response_key", k ?? "");
            h.setTrialState("response_rt", k ? rt(x, "recognition_word") : null);
            h.setTrialState("timed_out", !k);
            h.setTrialState("correct", k === p.correct_key);
            h.setTrialState("response_correct", k === p.correct_key);
            h.setTrialState("outcome", out);
        });
    }
    return t;
}
export { runTrial as run_trial };
export default runTrial;
