# Aim Optimizer - Local Setup Guide

This is a **local-only** application. Everything runs on your computer - no cloud services needed!

## Prerequisites to Install

### 1. Node.js (required)
- **Version**: 18.x or 20.x recommended
- **Install**: Download from [nodejs.org](https://nodejs.org/) or use [nvm](https://github.com/nvm-sh/nvm#installing-and-updating)
- Used for: Running the frontend app, local server, and database

---

## Quick Start

```bash
# 1. Navigate to the project
cd aim-optimizer

# 2. Install dependencies
npm install

# 3. Start the local server (in one terminal)
npm run server

# 4. Start the frontend (in another terminal)
npm run dev

# OR run both at once:
npm run dev:all
```

The app will be available at `http://localhost:5173` (or the port Vite shows).

---

## How It Works

### Local Database
- **SQLite database** stored in `server/aimoptimizer.db`
- All your data is stored locally on your computer
- No internet connection needed (except for Leetify API sync)

### Local Server
- Runs on `http://localhost:3001`
- Handles authentication, database operations, and Leetify sync
- Automatically creates the database file on first run

### Authentication
- Simple email/password authentication
- User data stored in local SQLite database
- No external auth services needed

---

## Environment Variables (Optional)

Create a `.env` file in the `aim-optimizer` folder if you want to customize:

```env
# Local API URL (default: http://localhost:3001/api)
VITE_API_URL=http://localhost:3001/api

# JWT secret for auth tokens (change this!)
JWT_SECRET=your-secret-key-here

# Leetify API key (already configured, but you can override here)
LEETIFY_API_KEY=48445817-723d-4fb1-9a37-9066435da7a7
```

**Note:** The Leetify API key is already set in the server code. You can override it with a `.env` file if needed.

---

## Database Location

Your SQLite database is stored at:
```
server/aimoptimizer.db
```

**Backup tip**: Copy this file to back up all your data!

---

## Leetify Sync

The Leetify sync feature calls the Leetify API to import your match data. This requires:
- An internet connection
- Your Steam ID
- (Optional) A Leetify API key for higher rate limits

To sync matches, use the sync feature in the app. The server will handle the API calls.

---

## Troubleshooting

### Port already in use
If port 3001 is taken, change it in `server/index.js`:
```js
const PORT = 3002; // or any other port
```

### Database errors
If you see database errors, delete `server/aimoptimizer.db` and restart the server (it will recreate the database).

### CORS errors
Make sure the server is running before starting the frontend. The server needs to be on `http://localhost:3001`.

---

## Summary

| Component | Technology | Location |
|-----------|-----------|----------|
| **Frontend** | React + Vite | `http://localhost:5173` |
| **Backend** | Express + SQLite | `http://localhost:3001` |
| **Database** | SQLite | `server/aimoptimizer.db` |
| **Auth** | JWT (local) | Stored in database |

Everything runs locally - no cloud, no external services, just your computer! 🎯
