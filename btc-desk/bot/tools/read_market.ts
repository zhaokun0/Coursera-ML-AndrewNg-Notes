import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";
import { readMarket } from "../lib/binance";

const allowed = ["BTCUSDT", "ETHUSDT", "SOLUSDT", "BNBUSDT", "XRPUSDT"] as const;

export default defineTool({
  description:
    "Read the latest Binance spot price, recent daily bars, 30-minute bars, and moving averages. Use this before any buy, sell, or hold judgment.",
  execution: "server",
  effect: "read",
  inputSchema: z.object({
    symbol: z.enum(allowed).default("BTCUSDT"),
  }),
  async execute({ symbol }) {
    try {
      return await readMarket(symbol);
    } catch (error) {
      const message = error instanceof Error ? error.message : "market read failed";
      return { symbol, error: message };
    }
  },
});
