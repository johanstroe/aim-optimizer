import { useMemo } from 'react';
import { calculatePerformanceScore } from '@/lib/scoring';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

interface Match {
  sensitivity: number;
  dpi: number;
  hs_percentage: number;
  accuracy: number;
  spray_control: number;
  avg_reaction_ms: number;
  rating: number;
  performance_score: number | null;
}

interface SensitivityComparisonProps {
  matches: Match[];
}

interface SensGroup {
  sensitivity: number;
  eDPI: number;
  matchCount: number;
  avgScore: number;
  avgHs: number;
  avgAccuracy: number;
  avgSpray: number;
  avgReaction: number;
  avgRating: number;
}

export default function SensitivityComparison({ matches }: SensitivityComparisonProps) {
  const groups = useMemo(() => {
    const map = new Map<string, { scores: number[]; matches: Match[] }>();
    
    for (const m of matches) {
      // Group by rounded sensitivity (3 decimal places)
      const key = m.sensitivity.toFixed(3);
      if (!map.has(key)) map.set(key, { scores: [], matches: [] });
      const group = map.get(key)!;
      const score = m.performance_score ?? calculatePerformanceScore({
        hsPercentage: m.hs_percentage,
        accuracy: m.accuracy,
        sprayControl: m.spray_control,
        avgReactionMs: m.avg_reaction_ms,
        rating: m.rating,
      });
      group.scores.push(score);
      group.matches.push(m);
    }

    const result: SensGroup[] = [];
    for (const [key, { scores, matches: ms }] of map.entries()) {
      const avg = (arr: number[]) => arr.reduce((a, b) => a + b, 0) / arr.length;
      result.push({
        sensitivity: parseFloat(key),
        eDPI: parseFloat(key) * (ms[0]?.dpi ?? 800),
        matchCount: ms.length,
        avgScore: avg(scores),
        avgHs: avg(ms.map(m => m.hs_percentage)),
        avgAccuracy: avg(ms.map(m => m.accuracy)),
        avgSpray: avg(ms.map(m => m.spray_control)),
        avgReaction: avg(ms.map(m => m.avg_reaction_ms)),
        avgRating: avg(ms.map(m => m.rating)),
      });
    }

    return result.sort((a, b) => b.avgScore - a.avgScore);
  }, [matches]);

  if (groups.length < 2) {
    return (
      <div className="card-esports p-8 text-center">
        <p className="font-bold mb-1">Not enough sensitivity data</p>
        <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
          Play matches at 2+ different sensitivities to compare performance.
        </p>
      </div>
    );
  }

  const best = groups[0];

  return (
    <div className="space-y-4">
      {/* Best sensitivity highlight */}
      <div className="card-glow p-5" style={{ background: 'linear-gradient(135deg, hsl(185 100% 50% / 0.08) 0%, hsl(220 18% 9%) 60%)' }}>
        <div className="text-xs font-semibold uppercase tracking-widest mb-2" style={{ color: 'hsl(185 100% 50%)' }}>
          Best Performing Sensitivity
        </div>
        <div className="flex items-baseline gap-3">
          <span className="stat-value text-3xl font-black" style={{ color: 'hsl(185 100% 50%)' }}>{best.sensitivity.toFixed(3)}</span>
          <span className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>{best.eDPI.toFixed(0)} eDPI</span>
          <span className="text-xs font-mono px-2 py-0.5 rounded" style={{ background: 'hsl(140 80% 45% / 0.15)', color: 'hsl(140 80% 60%)' }}>
            {best.avgScore.toFixed(1)} avg score
          </span>
        </div>
        <p className="text-xs mt-1" style={{ color: 'hsl(var(--muted-foreground))' }}>
          Based on {best.matchCount} match{best.matchCount > 1 ? 'es' : ''}
        </p>
      </div>

      {/* Comparison table */}
      <div className="card-esports overflow-hidden">
        <div className="px-4 py-3 border-b" style={{ borderColor: 'hsl(var(--border))' }}>
          <h2 className="text-sm font-bold uppercase tracking-widest" style={{ color: 'hsl(var(--muted-foreground))' }}>
            Side-by-Side Comparison
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr style={{ borderBottom: '1px solid hsl(var(--border))' }}>
                {['Rank', 'Sens', 'eDPI', 'Matches', 'Avg Score', 'HS%', 'Acc%', 'Reaction', 'Rating'].map(h => (
                  <th key={h} className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-widest"
                    style={{ color: 'hsl(var(--muted-foreground))' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {groups.map((g, i) => {
                const diff = g.avgScore - best.avgScore;
                return (
                  <tr key={g.sensitivity} className="border-b transition-colors hover:bg-white/[0.02]"
                    style={{ borderColor: 'hsl(var(--border) / 0.5)', background: i === 0 ? 'hsl(185 100% 50% / 0.03)' : undefined }}>
                    <td className="px-3 py-2.5">
                      <span className="font-bold text-xs w-5 h-5 rounded-full flex items-center justify-center"
                        style={{
                          background: i === 0 ? 'hsl(185 100% 50% / 0.2)' : 'hsl(var(--muted))',
                          color: i === 0 ? 'hsl(185 100% 50%)' : 'hsl(var(--muted-foreground))',
                        }}>
                        {i + 1}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 font-mono font-semibold">{g.sensitivity.toFixed(3)}</td>
                    <td className="px-3 py-2.5 font-mono" style={{ color: 'hsl(var(--muted-foreground))' }}>{g.eDPI.toFixed(0)}</td>
                    <td className="px-3 py-2.5">{g.matchCount}</td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-bold" style={{ color: i === 0 ? 'hsl(185 100% 50%)' : 'hsl(var(--foreground))' }}>
                          {g.avgScore.toFixed(1)}
                        </span>
                        {i > 0 && (
                          <span className="text-[10px] font-mono" style={{ color: diff < -5 ? 'hsl(0 80% 65%)' : 'hsl(45 100% 55%)' }}>
                            {diff.toFixed(1)}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 font-mono">{g.avgHs.toFixed(1)}%</td>
                    <td className="px-3 py-2.5 font-mono">{g.avgAccuracy.toFixed(1)}%</td>
                    <td className="px-3 py-2.5 font-mono">{g.avgReaction.toFixed(0)}ms</td>
                    <td className="px-3 py-2.5 font-mono">{g.avgRating.toFixed(2)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Visual bar comparison */}
      <div className="card-esports p-5 space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-widest" style={{ color: 'hsl(var(--muted-foreground))' }}>
          Performance Distribution
        </h3>
        {groups.map((g, i) => (
          <div key={g.sensitivity} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-mono font-semibold">{g.sensitivity.toFixed(3)} <span style={{ color: 'hsl(var(--muted-foreground))' }}>({g.matchCount})</span></span>
              <span className="font-mono font-bold" style={{ color: i === 0 ? 'hsl(185 100% 50%)' : 'hsl(var(--foreground))' }}>{g.avgScore.toFixed(1)}</span>
            </div>
            <div className="h-2 rounded-full overflow-hidden" style={{ background: 'hsl(var(--muted))' }}>
              <div className="h-full rounded-full transition-all duration-700"
                style={{ width: `${g.avgScore}%`, background: i === 0 ? 'hsl(185 100% 50%)' : 'hsl(185 100% 50% / 0.4)' }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
