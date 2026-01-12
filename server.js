const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const { v4: uuidv4 } = require('uuid');
const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Session configuration
app.use(session({
  secret: process.env.SESSION_SECRET || 'matcha-euphoria-secret-key-change-in-production',
  resave: false,
  saveUninitialized: false,
  cookie: { secure: false, maxAge: 24 * 60 * 60 * 1000 }
}));

// Ensure uploads directory exists
if (!fs.existsSync('./uploads')) fs.mkdirSync('./uploads');

// Multer for file uploads
const storage = multer.diskStorage({
  destination: './uploads/',
  filename: (req, file, cb) => cb(null, `${Date.now()}-${file.originalname}`)
});
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } });

// Database setup
let db;
const DB_PATH = './matcha_leads.db';

async function initDB() {
  const SQL = await initSqlJs();
  
  if (fs.existsSync(DB_PATH)) {
    const buffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(buffer);
  } else {
    db = new SQL.Database();
  }
  
  // Create tables
  db.run(`
    CREATE TABLE IF NOT EXISTS doctors (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      slug TEXT UNIQUE NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);
  
  db.run(`
    CREATE TABLE IF NOT EXISTS leads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      doctor_id TEXT NOT NULL,
      address TEXT NOT NULL,
      timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
      status TEXT DEFAULT 'pending',
      FOREIGN KEY (doctor_id) REFERENCES doctors(id)
    )
  `);
  
  db.run(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT
    )
  `);
  
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL
    )
  `);
  
  // Create default admin if not exists
  const adminExists = db.exec("SELECT * FROM users WHERE username = 'admin'");
  if (adminExists.length === 0) {
    const hash = bcrypt.hashSync('matcha2026', 10);
    db.run("INSERT INTO users (username, password) VALUES ('admin', ?)", [hash]);
  }
  
  // Initialize default settings
  const settings = [
    ['primary_color', '#2D5016'],
    ['secondary_color', '#8B9A46'],
    ['accent_color', '#F5F5DC'],
    ['brand_name', 'Matcha Euphoria'],
    ['logo_url', ''],
    ['background_image', '']
  ];
  
  settings.forEach(([key, value]) => {
    const exists = db.exec(`SELECT * FROM settings WHERE key = '${key}'`);
    if (exists.length === 0) {
      db.run("INSERT INTO settings (key, value) VALUES (?, ?)", [key, value]);
    }
  });
  
  saveDB();
  console.log('Database initialized');
}

function saveDB() {
  const data = db.export();
  const buffer = Buffer.from(data);
  fs.writeFileSync(DB_PATH, buffer);
}

function getSettings() {
  const result = db.exec("SELECT key, value FROM settings");
  const settings = {};
  if (result.length > 0) {
    result[0].values.forEach(([key, value]) => {
      settings[key] = value;
    });
  }
  return settings;
}

// Auth middleware
function requireAuth(req, res, next) {
  if (req.session && req.session.authenticated) {
    return next();
  }
  res.redirect('/login');
}

// ============== STYLES ==============
const getStyles = (settings) => `
  @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@300;400;500;600&family=Hanken+Grotesk:wght@300;400;500&display=swap');
  
  :root {
    --primary: ${settings.primary_color || '#2D5016'};
    --secondary: ${settings.secondary_color || '#8B9A46'};
    --accent: ${settings.accent_color || '#F5F5DC'};
    --white: #FAFAFA;
    --black: #1A1A1A;
    --gray: #888;
  }
  
  * {
    margin: 0;
    padding: 0;
    box-sizing: border-box;
  }
  
  body {
    font-family: 'Hanken Grotesk', sans-serif;
    font-weight: 300;
    background: var(--white);
    color: var(--black);
    min-height: 100vh;
    line-height: 1.6;
  }
  
  .serif {
    font-family: 'Cormorant Garamond', serif;
  }
  
  /* Landing Page */
  .landing {
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    padding: 2rem;
    background: linear-gradient(180deg, var(--white) 0%, var(--accent) 100%);
    position: relative;
    overflow: hidden;
  }
  
  .landing::before {
    content: '';
    position: absolute;
    top: -50%;
    left: -50%;
    width: 200%;
    height: 200%;
    background: radial-gradient(circle at 30% 70%, rgba(45, 80, 22, 0.03) 0%, transparent 50%);
    pointer-events: none;
  }
  
  .brand {
    text-align: center;
    margin-bottom: 3rem;
  }
  
  .brand-logo {
    max-width: 180px;
    margin-bottom: 1.5rem;
  }
  
  .brand h1 {
    font-family: 'Cormorant Garamond', serif;
    font-size: 2.5rem;
    font-weight: 300;
    letter-spacing: 0.3em;
    text-transform: uppercase;
    color: var(--primary);
    margin-bottom: 0.5rem;
  }
  
  .brand p {
    font-size: 0.85rem;
    letter-spacing: 0.15em;
    text-transform: uppercase;
    color: var(--gray);
  }
  
  .form-card {
    background: var(--white);
    padding: 3rem;
    width: 100%;
    max-width: 420px;
    border: 1px solid rgba(45, 80, 22, 0.1);
    position: relative;
  }
  
  .form-card h2 {
    font-family: 'Cormorant Garamond', serif;
    font-size: 1.5rem;
    font-weight: 400;
    margin-bottom: 0.5rem;
    color: var(--primary);
  }
  
  .form-card .subtitle {
    font-size: 0.8rem;
    color: var(--gray);
    margin-bottom: 2rem;
    letter-spacing: 0.05em;
  }
  
  .form-group {
    margin-bottom: 1.5rem;
  }
  
  .form-group label {
    display: block;
    font-size: 0.75rem;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--gray);
    margin-bottom: 0.5rem;
  }
  
  .form-group input,
  .form-group textarea,
  .form-group select {
    width: 100%;
    padding: 1rem;
    border: 1px solid rgba(45, 80, 22, 0.2);
    background: var(--white);
    font-family: inherit;
    font-size: 1rem;
    font-weight: 300;
    transition: border-color 0.3s ease;
  }
  
  .form-group input:focus,
  .form-group textarea:focus,
  .form-group select:focus {
    outline: none;
    border-color: var(--primary);
  }
  
  .form-group textarea {
    resize: vertical;
    min-height: 100px;
  }
  
  .btn {
    display: inline-block;
    padding: 1rem 2rem;
    background: var(--primary);
    color: var(--white);
    border: none;
    font-family: inherit;
    font-size: 0.8rem;
    font-weight: 400;
    letter-spacing: 0.15em;
    text-transform: uppercase;
    cursor: pointer;
    transition: all 0.3s ease;
    text-decoration: none;
  }
  
  .btn:hover {
    background: var(--black);
  }
  
  .btn-full {
    width: 100%;
  }
  
  .btn-outline {
    background: transparent;
    border: 1px solid var(--primary);
    color: var(--primary);
  }
  
  .btn-outline:hover {
    background: var(--primary);
    color: var(--white);
  }
  
  .btn-small {
    padding: 0.5rem 1rem;
    font-size: 0.7rem;
  }
  
  .btn-danger {
    background: #8B0000;
  }
  
  .btn-danger:hover {
    background: #5C0000;
  }
  
  /* Success Page */
  .success-icon {
    width: 80px;
    height: 80px;
    border: 2px solid var(--primary);
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    margin: 0 auto 2rem;
  }
  
  .success-icon svg {
    width: 40px;
    height: 40px;
    stroke: var(--primary);
  }
  
  /* Dashboard */
  .dashboard {
    display: flex;
    min-height: 100vh;
  }
  
  .sidebar {
    width: 280px;
    background: var(--black);
    color: var(--white);
    padding: 2rem;
    position: fixed;
    height: 100vh;
    overflow-y: auto;
  }
  
  .sidebar-brand {
    font-family: 'Cormorant Garamond', serif;
    font-size: 1.2rem;
    font-weight: 400;
    letter-spacing: 0.2em;
    text-transform: uppercase;
    margin-bottom: 3rem;
    color: var(--secondary);
  }
  
  .sidebar-nav a {
    display: block;
    padding: 0.75rem 0;
    color: var(--gray);
    text-decoration: none;
    font-size: 0.85rem;
    letter-spacing: 0.05em;
    transition: color 0.3s ease;
    border-bottom: 1px solid rgba(255,255,255,0.05);
  }
  
  .sidebar-nav a:hover,
  .sidebar-nav a.active {
    color: var(--white);
  }
  
  .sidebar-footer {
    position: absolute;
    bottom: 2rem;
    left: 2rem;
    right: 2rem;
  }
  
  .main-content {
    flex: 1;
    margin-left: 280px;
    padding: 3rem;
    background: #F8F8F8;
  }
  
  .page-header {
    margin-bottom: 2rem;
  }
  
  .page-header h1 {
    font-family: 'Cormorant Garamond', serif;
    font-size: 2rem;
    font-weight: 400;
    color: var(--primary);
    margin-bottom: 0.5rem;
  }
  
  .page-header p {
    color: var(--gray);
    font-size: 0.9rem;
  }
  
  .stats-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    gap: 1.5rem;
    margin-bottom: 2rem;
  }
  
  .stat-card {
    background: var(--white);
    padding: 1.5rem;
    border: 1px solid rgba(0,0,0,0.05);
  }
  
  .stat-card .number {
    font-family: 'Cormorant Garamond', serif;
    font-size: 2.5rem;
    font-weight: 300;
    color: var(--primary);
    line-height: 1;
    margin-bottom: 0.5rem;
  }
  
  .stat-card .label {
    font-size: 0.75rem;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--gray);
  }
  
  .card {
    background: var(--white);
    border: 1px solid rgba(0,0,0,0.05);
    margin-bottom: 1.5rem;
  }
  
  .card-header {
    padding: 1.5rem;
    border-bottom: 1px solid rgba(0,0,0,0.05);
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  
  .card-header h3 {
    font-family: 'Cormorant Garamond', serif;
    font-size: 1.2rem;
    font-weight: 400;
    color: var(--primary);
  }
  
  .card-body {
    padding: 1.5rem;
  }
  
  table {
    width: 100%;
    border-collapse: collapse;
  }
  
  th, td {
    text-align: left;
    padding: 1rem;
    border-bottom: 1px solid rgba(0,0,0,0.05);
  }
  
  th {
    font-size: 0.7rem;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--gray);
    font-weight: 400;
  }
  
  td {
    font-size: 0.9rem;
  }
  
  .badge {
    display: inline-block;
    padding: 0.25rem 0.75rem;
    font-size: 0.7rem;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    border-radius: 2px;
  }
  
  .badge-pending {
    background: #FFF3CD;
    color: #856404;
  }
  
  .badge-approved {
    background: #D4EDDA;
    color: #155724;
  }
  
  .link-box {
    background: #F0F0F0;
    padding: 0.75rem 1rem;
    font-family: monospace;
    font-size: 0.85rem;
    word-break: break-all;
    margin-bottom: 1rem;
    border-left: 3px solid var(--primary);
  }
  
  .copy-btn {
    background: none;
    border: none;
    color: var(--primary);
    cursor: pointer;
    font-size: 0.75rem;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    margin-left: 1rem;
  }
  
  .copy-btn:hover {
    text-decoration: underline;
  }
  
  .doctor-section {
    margin-bottom: 2rem;
  }
  
  .color-preview {
    width: 40px;
    height: 40px;
    border: 1px solid rgba(0,0,0,0.1);
    display: inline-block;
    vertical-align: middle;
    margin-right: 1rem;
  }
  
  .alert {
    padding: 1rem 1.5rem;
    margin-bottom: 1.5rem;
    font-size: 0.9rem;
  }
  
  .alert-success {
    background: #D4EDDA;
    color: #155724;
    border-left: 3px solid #155724;
  }
  
  .alert-error {
    background: #F8D7DA;
    color: #721C24;
    border-left: 3px solid #721C24;
  }
  
  .inline-form {
    display: flex;
    gap: 1rem;
  }
  
  .inline-form input {
    flex: 1;
  }
  
  .actions {
    display: flex;
    gap: 0.5rem;
  }
  
  /* Login Page */
  .login-page {
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--black);
  }
  
  .login-card {
    background: var(--white);
    padding: 3rem;
    width: 100%;
    max-width: 400px;
  }
  
  .login-card h1 {
    font-family: 'Cormorant Garamond', serif;
    font-size: 1.5rem;
    font-weight: 400;
    margin-bottom: 2rem;
    color: var(--primary);
  }
  
  /* Responsive */
  @media (max-width: 768px) {
    .sidebar {
      width: 100%;
      height: auto;
      position: relative;
    }
    
    .main-content {
      margin-left: 0;
    }
    
    .dashboard {
      flex-direction: column;
    }
    
    .sidebar-footer {
      position: relative;
      bottom: auto;
      left: auto;
      right: auto;
      margin-top: 2rem;
    }
  }
