import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { calculatePerformanceScore } from '@/lib/scoring';
import { quadraticRegression } from '@/lib/regression';
import {
  ResponsiveContainer,
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Line,
  ComposedChart,
  Area,
  AreaChart,
  ReferenceLine,
} from 'recharts';

interface Match {
  id: string;
  sensitivity: number;
  hs_percentage: number;
  accuracy: number;
  spray_control: number;
  avg_reaction_ms: number;
  rating: number;
  performance_score: number | null;
  match_date: string;
}

interface AnalyticsPageProps {
  userId: string;
}

const CHART_COLORS = {
  cyan: 'hsl(185, 100%, 50%)',
  green: 'hsl(140, 80%, 45%)',
  orange: 'hsl(25, 100%, 55%)',
  yellow: 'hsl(45, 100%, 55%)',
  muted: 'hsl(220, 15%, 18%)',
  grid: 'hsl(220, 15%, 14%)',
};

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="card-esports p-3 text-xs space-y-1 min-w-[140px]">
      {payload.map((p: any, i: number) => (
        <div key={i} className="flex justify-between gap-4">
          <span style={{ color: 'hsl(var(--muted-foreground))' }}>{p.name}</span>
          <span className="font-mono font-semibold" style={{ color: p.color }}>
            {typeof p.value === 'number' ? p.value.toFixed(2) : p.value}
          </span>
        </div>
      ))}
      {label !== undefined && (
        <div className="flex justify-between gap-4 border-t pt-1 mt-1" style={{ borderColor: 'hsl(var(--border))' }}>
          <span style={{ color: 'hsl(var(--muted-foreground))' }}>Sens</span>
          <span className="font-mono font-semibold">{typeof label === 'number' ? label.toFixed(3) : label}</span>
        </div>
      )}
    </div>
  );
};

