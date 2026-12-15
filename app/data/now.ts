export interface NowItem {
  label: string;
  text: string;
}

/** A /now page, not a résumé — edit this list when what's on the plate
 *  changes, and update `updated` in the same commit. */
export const updated = "December 2026";

export const nowItems: NowItem[] = [
  {
    label: "At Agneyas Labs",
    text: "A hybrid battery digital twin on EV cycling data. An equivalent-circuit model constrains the known physics (terminal voltage, internal resistance, capacity fade), and a learned residual network absorbs what it misses: nonlinear aging, cell-to-cell variance and thermal effects.",
  },
  {
    label: "Training",
    text: "akshara, a small GPT-style language model trained from scratch on my 4 GB laptop GPU, with my own byte-level BPE tokenizer for Kannada, Hindi and English. The tokenizer, the model and the training loop are done. The main run and a scaling sweep across model sizes are next, and then it goes public.",
  },
  {
    label: "Building",
    text: "lore (a working name), a database engine written from scratch in Go for the context coding agents need about a company: decisions, conventions, code facts, incidents. Storage, a text index and a vector index are done. Next are the parts a generic vector store doesn't have: access scopes enforced inside the search, superseded decisions, and facts that go stale when the code they describe changes.",
  },
  {
    label: "Finishing",
    text: "Quests in Timeblock, my time-blocking desktop app. Weekly goals had me logging for two days and then stopping, so each day now gets up to three small quests with XP and streaks, and logging is one click. It's merged; a round of timer and logging fixes comes before the release.",
  },
  {
    label: "Labelling",
    text: "A blind pass over trajeval's 200 judge-calibration answers. My first review saw Claude's draft label beside each answer, so there's no independent agreement figure yet to hold the judge against.",
  },
  {
    label: "Just shipped",
    text: "nanoserve, trajeval, maatu and seatlock, the four projects on my résumé, each written up under Work.",
  },
];