`;

// ============== TEMPLATES ==============

const landingPage = (doctor, settings, message = null, isSuccess = false) => `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${settings.brand_name || 'Matcha Euphoria'} - Sample Request</title>
  <style>${getStyles(settings)}</style>
</head>
<body>
  <div class="landing" ${settings.background_image ? `style="background-image: url('${settings.background_image}'); background-size: cover; background-position: center;"` : ''}>
    <div class="brand">
      ${settings.logo_url ? `<img src="${settings.logo_url}" alt="${settings.brand_name}" class="brand-logo">` : ''}
      <h1>${settings.brand_name || 'Matcha Euphoria'}</h1>
      <p>Premium Wellness</p>
    </div>
    
    ${isSuccess ? `
    <div class="form-card" style="text-align: center;">
      <div class="success-icon">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="20 6 9 17 4 12"></polyline>
        </svg>
      </div>
      <h2>Request Received</h2>
      <p style="color: var(--gray); margin-top: 1rem;">Thank you. Your complimentary sample will arrive shortly.</p>
    </div>
    ` : `
    <div class="form-card">
      <h2>Request Your Sample</h2>
      <p class="subtitle">Referred by ${doctor.name}</p>
      
      ${message ? `<div class="alert alert-error">${message}</div>` : ''}
      
      <form method="POST" action="/submit/${doctor.slug}">
        <div class="form-group">
          <label for="address">Preferred Shipping Address</label>
          <textarea id="address" name="address" placeholder="Enter your complete shipping address" required></textarea>
        </div>
        <button type="submit" class="btn btn-full">Submit Request</button>
      </form>
    </div>
    `}
  </div>
