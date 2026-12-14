/* Every number in this file was checked against the project's own repo
   (test counts from each repo's own suite, results from its committed data files).
   Order is the order a hiring manager should read them in. */

export type CodeStatus = "public" | "private";

export interface Metric {
  value: string;
  label: string;
}

export interface Project {
  slug: string;
  title: string;
  shortTitle: string;
  /** Kicker shown above the title. */
  area: string;
  year: string;
  featured: boolean;
  stack: string[];
  /** One sentence: what it is. */
  blurb: string;
  /** Up to three measured numbers, biggest first. */
  headline: Metric[];
  tldr: { problem: string; approach: string; result: string };
  testCount: number;
  evidence: string;
  system: string;
  technicalInterest: string;
  challenges: string;
  retrospect: string;
  resumeBullet: string;
  github?: string;
  /** A page where it can be seen running (a dashboard, a recorded demo). */
  live?: string;
  codeStatus: CodeStatus;
}

export const projects: Project[] = [
  {
    slug: "seatlock",
    title: "Seatlock: seat booking with race-safe holds",
    shortTitle: "Seatlock",
    area: "Full stack · Concurrency",
    year: "2026",
    featured: true,
    testCount: 26,
    stack: ["TypeScript", "React", "Node.js", "Express", "PostgreSQL", "Docker", "GitHub Actions"],
    blurb:
      "Pick seats for a show, hold them for five minutes while you pay, get a ticket. Two people can click the same seat at the same moment and only one of them gets it.",
    headline: [
      { value: "1 of 50", label: "simultaneous buyers get the seat" },
      { value: "0", label: "deadlocks, holds taken in opposite orders" },
      { value: "26", label: "tests" },
    ],
    tldr: {
      problem:
        "A booking system has one rule that matters: a seat is never sold twice. The naive version breaks under load, because two requests both read 'free' before either writes, and both succeed.",
      approach:
        "Lock before you look: a hold starts with SELECT … FOR UPDATE on the seat rows, availability is read in a new statement once the locks are held, and locks are always taken in the same order (seats by id, then bookings) so overlapping requests can't deadlock. Holds expire without a background job, because availability is computed from the hold's expiry rather than stored. Confirming is idempotent.",
      result:
        "50 real parallel HTTP requests for one seat against a real PostgreSQL: exactly one 201 and 49 conflicts. 40 overlapping multi-seat holds in opposite orders: no deadlocks, no 500s, no seat owned twice. One Docker image, CI on GitHub Actions.",
    },
    evidence:
      "26 tests (Vitest and Supertest against a real PostgreSQL), run in GitHub Actions on every push. To check the tests catch the bugs, each safeguard was removed on purpose and the suite re-run: without the FOR UPDATE locks the 50-user test fails with two users on the same seat; without the lock ordering PostgreSQL reports deadlocks. Confirm clicked five times at once gives one 201, four 200s and one booking.",
    system:
      "React seat map → Express API, session in an httpOnly cookie → hold request locks the seat rows FOR UPDATE, in id order → availability re-read under the lock → all-or-nothing hold of 1 to 8 seats for 5 minutes → idempotent confirm → one Docker image, CI on GitHub Actions",
    technicalInterest:
      "Correctness comes from where the read happens, not from a cleverer check. Under PostgreSQL's default isolation each statement sees what was committed before it began, so the request that waited on the lock reads the winner's booking in its next statement and gets a 409. And because expiry is computed rather than stored, a crashed server can never leave seats stuck.",
    challenges:
      "Proving it rather than asserting it. A race that shows up one run in a hundred passes most test suites, so the tests fire real parallel requests at a real database, and the suite itself was checked by deleting each safeguard and watching its test go red.",
    retrospect:
      "Payment is simulated; the confirm step is where a real charge would go. The seat map polls every 3 seconds where server-sent events would push changes, and there is one venue layout (8 rows of 12) where a real system would store a layout per hall.",
    resumeBullet:
      "Built a seat booking app where users hold seats for 5 minutes while they pay; PostgreSQL row locks taken in a fixed order stop two buyers from getting the same seat and rule out deadlocks. Proved it with a test of 50 simultaneous buyers for one seat (exactly one succeeds), made payment confirmation safe to retry, and shipped one Docker image with CI on GitHub Actions; 26 tests.",
    github: "https://github.com/9shrey/seatlock",
    codeStatus: "public",
  },
  {
    slug: "nanoserve",
    title: "nanoserve: an LLM inference server from scratch",
    shortTitle: "nanoserve",
    area: "LLM inference · Systems",
    year: "2026",
    featured: true,
    testCount: 62,
    stack: ["Python", "PyTorch", "Triton", "FastAPI", "Hugging Face", "pytest"],
    blurb:
      "An LLM inference engine written from scratch, with a paged KV cache, continuous batching, chunked prefill, preemption, speculative decoding and a streaming API, serving Qwen2.5-0.5B on a 4 GB laptop GPU.",
    headline: [
      { value: "9.5×", label: "Hugging Face generate, 64 ragged requests" },
      { value: "2.6×", label: "vLLM 0.34 on the same GPU" },
      { value: "3.2×", label: "more from speculative decoding on code edits" },
    ],
    tldr: {
      problem:
        "On a GTX 1650 (4 GB, no tensor cores), serving one request at a time leaves the GPU idle, static batching wastes work waiting on each batch's longest request, and fp16 cuBLAS sends batched matmuls to a kernel built for tensor cores the card doesn't have.",
      approach:
        "A Qwen2.5 forward pass hand-written against the raw safetensors weights; a paged KV cache in 16-token blocks; one scheduler for prefill, decode and speculation under a per-step token budget, chunking long prompts and preempting the newest sequence by recompute when blocks run out; prompt-lookup speculative decoding; and a dispatcher that times cuBLAS, a split-K Triton kernel and an fp32 upcast for every projection shape at start-up and routes each matmul to the fastest.",
      result:
        "231.7 output tokens/s on a 64-request ragged workload: 9.5× Hugging Face generate and 2.6× vLLM 0.34 on this card. The scheduler alone is worth 3.7×; the measured dispatch another 2.6×. Speculative decoding adds 3.2× on copy-heavy prompts with output identical to greedy, and close to nothing on open-ended text.",
    },
    evidence:
      "62 tests, run in fp32, require every batching feature (continuous batching, staggered arrivals, chunked prefill, preemption, speculation) to reproduce Hugging Face's greedy output token for token. They were mutation-checked: seven deliberate bugs, each caught by a failing test. The one that survived the first pass, hidden by a warm autotune cache, now has a test that runs the kernel with an empty one. Every number in the README is regenerated from its results files.",
    system:
      "OpenAI-compatible FastAPI server, streaming over SSE → engine thread that owns the GPU → scheduler: token budget, chunked prefill, LIFO preemption, n-gram drafts → batch builder packs every scheduled token into one flat batch → Qwen2 forward with fused QKV and gate-up, measured GEMM dispatch → paged attention, grouped-GQA for decode and SDPA for prefill → sample, or verify the drafts → tokens streamed back",
    technicalInterest:
      "The 2.6× over vLLM is not a better engine, and the README says so. vLLM's linear layers call fp16 cuBLAS too, so on this card it lands at 90.4 tokens/s, the same as nanoserve on stock cuBLAS (90.2). Measuring each projection showed the fix had to be per shape: the Triton kernel wins small batches, fp32 SGEMM wins prefill, and the LM head alone fell from 42 ms to 11 ms at batch 32. On a tensor-core GPU the dispatcher would pick cuBLAS everywhere and vLLM would be far ahead.",
    challenges:
      "Two measurement bugs changed the result before they were found. Timing single calls between CUDA events mixed CPU launch gaps into small ops and ranked the kernel 3× too slow; it now times back-to-back calls, the way a forward pass issues them. And the autotuner was keyed on the exact row count, so a live server re-ran a 1.5 s autotune sweep for every new batch size: the first throughput run had the kernel slower than plain cuBLAS.",
    retrospect:
      "Small-batch decode is bound by kernel launches (33 ms a step at batch 1, about 46 ms from batch 2 to 16), which is what CUDA graphs are for. Attention still gathers each sequence's blocks into a padded tensor every layer, where a fused paged-attention kernel would read them in place. Prefix caching, adaptive speculation (at concurrency 6, eight drafts a step is a net loss) and int8 or int4 weights come after that.",
    resumeBullet:
      "Wrote an LLM inference engine from scratch in PyTorch with a paged KV cache, continuous batching, chunked prefill, preemption, speculative decoding and a streaming API; outputs match Hugging Face in tests. Served 232 tokens/s on a 4 GB GPU without tensor cores, 9.5× Hugging Face and 2.6× vLLM, by profiling and routing each matrix multiply to cuBLAS, a Triton kernel, or fp32; speculative decoding adds 3.2× on code edits.",
    github: "https://github.com/9shrey/nanoserve",
    codeStatus: "public",
  },
  {
    slug: "trajeval",
    title: "trajeval: an evaluation harness for tool-using LLM agents",
    shortTitle: "trajeval",
    area: "LLM evaluation · Agents",
    year: "2026",
    featured: true,
    testCount: 157,
    stack: ["Python", "asyncio", "vLLM", "SQLite", "JSON Schema", "GitHub Actions"],
    blurb:
      "Runs tool-using LLM agents on 68 tasks in a simulated company and scores the whole trajectory (the answer, the tool calls and the cost), flagging a regression only when it is statistically real.",
    headline: [
      { value: "273/274", label: "recipient addresses the agents made up" },
      { value: "0", label: "false flags on an identical rerun (naive diff: 4)" },
      { value: "68", label: "tasks" },
    ],
    tldr: {
      problem:
        "Agent evals usually grade the final answer. That misses tool calls that pass every schema check, succeed, and are still wrong. And sampled agents are noisy: rerun the same configuration and several tasks score lower by chance, so 'any drop' is a gate that blocks unchanged systems.",
      approach:
        "A fictional Bengaluru e-bike company (files, a SQLite database, web pages, mail and a calendar), so no answer can come from memory. 68 tasks across lookups, multi-step chains, actions, traps and open-ended writing, each with a gold trajectory. Every call goes through one environment that validates, runs and records it. Regressions are flagged per task with a one-sided Fisher exact test, corrected across tasks with Benjamini-Hochberg, and the LLM judge is measured against 200 labelled answers before it grades anything.",
      result:
        "From 2,720 trajectories on Qwen2.5 0.5B to 3B, served by vLLM and nanoserve: the agents made up 273 of the 274 email and meeting addresses they used, all in calls that passed schema checks. On an identical rerun the rule flagged 0 tasks where a naive diff flagged 4. An injected outage collapsed 4 tasks from 5/5 to 0/5; the rule flagged exactly those 4, the naive diff 10, three of them false alarms.",
    },
    evidence:
      "157 tests, no GPU needed, gating CI. One replays all 68 gold trajectories against a fresh world, so every task is solvable and every checker accepts a correct answer. The Fisher test, Benjamini-Hochberg, the bootstrap and Cohen's kappa are written by hand and tested against SciPy. Every table in the README is regenerated from the committed runs, and the live dashboard is built from the same data.",
    system:
      "68 YAML tasks: prompt, checks, gold trajectory, rubric → async runner, tasks × trials, a fresh world per attempt → agent with native or text tool calls, against any OpenAI-compatible server → environment validates, runs and records every call → scorer: correctness, invalid calls, invented recipients, efficiency, cost → LLM judge for open-ended tasks, checked against 200 labels → diff: Fisher + Benjamini-Hochberg per task, bootstrap per suite → static dashboard",
    technicalInterest:
      "The gold-path diagnostic separates 'can't find it' from 'can't say it'. When the harness makes the gold tool calls and the model only writes the answer, Qwen2.5-1.5B passes 82% of the deterministically graded tasks; as an agent it passes 21%. Small agents fail at tool use, not at writing. The serving stack is part of the agent too: the same 3B model had 17.4% of its calls unparseable through vLLM's tool parser and 8.4% through trajeval's.",
    challenges:
      "Being honest about statistical power. With 5 trials a side the smallest possible p-value is 1/252, above the corrected threshold for a single task among 48, so one regressed task alone can never be flagged; the outage was caught because four tasks collapsed together, and the 4/5 → 0/5 and 3/5 → 0/5 tasks were missed exactly as the power table predicts. The judge was humbling as well: the best reach a held-out kappa of about 0.3, and a 0.5B judge passes 75% of answers when 12% are correct.",
    retrospect:
      "Fixed trial counts waste runs: most tasks are 0/k or k/k, and a sequential test would spend trials only where the result is ambiguous. The 200 labels were drafted by an LLM and reviewed by me without blinding, so there is no independent inter-annotator agreement yet; the labelling tool now runs blind for a second annotator. And a stronger agent would make per-task regression tests far more informative than models that fail most tasks.",
    resumeBullet:
      "Built a harness that runs tool-using LLM agents on 68 tasks in a simulated company (files, SQL, web, email) and scores answers, tool calls, invented arguments and cost; agents made up 273 of 274 recipient addresses. Flagged regressions only when a Fisher exact test survived Benjamini-Hochberg correction: 0 false flags on an identical rerun (naive diff: 4) and all 4 tasks an injected outage broke; 157 tests, CI gate.",
    github: "https://github.com/9shrey/trajeval",
    live: "https://9shrey.github.io/trajeval/",
    codeStatus: "public",
  },
  {
    slug: "maatu",
    title: "maatu: a real-time voice agent over WebSocket",
    shortTitle: "maatu",
    area: "Voice agents · Streaming",
    year: "2026",
    featured: true,
    testCount: 61,
    stack: ["Python", "asyncio", "FastAPI", "WebSockets", "Web Audio", "ONNX Runtime", "GitHub Actions"],
    blurb:
      "A streaming voice agent for code-mixed Kannada, Hindi and English. You talk to it in the browser, it answers out loud, and it shows where every millisecond of the reply went.",
    headline: [
      { value: "1.9 s", label: "median, end of speech to first reply audio" },
      { value: "0.45 s", label: "saved by starting the turn speculatively" },
      { value: "61", label: "tests" },
    ],
    tldr: {
      problem:
        "A voice agent lives or dies on the gap between the caller stopping and the reply starting, and a pipeline run stage by stage (wait for silence, transcribe, generate, synthesise) stacks every stage's latency end to end. Code-mixed speech adds a measurement problem: the model writes 'train' in Devanagari, and plain word error rate counts it wrong.",
      approach:
        "Browser audio streams over WebSocket into an asyncio pipeline: voice activity detection with a 160 ms pause and a 480 ms end of turn, IndicConformer speech-to-text on the CPU, Qwen2.5-0.5B on nanoserve, and MMS text-to-speech. The turn starts speculatively at the pause and is thrown away if the caller keeps talking; the reply is cut into chunks of 3, 6, 12… words as the LLM writes it; the vocoder streams inside a sentence; and speech over the reply cancels it.",
      result:
        "1.9 s at the median from the end of speech to the first reply audio (2.6 s p95), on a GTX 1650 and a laptop CPU. The target was under 1 s and it is not met. Each technique's share is measured by turning it off: the speculative start saves 0.45 s, and the 3-word first chunk 1.9 s against waiting for a whole sentence.",
    },
    evidence:
      "61 tests in CI, with no model downloads; the streamed vocoder is tested to equal a single pass to 4×10⁻⁶. Latency is timed by the caller on real Hindi-English and Kannada speech, 40 turns per configuration, one row per ablation. Speech recognition is reported three ways on real Hindi-English speech: 35% exact word error rate, 14.1% when the same word in another script counts, and 6.0% on Hindi words, with the cross-script matcher's false-accept rate measured at 0.2–0.4%.",
    system:
      "Browser mic: AudioWorklet, 16 kHz PCM, 20 ms frames → WebSocket → Silero VAD and endpointer: pause at 160 ms, end of turn at 480 ms → IndicConformer-600M int8 on the CPU, language ID from the same pass → Qwen2.5-0.5B on nanoserve, tokens streamed → segmenter: chunks of 3, 6, 12… words → MMS-TTS with a chunked vocoder → held until the end of turn is confirmed → WebSocket → audio buffers played back to back",
    technicalInterest:
      "The latency budget is an accounting exercise. Transcription takes about 635 ms, the LLM about 1,050 ms to its first three words, and text-to-speech about 90 ms to first audio; those medians add up to the end-to-end median because no stage waits on another. It's also why a shorter endpoint buys nothing: transcription already runs inside the 480 ms wait, so the reply is never ready before the endpoint.",
    challenges:
      "The language model is the weak link. Qwen2.5's tokenizer spends 11.6 tokens per Kannada word against 1.3 per English word, so a 3-word Kannada first chunk is about 35 tokens, and Kannada turns run 600 ms slower than Hindi-English on the same GPU. A 0.5B model can't hold a conversation in Kannada either: the recorded call shows the pipeline and its timing, not conversation skills.",
    retrospect:
      "A tokenizer built for Indic scripts would cut Kannada decode work by roughly 5× before any model change. Speech-to-text re-reads the whole utterance for every partial, where a cache-aware streaming model would cost one chunk; the TTS switches voice mid-sentence on code-mixed replies; and a small model reading the partial transcript would allow a shorter end-of-turn wait without cutting people off.",
    resumeBullet:
      "Built a voice agent that streams browser audio over WebSocket into an asyncio pipeline (speech detection, speech-to-text, LLM, text-to-speech), speaks replies while still writing them, and stops when interrupted. Cut reply latency to 1.9 s (median, laptop GPU) by overlapping stages, measuring each change by ablation: speculative turn start saves 0.45 s, a 3-word first chunk 1.9 s; 61 tests in CI, no model downloads.",
    github: "https://github.com/9shrey/maatu",
    live: "https://9shrey.github.io/maatu/",
    codeStatus: "public",
  },
  {
    slug: "argus-fraud-detection",
    title: "Argus: real-time fraud scoring with explanations",
    shortTitle: "Argus",
    area: "Real-time ML",
    year: "2026",
    featured: true,
    testCount: 52,
    stack: ["Python", "XGBoost", "Scikit-learn", "SHAP", "FastAPI", "Next.js", "Docker"],
    blurb:
      "A streaming fraud scorer that combines XGBoost and Isolation Forest into one risk score and shows the analyst why, per transaction.",
    headline: [
      { value: "0.99", label: "ROC-AUC, synthetic chronological holdout" },
      { value: "5", label: "simulated fraud scenarios" },
      { value: "52", label: "tests" },
    ],
    tldr: {
      problem:
        "Fraud models are easy to fake offline and hard to trust live. Random-split evaluation leaks the future, and a bare score gives an analyst no reason to act on a flag.",
      approach:
        "One causal feature function shared identically by training and online scoring; a chronological holdout instead of a random split; a supervised + unsupervised ensemble calibrated onto one 0–100 score; SHAP attributions streamed over WebSocket into the analyst UI.",
      result:
        "ROC-AUC ≈0.99 on a chronological holdout of five synthetic fraud scenarios. That number says the pipeline is correct end to end, not that it would hold at a bank: synthetic fraud is more separable than real fraud, and the repo says so.",
    },
    evidence:
      "52 backend tests covering feature engineering, each fraud scenario, and the scorer's separation guarantee. GitHub Actions CI on every push. The shared feature function is the train/serve-parity guarantee; the chronological split is the leakage guarantee.",
    system:
      "Async simulation engine (account takeover, impossible travel, card-testing bursts, structuring, merchant-category anomaly) → causal feature engineering → XGBoost + Isolation Forest → 0–100 risk score with SHAP breakdown → WebSocket → Next.js dashboard with per-transaction drill-down.",
    technicalInterest:
      "Train/serve parity by construction rather than by convention, and explainability wired into the product instead of left in a notebook.",
    challenges:
      "The two models score on different scales, so combining them without either drowning the other took several iterations. The chronological holdout costs more to set up and makes offline metrics look worse, which is exactly why it's the right default.",
    retrospect:
      "SHAP runs synchronously per request; at higher throughput it belongs in a background worker with a cache. A drift monitor comparing live feature distributions to the training window is the missing piece: the holdout proves the model wasn't leaked, not that it stays valid.",
    resumeBullet:
      "Built a real-time fraud scoring engine (XGBoost + Isolation Forest) with per-transaction SHAP attributions in the analyst UI; one causal feature function shared between training and serving, chronological holdout evaluation, WebSocket streaming to a Next.js dashboard; 52 tests, CI.",
    github: "https://github.com/9shrey/argus-fraud-detection",
    codeStatus: "public",
  },
  {
    slug: "rag-knowledge-assistant",
    title: "RAG Knowledge Assistant: chat with your documents",
    shortTitle: "RAG Assistant",
    area: "Retrieval · LLM apps",
    year: "2026",
    featured: true,
    testCount: 65,
    stack: ["Python", "FastAPI", "PostgreSQL", "pgvector", "LangChain", "OpenAI", "Next.js", "Docker"],
    blurb:
      "Upload PDFs, ask questions, and get answers drawn only from the retrieved passages, with citations, cost and latency logged for every query.",
    headline: [
      { value: "65", label: "tests" },
      { value: "70 / 30", label: "vector / keyword fusion weights" },
    ],
    tldr: {
      problem:
        "A chat-over-documents demo is easy to build and hard to trust: answers drift from the source, and without per-query logs there is no way to tell a retrieval miss from a generation miss.",
      approach:
        "Page-aware PDF extraction, recursive chunking, embeddings stored in PostgreSQL with pgvector, and hybrid retrieval that fuses cosine similarity with keyword matching. The model is told to answer only from the retrieved passages and to cite them, and to refuse when they don't cover the question.",
      result:
        "A Dockerised FastAPI + Next.js app where every query logs its latency, token usage, cost and retrieved chunks, and an evaluation page scores retrieval relevance, citation coverage and faithfulness.",
    },
    evidence:
      "65 backend tests across models, PDF upload, chunking, embeddings, retrieval, answer generation, observability and the eval metrics. Embeddings and the LLM sit behind a provider interface with a mock, so the whole pipeline is tested without an API key.",
    system:
      "PDF upload → page-aware text extraction → recursive chunking → embeddings → PostgreSQL + pgvector → hybrid vector + keyword retrieval → cited answer from the LLM → query log (latency, tokens, cost, chunks) → eval page.",
    technicalInterest:
      "The query log is what makes it debuggable: when an answer is wrong you can see whether the right chunk was ever retrieved, which decides whether to fix retrieval or the prompt.",
    challenges:
      "Fusing two scores on different scales into one ranking, and making citation-only answering hold up: the refusal path matters as much as the answer path.",
    retrospect:
      "Faithfulness is enforced by the prompt, not checked against the source after generation. Streaming responses, query rewriting and more document types are the obvious next steps.",
    resumeBullet:
      "Built a document Q&A app: PDFs are chunked, embedded and stored in PostgreSQL with pgvector, and an LLM answers only from the retrieved passages, with citations. Hybrid vector + keyword retrieval, per-query latency and token-cost logging, and an evaluation page for faithfulness and citation coverage; 65 tests.",
    github: "https://github.com/9shrey/rag-knowledge-assistant",
    codeStatus: "public",
  },
  {
    slug: "email-campaign-scheduler",
    title: "Email Campaign Scheduler: delayed jobs that survive restarts",
    shortTitle: "Scheduler",
    area: "Backend systems",
    year: "2026",
    featured: true,
    testCount: 0,
    stack: ["TypeScript", "Node.js", "Express", "BullMQ", "Redis", "PostgreSQL", "Prisma", "Next.js"],
    blurb:
      "A bulk email scheduler where every email is a delayed job in a Redis-backed queue, with per-sender hourly limits and no lost or duplicate sends across restarts.",
    headline: [
      { value: "3", label: "independent duplicate-send guards" },
      { value: "0", label: "cron jobs" },
    ],
    tldr: {
      problem:
        "Scheduled sending has to stay correct when the server restarts mid-campaign, when a request is retried, and when a sender hits its hourly cap. Dropping an email and sending it twice are both failures.",
      approach:
        "Postgres is the source of truth; each email becomes a BullMQ delayed job keyed by its row id, run by a separate worker process. Hourly limits use atomic Redis counters, and over-limit jobs are moved to the next hour rather than dropped. Retried schedule requests are deduplicated with an Idempotency-Key.",
      result:
        "Checked by hand against the four failure cases: staggered sends kept their spacing, a repeated request was deduplicated, a 2-per-hour sender pushed its third email to the next hour, and killing both processes mid-run left nothing lost or sent twice.",
    },
    evidence:
      "No automated test suite: it was built in a 48-hour window, and every behaviour above was verified by hand with curl and log inspection. The repo's build log records each run.",
    system:
      "Next.js dashboard with Google sign-in → CSV recipient upload → Express schedule API → Postgres rows → BullMQ delayed jobs (jobId = email id) → worker with concurrency and a send-rate floor → Redis hourly counter per sender → SMTP send → status back to the dashboard.",
    technicalInterest:
      "Idempotency in three layers that each cover a different failure: queue-level job-id dedup, an atomic status claim before sending, and an idempotency key on the API. On worker boot, any email still marked scheduled is re-enqueued from Postgres, so the queue can be rebuilt even if Redis loses its data.",
    challenges:
      "Rescheduling an over-limit job without failing or reordering it, and keeping the dashboard's scheduled time in step with the queue when it moves.",
    retrospect:
      "The hourly limit is a fixed window, so a burst across an hour boundary can reach close to twice the limit; a sliding window would fix it. The Express API trusts the dashboard and has no auth of its own, and it needs a real test suite.",
    resumeBullet:
      "Built a bulk email scheduler where each email is a delayed job in a Redis-backed BullMQ queue, sent by a separate worker, with a Next.js dashboard and Google sign-in. Per-sender hourly limits via Redis counters and idempotency keys so emails are never lost or sent twice, even across restarts.",
    github: "https://github.com/9shrey/reachinbox-email-scheduler",
    codeStatus: "public",
  },
  {
    slug: "rl-statistical-arbitrage",
    title: "Walk-forward RL for statistical arbitrage",
    shortTitle: "RL Arbitrage",
    area: "Quant research",
    year: "2026",
    featured: true,
    testCount: 94,
    stack: ["Python", "Stable-Baselines3", "Gymnasium", "statsmodels", "hmmlearn", "MLflow"],
    blurb:
      "A bias-controlled research framework for pairs trading, where PPO and SAC agents have to beat a z-score baseline walk-forward, after costs.",
    headline: [
      { value: "94", label: "tests" },
      { value: "0", label: "lookahead, by construction" },
    ],
    tldr: {
      problem:
        "Quant backtests can look strong while hiding lookahead bias, stale universes and regime blindness. A policy trained once rarely survives walk-forward.",
      approach:
        "Point-in-time universe filtering, Engle-Granger/Johansen pair selection inside each training window only, HMM regime features fit on train folds, PPO (discrete) and SAC (continuous sizing) retrained per fold, transaction-cost-adjusted backtests, MLflow tracking.",
      result:
        "A framework where the RL agents are held to a simple z-score baseline, with the result reported either way. On the committed demo run the baseline edges out the RL policy, and the report says so instead of assuming outperformance.",
    },
    evidence:
      "94 tests including seed-determinism checks, a written bias checklist, and a leaderboard of return, Sharpe, Sortino, Calmar, drawdown, turnover and cost for every policy.",
    system:
      "Bars + point-in-time universe → per-window cointegration pair selection → HMM regime features → Gymnasium environment → PPO / SAC retrained per walk-forward fold → cost-adjusted backtest → MLflow leaderboard.",
    technicalInterest:
      "Walk-forward retraining multiplies both compute and the surface for a one-bar leak, which only ever shows up as inexplicably good performance. Getting the universe filtering exactly point-in-time took more care than the policies.",
    challenges:
      "RL policies are unstable across seeds and overfit small windows; seed-determinism tests exist because a single run hides that.",
    retrospect:
      "Regimes are fit once per fold; an online regime model would react to breaks without waiting for the retrain. Transaction-cost models are still an approximation of slippage, and paper trading is the only honest next check.",
    resumeBullet:
      "Built a walk-forward pairs-trading research framework with per-window cointegration selection, HMM regime features, PPO/SAC agents held to a z-score baseline after costs, MLflow tracking and 94 tests including seed-determinism checks.",
    github: "https://github.com/9shrey/rl-statistical-arbitrage",
    codeStatus: "public",
  },
  {
    slug: "inferbench",
    title: "Inferbench: a Triton kernel for batched LLM decode",
    shortTitle: "Inferbench",
    area: "GPU kernels · LLM inference",
    year: "2026",
    featured: true,
    testCount: 182,
    stack: ["Triton", "CUDA", "PyTorch", "Transformers", "Python"],
    blurb:
      "On a GPU without tensor cores, batching made LLM decode slower. I found out why and wrote the Triton kernel that fixes it.",
    headline: [
      { value: "5.2×", label: "end-to-end decode" },
      { value: "8.9×", label: "projection kernel" },
      { value: "182", label: "tests" },
    ],
    tldr: {
      problem:
        "On a GTX 1650 (TU117, no tensor cores), fp16 decode at batch 2 ran 4.7× slower than at batch 1. Batching, the first lever anyone pulls for throughput, was a pessimization until batch 16.",
      approach:
        "Traced it to cuBLAS dispatching a tensor-core GEMM at M ≥ 2 on hardware that has none. Wrote four versions of a Triton split-K kernel, each motivated by the previous one's measured bottleneck, and a dispatcher that only takes the M = 2–16 window where cuBLAS falls over.",
      result:
        "8.9× on the projection at 52% of measured memory bandwidth; 5.2× end-to-end on Qwen2.5-0.5B (87 → 451 tok/s at batch 16). Greedy output token-identical in every run; negative controls at batch 32 and prefill stay flat.",
    },
    evidence:
      "182 tests. The correctness gate runs immediately before every timing, because v3 once measured 6.6× faster with a relative error of 6×10² (Triton's autotuner re-ran a non-idempotent atomic_add into the same buffer). The two arms are interleaved in random order with clock and temperature sampled per measurement, so the slower, hotter arm can't bias the faster one. The 8.9× → 5.2× gap closes exactly under Amdahl's law: 94.4% of the baseline step was linear layers.",
    system:
      "Nsight traces → root cause (cuBLAS tensor-core GEMM dispatch at M ≥ 2) → v1 tl.dot with padding → v2 explicit reduction → v3 split-K → v4 split-K with a 2D intermediate so registers stop scaling with M → use_fast_path() dispatcher shared by the model patch and the tests → interleaved end-to-end benchmark on Qwen2.5-0.5B.",
    technicalInterest:
      "The result is the sequence, not the final number. v2 saturated neither compute (49 of 386 GFLOP/s) nor bandwidth (24 of 104 GB/s), and work that saturates neither is waiting; that diagnosis is what chose split-K. v4's flat register use across M was predicted before it was measured: 0.159 → 0.205 ms over M = 2..16, where v3 went 0.214 → 0.942 ms.",
    challenges:
      "Proving the slowdown was a dispatch decision and not bandwidth contention, batching overhead or Python latency, all of which looked plausible first. And a benchmark that is correct when called once but wrong when autotuned is the worst failure shape there is; it is why correctness is re-checked before every timed run.",
    retrospect:
      "The kernel is tuned for one model's shapes on one GPU; it doesn't generalise without re-tuning. Closing the remaining ~2× to the memory roof would lift end-to-end to roughly 8×, not 18×, because the other 5.6% of the step is untouched. The diagnosis replicates prior work (vllm-sm75-throughput, pytorch#121957); the fix is what's new.",
    resumeBullet:
      "Diagnosed why batched fp16 decode ran slower than single-sequence on a tensor-core-less GPU (cuBLAS dispatches a tensor-core GEMM at batch ≥ 2) and fixed it with a Triton split-K kernel: 8.9× on the projection at 52% of measured memory bandwidth, 5.2× end-to-end on Qwen2.5-0.5B (87 → 451 tok/s), token-identical output, 182 tests.",
    github: "https://github.com/9shrey/inferbench",
    codeStatus: "public",
  },
  {
    slug: "schemabench",
    title: "SchemaBench: what structured-output modes actually guarantee",
    shortTitle: "SchemaBench",
    area: "LLM evaluation",
    year: "2026",
    featured: true,
    testCount: 175,
    stack: ["Python", "JSON Schema", "Pydantic", "httpx", "OpenRouter"],
    blurb:
      "A benchmark that asks what a model does when a JSON schema demands a fact the document doesn't contain, graded mechanically with no LLM judge.",
    headline: [
      { value: "8", label: "models probed" },
      { value: "3", label: "delivery modes" },
      { value: "175", label: "tests" },
    ],
    tldr: {
      problem:
        "Strict structured output guarantees a shape, not the truth. When a schema forbids null for a fact that isn't in the source, a model must either break the contract or invent the fact, and most evals grade that with another LLM.",
      approach:
        "Four authored documents with planted 'trap' fields (nullable and forced), four schema tiers extracting the same facts in different shapes, and three delivery modes: prompt-only, forced tool call, native response_format. Every metric is mechanical: jsonschema validation, an 11-class violation taxonomy, exact-match field accuracy, and fabrication defined as a substantive value for an absent fact.",
      result:
        "A cache-first harness that turned a 50-request/day API cap into a cumulative budget and re-grades everything offline. It probed mode support across 8 models (every call that reached a model was honoured; an earlier bake-off on the same account caught one rejecting response_format outright with HTTP 400), and reports paired mode contrasts with exact McNemar tests.",
    },
    evidence:
      "175 tests pin the equality rules, the violation taxonomy, the trap verdicts and the budget behaviour, because every published number is whatever the grader says it is. A failing test caught a null-masking bug at the hostile tier before a single call was spent. Availability is kept separate from competence: 502s and length-truncated reasoning responses are excluded from schema denominators, not counted as failures.",
    system:
      "Field spec → four generated schema tiers (flat, constrained, nested, hostile) → three request modes → OpenRouter, content-addressed cache, local daily ledger → mechanical grading (validity, violation class, field accuracy, fabrication) → paired contrasts with exact McNemar and Wilson intervals → report.",
    technicalInterest:
      "The trap split. If abstaining were never valid, 'strict mode fabricates' would be true by construction. Nullable traps make honesty free, forced traps make it impossible, and only the contrast between them measures anything.",
    challenges:
      "Normalising three request shapes across providers without mismeasuring one because the request wasn't idiomatic for its API. Building the whole pipeline mock-first, against a mock that reproduces fenced JSON, prose preambles, tool-call channel swaps and truncation, so the first real call was the experiment rather than a debugging round.",
    retrospect:
      "The live grid is small, a direct cost of the request cap, so most contrasts are underpowered and are reported as such. The schema stays in the prompt in all three modes to isolate the mechanism; real deployments often omit it with strict mode, so this likely understates how much native modes help.",
    resumeBullet:
      "Built a benchmark measuring whether LLMs fabricate facts to satisfy JSON Schema contracts across prompt-only, tool-call and strict response_format modes, graded mechanically (no LLM judge) with exact McNemar paired contrasts; cache-first harness under a 50-request/day cap; 175 tests.",
    github: "https://github.com/9shrey/schemabench",
    codeStatus: "public",
  },
];

