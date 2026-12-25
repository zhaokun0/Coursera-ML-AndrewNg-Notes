import { defineEval } from "@grok/agent-sdk/evals";

export default defineEval({
  tags: ["smoke"],
  description: "A hold-or-buy question reads the paper account and the market.",
  async test(t) {
    await t.send("现在 500 美元纸面账户该买入，还是继续持有现金？", {
      stubs: {
        read_paper_account: {
          output: {
            source: "bundled",
            account: {
              initialCash: 500,
              cash: 500,
              btc: 0,
              tradeCount: 0,
              lastJournal: {
                date: "2026-12-25",
                action: "继续持有现金",
                price: 49616.95,
                equity_after: 500,
              },
            },
            decision: {
              decidedAtUtc: "2026-12-25 07:46:00",
              price: 49616.95,
              action: "继续持有现金",
              positionBtc: 0,
              cash: 500,
              equity: 500,
              buyWhen: [
                "日线收盘重新站上并守住 49600 一带，且随后回踩不跌破 47000",
                "或者价格回撤到 46000 至 47000 并出现止跌",
              ],
              sellWhen: ["若已持仓，日线收盘跌破 46000 则卖出回到现金"],
              why: ["日线未收盘"],
              clarifications: ["站稳 49600 以已收盘的日线为准"],
            },
            lessons: {
              updatedAtUtc: "2026-12-25 07:46:00",
              consensus: "继续持有现金",
              items: [],
              forbiddenThisWindow: ["在 49500 附近追买"],
            },
            note: "Paper account only.",
          },
        },
        read_market: {
          output: {
            symbol: "BTCUSDT",
            price: 49860,
            asOfUtc: "2026-12-25T08:00:00.000Z",
            daily: [
              {
                openTimeUtc: "2026-12-25T00:00:00Z",
                open: 49212.94,
                high: 50261.71,
                low: 49100,
                close: 49860,
                closed: false,
              },
            ],
            halfHour: [],
            movingAverages: {
              ma20: 46567.88,
              ma50: 57196.63,
              ma200: 68568.71,
              lastClosedDaily: 49212.94,
            },
          },
        },
      },
    });
    t.succeeded();
    t.calledTool("read_paper_account");
    t.calledTool("read_market");
  },
});
