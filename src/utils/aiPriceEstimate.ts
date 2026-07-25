import type { HuskGrade } from '../types';

/** Baseline GHS per bag by grade (local AI estimate until real model/API). */
const BASE_PRICE_PER_BAG: Record<Exclude<HuskGrade, null>, number> = {
  A: 55,
  B: 42,
  C: 28,
};

/** Typical fresh-husk kg per market bag. */
const KG_PER_BAG = 45;

export type AiPriceEstimateInput = {
  grade: Exclude<HuskGrade, null>;
  moisture?: number | null;
  estimatedWeightKg?: number | null;
  confidence?: number | null;
};

export type AiPriceEstimate = {
  /** Locked listing unit price (GHS / bag) */
  pricePerBagGhs: number;
  /** AI suggested bag count from scanned weight/volume */
  suggestedBags: number;
  estimatedWeightKg: number;
  moisture: number | null;
  marketHintGhs: number;
  note: string;
};

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

/**
 * Frontend AI price estimation from grade + moisture + weight/volume metrics.
 * Farmers cannot set this — only bag count is adjustable on the listing form.
 */
export function estimateListingPrice(input: AiPriceEstimateInput): AiPriceEstimate {
  const grade = input.grade;
  const base = BASE_PRICE_PER_BAG[grade];
  const moisture =
    input.moisture != null && Number.isFinite(input.moisture)
      ? clamp(input.moisture, 5, 80)
      : grade === 'A'
        ? 18
        : grade === 'B'
          ? 34
          : 52;

  // Ideal moisture band ~12–22% for feed-grade husks
  let moistureFactor = 1;
  if (moisture <= 22) moistureFactor = 1.05;
  else if (moisture <= 35) moistureFactor = 1;
  else if (moisture <= 45) moistureFactor = 0.92;
  else moistureFactor = 0.8;

  const confidence =
    input.confidence != null && Number.isFinite(input.confidence)
      ? clamp(input.confidence, 50, 100) / 100
      : 0.9;
  // Slight soft discount when model is less sure
  const confidenceFactor = 0.92 + confidence * 0.08;

  const weightKg =
    input.estimatedWeightKg != null && Number.isFinite(input.estimatedWeightKg)
      ? clamp(input.estimatedWeightKg, 5, 500)
      : KG_PER_BAG;

  const suggestedBags = Math.max(1, Math.round(weightKg / KG_PER_BAG));

  const pricePerBagGhs = Math.round(base * moistureFactor * confidenceFactor);
  const marketHintGhs = Math.round(base * 0.95);

  const note =
    grade === 'A'
      ? `AI estimate from Grade A · ~${Math.round(weightKg)} kg · ${moisture}% moisture`
      : grade === 'B'
        ? `AI estimate from Grade B · ~${Math.round(weightKg)} kg · ${moisture}% moisture`
        : `AI estimate from Grade C · ~${Math.round(weightKg)} kg · ${moisture}% moisture`;

  return {
    pricePerBagGhs,
    suggestedBags,
    estimatedWeightKg: Math.round(weightKg),
    moisture,
    marketHintGhs,
    note,
  };
}