</body>
</html>
`;

const loginPage = (settings, error = null) => `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Dashboard Login</title>
  <style>${getStyles(settings)}</style>
</head>
<body>
  <div class="login-page">
    <div class="login-card">
      <h1>Dashboard Access</h1>
      ${error ? `<div class="alert alert-error">${error}</div>` : ''}
      <form method="POST" action="/login">
        <div class="form-group">
          <label for="username">Username</label>
          <input type="text" id="username" name="username" required>
        </div>
        <div class="form-group">
          <label for="password">Password</label>
          <input type="password" id="password" name="password" required>
        </div>
        <button type="submit" class="btn btn-full">Sign In</button>
      </form>
    </div>
  </div>
</body>
</html>
`;

const dashboardLayout = (content, settings, activePage = 'leads') => `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Dashboard - ${settings.brand_name || 'Matcha Euphoria'}</title>
  <style>${getStyles(settings)}</style>
</head>
<body>
  <div class="dashboard">
    <aside class="sidebar">
      <div class="sidebar-brand">${settings.brand_name || 'Matcha Euphoria'}</div>
      <nav class="sidebar-nav">
        <a href="/dashboard" class="${activePage === 'leads' ? 'active' : ''}">All Leads</a>
        <a href="/dashboard/doctors" class="${activePage === 'doctors' ? 'active' : ''}">Manage Doctors</a>
        <a href="/dashboard/settings" class="${activePage === 'settings' ? 'active' : ''}">Branding & Theme</a>
        <a href="/dashboard/export" class="${activePage === 'export' ? 'active' : ''}">Export Data</a>
      </nav>
      <div class="sidebar-footer">
        <a href="/logout" class="btn btn-outline btn-small" style="width: 100%; text-align: center;">Sign Out</a>
      </div>
    </aside>
    <main class="main-content">
      ${content}
    </main>
  </div>
  <script>
    function copyLink(text) {
      navigator.clipboard.writeText(text).then(() => {
        alert('Link copied to clipboard!');
      });
    }
    
    function copyHTML(id) {
      const linkText = document.getElementById('linktext-' + id).value;
      const url = document.getElementById('url-' + id).value;
      const html = '<a href="' + url + '" style="color: #8B7355; font-weight: bold;">' + linkText + '</a>';
      navigator.clipboard.writeText(html).then(() => {
        alert('HTML copied to clipboard!');
      });
    }
    
    function copyRichText(id) {
      const linkText = document.getElementById('linktext-' + id).value;
      const url = document.getElementById('url-' + id).value;
      const html = '<a href="' + url + '" style="color: #8B7355; font-weight: bold;">' + linkText + '</a>';
      
      const blob = new Blob([html], { type: 'text/html' });
      const richTextBlob = new Blob([linkText], { type: 'text/plain' });
      
      const clipboardItem = new ClipboardItem({
        'text/html': blob,
        'text/plain': richTextBlob
      });
      
      navigator.clipboard.write([clipboardItem]).then(() => {
        alert('Rich text link copied! Paste directly into your email.');
      }).catch(() => {
        // Fallback for browsers that don't support ClipboardItem
        copyHTML(id);
      });
    }
    
    function updatePreview(id) {
      const linkText = document.getElementById('linktext-' + id).value;
      const url = document.getElementById('url-' + id).value;
      const preview = document.getElementById('preview-' + id);
      preview.innerHTML = '<a href="' + url + '" style="color: #8B7355; font-weight: bold;" target="_blank">' + linkText + '</a>';
    }
  </script>
