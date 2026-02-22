import { useState, useEffect, useCallback } from 'react';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Save, Loader2, RefreshCw, Trash2, AlertTriangle, Link, CheckCircle2, XCircle } from 'lucide-react';
import { calculatePerformanceScore } from '@/lib/scoring';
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
  const [steamId, setSteamId] = useState('');
  const [syncingLeetify, setSyncingLeetify] = useState(false);
  const [leetifyResult, setLeetifyResult] = useState<{ ok: boolean; message: string } | null>(null);

  const fetchProfile = useCallback(async () => {
    try {
      const profile = await api.getProfile();
      setDpi(String(profile.dpi));
      setSensitivity(String(profile.current_sensitivity));
      setUsername(profile.username || '');

      const matches = await api.getMatches();
      setMatchCount(Array.isArray(matches) ? matches.length : 0);
    } catch (err) {
      setMatchCount(0);
    }

    const savedSteamId = localStorage.getItem(`leetify_steam_id_${userId}`);
    if (savedSteamId) setSteamId(savedSteamId);
  }, [userId]);

  useEffect(() => { fetchProfile(); }, [fetchProfile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.updateProfile({
        dpi: parseInt(dpi),
        current_sensitivity: parseFloat(sensitivity),
        username: username || undefined,
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      console.error('Failed to save:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleLoadDemo = async () => {
    setLoadingDemo(true);
    try {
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
      await api.addMatches(rows);
      await fetchProfile();
    } catch (err) {
      console.error('Failed to load demo:', err);
    } finally {
      setLoadingDemo(false);
    }
  };

  const handleDeleteMatches = async () => {
    if (!confirm('Delete ALL matches? This cannot be undone.')) return;
    setDeletingMatches(true);
    try {
      await api.deleteAllMatches();
      setMatchCount(0);
    } catch (err) {
      console.error('Failed to delete:', err);
    } finally {
      setDeletingMatches(false);
    }
  };

  const handleLeetifySync = async () => {
    if (!steamId.trim()) return;
    setSyncingLeetify(true);
    setLeetifyResult(null);

    localStorage.setItem(`leetify_steam_id_${userId}`, steamId.trim());

    try {
      const result = await api.leetifySync(steamId.trim());
      setLeetifyResult({ ok: true, message: `Synced ${result.synced} matches from Leetify!` });
      await fetchProfile();
    } catch (err: any) {
      setLeetifyResult({ ok: false, message: err.message || 'Sync failed' });
    } finally {
      setSyncingLeetify(false);
    }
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

      {/* Leetify Integration */}
      <div className="card-esports p-6 space-y-4">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-bold uppercase tracking-widest" style={{ color: 'hsl(185 100% 50%)' }}>
            Leetify Integration
          </h2>
          <span className="text-xs px-2 py-0.5 rounded-full font-semibold"
            style={{ background: 'hsl(140 80% 45% / 0.15)', color: 'hsl(140 80% 55%)', border: '1px solid hsl(140 80% 45% / 0.3)' }}>
            Local
          </span>
        </div>
        <p className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
          Import CS2 matches from Leetify. Use your <strong>64-bit Steam ID</strong> (e.g. 76561198123456789).
        </p>

        <div className="space-y-2">
          <Label className="text-sm font-medium">64-bit Steam ID</Label>
          <Input
            value={steamId}
            onChange={e => setSteamId(e.target.value)}
            placeholder="76561198123456789"
            style={{ background: 'hsl(var(--muted))' }}
          />
          <p className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
            Get your ID at{' '}
            <a href="https://steamid.io" target="_blank" rel="noopener noreferrer"
              style={{ color: 'hsl(185 100% 50%)' }}>
              steamid.io
            </a>
            {' '}— paste your profile URL. Also link your Steam at{' '}
            <a href="https://leetify.com" target="_blank" rel="noopener noreferrer"
              style={{ color: 'hsl(185 100% 50%)' }}>
              leetify.com
            </a>
            {' '}and have CS2 matches.
          </p>
        </div>

        <Button
          onClick={handleLeetifySync}
          disabled={syncingLeetify || !steamId.trim()}
          className="w-full gap-2 font-semibold"
          style={{ background: 'hsl(185 100% 50%)', color: 'hsl(220 20% 5%)' }}
        >
          {syncingLeetify ? (
            <><Loader2 className="w-4 h-4 animate-spin" /> Syncing from Leetify...</>
          ) : (
            <><Link className="w-4 h-4" /> Sync Matches from Leetify</>
          )}
        </Button>

        {leetifyResult && (
          <div className="flex items-start gap-2 p-3 rounded-lg text-xs"
            style={{
              background: leetifyResult.ok ? 'hsl(140 80% 45% / 0.08)' : 'hsl(0 80% 55% / 0.08)',
              border: `1px solid ${leetifyResult.ok ? 'hsl(140 80% 45% / 0.3)' : 'hsl(0 80% 55% / 0.3)'}`,
            }}>
            {leetifyResult.ok
              ? <CheckCircle2 className="w-4 h-4 flex-shrink-0" style={{ color: 'hsl(140 80% 55%)' }} />
              : <XCircle className="w-4 h-4 flex-shrink-0" style={{ color: 'hsl(0 80% 65%)' }} />
            }
            <span style={{ color: leetifyResult.ok ? 'hsl(140 80% 55%)' : 'hsl(0 80% 65%)' }}>
              {leetifyResult.message}
            </span>
          </div>
        )}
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
