const express = require('express');
const cors = require('cors');
const path = require('path');
const { initDatabase } = require('./db/database');

const adminRoutes = require('./routes/admin');
const { router: zonesRoutes } = require('./routes/zones');
const checkinsRoutes = require('./routes/checkins');
const webhookRoutes = require('./routes/webhook');
const complaintsRoutes = require('./routes/complaints');
const dashboardRoutes = require('./routes/dashboard');

const PORT = process.env.PORT || 3000;
const FRONTEND_DIR = path.join(__dirname, '..', 'frontend');
const UPLOADS_DIR = path.join(__dirname, 'uploads');

initDatabase();

const app = express();
app.use(cors());
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));

// Static proof images
app.use('/uploads', express.static(UPLOADS_DIR));

// API routes
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'i-Swachh SCET API', timestamp: new Date().toISOString() });
});
app.use('/api/admin', adminRoutes);
app.use('/api/zones', zonesRoutes);
app.use('/api/checkins', checkinsRoutes);
app.use('/api/webhook', webhookRoutes);
app.use('/api/complaints', complaintsRoutes);
app.use('/api/dashboard', dashboardRoutes);

// Clean PWA routes
app.get('/scan', (_req, res) => res.sendFile(path.join(FRONTEND_DIR, 'scan.html')));
app.get('/floor', (_req, res) => res.sendFile(path.join(FRONTEND_DIR, 'floor.html')));
app.get('/admin', (_req, res) => res.sendFile(path.join(FRONTEND_DIR, 'admin.html')));

// Frontend static assets
app.use(express.static(FRONTEND_DIR));

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.message || 'Internal Server Error' });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`i-Swachh SCET running at http://localhost:${PORT}`);
    console.log(`  Student Portal : http://localhost:${PORT}/scan`);
    console.log(`  Floor Ops      : http://localhost:${PORT}/floor`);
    console.log(`  Admin Center   : http://localhost:${PORT}/admin`);
  });
}

module.exports = app;
