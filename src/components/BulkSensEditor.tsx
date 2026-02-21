import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Loader2, Pencil, X, CheckCheck } from 'lucide-react';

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

interface BulkSensEditorProps {
  matches: Match[];
  onUpdated: () => void;
  onClose: () => void;
}

export default function BulkSensEditor({ matches, onUpdated, onClose }: BulkSensEditorProps) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [newSens, setNewSens] = useState('');
  const [saving, setSaving] = useState(false);

  const allSelected = selected.size === matches.length && matches.length > 0;

  const toggleAll = () => {
    if (allSelected) {
      setSelected(new Set());
    } else {
      setSelected(new Set(matches.map(m => m.id)));
    }
  };

  const toggle = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  };

  const handleApply = async () => {
    const sens = parseFloat(newSens);
    if (isNaN(sens) || sens <= 0 || selected.size === 0) return;
    setSaving(true);

    const ids = Array.from(selected);
    // Supabase doesn't support .in() with update easily, so batch
    const { error } = await supabase
      .from('matches')
      .update({ sensitivity: sens })
      .in('id', ids);

    setSaving(false);
    if (!error) {
      onUpdated();
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'hsl(0 0% 0% / 0.7)' }}>
      <div className="w-full max-w-2xl max-h-[80vh] flex flex-col rounded-xl overflow-hidden"
        style={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))' }}>

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: 'hsl(var(--border))' }}>
          <div className="flex items-center gap-2">
            <Pencil className="w-4 h-4" style={{ color: 'hsl(var(--primary))' }} />
            <h2 className="font-bold text-sm uppercase tracking-widest">Bulk Edit Sensitivity</h2>
          </div>
          <button onClick={onClose} className="p-1 rounded hover:bg-muted transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* New sensitivity input */}
        <div className="px-5 py-3 flex items-end gap-3 border-b" style={{ borderColor: 'hsl(var(--border))' }}>
          <div className="flex-1 space-y-1">
            <label className="text-xs font-medium" style={{ color: 'hsl(var(--muted-foreground))' }}>
              New sensitivity for selected matches
            </label>
            <Input
              type="number"
              value={newSens}
              onChange={e => setNewSens(e.target.value)}
              step="0.001"
              min="0.1"
              max="20"
              placeholder="e.g. 0.85"
              className="font-mono"
              style={{ background: 'hsl(var(--muted))' }}
            />
          </div>
          <Button
            onClick={handleApply}
            disabled={saving || selected.size === 0 || !newSens || isNaN(parseFloat(newSens))}
            className="gap-2 font-semibold"
            style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}
          >
            {saving ? (
              <><Loader2 className="w-4 h-4 animate-spin" /> Updating...</>
            ) : (
              <><CheckCheck className="w-4 h-4" /> Update {selected.size} match{selected.size !== 1 ? 'es' : ''}</>
            )}
          </Button>
        </div>

        {/* Match list */}
        <div className="flex-1 overflow-y-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0" style={{ background: 'hsl(var(--card))' }}>
              <tr style={{ borderBottom: '1px solid hsl(var(--border))' }}>
                <th className="px-4 py-2 text-left w-10">
                  <Checkbox checked={allSelected} onCheckedChange={toggleAll} />
                </th>
                {['Date', 'Map', 'Current Sens', 'eDPI', 'Score'].map(h => (
                  <th key={h} className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-widest"
                    style={{ color: 'hsl(var(--muted-foreground))' }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...matches].reverse().map(m => {
                const isSelected = selected.has(m.id);
                return (
                  <tr
                    key={m.id}
                    className="border-b transition-colors cursor-pointer"
                    style={{
                      borderColor: 'hsl(var(--border) / 0.5)',
                      background: isSelected ? 'hsl(var(--primary) / 0.06)' : 'transparent',
                    }}
                    onClick={() => toggle(m.id)}
                  >
                    <td className="px-4 py-2.5">
                      <Checkbox checked={isSelected} onCheckedChange={() => toggle(m.id)} />
                    </td>
                    <td className="px-3 py-2.5 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
                      {new Date(m.match_date).toLocaleDateString()}
                    </td>
                    <td className="px-3 py-2.5 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
                      {m.map || '—'}
                    </td>
                    <td className="px-3 py-2.5 font-mono font-semibold">{m.sensitivity.toFixed(3)}</td>
                    <td className="px-3 py-2.5 font-mono text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
                      {(m.sensitivity * m.dpi).toFixed(0)}
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="font-mono font-bold text-xs px-2 py-0.5 rounded"
                        style={{ background: 'hsl(var(--primary) / 0.1)', color: 'hsl(var(--primary))' }}>
                        {(m.performance_score ?? 0).toFixed(1)}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t flex items-center justify-between text-xs"
          style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--muted-foreground))' }}>
          <span>{selected.size} of {matches.length} matches selected</span>
          <button onClick={onClose} className="hover:underline">Cancel</button>
        </div>
      </div>
    </div>
  );
}
