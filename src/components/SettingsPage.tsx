import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Save, Loader2, RefreshCw, Trash2, AlertTriangle } from 'lucide-react';
import { calculatePerformanceScore } from '@/lib/scoring';
import { calculateOptimalSensitivity } from '@/lib/regression';
import { generateDemoMatches } from '@/lib/scoring';

interface SettingsPageProps {
  userId: string;
}

const DPI_PRESETS = [400, 800, 1000, 1200, 1600, 3200];

export default function SettingsPage({ userId }: SettingsPageProps) {
  const [dpi, setDpi] = useState('800');
  const [sensitivity, setSensitivity] = useState('1.0');
  const [username, setUsername] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingDemo, setLoadingDemo] = useState(false);
  const [deletingMatches, setDeletingMatches] = useState(false);
  const [saved, setSaved] = useState(false);
  const [matchCount, setMatchCount] = useState(0);

  const fetchProfile = useCallback(async () => {
    const { data } = await supabase
      .from('profiles')
      .select('dpi, current_sensitivity, username')
      .eq('user_id', userId)
      .single();
    if (data) {
      setDpi(String(data.dpi));
      setSensitivity(String(data.current_sensitivity));
      setUsername(data.username || '');
    }

    const { count } = await supabase
      .from('matches')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId);
    setMatchCount(count ?? 0);
  }, [userId]);

  useEffect(() => { fetchProfile(); }, [fetchProfile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    await supabase.from('profiles').upsert({
      user_id: userId,
      dpi: parseInt(dpi),
      current_sensitivity: parseFloat(sensitivity),
      username: username || null,
    }, { onConflict: 'user_id' });
    setLoading(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleLoadDemo = async () => {
    setLoadingDemo(true);
    const demos = generateDemoMatches(parseInt(dpi), parseFloat(sensitivity));
    const rows = demos.map(d => ({
      user_id: userId,
      sensitivity: d.sensitivity,
      dpi: d.dpi,
      hs_percentage: d.hsPercentage,
      accuracy: d.accuracy,
      spray_control: d.sprayControl,
      avg_reaction_ms: d.avgReactionMs,
      rating: d.rating,
      performance_score: calculatePerformanceScore({
        hsPercentage: d.hsPercentage,
        accuracy: d.accuracy,
        sprayControl: d.sprayControl,
        avgReactionMs: d.avgReactionMs,
        rating: d.rating,
      }),
      game: 'CS2',
      map: 'Demo',
    }));
    await supabase.from('matches').insert(rows);
    setLoadingDemo(false);
    await fetchProfile();
  };

  const handleDeleteMatches = async () => {
    if (!confirm('Delete ALL matches? This cannot be undone.')) return;
    setDeletingMatches(true);
    await supabase.from('matches').delete().eq('user_id', userId);
    setDeletingMatches(false);
    setMatchCount(0);
  };

  const eDPI = parseFloat(dpi) * parseFloat(sensitivity) || 0;

  return (
    <div className="p-6 space-y-6 animate-fade-in max-w-2xl">
      <div>
        <h1 className="text-2xl font-black tracking-tight">Settings</h1>
        <p className="text-sm mt-0.5" style={{ color: 'hsl(var(--muted-foreground))' }}>
          Configure your hardware and profile
        </p>
      </div>

      {/* Profile settings */}
      <div className="card-esports p-6 space-y-5">
        <h2 className="text-sm font-bold uppercase tracking-widest" style={{ color: 'hsl(185 100% 50%)' }}>
          Hardware Profile
        </h2>

        <form onSubmit={handleSave} className="space-y-5">
          <div className="space-y-2">
            <Label className="text-sm font-medium">Display Name</Label>
            <Input
              value={username}
              onChange={e => setUsername(e.target.value)}
              placeholder="e.g. Player1"
              style={{ background: 'hsl(var(--muted))' }}
            />
          </div>

          <div className="space-y-2">
            <Label className="text-sm font-medium">Mouse DPI</Label>
            <div className="grid grid-cols-2 gap-3">
              <Input
                type="number"
                value={dpi}
                onChange={e => setDpi(e.target.value)}
                min="100"
                max="32000"
                style={{ background: 'hsl(var(--muted))' }}
              />
              <div className="flex gap-1 flex-wrap">
                {DPI_PRESETS.map(p => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setDpi(String(p))}
                    className="px-2 py-1 text-xs rounded font-mono font-semibold transition-all"
                    style={{
                      background: dpi === String(p) ? 'hsl(185 100% 50% / 0.2)' : 'hsl(var(--muted))',
                      color: dpi === String(p) ? 'hsl(185 100% 50%)' : 'hsl(var(--muted-foreground))',
                      border: `1px solid ${dpi === String(p) ? 'hsl(185 100% 50% / 0.4)' : 'transparent'}`,
                    }}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label className="text-sm font-medium">Starting Sensitivity</Label>
            <Input
              type="number"
              value={sensitivity}
              onChange={e => setSensitivity(e.target.value)}
              step="0.001"
              min="0.1"
              max="20"
              style={{ background: 'hsl(var(--muted))' }}
            />
          </div>

          {/* eDPI preview */}
          <div className="p-3 rounded-lg" style={{ background: 'hsl(185 100% 50% / 0.05)', border: '1px solid hsl(185 100% 50% / 0.2)' }}>
            <div className="flex items-center justify-between">
              <span className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>Effective DPI (eDPI)</span>
              <span className="stat-value font-bold text-lg" style={{ color: 'hsl(185 100% 50%)' }}>
                {isNaN(eDPI) ? '—' : eDPI.toFixed(0)}
              </span>
            </div>
            <p className="text-xs mt-1" style={{ color: 'hsl(var(--muted-foreground))' }}>
              Pro players typically use 400–1600 eDPI
            </p>
          </div>

          <Button
            type="submit"
            disabled={loading}
            className="w-full font-semibold"
            style={{ background: saved ? 'hsl(140 80% 45%)' : 'hsl(185 100% 50%)', color: 'hsl(220 20% 5%)' }}
          >
            {loading ? (
              <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Saving...</>
            ) : saved ? (
              '✓ Saved!'
            ) : (
              <><Save className="w-4 h-4 mr-2" /> Save Settings</>
            )}
          </Button>
        </form>
      </div>

      {/* Data management */}
      <div className="card-esports p-6 space-y-4">
        <h2 className="text-sm font-bold uppercase tracking-widest" style={{ color: 'hsl(185 100% 50%)' }}>
          Data Management
        </h2>

        <div className="flex items-center justify-between p-3 rounded-lg" style={{ background: 'hsl(var(--muted))' }}>
          <div>
            <div className="text-sm font-semibold">Match history</div>
            <div className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
              {matchCount} matches stored
            </div>
          </div>
          <span className="stat-value font-bold text-xl" style={{ color: 'hsl(185 100% 50%)' }}>{matchCount}</span>
        </div>

        <div className="space-y-3">
          <Button
            onClick={handleLoadDemo}
            disabled={loadingDemo}
            variant="outline"
            className="w-full gap-2 font-semibold"
          >
            {loadingDemo ? (
              <><Loader2 className="w-4 h-4 animate-spin" /> Loading demo data...</>
            ) : (
              <><RefreshCw className="w-4 h-4" /> Load Demo Match Data</>
            )}
          </Button>
          <p className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
            Generates 9 simulated matches around your current sensitivity to demonstrate the analysis.
          </p>
        </div>

        {matchCount > 0 && (
          <div className="space-y-3 pt-2 border-t" style={{ borderColor: 'hsl(var(--border))' }}>
            <Button
              onClick={handleDeleteMatches}
              disabled={deletingMatches}
              variant="outline"
              className="w-full gap-2 font-semibold border-destructive/40 text-destructive hover:bg-destructive/10"
            >
              {deletingMatches ? (
                <><Loader2 className="w-4 h-4 animate-spin" /> Deleting...</>
              ) : (
                <><Trash2 className="w-4 h-4" /> Delete All Matches</>
              )}
            </Button>
            <div className="flex gap-2 p-2 rounded text-xs" style={{ background: 'hsl(0 80% 55% / 0.08)', color: 'hsl(var(--muted-foreground))' }}>
              <AlertTriangle className="w-3 h-3 flex-shrink-0 mt-0.5" style={{ color: 'hsl(25 100% 55%)' }} />
              This will permanently delete your match history and reset your analysis.
            </div>
          </div>
        )}
      </div>

      {/* Score formula reference */}
      <div className="card-esports p-6 space-y-4">
        <h2 className="text-sm font-bold uppercase tracking-widest" style={{ color: 'hsl(185 100% 50%)' }}>
          Score Formula Reference
        </h2>
        <div className="space-y-2">
          {[
            { label: 'Headshot %', weight: '35%', color: 'hsl(185 100% 50%)' },
            { label: 'Accuracy', weight: '25%', color: 'hsl(140 80% 45%)' },
            { label: 'Spray Control', weight: '15%', color: 'hsl(45 100% 55%)' },
            { label: 'Reaction Time', weight: '15%', color: 'hsl(25 100% 55%)' },
            { label: 'Rating', weight: '10%', color: 'hsl(280 80% 60%)' },
          ].map(({ label, weight, color }) => (
            <div key={label} className="flex items-center gap-3">
              <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: color }} />
              <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: 'hsl(var(--muted))' }}>
                <div className="h-full rounded-full" style={{ width: weight, background: color, opacity: 0.7 }} />
              </div>
              <span className="text-xs w-24 text-right" style={{ color: 'hsl(var(--muted-foreground))' }}>{label}</span>
              <span className="text-xs font-mono font-bold w-8 text-right" style={{ color }}>{weight}</span>
            </div>
          ))}
        </div>
        <p className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
          Reaction time is normalized: 100ms → 100 pts, 500ms → 0 pts. Rating normalized on 0–2.0 scale.
        </p>
      </div>
    </div>
  );
}
