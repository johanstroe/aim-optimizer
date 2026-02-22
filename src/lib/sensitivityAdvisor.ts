/**
 * Stats-based sensitivity advisor
 * When all matches share the same sensitivity (e.g. from Leetify sync),
 * infer whether to RAISE or LOWER based on aim stats.
 *
 * Benchmarks (CS2 pro-ish ranges):
 * - HS%: 35-55% typical
 * - Accuracy: 30-45%
 * - Spray: 30-45%
 * - Reaction: 150-350ms
 */

export interface MatchStatsForAdvisor {
  hs_percentage: number;
  accuracy: number;
  spray_control: number;
  avg_reaction_ms: number;
  rating: number;
  sensitivity: number;
}

export interface SensitivityRecommendation {
  direction: 'raise' | 'lower' | 'keep';
  suggestedSens: number;
  confidence: number; // 0-100
  reasons: string[];
}

const BENCHMARKS = {
  hsGood: 45,
  hsLow: 28,
  accGood: 40,
  accLow: 28,
  sprayGood: 38,
  sprayLow: 28,
  reactionFast: 250,
  reactionSlow: 400,
};

export function getSensitivityRecommendationFromStats(
  matches: MatchStatsForAdvisor[],
  baseSens: number = 1.0,
  dpi: number = 800
): SensitivityRecommendation {
  if (matches.length === 0) {
    return {
      direction: 'keep',
      suggestedSens: baseSens,
      confidence: 0,
      reasons: ['No match data to analyze.'],
    };
  }

  const n = matches.length;
  const avg = {
    hs: matches.reduce((s, m) => s + m.hs_percentage, 0) / n,
    acc: matches.reduce((s, m) => s + m.accuracy, 0) / n,
    spray: matches.reduce((s, m) => s + m.spray_control, 0) / n,
    reaction: matches.reduce((s, m) => s + m.avg_reaction_ms, 0) / n,
    rating: matches.reduce((s, m) => s + m.rating, 0) / n,
  };

  const reasons: string[] = [];
  let lowerScore = 0;
  let raiseScore = 0;

  // Low accuracy / HS / spray → overshooting → LOWER
  if (avg.acc < BENCHMARKS.accLow) {
    lowerScore += 2;
    reasons.push(`Accuracy ${avg.acc.toFixed(1)}% is below average — consider lowering for more control.`);
  } else if (avg.acc < BENCHMARKS.accGood) {
    lowerScore += 1;
    reasons.push(`Accuracy ${avg.acc.toFixed(1)}% has room to improve — slightly lower sens may help.`);
  } else if (avg.acc >= 50) {
    raiseScore += 1;
    reasons.push(`Accuracy ${avg.acc.toFixed(1)}% is strong — you might handle higher sens.`);
  }

  if (avg.hs < BENCHMARKS.hsLow) {
    lowerScore += 2;
    reasons.push(`Headshot ${avg.hs.toFixed(1)}% is low — lower sens improves micro-adjustments.`);
  } else if (avg.hs < BENCHMARKS.hsGood) {
    lowerScore += 0.5;
  } else if (avg.hs >= 50) {
    raiseScore += 1;
    reasons.push(`Headshot ${avg.hs.toFixed(1)}% is solid — tracking may benefit from higher sens.`);
  }

  if (avg.spray < BENCHMARKS.sprayLow) {
    lowerScore += 2;
    reasons.push(`Spray control ${avg.spray.toFixed(1)}% is low — lower sens helps spray transfer.`);
  } else if (avg.spray < BENCHMARKS.sprayGood) {
    lowerScore += 0.5;
  }

  // Slow reaction → might overshoot or need more control
  if (avg.reaction > BENCHMARKS.reactionSlow) {
    lowerScore += 1.5;
    reasons.push(`Reaction time ${Math.round(avg.reaction)}ms is slow — lower sens can reduce overshoot.`);
  } else if (avg.reaction < BENCHMARKS.reactionFast && avg.acc >= BENCHMARKS.accGood) {
    raiseScore += 1;
    reasons.push(`Fast reactions (${Math.round(avg.reaction)}ms) + good accuracy — try raising sens.`);
  }

  // Decide direction
  const diff = lowerScore - raiseScore;
  const step = 0.1;
  let direction: 'raise' | 'lower' | 'keep';
  let suggestedSens = baseSens;

  if (diff >= 2) {
    direction = 'lower';
    suggestedSens = Math.max(0.2, baseSens - step * Math.min(3, Math.ceil(diff)));
    if (reasons.length === 0) reasons.push('Stats suggest lowering sensitivity for better control.');
  } else if (diff <= -1.5) {
    direction = 'raise';
    suggestedSens = Math.min(5, baseSens + step * Math.min(3, Math.ceil(-diff)));
    if (reasons.length === 0) reasons.push('Stats suggest raising sensitivity for faster tracking.');
  } else {
    direction = 'keep';
    suggestedSens = baseSens;
    if (reasons.length === 0) reasons.push('Your stats are balanced — current sensitivity looks fine. Fine-tune by 0.1 if desired.');
  }

  suggestedSens = Math.round(suggestedSens * 1000) / 1000;

  // Confidence: more matches = higher; clear signal = higher
  const matchConf = Math.min(1, n / 30);
  const signalConf = Math.min(1, Math.abs(diff) / 3);
  const confidence = Math.round((matchConf * 0.6 + signalConf * 0.4) * 100);

  return {
    direction,
    suggestedSens,
    confidence,
    reasons,
  };
}

