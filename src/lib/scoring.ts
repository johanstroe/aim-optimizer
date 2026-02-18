/**
 * Performance Score Engine
 * Calculates a composite performance score from match statistics.
 *
 * score =
 *   (HS%        × 0.35) +
 *   (Accuracy   × 0.25) +
 *   (SprayCtrl  × 0.15) +
 *   (Reactions  × 0.15) +
 *   (Rating     × 0.10)
 *
 * All inputs must be normalized to [0, 100] before weighting.
 */

export interface MatchStats {
  /** Headshot percentage: 0–100 */
  hsPercentage: number;
  /** Shot accuracy: 0–100 */
  accuracy: number;
  /** Spray control score: 0–100 */
  sprayControl: number;
  /** Average reaction time in ms (lower is better) */
  avgReactionMs: number;
  /** In-game rating (e.g. HLTV-style 0.0 – 2.0+) */
  rating: number;
}

const WEIGHTS = {
  hs: 0.35,
  accuracy: 0.25,
  spray: 0.15,
  reaction: 0.15,
  rating: 0.10,
} as const;

/**
 * Normalize reaction time to a 0–100 score.
 * Best: ≤100ms → 100. Worst: ≥500ms → 0. Linear between.
 */
export function normalizeReactionTime(ms: number): number {
  const BEST_MS = 100;
  const WORST_MS = 500;
  const clamped = Math.max(BEST_MS, Math.min(WORST_MS, ms));
  return ((WORST_MS - clamped) / (WORST_MS - BEST_MS)) * 100;
}

/**
 * Normalize HLTV-style rating to 0–100.
 * 0.0 → 0, 1.0 → 50, 2.0 → 100. Capped at 2.0.
 */
export function normalizeRating(rating: number): number {
  const clamped = Math.max(0, Math.min(2.5, rating));
  return (clamped / 2.0) * 100;
}

/**
 * Calculate composite performance score (0–100).
 */
export function calculatePerformanceScore(stats: MatchStats): number {
  const hsScore = Math.max(0, Math.min(100, stats.hsPercentage));
  const accScore = Math.max(0, Math.min(100, stats.accuracy));
  const sprayScore = Math.max(0, Math.min(100, stats.sprayControl));
  const reactionScore = normalizeReactionTime(stats.avgReactionMs);
  const ratingScore = normalizeRating(stats.rating);

  const score =
    hsScore * WEIGHTS.hs +
    accScore * WEIGHTS.accuracy +
    sprayScore * WEIGHTS.spray +
    reactionScore * WEIGHTS.reaction +
    ratingScore * WEIGHTS.rating;

  return Math.round(score * 100) / 100;
}

/**
 * Get performance tier label based on score.
 */
export function getPerformanceTier(score: number): {
  label: string;
  color: string;
  description: string;
} {
  if (score >= 80) return { label: 'Elite', color: 'cyan', description: 'World-class performance' };
  if (score >= 65) return { label: 'Pro', color: 'green', description: 'Professional level' };
  if (score >= 50) return { label: 'Advanced', color: 'yellow', description: 'Above average' };
  if (score >= 35) return { label: 'Intermediate', color: 'orange', description: 'Room to improve' };
  return { label: 'Developing', color: 'red', description: 'Building fundamentals' };
}

/**
 * Generate sample/demo matches for new users.
 */
export function generateDemoMatches(
  dpi: number,
  currentSens: number
): Array<MatchStats & { sensitivity: number; dpi: number }> {
  const sensValues = [
    currentSens * 0.6,
    currentSens * 0.7,
    currentSens * 0.8,
    currentSens * 0.9,
    currentSens,
    currentSens * 1.1,
    currentSens * 1.2,
    currentSens * 1.3,
    currentSens * 1.4,
  ];

  return sensValues.map((sens) => {
    // Simulate a performance curve peaking near the current sensitivity
    const distance = Math.abs(sens - currentSens);
    const peak = 60 + Math.random() * 15;
    const dropoff = distance * 8;

    const baseHS = Math.max(20, peak - dropoff + (Math.random() - 0.5) * 10);
    const baseAcc = Math.max(25, peak - dropoff * 0.8 + (Math.random() - 0.5) * 8);
    const baseSpray = Math.max(30, peak - dropoff * 1.2 + (Math.random() - 0.5) * 12);
    const reactionMs = Math.max(120, 250 - (peak - dropoff) * 0.5 + Math.random() * 40);
    const rating = Math.max(0.5, (peak - dropoff) / 50 + 0.3 + (Math.random() - 0.5) * 0.2);

    return {
      sensitivity: Math.round(sens * 1000) / 1000,
      dpi,
      hsPercentage: Math.round(baseHS * 10) / 10,
      accuracy: Math.round(baseAcc * 10) / 10,
      sprayControl: Math.round(baseSpray * 10) / 10,
      avgReactionMs: Math.round(reactionMs),
      rating: Math.round(rating * 100) / 100,
    };
  });
}
