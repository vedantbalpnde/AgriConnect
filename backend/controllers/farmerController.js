const pool = require('../db');
const axios = require('axios');

// Crop recommendation data
const cropData = {
  loamy: {
    Kharif: ['Rice', 'Maize', 'Soybean', 'Groundnut', 'Cotton'],
    Rabi: ['Wheat', 'Mustard', 'Peas', 'Potato'],
    Zaid: ['Watermelon', 'Cucumber', 'Sugarcane'],
    'All Season': ['Banana', 'Papaya', 'Tomato']
  },
  clay: {
    Kharif: ['Rice', 'Cotton', 'Jute', 'Soybean'],
    Rabi: ['Wheat', 'Gram', 'Lentil'],
    Zaid: ['Sugarcane', 'Sunflower'],
    'All Season': ['Tomato', 'Cabbage']
  },
  sandy: {
    Kharif: ['Groundnut', 'Maize', 'Bajra'],
    Rabi: ['Potato', 'Carrot', 'Radish'],
    Zaid: ['Watermelon', 'Muskmelon'],
    'All Season': ['Onion', 'Garlic']
  },
  black: {
    Kharif: ['Cotton', 'Soybean', 'Jowar'],
    Rabi: ['Wheat', 'Gram', 'Sunflower'],
    Zaid: ['Sugarcane', 'Groundnut'],
    'All Season': ['Tomato', 'Brinjal']
  },
  alluvial: {
    Kharif: ['Rice', 'Maize', 'Sugarcane', 'Jute'],
    Rabi: ['Wheat', 'Mustard', 'Peas', 'Potato'],
    Zaid: ['Watermelon', 'Cucumber'],
    'All Season': ['Mango', 'Banana', 'Tomato', 'Onion']
  },
  laterite: {
    Kharif: ['Rice', 'Tapioca', 'Groundnut'],
    Rabi: ['Potato', 'Peas'],
    Zaid: ['Coconut', 'Cashew'],
    'All Season': ['Mango', 'Pineapple']
  },
  red: {
    Kharif: ['Groundnut', 'Cotton', 'Bajra'],
    Rabi: ['Wheat', 'Gram'],
    Zaid: ['Watermelon', 'Sunflower'],
    'All Season': ['Tomato', 'Onion', 'Garlic']
  }
};

const cropDetails = {
  'Rice': { suitability: 95, waterReq: 'High', growthDays: 120, profitMargin: 'Good', icon: '🌾' },
  'Wheat': { suitability: 90, waterReq: 'Medium', growthDays: 130, profitMargin: 'Good', icon: '🌾' },
  'Cotton': { suitability: 85, waterReq: 'Medium', growthDays: 180, profitMargin: 'Excellent', icon: '🪴' },
  'Maize': { suitability: 88, waterReq: 'Medium', growthDays: 90, profitMargin: 'Good', icon: '🌽' },
  'Soybean': { suitability: 87, waterReq: 'Medium', growthDays: 100, profitMargin: 'Good', icon: '🫘' },
  'Groundnut': { suitability: 85, waterReq: 'Low-Medium', growthDays: 110, profitMargin: 'Good', icon: '🥜' },
  'Potato': { suitability: 90, waterReq: 'Medium', growthDays: 75, profitMargin: 'Good', icon: '🥔' },
  'Tomato': { suitability: 92, waterReq: 'Medium', growthDays: 70, profitMargin: 'Excellent', icon: '🍅' },
  'Sugarcane': { suitability: 85, waterReq: 'High', growthDays: 365, profitMargin: 'Good', icon: '🎋' },
  'Mustard': { suitability: 88, waterReq: 'Low', growthDays: 110, profitMargin: 'Good', icon: '🌻' },
  'Onion': { suitability: 85, waterReq: 'Medium', growthDays: 120, profitMargin: 'Good', icon: '🧅' },
  'Mango': { suitability: 82, waterReq: 'Low-Medium', growthDays: 365, profitMargin: 'Excellent', icon: '🥭' }
};

