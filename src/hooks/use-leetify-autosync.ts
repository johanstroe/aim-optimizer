import { useEffect, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export function useLeetifyAutoSync(userId: string) {
  const hasSynced = useRef(false);

  useEffect(() => {
    if (hasSynced.current) return;
    const steamId = localStorage.getItem(`leetify_steam_id_${userId}`);
    if (!steamId) return;

    // Check last sync time - only auto-sync once per hour
    const lastSync = localStorage.getItem(`leetify_last_sync_${userId}`);
    const oneHour = 60 * 60 * 1000;
    if (lastSync && Date.now() - parseInt(lastSync) < oneHour) return;

    hasSynced.current = true;

    (async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.access_token) return;

        const projectId = import.meta.env.VITE_SUPABASE_PROJECT_ID;
        const res = await fetch(
          `https://${projectId}.supabase.co/functions/v1/leetify-sync`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${session.access_token}`,
              'apikey': import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
            },
            body: JSON.stringify({ steamId }),
          }
        );
        const json = await res.json();
        if (res.ok && !json.error && json.synced > 0) {
          localStorage.setItem(`leetify_last_sync_${userId}`, String(Date.now()));
          toast.success(`Auto-synced ${json.synced} matches from Leetify`);
        }
      } catch {
        // Silent fail for auto-sync
      }
    })();
  }, [userId]);
}
