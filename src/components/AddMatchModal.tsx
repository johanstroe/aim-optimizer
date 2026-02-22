import { useState } from 'react';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { X, Plus, Loader2 } from 'lucide-react';
import { calculatePerformanceScore } from '@/lib/scoring';

interface AddMatchModalProps {
  userId: string;
  defaultDpi: number;
  defaultSens: number;
  onClose: () => void;
  onAdded: () => void;
}

const MAPS = ['Mirage', 'Inferno', 'Dust2', 'Nuke', 'Ancient', 'Anubis', 'Vertigo', 'Overpass', 'Other'];

export default function AddMatchModal({ userId, defaultDpi, defaultSens, onClose, onAdded }: AddMatchModalProps) {
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    sensitivity: String(defaultSens),
    dpi: String(defaultDpi),
    hs_percentage: '',
    accuracy: '',
    spray_control: '',
    avg_reaction_ms: '',
    rating: '',
    map: 'Mirage',
    game: 'CS2',
  });

  const set = (key: string, val: string) => setForm(prev => ({ ...prev, [key]: val }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    const stats = {
      hsPercentage: parseFloat(form.hs_percentage),
      accuracy: parseFloat(form.accuracy),
      sprayControl: parseFloat(form.spray_control),
      avgReactionMs: parseInt(form.avg_reaction_ms),
      rating: parseFloat(form.rating),
    };
    const performanceScore = calculatePerformanceScore(stats);

    try {
      await api.addMatch({
        user_id: userId,
        sensitivity: parseFloat(form.sensitivity),
        dpi: parseInt(form.dpi),
        hs_percentage: stats.hsPercentage,
        accuracy: stats.accuracy,
        spray_control: stats.sprayControl,
        avg_reaction_ms: stats.avgReactionMs,
        rating: stats.rating,
        performance_score: performanceScore,
        map: form.map,
        game: form.game,
      });
      onAdded();
      onClose();
    } catch (err: any) {
      console.error('Failed to add match:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'hsl(220 20% 5% / 0.8)', backdropFilter: 'blur(8px)' }}>
      <div className="card-esports w-full max-w-lg p-6 animate-slide-up">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-bold">Add Match</h2>
          <button onClick={onClose} className="p-1 rounded hover:bg-white/10 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Sensitivity</Label>
              <Input value={form.sensitivity} onChange={e => set('sensitivity', e.target.value)}
                type="number" step="0.001" min="0.1" max="20" required
                style={{ background: 'hsl(var(--muted))' }} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">DPI</Label>
              <Input value={form.dpi} onChange={e => set('dpi', e.target.value)}
                type="number" min="100" max="32000" required
                style={{ background: 'hsl(var(--muted))' }} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">HS% (0–100)</Label>
              <Input value={form.hs_percentage} onChange={e => set('hs_percentage', e.target.value)}
                type="number" step="0.1" min="0" max="100" required
                style={{ background: 'hsl(var(--muted))' }} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Accuracy % (0–100)</Label>
              <Input value={form.accuracy} onChange={e => set('accuracy', e.target.value)}
                type="number" step="0.1" min="0" max="100" required
                style={{ background: 'hsl(var(--muted))' }} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Spray Control % (0–100)</Label>
              <Input value={form.spray_control} onChange={e => set('spray_control', e.target.value)}
                type="number" step="0.1" min="0" max="100" required
                style={{ background: 'hsl(var(--muted))' }} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Avg Reaction (ms)</Label>
              <Input value={form.avg_reaction_ms} onChange={e => set('avg_reaction_ms', e.target.value)}
                type="number" min="50" max="800" required
                style={{ background: 'hsl(var(--muted))' }} />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Rating (0–2.5)</Label>
              <Input value={form.rating} onChange={e => set('rating', e.target.value)}
                type="number" step="0.01" min="0" max="3" required
                style={{ background: 'hsl(var(--muted))' }} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Map</Label>
              <Select value={form.map} onValueChange={val => set('map', val)}>
                <SelectTrigger style={{ background: 'hsl(var(--muted))' }}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MAPS.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Game</Label>
              <Select value={form.game} onValueChange={val => set('game', val)}>
                <SelectTrigger style={{ background: 'hsl(var(--muted))' }}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {['CS2', 'Valorant', 'Apex Legends', 'Overwatch 2'].map(g => (
                    <SelectItem key={g} value={g}>{g}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <Button type="submit" disabled={loading} className="w-full h-10 font-bold"
            style={{ background: 'hsl(185 100% 50%)', color: 'hsl(220 20% 5%)' }}>
            {loading ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Saving...</> : <><Plus className="w-4 h-4 mr-2" /> Add Match</>}
          </Button>
        </form>
      </div>
    </div>
  );
}
