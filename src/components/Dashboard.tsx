import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { calculateOptimalSensitivity } from '@/lib/regression';
import { calculatePerformanceScore, getPerformanceTier } from '@/lib/scoring';
import ConfidenceMeter from '@/components/ConfidenceMeter';
import AddMatchModal from '@/components/AddMatchModal';
import MatchDetailModal from '@/components/MatchDetailModal';
import BulkSensEditor from '@/components/BulkSensEditor';
import { useLeetifyAutoSync } from '@/hooks/use-leetify-autosync';
import { Button } from '@/components/ui/button';
import { Plus, Crosshair, TrendingUp, TrendingDown, Minus, Zap, Target, Activity, Pencil } from 'lucide-react';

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
  const [selectedMatch, setSelectedMatch] = useState<Match | null>(null);
  const [showBulkEdit, setShowBulkEdit] = useState(false);
  const [loading, setLoading] = useState(true);

  useLeetifyAutoSync(userId);

  const fetchData = useCallback(async () => {
    const [{ data: prof }, { data: mtch }] = await Promise.all([
      supabase.from('profiles').select('dpi, current_sensitivity').eq('user_id', userId).single(),
      supabase.from('matches').select('*').eq('user_id', userId).order('match_date', { ascending: true }).limit(100),
    ]);
    if (prof) setProfile(prof);
    if (mtch) setMatches(mtch);
    setLoading(false);
  }, [userId]);

  useEffect(() => { fetchData(); }, [fetchData]);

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

  const analysis = calculateOptimalSensitivity(dataPoints);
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
  const currentSens = profile?.current_sensitivity ?? 1.0;
  const dpi = profile?.dpi ?? 800;
  const eDPI = currentSens * dpi;
  const optimalEDPI = analysis.optimalSens > 0 ? analysis.optimalSens * dpi : null;

  const sensChange = analysis.optimalSens > 0
    ? ((analysis.optimalSens - currentSens) / currentSens * 100).toFixed(1)
    : null;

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
            {analysis.optimalSens > 0 ? (
              <>
                <div className="stat-value text-4xl font-black text-glow-cyan" style={{ color: 'hsl(185 100% 50%)' }}>
                  {analysis.optimalSens.toFixed(3)}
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
        {analysis.optimalSens > 0 ? (
          <div className="mt-4 pt-4 border-t text-sm" style={{ borderColor: 'hsl(var(--border))' }}>
            <span style={{ color: 'hsl(var(--muted-foreground))' }}>
              Based on quadratic regression of {analysis.dataPointsUsed} data points.{' '}
              {parseFloat(sensChange ?? '0') < -5
                ? `Try lowering your sensitivity — your aim data suggests more control at lower sens.`
                : parseFloat(sensChange ?? '0') > 5
                ? `Your stats indicate room to increase sensitivity for faster tracking.`
                : `Your current sensitivity is close to optimal. Fine-tune by 0.1 increments.`}
            </span>
          </div>
        ) : (
          <div className="mt-4 pt-4 border-t text-sm" style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--muted-foreground))' }}>
            Add at least 3 matches with different sensitivities to get your recommendation.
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
          <ConfidenceMeter confidence={analysis.confidence} size="md" />
          <div className="text-xs text-center" style={{ color: 'hsl(var(--muted-foreground))' }}>
            {analysis.dataPointsUsed < 3 ? 'Add more matches' : `${analysis.dataPointsUsed} data points`}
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
            {trendIcon[analysis.performanceTrend]}
            <span className="stat-value text-lg font-bold capitalize">
              {analysis.performanceTrend.replace('_', ' ')}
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

      {/* Recent matches */}
      {matches.length > 0 && (
        <div className="card-esports overflow-hidden">
          <div className="px-4 py-3 border-b flex items-center justify-between" style={{ borderColor: 'hsl(var(--border))' }}>
            <h2 className="text-sm font-bold uppercase tracking-widest" style={{ color: 'hsl(var(--muted-foreground))' }}>
              Recent Matches
            </h2>
            <Button variant="ghost" size="sm" className="gap-1.5 text-xs" onClick={() => setShowBulkEdit(true)}>
              <Pencil className="w-3.5 h-3.5" /> Edit Sensitivity
            </Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr style={{ borderBottom: '1px solid hsl(var(--border))' }}>
                  {['Sens', 'Map', 'HS%', 'Acc%', 'Rating', 'Score'].map(h => (
                    <th key={h} className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-widest"
                      style={{ color: 'hsl(var(--muted-foreground))' }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[...matches].reverse().slice(0, 8).map((m) => {
                  const score = m.performance_score ?? 0;
                  const t = getPerformanceTier(score);
                  return (
                    <tr key={m.id} className="border-b transition-colors hover:bg-white/[0.02] cursor-pointer"
                      style={{ borderColor: 'hsl(var(--border) / 0.5)' }}
                      onClick={() => setSelectedMatch(m)}>
                      <td className="px-4 py-2.5 font-mono font-semibold">{m.sensitivity.toFixed(3)}</td>
                      <td className="px-4 py-2.5" style={{ color: 'hsl(var(--muted-foreground))' }}>{m.map || '—'}</td>
                      <td className="px-4 py-2.5 font-mono">{m.hs_percentage.toFixed(1)}%</td>
                      <td className="px-4 py-2.5 font-mono">{m.accuracy.toFixed(1)}%</td>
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

      {selectedMatch && (
        <MatchDetailModal
          match={selectedMatch}
          onClose={() => setSelectedMatch(null)}
        />
      )}

      {showBulkEdit && (
        <BulkSensEditor
          matches={matches}
          onUpdated={fetchData}
          onClose={() => setShowBulkEdit(false)}
        />
      )}
    </div>
  );
}
