// Local Express server with SQLite database
import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import Database from 'better-sqlite3';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { randomUUID } from 'crypto';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const PORT = 3001;
const JWT_SECRET = process.env.JWT_SECRET || 'your-local-secret-key-change-this';

// Initialize SQLite database
const dbPath = join(__dirname, 'aimoptimizer.db');
const db = new Database(dbPath);

// Enable CORS for local development
app.use(cors());
app.use(express.json());

// Initialize database tables
function initDatabase() {
  // Profiles table
  db.exec(`
    CREATE TABLE IF NOT EXISTS profiles (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL UNIQUE,
      username TEXT,
      dpi INTEGER NOT NULL DEFAULT 800,
      current_sensitivity REAL NOT NULL DEFAULT 0.75,
      stats_profile_url TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);

  // Matches table
  db.exec(`
    CREATE TABLE IF NOT EXISTS matches (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      sensitivity REAL NOT NULL,
      dpi INTEGER NOT NULL,
      hs_percentage REAL NOT NULL DEFAULT 0,
      accuracy REAL NOT NULL DEFAULT 0,
      spray_control REAL NOT NULL DEFAULT 0,
      avg_reaction_ms INTEGER NOT NULL DEFAULT 250,
      rating REAL NOT NULL DEFAULT 1.0,
      performance_score REAL,
      map TEXT,
      game TEXT NOT NULL DEFAULT 'CS2',
      match_date TEXT NOT NULL DEFAULT (datetime('now')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);

  // Sensitivity sessions table
  db.exec(`
    CREATE TABLE IF NOT EXISTS sensitivity_sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      optimal_sensitivity REAL,
      confidence REAL,
      data_points_used INTEGER,
      performance_trend TEXT,
      regression_a REAL,
      regression_b REAL,
      regression_c REAL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);

  // Users table (simple local auth)
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);

  console.log('Database initialized');
}

// Auth middleware
function authenticate(req, res, next) {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (!token) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.userId = decoded.userId;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid token' });
  }
}

// Auth routes
app.post('/api/auth/signup', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password required' });
  }

  try {
    const passwordHash = await bcrypt.hash(password, 10);
    const userId = randomUUID();
    
    db.prepare('INSERT INTO users (id, email, password_hash) VALUES (?, ?, ?)').run(userId, email, passwordHash);
    
    // Auto-create profile
    db.prepare('INSERT INTO profiles (id, user_id, username) VALUES (?, ?, ?)').run(randomUUID(), userId, email);
    
    const token = jwt.sign({ userId }, JWT_SECRET);
    res.json({ user: { id: userId, email }, token });
  } catch (err) {
    if (err.message.includes('UNIQUE constraint')) {
      return res.status(400).json({ error: 'Email already exists' });
    }
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password required' });
  }

  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  const token = jwt.sign({ userId: user.id }, JWT_SECRET);
  res.json({ user: { id: user.id, email: user.email }, token });
});

// Profile routes
app.get('/api/profile', authenticate, (req, res) => {
  const profile = db.prepare('SELECT * FROM profiles WHERE user_id = ?').get(req.userId);
  if (!profile) {
    return res.status(404).json({ error: 'Profile not found' });
  }
  res.json(profile);
});

app.put('/api/profile', authenticate, (req, res) => {
  const { dpi, current_sensitivity, username, stats_profile_url } = req.body;
  
  const update = db.prepare(`
    UPDATE profiles 
    SET dpi = COALESCE(?, dpi),
        current_sensitivity = COALESCE(?, current_sensitivity),
        username = COALESCE(?, username),
        stats_profile_url = COALESCE(?, stats_profile_url),
        updated_at = datetime('now')
    WHERE user_id = ?
  `).run(dpi, current_sensitivity, username, stats_profile_url, req.userId);

  if (update.changes === 0) {
    // Create profile if it doesn't exist
    db.prepare(`
      INSERT INTO profiles (id, user_id, dpi, current_sensitivity, username, stats_profile_url)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(randomUUID(), req.userId, dpi || 800, current_sensitivity || 1.0, username, stats_profile_url);
  }

  const profile = db.prepare('SELECT * FROM profiles WHERE user_id = ?').get(req.userId);
  res.json(profile);
});

// Matches routes
app.get('/api/matches', authenticate, (req, res) => {
  const matches = db.prepare('SELECT * FROM matches WHERE user_id = ? ORDER BY match_date ASC LIMIT 100').all(req.userId);
  res.json(matches);
});

app.post('/api/matches', authenticate, (req, res) => {
  const match = {
    id: randomUUID(),
    user_id: req.userId,
    ...req.body,
    created_at: new Date().toISOString(),
    match_date: req.body.match_date || new Date().toISOString(),
  };

  db.prepare(`
    INSERT INTO matches (
      id, user_id, sensitivity, dpi, hs_percentage, accuracy, spray_control,
      avg_reaction_ms, rating, performance_score, map, game, match_date, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    match.id, match.user_id, match.sensitivity, match.dpi,
    match.hs_percentage || 0, match.accuracy || 0, match.spray_control || 0,
    match.avg_reaction_ms || 250, match.rating || 1.0, match.performance_score,
    match.map, match.game || 'CS2', match.match_date, match.created_at
  );

  res.json(match);
});

app.delete('/api/matches/:id', authenticate, (req, res) => {
  const result = db.prepare('DELETE FROM matches WHERE id = ? AND user_id = ?').run(req.params.id, req.userId);
  if (result.changes === 0) {
    return res.status(404).json({ error: 'Match not found' });
  }
  res.json({ success: true });
});

app.delete('/api/matches', authenticate, (req, res) => {
  db.prepare('DELETE FROM matches WHERE user_id = ?').run(req.userId);
  res.json({ success: true });
});

// Extract 64-bit Steam ID from various input formats
function extractSteamId(input) {
  const trimmed = String(input || '').trim();
  // Already a 64-bit Steam ID (17 digits, starts with 7656)
  const steamIdMatch = trimmed.match(/7656\d{13}/);
  if (steamIdMatch) return steamIdMatch[0];
  // From profile URL: steamcommunity.com/profiles/76561198xxxxxxxxx
  const profileMatch = trimmed.match(/steamcommunity\.com\/profiles\/(\d+)/);
  if (profileMatch) return profileMatch[1];
  // From steamid.io or similar: just digits
  const digitsOnly = trimmed.replace(/\D/g, '');
  if (digitsOnly.length >= 17 && digitsOnly.startsWith('7656')) return digitsOnly;
  return null;
}

// Leetify sync endpoint
app.post('/api/leetify-sync', authenticate, async (req, res) => {
  const { steamId: rawInput } = req.body;
  if (!rawInput) {
    return res.status(400).json({ error: 'Steam ID or profile URL is required' });
  }

  const steamId = extractSteamId(rawInput);
  if (!steamId) {
    return res.status(400).json({
      error: 'Invalid Steam ID. Use your 64-bit Steam ID (e.g. 76561198123456789) or profile URL (steamcommunity.com/profiles/76561198...)',
    });
  }

  // Per https://api-public-docs.cs-prod.leetify.com: use Authorization: Bearer <key> or _leetify_key
  const LEETIFY_API_KEY = process.env.LEETIFY_API_KEY || '48445817-723d-4fb1-9a37-9066435da7a7';
  const headers = {
    'Accept': 'application/json',
    ...(LEETIFY_API_KEY && {
      'Authorization': `Bearer ${LEETIFY_API_KEY}`,
      '_leetify_key': LEETIFY_API_KEY,
    }),
  };

  const LEETIFY_API = 'https://api-public.cs-prod.leetify.com';
  // API uses query params: /v3/profile/matches?steam64_id=xxx (NOT path params)
  const matchesUrl = `${LEETIFY_API}/v3/profile/matches?steam64_id=${encodeURIComponent(steamId)}`;

  try {
    const matchesRes = await fetch(matchesUrl, { headers });
    const matchesBody = await matchesRes.text();

    if (!matchesRes.ok) {
      let errMsg = `Leetify API error: ${matchesRes.status}`;
      try {
        const json = JSON.parse(matchesBody);
        if (json.error || json.message) errMsg += ` - ${json.error || json.message}`;
      } catch {
        if (matchesBody && matchesBody.length < 300) errMsg += ` - ${matchesBody}`;
      }
      if (matchesRes.status === 404) {
        errMsg += '. Ensure your Steam profile is public and linked at leetify.com with CS2 matches.';
      }
      if (matchesRes.status === 401) {
        errMsg += '. Check your API key at leetify.com/app/developer.';
      }
      return res.status(400).json({ error: errMsg });
    }

    const matchList = JSON.parse(matchesBody);
    if (!Array.isArray(matchList) || matchList.length === 0) {
      return res.json({ synced: 0, message: 'No matches found on Leetify for this Steam ID.' });
    }

    // Get user profile
    const userProfile = db.prepare('SELECT dpi, current_sensitivity FROM profiles WHERE user_id = ?').get(req.userId);
    const userDpi = userProfile?.dpi ?? 800;
    const userSens = userProfile?.current_sensitivity ?? 1.0;

    // Leetify MatchDetailsResponse: stats[] has PlayerStats per player; find ours by steam64_id
    const recentMatches = matchList.slice(0, 50);
    const insertStmt = db.prepare(`
      INSERT INTO matches (
        id, user_id, sensitivity, dpi, hs_percentage, accuracy, spray_control,
        avg_reaction_ms, rating, performance_score, map, game, match_date, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    let synced = 0;
    for (const match of recentMatches) {
      const playerStats = (match.stats || []).find(s => String(s.steam64_id) === String(steamId));
      const stats = playerStats || match;
      // Leetify: accuracy_head (0-1), accuracy/accuracy_enemy_spotted, spray_accuracy, reaction_time (seconds)
      const hsPct = parseFloat(stats.accuracy_head ?? stats.hsPercentage ?? stats.hs_percentage ?? 0);
      const hsPercentage = hsPct <= 1 ? hsPct * 100 : hsPct;
      const accRaw = parseFloat(stats.accuracy ?? stats.accuracy_enemy_spotted ?? stats.shotAccuracy ?? 0);
      const accuracy = accRaw <= 1 ? accRaw * 100 : accRaw;
      const sprayRaw = parseFloat(stats.spray_accuracy ?? stats.sprayControl ?? stats.spray_control ?? 50);
      const sprayControl = sprayRaw <= 1 ? sprayRaw * 100 : sprayRaw;
      const reactionSec = parseFloat(stats.reaction_time ?? stats.reaction_time_ms ?? 0.3);
      const avgReactionMs = reactionSec < 1 ? reactionSec * 1000 : reactionSec;
      const rating = parseFloat(stats.leetify_rating ?? stats.rating ?? stats.hltv_rating ?? 1.0);
      const normalizedReaction = avgReactionMs < 5 ? avgReactionMs * 1000 : avgReactionMs;

      const hsScore = Math.max(0, Math.min(100, hsPercentage));
      const accScore = Math.max(0, Math.min(100, accuracy));
      const sprayScore = Math.max(0, Math.min(100, sprayControl));
      const reactionNorm = Math.max(0, Math.min(100, ((500 - Math.max(100, Math.min(500, normalizedReaction))) / 400) * 100));
      const ratingNorm = Math.max(0, Math.min(100, ((rating + 0.5) / 1.0) * 100));
      const performanceScore = Math.round(
        (hsScore * 0.35 + accScore * 0.25 + sprayScore * 0.15 + reactionNorm * 0.15 + ratingNorm * 0.10) * 100
      ) / 100;

      const mapName = match.map_name || match.mapName || match.map || null;
      const matchDate = match.finished_at || match.createdAt || match.created_at || match.date || new Date().toISOString();

      try {
        insertStmt.run(
          randomUUID(), req.userId, userSens, userDpi,
          isNaN(hsPercentage) ? 0 : hsPercentage,
          isNaN(accuracy) ? 0 : accuracy,
          isNaN(sprayControl) ? 50 : sprayControl,
          isNaN(normalizedReaction) ? 300 : Math.round(normalizedReaction),
          isNaN(rating) ? 1.0 : rating,
          performanceScore,
          mapName,
          'CS2',
          matchDate,
          new Date().toISOString()
        );
        synced++;
      } catch (err) {
        console.error('Error inserting match:', err);
      }
    }

    res.json({ synced, steamId });
  } catch (err) {
    console.error('Leetify sync error:', err);
    res.status(500).json({ error: String(err) });
  }
});

// Start server
initDatabase();
app.listen(PORT, () => {
  console.log(`Local server running on http://localhost:${PORT}`);
  console.log(`Database: ${dbPath}`);
});

