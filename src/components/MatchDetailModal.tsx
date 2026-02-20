import { X, Crosshair, Target, Zap, Timer, Star } from 'lucide-react';
import { calculatePerformanceScore, getPerformanceTier } from '@/lib/scoring';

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

interface MatchDetailModalProps {
  match: Match;
  onClose: () => void;
}

export default function MatchDetailModal({ match, onClose }: MatchDetailModalProps) {
  const score = match.performance_score ?? calculatePerformanceScore({
    hsPercentage: match.hs_percentage,
    accuracy: match.accuracy,
    sprayControl: match.spray_control,
    avgReactionMs: match.avg_reaction_ms,
    rating: match.rating,
  });
  const tier = getPerformanceTier(score);
  const eDPI = match.sensitivity * match.dpi;
  const date = new Date(match.match_date).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });

  const stats = [
    { label: 'Headshot %', value: `${match.hs_percentage.toFixed(1)}%`, icon: Crosshair, color: 'hsl(185 100% 50%)', weight: 35, raw: match.hs_percentage },
    { label: 'Accuracy', value: `${match.accuracy.toFixed(1)}%`, icon: Target, color: 'hsl(140 80% 45%)', weight: 25, raw: match.accuracy },
    { label: 'Spray Control', value: `${match.spray_control.toFixed(1)}%`, icon: Zap, color: 'hsl(45 100% 55%)', weight: 15, raw: match.spray_control },
    { label: 'Reaction Time', value: `${match.avg_reaction_ms}ms`, icon: Timer, color: 'hsl(25 100% 55%)', weight: 15, raw: Math.max(0, ((500 - match.avg_reaction_ms) / 400) * 100) },
    { label: 'Rating', value: match.rating.toFixed(2), icon: Star, color: 'hsl(280 80% 60%)', weight: 10, raw: (match.rating / 2.0) * 100 },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
      <div className="relative w-full max-w-lg card-esports p-6 space-y-5 animate-fade-in" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-black text-lg tracking-tight">Match Details</h2>
            <p className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>{date} · {match.map || 'Unknown Map'} · {match.game}</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/5 transition-colors">
            <X className="w-5 h-5" style={{ color: 'hsl(var(--muted-foreground))' }} />
          </button>
        </div>

        {/* Score hero */}
        <div className="text-center py-4" style={{ background: 'hsl(185 100% 50% / 0.05)', borderRadius: '12px', border: '1px solid hsl(185 100% 50% / 0.15)' }}>
          <div className="text-xs font-semibold uppercase tracking-widest mb-1" style={{ color: 'hsl(var(--muted-foreground))' }}>Performance Score</div>
          <div className="stat-value text-5xl font-black" style={{ color: 'hsl(185 100% 50%)' }}>{score.toFixed(1)}</div>
          <span className="inline-block mt-2 text-xs font-bold px-3 py-1 rounded-full"
            style={{ background: 'hsl(185 100% 50% / 0.1)', color: 'hsl(185 100% 50%)', border: '1px solid hsl(185 100% 50% / 0.3)' }}>
            {tier.label}
          </span>
        </div>

        {/* Sensitivity info */}
        <div className="grid grid-cols-3 gap-3 text-center">
          {[
            { label: 'Sensitivity', value: match.sensitivity.toFixed(3) },
            { label: 'DPI', value: String(match.dpi) },
            { label: 'eDPI', value: eDPI.toFixed(0) },
          ].map(s => (
            <div key={s.label} className="p-2 rounded-lg" style={{ background: 'hsl(var(--muted))' }}>
              <div className="text-[10px] uppercase tracking-widest font-semibold" style={{ color: 'hsl(var(--muted-foreground))' }}>{s.label}</div>
              <div className="font-mono font-bold text-sm mt-0.5">{s.value}</div>
            </div>
          ))}
        </div>

        {/* Stat breakdown */}
        <div className="space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-widest" style={{ color: 'hsl(var(--muted-foreground))' }}>Score Breakdown</h3>
          {stats.map(s => (
            <div key={s.label} className="space-y-1">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <s.icon className="w-3.5 h-3.5" style={{ color: s.color }} />
                  <span className="text-xs font-medium">{s.label}</span>
                  <span className="text-[10px] font-mono" style={{ color: 'hsl(var(--muted-foreground))' }}>({s.weight}%)</span>
                </div>
                <span className="text-xs font-mono font-bold" style={{ color: s.color }}>{s.value}</span>
              </div>
              <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'hsl(var(--muted))' }}>
                <div className="h-full rounded-full transition-all duration-500" style={{ width: `${Math.min(100, Math.max(0, s.raw))}%`, background: s.color, opacity: 0.8 }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
