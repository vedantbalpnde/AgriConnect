const express = require('express');
const router = express.Router();
const { authenticate, requireRole } = require('../middleware/auth');
const {
  getCropRecommendation,
  calculateProfit,
  getFertilizerSuggestions,
  getCropLifecycle,
  getMarketPrices,
  getWeather,
  getDashboardStats
} = require('../controllers/farmerController');

router.use(authenticate);
router.use(requireRole('farmer'));

router.get('/crop-recommendation', getCropRecommendation);
router.post('/profit-calculator', calculateProfit);
router.get('/fertilizer-suggestions', getFertilizerSuggestions);
router.get('/crop-lifecycle', getCropLifecycle);
router.get('/market-prices', getMarketPrices);
router.get('/weather', getWeather);
router.get('/dashboard-stats', getDashboardStats);

module.exports = router;