</body>
</html>
`;

// ============== ROUTES ==============

// Landing page for doctor link
app.get('/r/:slug', (req, res) => {
  const { slug } = req.params;
  const settings = getSettings();
  
  const result = db.exec(`SELECT * FROM doctors WHERE slug = '${slug}'`);
  if (result.length === 0 || result[0].values.length === 0) {
    return res.status(404).send('Invalid link');
  }
  
  const doctor = {
    id: result[0].values[0][0],
    name: result[0].values[0][1],
    slug: result[0].values[0][2]
  };
  
  res.send(landingPage(doctor, settings));
});

// Submit lead
app.post('/submit/:slug', (req, res) => {
  const { slug } = req.params;
  const { address } = req.body;
  const settings = getSettings();
  
  const result = db.exec(`SELECT * FROM doctors WHERE slug = '${slug}'`);
  if (result.length === 0 || result[0].values.length === 0) {
    return res.status(404).send('Invalid link');
  }
  
  const doctor = {
    id: result[0].values[0][0],
    name: result[0].values[0][1],
    slug: result[0].values[0][2]
  };
  
  if (!address || address.trim().length < 10) {
    return res.send(landingPage(doctor, settings, 'Please enter a complete shipping address.'));
  }
  
  db.run("INSERT INTO leads (doctor_id, address) VALUES (?, ?)", [doctor.id, address.trim()]);
  saveDB();
  
  res.send(landingPage(doctor, settings, null, true));
});

// Login page
app.get('/login', (req, res) => {
  const settings = getSettings();
  res.send(loginPage(settings));
});

// Login POST
app.post('/login', (req, res) => {
  const { username, password } = req.body;
  const settings = getSettings();
  
  const result = db.exec(`SELECT * FROM users WHERE username = '${username}'`);
  if (result.length === 0 || result[0].values.length === 0) {
    return res.send(loginPage(settings, 'Invalid credentials'));
  }
  
  const user = result[0].values[0];
  const hash = user[2];
  
  if (bcrypt.compareSync(password, hash)) {
    req.session.authenticated = true;
    req.session.username = username;
    res.redirect('/dashboard');
  } else {
    res.send(loginPage(settings, 'Invalid credentials'));
  }
});

// Logout
app.get('/logout', (req, res) => {
  req.session.destroy();
  res.redirect('/login');
});

// Dashboard - All leads
app.get('/dashboard', requireAuth, (req, res) => {
  const settings = getSettings();
  
  // Get stats
  const totalLeads = db.exec("SELECT COUNT(*) FROM leads")[0]?.values[0][0] || 0;
  const totalDoctors = db.exec("SELECT COUNT(*) FROM doctors")[0]?.values[0][0] || 0;
  const pendingLeads = db.exec("SELECT COUNT(*) FROM leads WHERE status = 'pending'")[0]?.values[0][0] || 0;
  const todayLeads = db.exec("SELECT COUNT(*) FROM leads WHERE DATE(timestamp) = DATE('now')")[0]?.values[0][0] || 0;
  
  // Get doctors with leads
  const doctors = db.exec("SELECT * FROM doctors ORDER BY name");
  
  let doctorSections = '';
  
  if (doctors.length > 0 && doctors[0].values.length > 0) {
    doctors[0].values.forEach(doc => {
      const [id, name, slug] = doc;
      const leads = db.exec(`SELECT * FROM leads WHERE doctor_id = '${id}' ORDER BY timestamp DESC`);
      
      let leadsTable = '<p style="color: var(--gray); font-size: 0.9rem;">No leads yet</p>';
      
      if (leads.length > 0 && leads[0].values.length > 0) {
        leadsTable = `
          <table>
            <thead>
              <tr>
                <th>Address</th>
                <th>Submitted</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${leads[0].values.map(lead => `
                <tr>
                  <td>${lead[2]}</td>
                  <td>${new Date(lead[3]).toLocaleDateString()}</td>
                  <td><span class="badge badge-${lead[4]}">${lead[4]}</span></td>
                  <td class="actions">
                    ${lead[4] === 'pending' ? `
                      <a href="/dashboard/approve/${lead[0]}" class="btn btn-small">Approve</a>
                    ` : ''}
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        `;
      }
      
      doctorSections += `
        <div class="card doctor-section">
          <div class="card-header">
            <h3>${name}</h3>
            <span style="color: var(--gray); font-size: 0.8rem;">${leads[0]?.values.length || 0} leads</span>
          </div>
          <div class="card-body">
            ${leadsTable}
          </div>
        </div>
      `;
    });
  } else {
    doctorSections = `
      <div class="card">
        <div class="card-body" style="text-align: center; padding: 3rem;">
          <p style="color: var(--gray);">No doctors added yet. <a href="/dashboard/doctors">Add your first doctor</a> to generate trackable links.</p>
        </div>
      </div>
    `;
  }
  
  const content = `
    <div class="page-header">
      <h1>Lead Dashboard</h1>
      <p>Sample requests organized by referral source</p>
    </div>
    
    <div class="stats-grid">
      <div class="stat-card">
        <div class="number">${totalLeads}</div>
        <div class="label">Total Leads</div>
      </div>
      <div class="stat-card">
        <div class="number">${pendingLeads}</div>
        <div class="label">Pending</div>
      </div>
      <div class="stat-card">
        <div class="number">${todayLeads}</div>
        <div class="label">Today</div>
      </div>
      <div class="stat-card">
        <div class="number">${totalDoctors}</div>
        <div class="label">Doctors</div>
      </div>
    </div>
    
    ${doctorSections}
  `;
  
  res.send(dashboardLayout(content, settings, 'leads'));
});

