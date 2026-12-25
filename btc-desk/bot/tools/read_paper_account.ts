import { readFileSync } from "node:fs";
import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";
import { resolvePaperFile } from "../lib/paths";

type PaperState = {
  cash: number;
  btc: number;
  initial_cash: number;
  trades: unknown[];
  journal: Array<{ date: string; action: string; price: number; equity_after: number }>;
};

type Decision = {
  decided_at_utc: string;
  price: number;
  action: string;
  position_btc: number;
  cash: number;
  equity: number;
  buy_when: string[];
  sell_when: string[];
  why: string[];
  clarifications?: string[];
};

type Lessons = {
  updated_at_utc: string;
  consensus: string;
  lessons: Array<{ observe: string; decide: string }>;
  forbidden_this_window: string[];
};

function readJson<T>(file: string): T {
  return JSON.parse(readFileSync(file, "utf8")) as T;
}

export default defineTool({
  description:
    "Read the 500 USD paper account, the latest written decision, and the recorded trading lessons. This account is paper only.",
  execution: "server",
  effect: "read",
  inputSchema: z.object({}),
  async execute() {
    const stateFile = resolvePaperFile("data/paper_state_500.json", "paper_state_500.json");
    const decisionFile = resolvePaperFile("live/agent_decision.json", "agent_decision.json");
    const lessonsFile = resolvePaperFile("live/agent_lessons.json", "agent_lessons.json");
    const state = readJson<PaperState>(stateFile.path);
    const decision = readJson<Decision>(decisionFile.path);
    const lessons = readJson<Lessons>(lessonsFile.path);
    const lastJournal = state.journal.at(-1) ?? null;

    return {
      source: stateFile.source,
      account: {
        initialCash: state.initial_cash,
        cash: state.cash,
        btc: state.btc,
        tradeCount: state.trades.length,
        lastJournal,
      },
      decision: {
        decidedAtUtc: decision.decided_at_utc,
        price: decision.price,
        action: decision.action,
        positionBtc: decision.position_btc,
        cash: decision.cash,
        equity: decision.equity,
        buyWhen: decision.buy_when,
        sellWhen: decision.sell_when,
        why: decision.why,
        clarifications: decision.clarifications ?? [],
      },
      lessons: {
        updatedAtUtc: lessons.updated_at_utc,
        consensus: lessons.consensus,
        items: lessons.lessons,
        forbiddenThisWindow: lessons.forbidden_this_window,
      },
      note: "Paper account only. No exchange connection and no real orders.",
    };
  },
});
