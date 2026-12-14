/** Pictures of the running thing, taken from each project's own repo (docs/), shown at the top of its
 *  case study in place of a plate. A project without one keeps its plate (components/art/Plate.tsx) or,
 *  for Inferbench, the measured roofline. The nanoserve frame is from its demo video, which plays from
 *  the same figure (no sound track; it never plays by itself). */

export interface Shot {
  kind: "screenshot" | "video";
  /** The picture (the video's poster). */
  src: string;
  /** The same screen in its dark theme, shown at night. */
  dark?: string;
  video?: string;
  w: number;
  h: number;
  alt: string;
  caption: string;
}

export const SHOTS: Record<string, Shot> = {
  seatlock: {
    kind: "screenshot",
    src: "/work/seatlock.webp",
    w: 2000,
    h: 1288,
    alt: "Seatlock's seat map for a show: a grid of seats in eight rows, two picked by the visitor, two held by someone else, four sold, and a five-minute hold timer beside it.",
    caption: "The seat map with a hold in progress: E6 and E7 are the visitor's, two seats in row C are held by someone else, and the hold counts down from five minutes. From the repo's docs/seat-map.png.",
  },
  nanoserve: {
    kind: "video",
    src: "/work/nanoserve-poster.webp",
    video: "/work/nanoserve-demo.mp4",
    w: 1920,
    h: 1080,
    alt: "A table of measured speed-ups over stock fp16 cuBLAS, one row per weight shape and one column per batch size, titled: stock fp16 cuBLAS only wins at M = 1.",
    caption: "From the 97-second demo: the GEMM dispatch measured at start-up, the speed-up over stock fp16 cuBLAS for each weight shape and batch size (results/gemm_dispatch.json). Play it for the whole run: the scheduler, real answers streaming, and the tests.",
  },
  trajeval: {
    kind: "screenshot",
    src: "/work/trajeval.webp",
    w: 2000,
    h: 1702,
    alt: "The trajeval dashboard's overview: a grid of every attempt by every run on every task, one bar per trial, filled when it passed.",
    caption: "The live dashboard's overview: all 2,720 attempts, one bar per trial, filled when it passed. Each row is a run, each column a task.",
  },
  maatu: {
    kind: "screenshot",
    src: "/work/maatu.webp",
    w: 2000,
    h: 1733,
    alt: "maatu's demo page: a recorded call drawn as two waveforms, the caller and maatu, with the pause before each reply measured and the replies captioned below.",
    caption: "The live demo page: a recorded call drawn as two waveforms, the caller above and maatu below, with the pause before each reply measured.",
  },
  "argus-fraud-detection": {
    kind: "screenshot",
    src: "/work/argus.webp",
    dark: "/work/argus-dark.webp",
    w: 1400,
    h: 925,
    alt: "The Argus analyst dashboard: counts of transactions scored and flagged, a live feed of scored transactions, the latest risk score on a gauge, and a list of alerts.",
    caption: "The analyst dashboard on a synthetic stream: each transaction scored as it arrives, the flagged ones listed as alerts. From the repo's docs/screenshots.",
  },
};
