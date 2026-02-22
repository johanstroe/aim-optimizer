import { useState, useEffect, useCallback } from 'react';
import { api } from '@/lib/api';
import { calculateOptimalSensitivity } from '@/lib/regression';
import { getSensitivityRecommendationFromStats } from '@/lib/sensitivityAdvisor';
import { calculatePerformanceScore, getPerformanceTier } from '@/lib/scoring';
import ConfidenceMeter from '@/components/ConfidenceMeter';
import AddMatchModal from '@/components/AddMatchModal';
import { Button } from '@/components/ui/button';
import { Plus, Crosshair, TrendingUp, TrendingDown, Minus, Zap, Target, Activity } from 'lucide-react';

interface Profile {
  dpi: number;
  current_sensitivity: number;
}

interface Match {
  id: string;
  sensitivity: number;
  dpi: number;
  hs_percentage: number;
  accuracy: number;
  spray_control: number;
  avg_reaction_ms: number;
  rating: number;
  performance_score: number | null;
  map: string | null;
  game: string;
  match_date: string;
}

interface DashboardProps {
  userId: string;
}

export default function Dashboard({ userId }: DashboardProps) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [matches, setMatches] = useState<Match[]>([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setError(null);
    try {
      const [prof, mtch] = await Promise.all([
        api.getProfile(),
        api.getMatches(),
      ]);
      setProfile(prof);
      setMatches(Array.isArray(mtch) ? mtch : []);
    } catch (err: any) {
      setError(err.message || 'Failed to load data');
      setProfile(null);
      setMatches([]);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const currentSens = profile?.current_sensitivity ?? 1.0;
  const dpi = profile?.dpi ?? 800;
  const eDPI = currentSens * dpi;

  const dataPoints = matches.map(m => ({
    sensitivity: m.sensitivity,
    performance: m.performance_score ?? calculatePerformanceScore({
      hsPercentage: m.hs_percentage,
      accuracy: m.accuracy,
      sprayControl: m.spray_control,
      avgReactionMs: m.avg_reaction_ms,
      rating: m.rating,
    }),
  }));

  const uniqueSens = new Set(matches.map(m => m.sensitivity.toFixed(3)));
  const canUseRegression = uniqueSens.size >= 3;
  const analysis = canUseRegression ? calculateOptimalSensitivity(dataPoints) : null;
  const statsAdvisor = getSensitivityRecommendationFromStats(matches, currentSens, dpi);

  const optimalSens = analysis?.optimalSens ?? (statsAdvisor.direction !== 'keep' ? statsAdvisor.suggestedSens : 0);
  const sensChange = optimalSens > 0
    ? ((optimalSens - currentSens) / currentSens * 100).toFixed(1)
    : null;
  const optimalEDPI = optimalSens > 0 ? optimalSens * dpi : null;
  const recommendationSource = canUseRegression ? 'regression' : 'stats';

  const latestMatch = matches[matches.length - 1];
  const latestScore = latestMatch
    ? (latestMatch.performance_score ?? calculatePerformanceScore({
        hsPercentage: latestMatch.hs_percentage,
        accuracy: latestMatch.accuracy,
        sprayControl: latestMatch.spray_control,
        avgReactionMs: latestMatch.avg_reaction_ms,
        rating: latestMatch.rating,
      }))
    : null;

  const tier = latestScore !== null ? getPerformanceTier(latestScore) : null;

  const confidence = analysis?.confidence ?? statsAdvisor.confidence;
  const dataPointsUsed = analysis?.dataPointsUsed ?? matches.length;
  const performanceTrend = analysis?.performanceTrend ?? 'stable';
  const trendIcon = {
    improving: <TrendingUp className="w-4 h-4" style={{ color: 'hsl(140 80% 45%)' }} />,
    declining: <TrendingDown className="w-4 h-4" style={{ color: 'hsl(0 80% 55%)' }} />,
    stable: <Minus className="w-4 h-4" style={{ color: 'hsl(45 100% 55%)' }} />,
    insufficient_data: <Activity className="w-4 h-4" style={{ color: 'hsl(var(--muted-foreground))' }} />,
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full min-h-screen">
        <div className="animate-spin w-8 h-8 border-2 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-4 p-6">
        <p className="text-red-400 text-center">{error}</p>
        <p className="text-sm text-muted-foreground text-center">
          Make sure the server is running: <code className="bg-muted px-2 py-1 rounded">npm run server</code>
        </p>
        <Button onClick={fetchData} variant="outline">Retry</Button>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black tracking-tight">Dashboard</h1>
          <p className="text-sm mt-0.5" style={{ color: 'hsl(var(--muted-foreground))' }}>
            {matches.length} matches analyzed
          </p>
        </div>
        <Button
          onClick={() => setShowAddModal(true)}
          className="gap-2 font-semibold"
          style={{ background: 'hsl(185 100% 50%)', color: 'hsl(220 20% 5%)' }}
        >
          <Plus className="w-4 h-4" /> Add Match
        </Button>
      </div>

      {/* Hero recommendation card */}
      <div className="card-glow p-6 relative overflow-hidden"
        style={{ background: 'linear-gradient(135deg, hsl(185 100% 50% / 0.08) 0%, hsl(220 18% 9%) 60%)' }}>
        <div className="absolute top-0 right-0 w-64 h-64 opacity-5" style={{
          background: 'radial-gradient(circle, hsl(185 100% 50%), transparent)',
        }} />

        <div className="relative grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
          {/* Current */}
          <div className="text-center md:text-left">
            <div className="text-xs font-semibold uppercase tracking-widest mb-1" style={{ color: 'hsl(var(--muted-foreground))' }}>
              Current Sensitivity
            </div>
            <div className="stat-value text-4xl font-black" style={{ color: 'hsl(var(--foreground))' }}>
              {currentSens.toFixed(3)}
            </div>
            <div className="text-sm mt-1" style={{ color: 'hsl(var(--muted-foreground))' }}>
              {eDPI.toFixed(0)} eDPI
            </div>
          </div>

          {/* Arrow */}
          <div className="hidden md:flex flex-col items-center justify-center">
            <div className="flex items-center gap-2">
              <div className="h-px w-12 flex-1" style={{ background: 'hsl(185 100% 50% / 0.4)' }} />
              <Crosshair className="w-8 h-8" style={{ color: 'hsl(185 100% 50%)' }} />
              <div className="h-px w-12 flex-1" style={{ background: 'hsl(185 100% 50% / 0.4)' }} />
            </div>
            {sensChange !== null && (
              <span className="text-xs mt-2 font-mono px-2 py-0.5 rounded"
                style={{
                  background: parseFloat(sensChange) < 0 ? 'hsl(0 80% 55% / 0.15)' : 'hsl(140 80% 45% / 0.15)',
                  color: parseFloat(sensChange) < 0 ? 'hsl(0 80% 70%)' : 'hsl(140 80% 60%)',
                }}>
                {parseFloat(sensChange) > 0 ? '+' : ''}{sensChange}%
              </span>
            )}
          </div>

          {/* Optimal */}
          <div className="text-center md:text-right">
            <div className="text-xs font-semibold uppercase tracking-widest mb-1" style={{ color: 'hsl(185 100% 50%)' }}>
              Recommended
            </div>
            {optimalSens > 0 ? (
              <>
                <div className="stat-value text-4xl font-black text-glow-cyan" style={{ color: 'hsl(185 100% 50%)' }}>
                  {optimalSens.toFixed(3)}
                </div>
                <div className="text-sm mt-1" style={{ color: 'hsl(var(--muted-foreground))' }}>
                  {optimalEDPI?.toFixed(0)} eDPI
                </div>
              </>
            ) : (
              <div className="stat-value text-2xl font-bold" style={{ color: 'hsl(var(--muted-foreground))' }}>
                Need more data
              </div>
            )}
          </div>
        </div>

        {/* Explanation */}
        {optimalSens > 0 ? (
          <div className="mt-4 pt-4 border-t text-sm space-y-2" style={{ borderColor: 'hsl(var(--border))' }}>
            <span style={{ color: 'hsl(var(--muted-foreground))' }}>
              {recommendationSource === 'regression'
                ? `Based on quadratic regression of ${dataPointsUsed} data points. `
                : `Based on ${dataPointsUsed} matches at ${currentSens} sens. `}
              {parseFloat(sensChange ?? '0') < -5
                ? `Try lowering your sensitivity — your aim data suggests more control at lower sens.`
                : parseFloat(sensChange ?? '0') > 5
                ? `Your stats indicate room to increase sensitivity for faster tracking.`
                : `Your current sensitivity is close to optimal. Fine-tune by 0.1 increments.`}
            </span>
            {recommendationSource === 'stats' && statsAdvisor.reasons.length > 0 && (
              <ul className="list-disc list-inside text-xs space-y-0.5" style={{ color: 'hsl(var(--muted-foreground))' }}>
                {statsAdvisor.reasons.slice(0, 3).map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            )}
          </div>
        ) : (
          <div className="mt-4 pt-4 border-t text-sm" style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--muted-foreground))' }}>
            {matches.length >= 10
              ? statsAdvisor.reasons[0] ?? 'Add matches with different sensitivities for regression analysis.'
              : 'Add at least 3 matches with different sensitivities to get your recommendation.'}
          </div>
        )}
      </div>

      {/* Stat cards row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Confidence */}
        <div className="card-esports p-4 flex flex-col items-center gap-3">
          <div className="text-xs font-semibold uppercase tracking-widest" style={{ color: 'hsl(var(--muted-foreground))' }}>
            Confidence
          </div>
          <ConfidenceMeter confidence={confidence} size="md" />
          <div className="text-xs text-center" style={{ color: 'hsl(var(--muted-foreground))' }}>
            {dataPointsUsed < 3 ? 'Add more matches' : `${dataPointsUsed} matches`}
          </div>
        </div>

        {/* Latest Score */}
        <div className="card-esports p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Target className="w-4 h-4" style={{ color: 'hsl(185 100% 50%)' }} />
            <span className="text-xs font-semibold uppercase tracking-widest" style={{ color: 'hsl(var(--muted-foreground))' }}>
              Last Score
            </span>
          </div>
          <div className="stat-value text-3xl font-black" style={{ color: tier ? `hsl(var(--${tier.color}))` : 'hsl(var(--muted-foreground))' }}>
            {latestScore !== null ? latestScore.toFixed(1) : '—'}
          </div>
          {tier && (
            <span className="text-xs font-bold px-2 py-0.5 rounded-full"
              style={{
                background: `hsl(185 100% 50% / 0.1)`,
                color: 'hsl(185 100% 50%)',
                border: '1px solid hsl(185 100% 50% / 0.3)',
              }}>
              {tier.label}
            </span>
          )}
        </div>

        {/* Trend */}
        <div className="card-esports p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4" style={{ color: 'hsl(140 80% 45%)' }} />
            <span className="text-xs font-semibold uppercase tracking-widest" style={{ color: 'hsl(var(--muted-foreground))' }}>
              Trend
            </span>
          </div>
          <div className="flex items-center gap-2">
            {trendIcon[performanceTrend]}
            <span className="stat-value text-lg font-bold capitalize">
              {performanceTrend.replace('_', ' ')}
            </span>
          </div>
          <div className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
            Performance over time
          </div>
        </div>

        {/* eDPI */}
        <div className="card-esports p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4" style={{ color: 'hsl(45 100% 55%)' }} />
            <span className="text-xs font-semibold uppercase tracking-widest" style={{ color: 'hsl(var(--muted-foreground))' }}>
              eDPI
            </span>
          </div>
          <div className="stat-value text-3xl font-black">{eDPI.toFixed(0)}</div>
          <div className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
            {dpi} DPI × {currentSens.toFixed(3)}
          </div>
        </div>
      </div>

      {/* All matches */}
      {matches.length > 0 && (
        <div className="card-esports overflow-hidden">
          <div className="px-4 py-3 border-b flex items-center justify-between" style={{ borderColor: 'hsl(var(--border))' }}>
            <h2 className="text-sm font-bold uppercase tracking-widest" style={{ color: 'hsl(var(--muted-foreground))' }}>
              All Matches ({matches.length})
            </h2>
          </div>
          <div className="overflow-x-auto overflow-y-auto max-h-[400px]">
            <table className="w-full text-sm">
              <thead className="sticky top-0 z-10" style={{ background: 'hsl(220 18% 9%)' }}>
                <tr style={{ borderBottom: '1px solid hsl(var(--border))' }}>
                  {['#', 'Sens', 'Map', 'HS%', 'Acc%', 'Spray', 'Reaction', 'Rating', 'Score'].map(h => (
                    <th key={h} className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-widest"
                      style={{ color: 'hsl(var(--muted-foreground))' }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[...matches].reverse().map((m, idx) => {
                  const score = m.performance_score ?? calculatePerformanceScore({
                    hsPercentage: m.hs_percentage,
                    accuracy: m.accuracy,
                    sprayControl: m.spray_control,
                    avgReactionMs: m.avg_reaction_ms,
                    rating: m.rating,
                  });
                  return (
                    <tr key={m.id} className="border-b transition-colors hover:bg-white/[0.02]"
                      style={{ borderColor: 'hsl(var(--border) / 0.5)' }}>
                      <td className="px-4 py-2.5 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>{matches.length - idx}</td>
                      <td className="px-4 py-2.5 font-mono font-semibold">{m.sensitivity.toFixed(3)}</td>
                      <td className="px-4 py-2.5" style={{ color: 'hsl(var(--muted-foreground))' }}>{m.map || '—'}</td>
                      <td className="px-4 py-2.5 font-mono">{m.hs_percentage.toFixed(1)}%</td>
                      <td className="px-4 py-2.5 font-mono">{m.accuracy.toFixed(1)}%</td>
                      <td className="px-4 py-2.5 font-mono">{m.spray_control.toFixed(1)}%</td>
                      <td className="px-4 py-2.5 font-mono">{Math.round(m.avg_reaction_ms)}ms</td>
                      <td className="px-4 py-2.5 font-mono">{m.rating.toFixed(2)}</td>
                      <td className="px-4 py-2.5">
                        <span className="stat-value font-bold text-sm px-2 py-0.5 rounded"
                          style={{
                            background: 'hsl(185 100% 50% / 0.1)',
                            color: 'hsl(185 100% 50%)',
                          }}>
                          {score.toFixed(1)}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {matches.length === 0 && (
        <div className="card-esports p-12 flex flex-col items-center gap-4 text-center">
          <div className="w-16 h-16 rounded-2xl flex items-center justify-center"
            style={{ background: 'hsl(185 100% 50% / 0.1)', border: '1px solid hsl(185 100% 50% / 0.2)' }}>
            <Target className="w-8 h-8" style={{ color: 'hsl(185 100% 50%)' }} />
          </div>
          <div>
            <h3 className="font-bold text-lg mb-1">No matches yet</h3>
            <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
              Add your first match to start building your sensitivity profile.
            </p>
          </div>
          <Button onClick={() => setShowAddModal(true)}
            style={{ background: 'hsl(185 100% 50%)', color: 'hsl(220 20% 5%)' }}>
            <Plus className="w-4 h-4 mr-2" /> Add First Match
          </Button>
        </div>
      )}

      {showAddModal && (
        <AddMatchModal
          userId={userId}
          defaultDpi={dpi}
          defaultSens={currentSens}
          onClose={() => setShowAddModal(false)}
          onAdded={fetchData}
        />
      )}
    </div>
  );
}
