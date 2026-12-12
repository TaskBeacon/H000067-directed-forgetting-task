import { PythonRandom, type ReducedTrialRow } from "psyflow-web";
export interface Item {
    item_id: string;
    word: string;
    item_role: "target" | "distractor";
    memory_cue: string;
}
export interface TrialPlan extends Item {
    phase: "study" | "recognition";
    condition: string;
    condition_id: string;
    trial_index_in_block: number;
    is_old: boolean;
    correct_key: "f" | "j" | "";
}
function seed(n: number, l: string) {
    let h = n >>> 0;
    for (const c of l) {
        h ^= c.charCodeAt(0);
        h = Math.imul(h, 16777619) >>> 0;
    }
    return h;
}
export function validateItems(r: Item[]) {
    if (r.length !== 120 || new Set(r.map(x => x.word)).size !== 120 || new Set(r.map(x => x.item_id)).size !== 120)
        throw new Error("Expected 120 unique words and IDs");
    for (const i of r) {
        if (!/^[a-z]{5}$/.test(i.word) || !/^[SN][0-9]{3}$/.test(i.item_id))
            throw new Error("Malformed ID or word");
        if (i.item_id.startsWith("S") ? (i.item_role !== "target" || !["remember", "forget"].includes(i.memory_cue)) : (i.item_role !== "distractor" || i.memory_cue !== ""))
            throw new Error("Invalid item role or cue");
    }
    for (const cue of ["remember", "forget", ""]) {
        if (r.filter(x => x.memory_cue === cue).length !== (cue ? 30 : 60))
            throw new Error("Unbalanced cue allocation");
    }
    return r;
}
export function studyPlans(r: Item[], n: number, s: number): TrialPlan[] {
    validateItems(r);
    if (!Number.isInteger(n) || n < 1 || n > 30)
        throw new Error("Expected 1 to 30 words per cue");
    const chosen = ["remember", "forget"].flatMap(c => r.filter(i => i.memory_cue === c).slice(0, n));
    return new PythonRandom(seed(s, "study")).shuffle(chosen).map((i, k) => ({
        ...i, phase: "study", condition: i.memory_cue, condition_id: "study_" + i.item_id,
        trial_index_in_block: k, is_old: true, correct_key: ""
    }));
}
export function testPlans(r: Item[], study: TrialPlan[], n: number, s: number): TrialPlan[] {
    validateItems(r);
    if (!Number.isInteger(n) || n < 1 || n > 60)
        throw new Error("Expected 1 to 60 foils");
    const ids = new Set(study.map(x => x.item_id));
    if (!ids.size || ids.size !== study.length || study.some(p => p.phase !== "study" || p.item_role !== "target" || !r.some(i => i.item_id === p.item_id && i.item_role === "target" && i.word === p.word && i.memory_cue === p.memory_cue)))
        throw new Error("Study items must be distinct targets from this pool");
    const x = [...r.filter(i => ids.has(i.item_id)), ...r.filter(i => i.item_role === "distractor").slice(0, n)];
    return new PythonRandom(seed(s, "test")).shuffle(x).map((i, k) => ({
        ...i, phase: "recognition", condition: "recognition", condition_id: "recognition_" + i.item_id,
        trial_index_in_block: k, is_old: i.item_role === "target", correct_key: i.item_role === "target" ? "f" : "j"
    }));
}
export function summary(rows: ReducedTrialRow[]) {
    const rec = rows.filter(x => x.phase === "recognition");
    const answered = rec.filter(x => x.outcome !== "timeout");
    const rate = (group: ReducedTrialRow[], event: string) => group.length ? group.filter(x => x.outcome === event).length / group.length : null;
    const hit = (cue: string) => rate(answered.filter(x => x.is_old === true && x.memory_cue === cue), "hit");
    const remember = hit("remember"), forget = hit("forget");
    return {
        remember, forget, effect: remember === null || forget === null ? null : remember - forget,
        false_alarm: rate(answered.filter(x => x.is_old === false), "false_alarm"), timeouts: rec.length - answered.length
    };
}