// GET /api/farmer/crop-recommendation
const getCropRecommendation = async (req, res) => {
  try {
    const { soil_type, season, location } = req.query;
    const soil = (soil_type || 'loamy').toLowerCase();
    const currentMonth = new Date().getMonth() + 1;
    let detectedSeason = season;
    if (!detectedSeason) {
      if (currentMonth >= 6 && currentMonth <= 10) detectedSeason = 'Kharif';
      else if (currentMonth >= 11 || currentMonth <= 3) detectedSeason = 'Rabi';
      else detectedSeason = 'Zaid';
    }

    const soilCrops = cropData[soil] || cropData['loamy'];
    const recommendedCrops = soilCrops[detectedSeason] || soilCrops['Rabi'];
    const normalizedLocation = (location || '').trim().toLowerCase();

    const locationBoosts = {
      maharashtra: ['Cotton', 'Soybean', 'Groundnut', 'Sugarcane'],
      punjab: ['Wheat', 'Rice', 'Sugarcane'],
      'uttar pradesh': ['Wheat', 'Rice', 'Sugarcane', 'Potato'],
      rajasthan: ['Bajra', 'Groundnut', 'Cotton'],
      'tamil nadu': ['Rice', 'Banana', 'Coconut'],
      kerala: ['Rice', 'Banana', 'Coconut'],
      karnataka: ['Ragi', 'Sugarcane', 'Rice'],
      gujarat: ['Groundnut', 'Cotton', 'Bajra'],
      'west bengal': ['Rice', 'Jute', 'Potato'],
      bihar: ['Rice', 'Wheat', 'Sugarcane']
    };

    const matchedRegion = Object.keys(locationBoosts).find(region => normalizedLocation.includes(region) || normalizedLocation.includes(region.split(' ')[0]));
    const boostedCrops = matchedRegion ? locationBoosts[matchedRegion] : [];
    const regionLabel = matchedRegion ? matchedRegion.split(' ').map(word => word[0].toUpperCase() + word.slice(1)).join(' ') : null;

    const results = recommendedCrops.map(crop => {
      const base = cropDetails[crop] || { suitability: 80, waterReq: 'Medium', growthDays: 100, profitMargin: 'Good', icon: '🌱' };
      const isLocationMatch = boostedCrops.includes(crop);
      const suitability = Math.min(100, base.suitability + (isLocationMatch ? 8 : 0));

      return {
        name: crop,
        icon: base.icon,
        suitability,
        waterReq: base.waterReq,
        growthDays: base.growthDays,
        profitMargin: base.profitMargin,
        season: detectedSeason,
        soilType: soil,
        locationMatch: isLocationMatch
      };
    });

    res.json({
      success: true,
      season: detectedSeason,
      soilType: soil,
      location: location ? location : 'Your Location',
      region: regionLabel,
      recommendations: results
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error fetching recommendations.' });
  }
};

// POST /api/farmer/profit-calculator
const calculateProfit = async (req, res) => {
  try {
    const { crop_name, land_size, budget, selling_price, yield_per_acre } = req.body;
    
    if (!crop_name || !land_size || !budget) {
      return res.status(400).json({ success: false, message: 'crop_name, land_size, and budget are required.' });
    }

    const land = parseFloat(land_size);
    const bud = parseFloat(budget);
    const ypa = parseFloat(yield_per_acre) || 15; // quintals per acre
    const sp = parseFloat(selling_price) || 2200;

    // Cost breakdown
    const seedCost = Math.round(bud * 0.15);
    const fertilizerCost = Math.round(bud * 0.20);
    const pesticideCost = Math.round(bud * 0.10);
    const irrigationCost = Math.round(bud * 0.12);
    const laborCost = Math.round(land * 4000); // ₹4000 per acre labor
    const miscCost = Math.round(bud * 0.08);
    const totalCost = seedCost + fertilizerCost + pesticideCost + irrigationCost + laborCost + miscCost;

    const totalYield = land * ypa;
    const revenue = Math.round(totalYield * sp);
    const profit = revenue - totalCost;
    const roi = ((profit / totalCost) * 100).toFixed(1);
    const profitPerAcre = Math.round(profit / land);

    res.json({
      success: true,
      data: {
        cropName: crop_name,
        landSize: land,
        breakdown: {
          seedCost,
          fertilizerCost,
          pesticideCost,
          irrigationCost,
          laborCost,
          miscCost,
          totalCost
        },
        totalYield,
        sellingPrice: sp,
        revenue,
        profit,
        profitPerAcre,
        roi: parseFloat(roi),
        isProfit: profit > 0
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error calculating profit.' });
  }
};

// GET /api/farmer/fertilizer-suggestions
const getFertilizerSuggestions = async (req, res) => {
  const { crop_name, soil_type, growth_stage } = req.query;

  const suggestions = {
    base: [
      { name: 'Urea (46-0-0)', purpose: 'Nitrogen supplement', dosage: '50kg/acre', timing: 'At sowing & 30 days after', icon: '🧪' },
      { name: 'DAP (18-46-0)', purpose: 'Phosphorus & Nitrogen', dosage: '50kg/acre', timing: 'At sowing', icon: '🧪' },
      { name: 'MOP (0-0-60)', purpose: 'Potassium supplement', dosage: '25kg/acre', timing: 'At sowing', icon: '🧪' }
    ],
    organic: [
      { name: 'Vermicompost', purpose: 'Improves soil structure', dosage: '2 tonnes/acre', timing: 'Before planting', icon: '🌿' },
      { name: 'FYM (Farm Yard Manure)', purpose: 'Organic matter', dosage: '4 tonnes/acre', timing: '2-3 weeks before sowing', icon: '🌿' },
      { name: 'Neem Cake', purpose: 'Pest repellent + nutrition', dosage: '100kg/acre', timing: 'At sowing', icon: '🌿' }
    ],
    micronutrients: [
      { name: 'Zinc Sulphate', purpose: 'Zinc deficiency correction', dosage: '10kg/acre', timing: 'At sowing', icon: '⚗️' },
      { name: 'Boron', purpose: 'Flowering & fruiting', dosage: '1kg/acre foliar spray', timing: 'At flowering stage', icon: '⚗️' },
      { name: 'Ferrous Sulphate', purpose: 'Iron deficiency', dosage: '10kg/acre', timing: 'If leaves turn yellow', icon: '⚗️' }
    ]
  };

  // Stage-based recommendations
  const stageRec = {
    seedling: 'Focus on phosphorus and nitrogen for root development.',
    vegetative: 'Increase nitrogen application for leafy growth.',
    flowering: 'Reduce nitrogen, increase potassium and boron.',
    fruiting: 'Maintain potassium levels; avoid excess nitrogen.',
    harvest: 'Stop fertilization 2–3 weeks before harvest.'
  };

  res.json({
    success: true,
    crop: crop_name || 'General',
    soilType: soil_type || 'Standard',
    stage: growth_stage || 'seedling',
    stageAdvice: stageRec[growth_stage] || stageRec.seedling,
    suggestions
  });
};

// GET /api/farmer/crop-lifecycle
const getCropLifecycle = async (req, res) => {
  const { crop_name } = req.query;

  const lifecycles = {
    'Wheat': [
      { stage: 'Land Preparation', days: '1-7', description: 'Deep ploughing, levelling and irrigation before sowing', status: 'complete' },
      { stage: 'Sowing', days: '8-14', description: 'Seed treatment and sowing at 6" spacing in rows', status: 'complete' },
      { stage: 'Germination', days: '15-25', description: 'Seeds sprout; first irrigation after sowing', status: 'active' },
      { stage: 'Vegetative Growth', days: '26-70', description: 'Tillering and stem elongation phase', status: 'upcoming' },
      { stage: 'Flowering', days: '71-90', description: 'Ear head emergence; critical irrigation period', status: 'upcoming' },
      { stage: 'Grain Filling', days: '91-115', description: 'Grain develops; monitor for aphids', status: 'upcoming' },
      { stage: 'Harvest', days: '116-130', description: 'Combine harvesting when moisture < 14%', status: 'upcoming' }
    ],
    'Rice': [
      { stage: 'Nursery Preparation', days: '1-25', description: 'Raised nursery beds, seed soaking and sprouting', status: 'complete' },
      { stage: 'Transplanting', days: '26-30', description: 'Transplant 25-day old seedlings at 20x15cm spacing', status: 'complete' },
      { stage: 'Vegetative Phase', days: '31-65', description: 'Active tillering; weed management critical', status: 'active' },
      { stage: 'Panicle Initiation', days: '66-80', description: 'Reduce water stress; last nitrogen dose', status: 'upcoming' },
      { stage: 'Flowering', days: '81-95', description: 'Maintain 5cm water; do not spray pesticides', status: 'upcoming' },
      { stage: 'Grain Maturity', days: '96-115', description: 'Drain field 10 days before harvest', status: 'upcoming' },
      { stage: 'Harvest', days: '116-120', description: 'Harvest when 80% grains are golden yellow', status: 'upcoming' }
    ],
    default: [
      { stage: 'Land Preparation', days: '1-10', description: 'Soil testing, ploughing and field preparation', status: 'complete' },
      { stage: 'Sowing/Planting', days: '11-20', description: 'Seed treatment and planting at recommended spacing', status: 'active' },
      { stage: 'Germination', days: '21-35', description: 'First signs of growth; apply first irrigation', status: 'upcoming' },
      { stage: 'Vegetative Growth', days: '36-70', description: 'Active growth phase; fertilizer and weed control', status: 'upcoming' },
      { stage: 'Flowering', days: '71-90', description: 'Pollination and flower development', status: 'upcoming' },
      { stage: 'Fruiting / Graining', days: '91-110', description: 'Fruit or grain development; monitor pests', status: 'upcoming' },
      { stage: 'Harvest', days: '111-130', description: 'Timely harvest to prevent quality loss', status: 'upcoming' }
    ]
  };

  const lifecycle = lifecycles[crop_name] || lifecycles.default;
  res.json({ success: true, crop: crop_name || 'General', stages: lifecycle });
};

// GET /api/farmer/market-prices
const getMarketPrices = async (req, res) => {
  const prices = [
    { crop: 'Wheat', price: 2280, unit: 'quintal', change: +2.5, market: 'Amritsar Mandi', trend: 'up' },
    { crop: 'Rice (Basmati)', price: 4200, unit: 'quintal', change: +1.8, market: 'Delhi APMC', trend: 'up' },
    { crop: 'Rice (Common)', price: 1980, unit: 'quintal', change: -0.5, market: 'Patna Mandi', trend: 'down' },
    { crop: 'Cotton', price: 6750, unit: 'quintal', change: +3.2, market: 'Rajkot Mandi', trend: 'up' },
    { crop: 'Soybean', price: 4350, unit: 'quintal', change: -1.2, market: 'Indore APMC', trend: 'down' },
    { crop: 'Mustard', price: 5480, unit: 'quintal', change: +0.8, market: 'Jaipur Mandi', trend: 'up' },
    { crop: 'Tomato', price: 1350, unit: 'quintal', change: +8.4, market: 'Nashik Mandi', trend: 'up' },
    { crop: 'Potato', price: 1050, unit: 'quintal', change: -2.1, market: 'Agra APMC', trend: 'down' },
    { crop: 'Onion', price: 2150, unit: 'quintal', change: +5.6, market: 'Lasalgaon Mandi', trend: 'up' },
    { crop: 'Maize', price: 1870, unit: 'quintal', change: +1.2, market: 'Davangere APMC', trend: 'up' },
    { crop: 'Groundnut', price: 5600, unit: 'quintal', change: +0.5, market: 'Junagadh Mandi', trend: 'up' },
    { crop: 'Sugarcane', price: 365, unit: 'quintal', change: 0, market: 'UP (MSP)', trend: 'stable' }
  ];

  // Add some randomness to simulate live data
  const liveData = prices.map(p => ({
    ...p,
    price: p.price + Math.floor(Math.random() * 40 - 20),
    updatedAt: new Date().toISOString()
  }));

  res.json({ success: true, data: liveData, lastUpdated: new Date().toISOString() });
};

// GET /api/farmer/weather
const getWeather = async (req, res) => {
  const { location } = req.query;
  const apiKey = process.env.OPENWEATHER_API_KEY;
  const city = location || 'Delhi';
  
  // Emojis for conditions
  const getIcon = (condition) => {
    const map = {
      'Clear': '☀️', 'Clouds': '☁️', 'Rain': '🌧️', 'Drizzle': '🌦️', 
      'Thunderstorm': '⛈️', 'Snow': '❄️', 'Mist': '🌫️', 'Haze': '🌫️',
      'Smoke': '🌫️', 'Dust': '🌫️', 'Fog': '🌫️', 'Sand': '🌫️', 
      'Ash': '🌫️', 'Squall': '🌬️', 'Tornado': '🌪️'
    };
    return map[condition] || '🌡️';
  };

  // Advice based on weather
  const getAdvice = (temp, humidity, condition) => {
    if (condition === 'Rain' || condition === 'Thunderstorm') 
      return 'Heavy rain expected. Ensure proper drainage in fields and avoid fertilizer application today.';
    if (temp > 35) 
      return 'High temperature alert! Increase irrigation frequency to prevent heat stress in crops.';
    if (humidity > 80) 
      return 'High humidity detected. Monitor closely for fungal infections or pest issues.';
    if (temp < 12) 
      return 'Chilly weather. Protect sensitive seedlings from cold Stress.';
    return 'Optimal conditions for field activities, pesticide spraying, and crop monitoring.';
  };

  if (!apiKey || apiKey.length < 10) {
    console.warn('⚠️ Weather API Key missing. Falling back to mock data.');
    return res.json({ 
      success: true, 
      weather: {
        location: city + ' (Mock)',
        temperature: 28,
        humidity: 65,
        windSpeed: 12,
        condition: 'Partly Cloudy',
        icon: '⛅',
        farmingAdvice: 'Weather API not configured. Showing estimated data for your region.'
      } 
    });
  }

  try {
    // 1. Fetch Current Weather
    const currentUrl = `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(city)}&units=metric&appid=${apiKey}`;
    const response = await axios.get(currentUrl);
    const data = response.data;

    // 2. Fetch Forecast (Optional, simplified mock forecast for now or we can get real 5-day)
    // To keep it simple and avoid 2 API calls per request, we can just return one or call both
    
    const weatherData = {
      location: `${data.name}, ${data.sys.country}`,
      temperature: Math.round(data.main.temp),
      feelsLike: Math.round(data.main.feels_like),
      humidity: data.main.humidity,
      windSpeed: Math.round(data.wind.speed * 3.6), // m/s to km/h
      condition: data.weather[0].main,
      icon: getIcon(data.weather[0].main),
      uvIndex: '--',
      forecast: [
        { day: 'Tomorrow', high: Math.round(data.main.temp + 2), low: Math.round(data.main.temp - 3), condition: data.weather[0].main, icon: getIcon(data.weather[0].main) }
      ],
      farmingAdvice: getAdvice(data.main.temp, data.main.humidity, data.weather[0].main)
    };

    res.json({ success: true, weather: weatherData });
  } catch (err) {
    console.error('❌ Weather API Error:', err.message);
    // Fallback to mock data on error so the dashboard doesnt break
    res.json({ 
      success: true, 
      weather: {
        location: city + ' (Estimated)',
        temperature: 25 + Math.floor(Math.random() * 10),
        humidity: 60,
        windSpeed: 10,
        condition: 'Cloudy',
        icon: '☁️',
        farmingAdvice: 'Real-time weather unavailable. Showing estimated data for your region.'
      } 
    });
  }
};

// GET /api/farmer/dashboard-stats
const getDashboardStats = async (req, res) => {
  try {
    const farmerId = req.user.id;
    const [listings, requests, bids, notifications] = await Promise.all([
      pool.query('SELECT COUNT(*) as count, SUM(quantity * price_per_unit) as total_value FROM listings WHERE farmer_id = $1 AND status = $2', [farmerId, 'active']),
      pool.query('SELECT COUNT(*) as count FROM requests WHERE farmer_id = $1 AND status = $2', [farmerId, 'pending']),
      pool.query('SELECT COUNT(*) as count FROM bids WHERE farmer_id = $1 AND status = $2', [farmerId, 'active']),
      pool.query('SELECT COUNT(*) as count FROM notifications WHERE user_id = $1 AND is_read = false', [farmerId])
    ]);

    res.json({
      success: true,
      stats: {
        activeListings: parseInt(listings.rows[0].count),
        totalValue: parseFloat(listings.rows[0].total_value) || 0,
        pendingRequests: parseInt(requests.rows[0].count),
        activeBids: parseInt(bids.rows[0].count),
        unreadNotifications: parseInt(notifications.rows[0].count)
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error fetching stats.' });
  }
};

module.exports = {
  getCropRecommendation,
  calculateProfit,
  getFertilizerSuggestions,
  getCropLifecycle,
  getMarketPrices,
  getWeather,
  getDashboardStats
};
