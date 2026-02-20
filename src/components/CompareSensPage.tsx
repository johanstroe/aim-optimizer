import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import SensitivityComparison from '@/components/SensitivityComparison';

interface CompareSensPageProps {
  userId: string;
}

export default function CompareSensPage({ userId }: CompareSensPageProps) {
  const [matches, setMatches] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchMatches = useCallback(async () => {
    const { data } = await supabase
      .from('matches')
      .select('*')
      .eq('user_id', userId)
      .order('match_date', { ascending: true })
      .limit(200);
    if (data) setMatches(data);
    setLoading(false);
  }, [userId]);

  useEffect(() => { fetchMatches(); }, [fetchMatches]);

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
        <h1 className="text-2xl font-black tracking-tight">Compare Sensitivities</h1>
        <p className="text-sm mt-0.5" style={{ color: 'hsl(var(--muted-foreground))' }}>
          Side-by-side performance analysis across different sensitivity settings
        </p>
      </div>
      <SensitivityComparison matches={matches} />
    </div>
  );
}
