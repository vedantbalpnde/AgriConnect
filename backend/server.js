const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

// Import routes
const authRoutes = require('./routes/auth');
const farmerRoutes = require('./routes/farmer');
const retailerRoutes = require('./routes/retailer');
const listingRoutes = require('./routes/listings');
const notificationRoutes = require('./routes/notifications');
const profileRoutes = require('./routes/profile');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors({
  origin: [
    'http://localhost:3000', 'http://127.0.0.1:3000',
    'http://localhost:5000', 'http://127.0.0.1:5000',
    'http://localhost:5001', 'http://127.0.0.1:5001',
    'http://localhost:5500', 'http://127.0.0.1:5500',
    'null'
  ],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Serve static frontend files
app.use(express.static(path.join(__dirname, '../frontend')));

// Health check
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    message: '🌱 AgriConnect API is running!',
    timestamp: new Date().toISOString(),
    version: '1.0.0'
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/farmer', farmerRoutes);
app.use('/api/retailer', retailerRoutes);
app.use('/api/listings', listingRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/profile', profileRoutes);

// Serve frontend pages for direct navigation
app.get('/login', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/login.html'));
});
app.get('/dashboard-farmer', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/dashboard-farmer.html'));
});
app.get('/dashboard-retailer', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/dashboard-retailer.html'));
});
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

// 404 handler for API routes
app.use('/api/*', (req, res) => {
  res.status(404).json({ success: false, message: 'API route not found' });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('❌ Server Error:', err.stack);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal server error',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
});

// Start server
app.listen(PORT, () => {
  console.log('\n🌱 ================================');
  console.log(`   AgriConnect Server Running`);
  console.log('   ================================');
  console.log(`   🌐 URL: http://localhost:${PORT}`);
  console.log(`   🔗 API: http://localhost:${PORT}/api`);
  console.log(`   💾 DB:  ${process.env.DB_NAME}@${process.env.DB_HOST}`);
  console.log('   ================================\n');
});

module.exports = app;
