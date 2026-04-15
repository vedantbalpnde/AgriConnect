const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const {
  createListing, getMyListings, getListingById, updateListingStatus,
  deleteListing, getListingRequests, getAllFarmerRequests, respondToRequest, respondToBid
} = require('../controllers/listingController');

router.use(authenticate);

router.post('/create', createListing);
router.get('/my-listings', getMyListings);
router.get('/farmer/all-requests', getAllFarmerRequests);
router.get('/:id', getListingById);
router.patch('/:id/status', updateListingStatus);
router.delete('/:id', deleteListing);
router.get('/:id/requests', getListingRequests);
router.patch('/requests/:requestId/respond', respondToRequest);
router.patch('/bids/:bidId/respond', respondToBid);

module.exports = router;