// Approve lead
app.get('/dashboard/approve/:id', requireAuth, (req, res) => {
  db.run("UPDATE leads SET status = 'approved' WHERE id = ?", [req.params.id]);
  saveDB();
  res.redirect('/dashboard');
});

// Manage Doctors
app.get('/dashboard/doctors', requireAuth, (req, res) => {
  const settings = getSettings();
  const message = req.query.msg;
  const baseUrl = req.protocol + '://' + req.get('host');
  
  const doctors = db.exec("SELECT * FROM doctors ORDER BY created_at DESC");
  
  let doctorsList = '<p style="color: var(--gray);">No doctors added yet.</p>';
  
  if (doctors.length > 0 && doctors[0].values.length > 0) {
    doctorsList = doctors[0].values.map(doc => {
      const [id, name, slug] = doc;
      const link = `${baseUrl}/r/${slug}`;
      const safeId = id.replace(/-/g, '');
      return `
        <div class="card" style="margin-bottom: 1.5rem;">
          <div class="card-body">
            <h4 style="margin-bottom: 1rem; font-family: 'Cormorant Garamond', serif; font-size: 1.2rem;">${name}</h4>
            
            <input type="hidden" id="url-${safeId}" value="${link}">
            
            <div style="margin-bottom: 1rem;">
              <label style="display: block; font-size: 0.7rem; letter-spacing: 0.1em; text-transform: uppercase; color: #888; margin-bottom: 0.5rem;">Direct Link</label>
              <div class="link-box" style="margin-bottom: 0;">
                ${link}
                <button class="copy-btn" onclick="copyLink('${link}')">Copy URL</button>
              </div>
            </div>
            
            <div style="margin-bottom: 1rem;">
              <label style="display: block; font-size: 0.7rem; letter-spacing: 0.1em; text-transform: uppercase; color: #888; margin-bottom: 0.5rem;">Link Text for Emails</label>
              <input type="text" id="linktext-${safeId}" value="Yes, please send me my sample" onkeyup="updatePreview('${safeId}')" style="width: 100%; padding: 0.75rem; border: 1px solid rgba(45, 80, 22, 0.2); font-family: inherit; font-size: 0.9rem; margin-bottom: 0.75rem;">
              
              <div style="display: flex; gap: 0.75rem; flex-wrap: wrap;">
                <button class="btn btn-small btn-outline" onclick="copyHTML('${safeId}')">Copy HTML</button>
                <button class="btn btn-small" onclick="copyRichText('${safeId}')">Copy Rich Text</button>
              </div>
            </div>
            
            <div style="margin-bottom: 1rem; padding: 1rem; background: #F8F8F8; border-left: 3px solid #8B7355;">
              <label style="display: block; font-size: 0.7rem; letter-spacing: 0.1em; text-transform: uppercase; color: #888; margin-bottom: 0.5rem;">Preview</label>
              <div id="preview-${safeId}">
                <a href="${link}" style="color: #8B7355; font-weight: bold;" target="_blank">Yes, please send me my sample</a>
              </div>
            </div>
            
            <div class="actions">
              <a href="/dashboard/doctors/delete/${id}" class="btn btn-small btn-danger" onclick="return confirm('Delete this doctor and all associated leads?')">Delete</a>
            </div>
          </div>
        </div>
      `;
    }).join('');
  }
  
  const content = `
    <div class="page-header">
      <h1>Manage Doctors</h1>
      <p>Create unique trackable links for each physician</p>
    </div>
    
    ${message ? `<div class="alert alert-success">${decodeURIComponent(message)}</div>` : ''}
    
    <div class="card">
      <div class="card-header">
        <h3>Add New Doctor</h3>
      </div>
      <div class="card-body">
        <form method="POST" action="/dashboard/doctors/add" class="inline-form">
          <input type="text" name="name" placeholder="Doctor's name (e.g., Dr. Ron Maugeri)" required>
          <button type="submit" class="btn">Generate Link</button>
        </form>
      </div>
    </div>
    
    <div style="margin-top: 2rem;">
      <h3 style="font-family: 'Cormorant Garamond', serif; margin-bottom: 1rem; color: var(--primary);">Active Links</h3>
      ${doctorsList}
    </div>
  `;
  
  res.send(dashboardLayout(content, settings, 'doctors'));
});

