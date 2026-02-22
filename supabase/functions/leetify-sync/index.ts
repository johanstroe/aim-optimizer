// @ts-nocheck
// NOTE: This is a Supabase Edge Function and runs on Deno (not Node).
// If your editor shows errors for `Deno.*` or `https://` imports, either install the Deno extension
// (`denoland.vscode-deno`) or keep this file excluded from Node/TS typechecking.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const LEETIFY_API = 'https://api-public.cs-prod.leetify.com';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: corsHeaders });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const token = authHeader.replace('Bearer ', '');
    const { data, error: claimsError } = await supabase.auth.getClaims(token);
    if (claimsError || !data?.claims) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: corsHeaders });
    }
    const userId = data.claims.sub;

    const { steamId } = await req.json();
    if (!steamId) {
      return new Response(JSON.stringify({ error: 'steamId is required' }), { status: 400, headers: corsHeaders });
    }

    const LEETIFY_API_KEY = Deno.env.get('LEETIFY_API_KEY');

    // Fetch profile from Leetify
    const profileRes = await fetch(`${LEETIFY_API}/v3/profile/${steamId}`, {
      headers: LEETIFY_API_KEY ? { 'X-API-Key': LEETIFY_API_KEY } : {},
    });

    if (!profileRes.ok) {
      const body = await profileRes.text();
      return new Response(JSON.stringify({ error: `Leetify API error: ${profileRes.status} - ${body}` }), {
        status: 400, headers: corsHeaders,
      });
    }

    const profile = await profileRes.json();

    // Fetch match list
    const matchesRes = await fetch(`${LEETIFY_API}/v3/profile/${steamId}/matches`, {
      headers: LEETIFY_API_KEY ? { 'X-API-Key': LEETIFY_API_KEY } : {},
    });

    if (!matchesRes.ok) {
      const body = await matchesRes.text();
      return new Response(JSON.stringify({ error: `Leetify matches API error: ${matchesRes.status} - ${body}` }), {
        status: 400, headers: corsHeaders,
      });
    }

    const matchesData = await matchesRes.json();
    const matchList: any[] = matchesData?.matches || matchesData?.data || (Array.isArray(matchesData) ? matchesData : []);

    if (matchList.length === 0) {
      return new Response(JSON.stringify({ synced: 0, message: 'No matches found on Leetify' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Get user's current DPI from profile
    const { data: userProfile } = await supabase
      .from('profiles')
      .select('dpi, current_sensitivity')
      .eq('user_id', userId)
      .single();

    const userDpi = userProfile?.dpi ?? 800;
    const userSens = userProfile?.current_sensitivity ?? 1.0;

    // Process up to 50 most recent matches
    const recentMatches = matchList.slice(0, 50);
    const rows: any[] = [];

    for (const match of recentMatches) {
      // Extract stats - Leetify v3 API structure
      const gameId = match.id || match.gameId || match.game_id;
      const mapName = match.mapName || match.map || match.map_name || null;
      const matchDate = match.createdAt || match.created_at || match.date || new Date().toISOString();
      
      // Player stats from the match listing
      const stats = match.playerStats || match.stats || match;
      
      const hsPercentage = parseFloat(stats.hsPercentage ?? stats.hs_percentage ?? stats.headshotPercentage ?? 0);
      const accuracy = parseFloat(stats.accuracy ?? stats.shotAccuracy ?? 0);
      const sprayControl = parseFloat(stats.sprayControl ?? stats.spray_control ?? stats.sprayScore ?? 50);
      const avgReactionMs = parseFloat(stats.avgReactionMs ?? stats.avg_reaction_ms ?? stats.reactionTime ?? 300);
      const rating = parseFloat(stats.rating ?? stats.hltvRating ?? stats.hltv_rating ?? 1.0);

      // Normalize reaction time field if it's in seconds rather than ms
      const normalizedReaction = avgReactionMs < 5 ? avgReactionMs * 1000 : avgReactionMs;

      // Performance score calculation inline
      const hsScore = Math.max(0, Math.min(100, hsPercentage));
      const accScore = Math.max(0, Math.min(100, accuracy * (accuracy <= 1 ? 100 : 1)));
      const sprayScore = Math.max(0, Math.min(100, sprayControl * (sprayControl <= 1 ? 100 : 1)));
      const reactionNorm = Math.max(0, Math.min(100, ((500 - Math.max(100, Math.min(500, normalizedReaction))) / 400) * 100));
      const ratingNorm = Math.max(0, Math.min(100, (Math.max(0, Math.min(2.5, rating)) / 2.0) * 100));
      const performanceScore = Math.round(
        (hsScore * 0.35 + accScore * 0.25 + sprayScore * 0.15 + reactionNorm * 0.15 + ratingNorm * 0.10) * 100
      ) / 100;

      rows.push({
        user_id: userId,
        sensitivity: userSens,
        dpi: userDpi,
        hs_percentage: isNaN(hsPercentage) ? 0 : hsPercentage,
        accuracy: isNaN(accuracy) ? 0 : (accuracy <= 1 ? accuracy * 100 : accuracy),
        spray_control: isNaN(sprayControl) ? 50 : (sprayControl <= 1 ? sprayControl * 100 : sprayControl),
        avg_reaction_ms: isNaN(normalizedReaction) ? 300 : Math.round(normalizedReaction),
        rating: isNaN(rating) ? 1.0 : rating,
        performance_score: performanceScore,
        game: 'CS2',
        map: mapName,
        match_date: matchDate,
      });
    }

    if (rows.length === 0) {
      return new Response(JSON.stringify({ synced: 0, message: 'No processable matches found' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { error: insertError } = await supabase.from('matches').insert(rows);
    if (insertError) {
      console.error('Insert error:', insertError);
      return new Response(JSON.stringify({ error: insertError.message }), { status: 500, headers: corsHeaders });
    }

    return new Response(JSON.stringify({ synced: rows.length, steamId }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (err) {
    console.error('Unexpected error:', err);
    return new Response(JSON.stringify({ error: String(err) }), { status: 500, headers: corsHeaders });
  }
});