export default function AnalyticsPage({ userId }: AnalyticsPageProps) {
  const [matches, setMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchMatches = useCallback(async () => {
    const { data } = await supabase
      .from('matches')
      .select('*')
      .eq('user_id', userId)
      .order('match_date', { ascending: true })
      .limit(100);
    if (data) setMatches(data);
    setLoading(false);
  }, [userId]);

  useEffect(() => { fetchMatches(); }, [fetchMatches]);

  const enriched = matches.map((m, i) => {
    const score = m.performance_score ?? calculatePerformanceScore({
      hsPercentage: m.hs_percentage,
      accuracy: m.accuracy,
      sprayControl: m.spray_control,
      avgReactionMs: m.avg_reaction_ms,
      rating: m.rating,
    });
    return { ...m, score, matchIndex: i + 1 };
  });

  // Scatter data: sensitivity vs performance
  const scatterData = enriched.map(m => ({ sensitivity: m.sensitivity, score: m.score }));

  // Build regression curve
  const regression = scatterData.length >= 3
    ? quadraticRegression(scatterData.map(d => ({ sensitivity: d.sensitivity, performance: d.score })))
    : null;

  const regressionCurveData = (() => {
    if (!regression) return [];
    const sensValues = scatterData.map(d => d.sensitivity);
    const min = Math.min(...sensValues);
    const max = Math.max(...sensValues);
    const points = [];
    const steps = 40;
    for (let i = 0; i <= steps; i++) {
      const x = min + (max - min) * (i / steps);
      const y = regression.a * x * x + regression.b * x + regression.c;
      points.push({ sensitivity: Math.round(x * 1000) / 1000, predicted: Math.round(y * 100) / 100 });
    }
    return points;
  })();

  const optimalSens = regression && regression.a < 0
    ? Math.round((-regression.b / (2 * regression.a)) * 1000) / 1000
    : null;

  // Trend data: chronological stats
  const trendData = enriched.map(m => ({
    match: m.matchIndex,
    score: m.score,
    hs: m.hs_percentage,
    accuracy: m.accuracy,
    rating: m.rating,
    sensitivity: m.sensitivity,
  }));

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full min-h-screen">
        <div className="animate-spin w-8 h-8 border-2 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-black tracking-tight">Analytics</h1>
        <p className="text-sm mt-0.5" style={{ color: 'hsl(var(--muted-foreground))' }}>
          Visual breakdown of your sensitivity performance data
        </p>
      </div>

      {matches.length < 3 ? (
        <div className="card-esports p-12 text-center">
          <p className="font-bold mb-1">Not enough data</p>
          <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
            Add at least 3 matches with varying sensitivities to see analytics.
          </p>
        </div>
      ) : (
        <>
          {/* Scatter: Sens vs Performance + Regression */}
          <div className="card-esports p-5">
            <div className="mb-4">
              <h2 className="font-bold text-sm uppercase tracking-widest" style={{ color: 'hsl(var(--muted-foreground))' }}>
                Sensitivity vs Performance Score
              </h2>
              {regression && (
                <p className="text-xs mt-0.5" style={{ color: 'hsl(var(--muted-foreground))' }}>
                  R² = {regression.rSquared.toFixed(3)} · Quadratic regression fit
                </p>
              )}
            </div>
            <ResponsiveContainer width="100%" height={300}>
              <ComposedChart margin={{ top: 10, right: 10, bottom: 10, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} />
                <XAxis
                  dataKey="sensitivity"
                  type="number"
                  domain={['auto', 'auto']}
                  tickFormatter={v => v.toFixed(2)}
                  stroke="hsl(220, 10%, 40%)"
                  tick={{ fontSize: 11, fill: 'hsl(220, 10%, 50%)' }}
                  label={{ value: 'Sensitivity', position: 'insideBottom', offset: -5, fill: 'hsl(220, 10%, 40%)', fontSize: 11 }}
                />
                <YAxis
                  domain={[0, 100]}
                  stroke="hsl(220, 10%, 40%)"
                  tick={{ fontSize: 11, fill: 'hsl(220, 10%, 50%)' }}
                  label={{ value: 'Score', angle: -90, position: 'insideLeft', fill: 'hsl(220, 10%, 40%)', fontSize: 11 }}
                />
                <Tooltip content={<CustomTooltip />} />
                {optimalSens && (
                  <ReferenceLine
                    x={optimalSens}
                    stroke={CHART_COLORS.cyan}
                    strokeDasharray="6 3"
                    strokeWidth={1.5}
                  />
                )}
                {/* Regression curve */}
                {regressionCurveData.length > 0 && (
                  <Line
                    data={regressionCurveData}
                    type="monotone"
                    dataKey="predicted"
                    stroke={CHART_COLORS.cyan}
                    strokeWidth={2}
                    dot={false}
                    name="Predicted"
                    connectNulls
                  />
                )}
                {/* Actual data points */}
                <Scatter
                  data={scatterData}
                  name="Score"
                  fill={CHART_COLORS.green}
                  opacity={0.9}
                />
              </ComposedChart>
            </ResponsiveContainer>
            {optimalSens && (
              <div className="mt-3 flex items-center gap-2 text-xs">
                <div className="w-6 h-px border-t-2 border-dashed" style={{ borderColor: CHART_COLORS.cyan }} />
                <span style={{ color: 'hsl(var(--muted-foreground))' }}>
                  Optimal sensitivity: <span className="font-mono font-bold" style={{ color: CHART_COLORS.cyan }}>{optimalSens.toFixed(3)}</span>
                </span>
              </div>
            )}
          </div>

          {/* Performance trend over time */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="card-esports p-5">
              <h2 className="font-bold text-sm uppercase tracking-widest mb-4" style={{ color: 'hsl(var(--muted-foreground))' }}>
                Performance Score Over Time
              </h2>
              <ResponsiveContainer width="100%" height={200}>
                <AreaChart data={trendData} margin={{ top: 5, right: 5, bottom: 5, left: 0 }}>
                  <defs>
                    <linearGradient id="scoreGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={CHART_COLORS.cyan} stopOpacity={0.3} />
                      <stop offset="95%" stopColor={CHART_COLORS.cyan} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} />
                  <XAxis dataKey="match" tick={{ fontSize: 10, fill: 'hsl(220, 10%, 50%)' }} stroke="hsl(220, 10%, 40%)" />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: 'hsl(220, 10%, 50%)' }} stroke="hsl(220, 10%, 40%)" />
                  <Tooltip content={<CustomTooltip />} />
                  <Area type="monotone" dataKey="score" stroke={CHART_COLORS.cyan} fill="url(#scoreGrad)" strokeWidth={2} name="Score" />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            <div className="card-esports p-5">
              <h2 className="font-bold text-sm uppercase tracking-widest mb-4" style={{ color: 'hsl(var(--muted-foreground))' }}>
                HS% & Accuracy Trends
              </h2>
              <ResponsiveContainer width="100%" height={200}>
                <AreaChart data={trendData} margin={{ top: 5, right: 5, bottom: 5, left: 0 }}>
                  <defs>
                    <linearGradient id="hsGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={CHART_COLORS.green} stopOpacity={0.3} />
                      <stop offset="95%" stopColor={CHART_COLORS.green} stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="accGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={CHART_COLORS.orange} stopOpacity={0.2} />
                      <stop offset="95%" stopColor={CHART_COLORS.orange} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} />
                  <XAxis dataKey="match" tick={{ fontSize: 10, fill: 'hsl(220, 10%, 50%)' }} stroke="hsl(220, 10%, 40%)" />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: 'hsl(220, 10%, 50%)' }} stroke="hsl(220, 10%, 40%)" />
                  <Tooltip content={<CustomTooltip />} />
                  <Area type="monotone" dataKey="hs" stroke={CHART_COLORS.green} fill="url(#hsGrad)" strokeWidth={2} name="HS%" />
                  <Area type="monotone" dataKey="accuracy" stroke={CHART_COLORS.orange} fill="url(#accGrad)" strokeWidth={2} name="Accuracy" />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            <div className="card-esports p-5">
              <h2 className="font-bold text-sm uppercase tracking-widest mb-4" style={{ color: 'hsl(var(--muted-foreground))' }}>
                Rating Over Time
              </h2>
              <ResponsiveContainer width="100%" height={200}>
                <AreaChart data={trendData} margin={{ top: 5, right: 5, bottom: 5, left: 0 }}>
                  <defs>
                    <linearGradient id="ratingGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={CHART_COLORS.yellow} stopOpacity={0.3} />
                      <stop offset="95%" stopColor={CHART_COLORS.yellow} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} />
                  <XAxis dataKey="match" tick={{ fontSize: 10, fill: 'hsl(220, 10%, 50%)' }} stroke="hsl(220, 10%, 40%)" />
                  <YAxis domain={[0, 2.5]} tick={{ fontSize: 10, fill: 'hsl(220, 10%, 50%)' }} stroke="hsl(220, 10%, 40%)" />
                  <Tooltip content={<CustomTooltip />} />
                  <ReferenceLine y={1.0} stroke="hsl(220, 10%, 35%)" strokeDasharray="4 2" />
                  <Area type="monotone" dataKey="rating" stroke={CHART_COLORS.yellow} fill="url(#ratingGrad)" strokeWidth={2} name="Rating" />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            <div className="card-esports p-5">
              <h2 className="font-bold text-sm uppercase tracking-widest mb-4" style={{ color: 'hsl(var(--muted-foreground))' }}>
                Sensitivity Used Per Match
              </h2>
              <ResponsiveContainer width="100%" height={200}>
                <AreaChart data={trendData} margin={{ top: 5, right: 5, bottom: 5, left: 0 }}>
                  <defs>
                    <linearGradient id="sensGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(280, 80%, 60%)" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="hsl(280, 80%, 60%)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} />
                  <XAxis dataKey="match" tick={{ fontSize: 10, fill: 'hsl(220, 10%, 50%)' }} stroke="hsl(220, 10%, 40%)" />
                  <YAxis domain={['auto', 'auto']} tick={{ fontSize: 10, fill: 'hsl(220, 10%, 50%)' }} stroke="hsl(220, 10%, 40%)" tickFormatter={v => v.toFixed(2)} />
                  <Tooltip content={<CustomTooltip />} />
                  <Area type="stepAfter" dataKey="sensitivity" stroke="hsl(280, 80%, 60%)" fill="url(#sensGrad)" strokeWidth={2} name="Sensitivity" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
