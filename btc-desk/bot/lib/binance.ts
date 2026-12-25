const BASE = "https://data-api.binance.vision/api/v3";

type Kline = [
  number,
  string,
  string,
  string,
  string,
  string,
  number,
  ...unknown[],
];

export type Bar = {
  openTimeUtc: string;
  open: number;
  high: number;
  low: number;
  close: number;
  closed: boolean;
};

async function getJson(url: string): Promise<unknown> {
  const response = await fetch(url, {
    headers: { "User-Agent": "btc-desk-paper" },
  });
  if (!response.ok) {
    throw new Error(`Binance ${response.status}`);
  }
  return response.json();
}

function toBar(row: Kline, nowMs: number): Bar {
  return {
    openTimeUtc: new Date(row[0]).toISOString().replace(".000Z", "Z"),
    open: Number(row[1]),
    high: Number(row[2]),
    low: Number(row[3]),
    close: Number(row[4]),
    closed: row[6] < nowMs,
  };
}

function mean(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export async function readMarket(symbol: string): Promise<{
  symbol: string;
  price: number;
  asOfUtc: string;
  daily: Bar[];
  halfHour: Bar[];
  movingAverages: {
    ma20: number | null;
    ma50: number | null;
    ma200: number | null;
    lastClosedDaily: number | null;
  };
}> {
  const nowMs = Date.now();
  const [ticker, dailyRaw, halfRaw] = await Promise.all([
    getJson(`${BASE}/ticker/price?symbol=${symbol}`),
    getJson(`${BASE}/klines?symbol=${symbol}&interval=1d&limit=220`),
    getJson(`${BASE}/klines?symbol=${symbol}&interval=30m&limit=8`),
  ]);

  const price = Number((ticker as { price: string }).price);
  const daily = (dailyRaw as Kline[]).map((row) => toBar(row, nowMs));
  const halfHour = (halfRaw as Kline[]).map((row) => toBar(row, nowMs));
  const closedDaily = daily.filter((bar) => bar.closed).map((bar) => bar.close);

  const ma = (n: number) =>
    closedDaily.length >= n ? mean(closedDaily.slice(-n)) : null;

  return {
    symbol,
    price,
    asOfUtc: new Date(nowMs).toISOString(),
    daily: daily.slice(-6),
    halfHour,
    movingAverages: {
      ma20: ma(20),
      ma50: ma(50),
      ma200: ma(200),
      lastClosedDaily: closedDaily.at(-1) ?? null,
    },
  };
}