// Add doctor
app.post('/dashboard/doctors/add', requireAuth, (req, res) => {
  const { name } = req.body;
  const id = uuidv4();
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  
  try {
    db.run("INSERT INTO doctors (id, name, slug) VALUES (?, ?, ?)", [id, name, slug]);
    saveDB();
    res.redirect('/dashboard/doctors?msg=' + encodeURIComponent('Doctor added successfully!'));
  } catch (e) {
    res.redirect('/dashboard/doctors?msg=' + encodeURIComponent('Error: Doctor may already exist.'));
  }
});

// Delete doctor
app.get('/dashboard/doctors/delete/:id', requireAuth, (req, res) => {
  db.run("DELETE FROM leads WHERE doctor_id = ?", [req.params.id]);
  db.run("DELETE FROM doctors WHERE id = ?", [req.params.id]);
  saveDB();
  res.redirect('/dashboard/doctors');
});

// Settings page
app.get('/dashboard/settings', requireAuth, (req, res) => {
  const settings = getSettings();
  const message = req.query.msg;
  
  const content = `
    <div class="page-header">
      <h1>Branding & Theme</h1>
      <p>Customize the look and feel of your landing pages</p>
    </div>
    
    ${message ? `<div class="alert alert-success">${decodeURIComponent(message)}</div>` : ''}
    
    <div class="card">
      <div class="card-header">
        <h3>Brand Settings</h3>
      </div>
      <div class="card-body">
        <form method="POST" action="/dashboard/settings/brand">
          <div class="form-group">
            <label>Brand Name</label>
            <input type="text" name="brand_name" value="${settings.brand_name || ''}" placeholder="Matcha Euphoria">
          </div>
          <button type="submit" class="btn">Save Brand Name</button>
        </form>
      </div>
    </div>
    
    <div class="card">
      <div class="card-header">
        <h3>Logo Upload</h3>
      </div>
      <div class="card-body">
        ${settings.logo_url ? `<p style="margin-bottom: 1rem;"><img src="${settings.logo_url}" alt="Logo" style="max-height: 60px;"></p>` : ''}
        <form method="POST" action="/dashboard/settings/logo" enctype="multipart/form-data">
          <div class="form-group">
            <label>Upload Logo</label>
            <input type="file" name="logo" accept="image/*">
          </div>
          <button type="submit" class="btn">Upload</button>
        </form>
      </div>
    </div>
    
    <div class="card">
      <div class="card-header">
        <h3>Color Theme</h3>
      </div>
      <div class="card-body">
        <form method="POST" action="/dashboard/settings/colors">
          <div class="form-group">
            <label>Primary Color</label>
            <div style="display: flex; align-items: center; gap: 1rem;">
              <input type="color" name="primary_color" value="${settings.primary_color || '#2D5016'}" style="width: 60px; height: 40px; padding: 0; border: none;">
              <input type="text" value="${settings.primary_color || '#2D5016'}" disabled style="width: 100px;">
            </div>
          </div>
          <div class="form-group">
            <label>Secondary Color</label>
            <div style="display: flex; align-items: center; gap: 1rem;">
              <input type="color" name="secondary_color" value="${settings.secondary_color || '#8B9A46'}" style="width: 60px; height: 40px; padding: 0; border: none;">
              <input type="text" value="${settings.secondary_color || '#8B9A46'}" disabled style="width: 100px;">
            </div>
          </div>
          <div class="form-group">
            <label>Accent Color</label>
            <div style="display: flex; align-items: center; gap: 1rem;">
              <input type="color" name="accent_color" value="${settings.accent_color || '#F5F5DC'}" style="width: 60px; height: 40px; padding: 0; border: none;">
              <input type="text" value="${settings.accent_color || '#F5F5DC'}" disabled style="width: 100px;">
            </div>
          </div>
          <button type="submit" class="btn">Save Colors</button>
        </form>
      </div>
    </div>
    
    <div class="card">
      <div class="card-header">
        <h3>Background Image</h3>
      </div>
      <div class="card-body">
        ${settings.background_image ? `<p style="margin-bottom: 1rem;"><img src="${settings.background_image}" alt="Background" style="max-height: 100px;"></p>` : ''}
        <form method="POST" action="/dashboard/settings/background" enctype="multipart/form-data">
          <div class="form-group">
            <label>Upload Background Image</label>
            <input type="file" name="background" accept="image/*">
          </div>
          <button type="submit" class="btn">Upload</button>
          ${settings.background_image ? `<a href="/dashboard/settings/background/remove" class="btn btn-outline" style="margin-left: 1rem;">Remove</a>` : ''}
        </form>
      </div>
    </div>
    
    <div class="card">
      <div class="card-header">
        <h3>Change Password</h3>
      </div>
      <div class="card-body">
        <form method="POST" action="/dashboard/settings/password">
          <div class="form-group">
            <label>New Password</label>
            <input type="password" name="password" required minlength="6">
          </div>
          <button type="submit" class="btn">Update Password</button>
        </form>
      </div>
    </div>
  `;
  
  res.send(dashboardLayout(content, settings, 'settings'));
});