/** Sentence case for a phrase that starts a line ("tests" -> "Tests"). A first word with capitals in it
 *  ("vLLM") or a name written in lower case on purpose (nanoserve, trajeval, maatu) stays as it is. */
const LOWER = new Set(["nanoserve", "trajeval", "maatu", "asyncio", "pytest", "jsonschema"]);
export function cap(s: string) {
  const w = s.match(/^([a-z]+)(?![A-Za-z0-9])/)?.[1];
  return !w || LOWER.has(w) ? s : s.charAt(0).toUpperCase() + s.slice(1);
}

/** "LLM inference · Systems" -> "LLM inference and systems": the area read as words, not a tag string. */
export function areaWords(area: string) {
  // a later part is lowered unless it is a product name ("Tauri 2 + React": it carries a version or a "+")
  const parts = area.split(" · ").map((w, i) => (i && /^[A-Z][a-z]/.test(w) && !/[\d+]/.test(w) ? w[0].toLowerCase() + w.slice(1) : w));
  return parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}` : parts[0];
}

/** "Inferbench: a Triton kernel…" -> ["Inferbench", "a Triton kernel…"] */
export function split(title: string) {
  const i = title.indexOf(": ");
  return i < 0 ? [title, ""] : [title.slice(0, i), title.slice(i + 2)];
}

export function getProjectBySlug(slug: string): Project | undefined {
  return projects.find((p) => p.slug === slug);
}

export function adjacentProject(slug: string, dir: 1 | -1): Project {
  const i = projects.findIndex((p) => p.slug === slug);
  return projects[(i + dir + projects.length) % projects.length];
}
