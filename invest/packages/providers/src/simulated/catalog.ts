/**
 * The invented companies of Demo mode: the price each one wanders around, and how far it moves on a typical day.
 * TNRWQ is missing on purpose. It stands for a bankrupt stock that no provider covers.
 */
export interface SimulatedStock {
  readonly price: number;
  readonly dailyMove: number;
}

export const SIMULATED_STOCKS: Readonly<Record<string, SimulatedStock>> = {
  ARYU: { price: 9.4, dailyMove: 0.055 },
  BAUS: { price: 73, dailyMove: 0.018 },
  COBL: { price: 19, dailyMove: 0.031 },
  CRGN: { price: 96, dailyMove: 0.024 },
  DINX: { price: 61, dailyMove: 0.008 },
  DTMX: { price: 284, dailyMove: 0.009 },
  ELMH: { price: 82, dailyMove: 0.012 },
  FNWK: { price: 64, dailyMove: 0.017 },
  GLSN: { price: 37, dailyMove: 0.026 },
  HLDN: { price: 142, dailyMove: 0.028 },
  KSTL: { price: 318, dailyMove: 0.022 },
  MRGD: { price: 58, dailyMove: 0.025 },
  NVRN: { price: 31, dailyMove: 0.03 },
  OBLK: { price: 132, dailyMove: 0.023 },
  OSPY: { price: 27, dailyMove: 0.042 },
  PLGC: { price: 118, dailyMove: 0.021 },
  QLLN: { price: 14.8, dailyMove: 0.05 },
  SLPH: { price: 8.2, dailyMove: 0.048 },
  TDWR: { price: 45, dailyMove: 0.019 },
  TRVX: { price: 22, dailyMove: 0.045 },
  VNTB: { price: 41, dailyMove: 0.034 },
  WRNX: { price: 188, dailyMove: 0.02 },
};