// Save brand name
app.post('/dashboard/settings/brand', requireAuth, (req, res) => {
  const { brand_name } = req.body;
  db.run("UPDATE settings SET value = ? WHERE key = 'brand_name'", [brand_name]);
  saveDB();
  res.redirect('/dashboard/settings?msg=' + encodeURIComponent('Brand name updated!'));
});

// Upload logo
app.post('/dashboard/settings/logo', requireAuth, upload.single('logo'), (req, res) => {
  if (req.file) {
    const logoUrl = '/uploads/' + req.file.filename;
    db.run("UPDATE settings SET value = ? WHERE key = 'logo_url'", [logoUrl]);
    saveDB();
  }
  res.redirect('/dashboard/settings?msg=' + encodeURIComponent('Logo uploaded!'));
});

// Save colors
app.post('/dashboard/settings/colors', requireAuth, (req, res) => {
  const { primary_color, secondary_color, accent_color } = req.body;
  db.run("UPDATE settings SET value = ? WHERE key = 'primary_color'", [primary_color]);
  db.run("UPDATE settings SET value = ? WHERE key = 'secondary_color'", [secondary_color]);
  db.run("UPDATE settings SET value = ? WHERE key = 'accent_color'", [accent_color]);
  saveDB();
  res.redirect('/dashboard/settings?msg=' + encodeURIComponent('Colors updated!'));
});

