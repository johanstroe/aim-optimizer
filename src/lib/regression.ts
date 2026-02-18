/**
 * Quadratic Regression Engine
 * Fits y = ax² + bx + c to (sensitivity, performance) data points
 * Returns optimal sensitivity at peak of parabola: x = -b / (2a)
 */

export interface DataPoint {
  sensitivity: number;
  performance: number;
}

export interface RegressionResult {
  a: number;
  b: number;
  c: number;
  rSquared: number;
}

export interface OptimalSensitivityResult {
  optimalSens: number;
  confidence: number;
  dataPointsUsed: number;
  performanceTrend: 'improving' | 'declining' | 'stable' | 'insufficient_data';
  regression: RegressionResult | null;
  currentScore: number | null;
}

/**
 * Performs quadratic regression using least squares method
 */
export function quadraticRegression(points: DataPoint[]): RegressionResult | null {
  const n = points.length;
  if (n < 3) return null;

  // Sum variables for the normal equations
  let sumX = 0, sumX2 = 0, sumX3 = 0, sumX4 = 0;
  let sumY = 0, sumXY = 0, sumX2Y = 0;

  for (const p of points) {
    const x = p.sensitivity;
    const y = p.performance;
    sumX += x;
    sumX2 += x * x;
    sumX3 += x * x * x;
    sumX4 += x * x * x * x;
    sumY += y;
    sumXY += x * y;
    sumX2Y += x * x * y;
  }

  // Build the 3×3 matrix [A][x] = [B]
  // Using Cramer's rule for a 3×3 system
  const A = [
    [n,    sumX,  sumX2],
    [sumX,  sumX2, sumX3],
    [sumX2, sumX3, sumX4],
  ];
  const B = [sumY, sumXY, sumX2Y];

  const coeffs = solve3x3(A, B);
  if (!coeffs) return null;

  const [c, b, a] = coeffs;

  // Calculate R²
  const yMean = sumY / n;
  let ssTot = 0;
  let ssRes = 0;
  for (const p of points) {
    const x = p.sensitivity;
    const yPred = a * x * x + b * x + c;
    ssTot += (p.performance - yMean) ** 2;
    ssRes += (p.performance - yPred) ** 2;
  }
  const rSquared = ssTot === 0 ? 0 : Math.max(0, 1 - ssRes / ssTot);

  return { a, b, c, rSquared };
}

/**
 * Solve 3x3 linear system using Gaussian elimination
 */
function solve3x3(A: number[][], B: number[]): number[] | null {
  // Augmented matrix
  const M = A.map((row, i) => [...row, B[i]]);

  for (let col = 0; col < 3; col++) {
    // Partial pivoting
    let maxRow = col;
    for (let row = col + 1; row < 3; row++) {
      if (Math.abs(M[row][col]) > Math.abs(M[maxRow][col])) maxRow = row;
    }
    [M[col], M[maxRow]] = [M[maxRow], M[col]];

    if (Math.abs(M[col][col]) < 1e-12) return null;

    for (let row = col + 1; row < 3; row++) {
      const factor = M[row][col] / M[col][col];
      for (let k = col; k <= 3; k++) {
        M[row][k] -= factor * M[col][k];
      }
    }
  }

  // Back substitution
  const x = [0, 0, 0];
  for (let i = 2; i >= 0; i--) {
    x[i] = M[i][3];
    for (let j = i + 1; j < 3; j++) {
      x[i] -= M[i][j] * x[j];
    }
    x[i] /= M[i][i];
  }
  return x;
}

/**
 * Calculate optimal sensitivity from data points
 */
export function calculateOptimalSensitivity(
  points: DataPoint[],
  sensRange: { min: number; max: number } = { min: 0.1, max: 10 }
): OptimalSensitivityResult {
  const n = points.length;

  if (n < 3) {
    return {
      optimalSens: 0,
      confidence: 0,
      dataPointsUsed: n,
      performanceTrend: 'insufficient_data',
      regression: null,
      currentScore: n > 0 ? points[n - 1].performance : null,
    };
  }

  const regression = quadraticRegression(points);
  if (!regression) {
    return {
      optimalSens: 0,
      confidence: 0,
      dataPointsUsed: n,
      performanceTrend: 'insufficient_data',
      regression: null,
      currentScore: points[n - 1].performance,
    };
  }

  const { a, b, c, rSquared } = regression;

  // Find optimal sensitivity: vertex of parabola
  let optimalSens: number;
  if (Math.abs(a) < 1e-10) {
    // Nearly linear — use best performing point
    const best = [...points].sort((x, y) => y.performance - x.performance)[0];
    optimalSens = best.sensitivity;
  } else if (a > 0) {
    // Parabola opens up — use best performing point as fallback
    const best = [...points].sort((x, y) => y.performance - x.performance)[0];
    optimalSens = best.sensitivity;
  } else {
    // Parabola opens down — optimal is at vertex
    optimalSens = -b / (2 * a);
  }

  // Clamp to valid sensitivity range
  optimalSens = Math.max(sensRange.min, Math.min(sensRange.max, optimalSens));
  optimalSens = Math.round(optimalSens * 1000) / 1000;

  // Confidence: based on data points + R²
  const sampleConfidence = Math.min(1, (n - 3) / 17); // 0 at 3, 1 at 20
  const fitConfidence = rSquared;
  const confidence = Math.round((sampleConfidence * 0.5 + fitConfidence * 0.5) * 100);

  // Performance trend (compare first half vs second half)
  const performanceTrend = calculateTrend(points);

  return {
    optimalSens,
    confidence,
    dataPointsUsed: n,
    performanceTrend,
    regression,
    currentScore: points[n - 1].performance,
  };
}

function calculateTrend(
  points: DataPoint[]
): 'improving' | 'declining' | 'stable' | 'insufficient_data' {
  if (points.length < 4) return 'insufficient_data';

  // Sort by time (assume order = chronological)
  const recent = points.slice(-Math.ceil(points.length / 2));
  const older = points.slice(0, Math.floor(points.length / 2));

  const recentAvg = recent.reduce((s, p) => s + p.performance, 0) / recent.length;
  const olderAvg = older.reduce((s, p) => s + p.performance, 0) / older.length;
  const delta = recentAvg - olderAvg;

  if (delta > 2) return 'improving';
  if (delta < -2) return 'declining';
  return 'stable';
}
