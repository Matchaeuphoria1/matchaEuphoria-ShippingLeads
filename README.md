# Matcha Euphoria - Lead Capture System

A clean, single-deployable application for tracking physician referral samples.

## Features

- **Unique Trackable Links** - Generate custom URLs for each doctor (Dr. Maugeri, Dr. Gosland, etc.)
- **Minimal Landing Page** - Clean address collection form with your branding
- **Private Dashboard** - Login-protected admin panel
- **Customizable Themes** - Upload logos, change colors, add background images
- **Export Functionality** - Download all leads as CSV

## Quick Start

```bash
# Install dependencies
npm install

# Start the server
npm start
```

Server runs at `http://localhost:3000`

## Default Login

- **URL**: http://localhost:3000/login
- **Username**: admin
- **Password**: matcha2026

⚠️ **Change the password immediately after first login!**

## How It Works

1. **Add Doctors** - Go to "Manage Doctors" and add each physician
2. **Get Links** - Each doctor gets a unique URL like `/r/dr-ron-maugeri`
3. **Share Links** - Give each doctor their personalized link
4. **Collect Leads** - Patients submit their shipping address
5. **Track & Export** - View all leads by doctor, approve, and export

## Deployment Options

### Railway (Recommended)
```bash
# Install Railway CLI
npm install -g @railway/cli

# Login and deploy
railway login
railway init
railway up
```

### Render
1. Push to GitHub
2. Connect repo to Render
3. Set build command: `npm install`
4. Set start command: `npm start`

### Heroku
```bash
heroku create matcha-leads
git push heroku main
```

### DigitalOcean App Platform
1. Push to GitHub
2. Create new App from repo
3. Auto-detects Node.js

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| PORT | 3000 | Server port |
| SESSION_SECRET | (set in code) | Session encryption key |

For production, set a strong `SESSION_SECRET`:
```bash
SESSION_SECRET=your-random-64-char-string
```

## Database

Uses SQLite (sql.js) - data stored in `matcha_leads.db`. The database file persists between restarts.

For production with high traffic, consider migrating to PostgreSQL.

## File Structure

```
matcha-leads/
├── server.js          # Main application (all-in-one)
├── package.json       # Dependencies
├── matcha_leads.db    # SQLite database (created on first run)
└── uploads/           # Uploaded logos and images
```

## Customization

All branding is customizable from the dashboard:
- Brand name
- Logo upload
- Primary, secondary, and accent colors
- Background image

## Security Notes

- Change default password immediately
- Set strong SESSION_SECRET in production
- Use HTTPS in production (most hosting platforms handle this)
- Database file contains PII - back up securely

---

Built for Matcha Euphoria 🍵