// Upload background
app.post('/dashboard/settings/background', requireAuth, upload.single('background'), (req, res) => {
  if (req.file) {
    const bgUrl = '/uploads/' + req.file.filename;
    db.run("UPDATE settings SET value = ? WHERE key = 'background_image'", [bgUrl]);
    saveDB();
  }
  res.redirect('/dashboard/settings?msg=' + encodeURIComponent('Background uploaded!'));
});

// Remove background
app.get('/dashboard/settings/background/remove', requireAuth, (req, res) => {
  db.run("UPDATE settings SET value = '' WHERE key = 'background_image'");
  saveDB();
  res.redirect('/dashboard/settings?msg=' + encodeURIComponent('Background removed!'));
});

// Change password
app.post('/dashboard/settings/password', requireAuth, (req, res) => {
  const { password } = req.body;
  const hash = bcrypt.hashSync(password, 10);
  db.run("UPDATE users SET password = ? WHERE username = 'admin'", [hash]);
  saveDB();
  res.redirect('/dashboard/settings?msg=' + encodeURIComponent('Password updated!'));
});

// Export page
app.get('/dashboard/export', requireAuth, (req, res) => {
  const settings = getSettings();
  
  const content = `
    <div class="page-header">
      <h1>Export Data</h1>
      <p>Download your leads data in CSV format</p>
    </div>
    
    <div class="card">
      <div class="card-body">
        <p style="margin-bottom: 1.5rem; color: var(--gray);">Export all leads with doctor source, address, timestamp, and status.</p>
        <a href="/dashboard/export/csv" class="btn">Download CSV</a>
      </div>
    </div>
  `;
  
  res.send(dashboardLayout(content, settings, 'export'));
});

// Export CSV
app.get('/dashboard/export/csv', requireAuth, (req, res) => {
  const leads = db.exec(`
    SELECT l.id, d.name as doctor, l.address, l.timestamp, l.status 
    FROM leads l 
    JOIN doctors d ON l.doctor_id = d.id 
    ORDER BY l.timestamp DESC
  `);
  
  let csv = 'ID,Doctor,Address,Timestamp,Status\n';
  
  if (leads.length > 0 && leads[0].values.length > 0) {
    leads[0].values.forEach(row => {
      csv += row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(',') + '\n';
    });
  }
  
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename=matcha-leads-export.csv');
  res.send(csv);
});

// Home redirect
app.get('/', (req, res) => {
  res.redirect('/login');
});

// Start server
initDB().then(() => {
  app.listen(PORT, () => {
    console.log(`
╔════════════════════════════════════════════════════════════╗
║                                                            ║
║   MATCHA EUPHORIA - Lead Capture System                    ║
║                                                            ║
║   Server running at: http://localhost:${PORT}                ║
║                                                            ║
║   Dashboard:  http://localhost:${PORT}/login                 ║
║   Username:   admin                                        ║
║   Password:   matcha2026                                   ║
║                                                            ║
║   Change password immediately after first login!           ║
║                                                            ║
╚════════════════════════════════════════════════════════════╝
    `);
  });
});
