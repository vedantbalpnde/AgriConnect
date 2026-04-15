const express = require('express');
const router = express.Router();
const { authenticate, requireRole } = require('../middleware/auth');
const { browseCrops, sendRequest, placeBid, getMyRequests, getMyBids, getDashboardStats } = require('../controllers/retailerController');

router.use(authenticate);
router.use(requireRole('retailer'));

router.get('/browse-crops', browseCrops);
router.post('/send-request', sendRequest);
router.post('/place-bid', placeBid);
router.get('/my-requests', getMyRequests);
router.get('/my-bids', getMyBids);
router.get('/dashboard-stats', getDashboardStats);

module.exports = router;
