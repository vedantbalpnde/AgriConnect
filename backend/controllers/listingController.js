const pool = require('../db');

// POST /api/listings/create
const createListing = async (req, res) => {
  try {
    const { crop_name, quantity, unit, price_per_unit, location, state, harvest_date, quality, description } = req.body;
    const farmerId = req.user.id;

    if (!crop_name || !quantity || !price_per_unit) {
      return res.status(400).json({ success: false, message: 'crop_name, quantity, and price_per_unit are required.' });
    }

    const result = await pool.query(
      `INSERT INTO listings (farmer_id, crop_name, quantity, unit, price_per_unit, location, state, harvest_date, quality, description)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
      [farmerId, crop_name, quantity, unit || 'quintal', price_per_unit,
       location || null, state || null,
       harvest_date || null, quality || 'standard', description || null]
    );

    res.status(201).json({ success: true, message: 'Listing created successfully!', listing: result.rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error creating listing.' });
  }
};

// GET /api/listings/my-listings  (farmer's own)
const getMyListings = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT l.*,
       (SELECT COUNT(*) FROM requests r WHERE r.listing_id = l.id AND r.status = 'pending') as pending_requests,
       (SELECT COUNT(*) FROM bids b WHERE b.listing_id = l.id AND b.status = 'active') as active_bids,
       (SELECT MAX(b.bid_amount) FROM bids b WHERE b.listing_id = l.id AND b.status = 'active') as highest_bid
       FROM listings l WHERE l.farmer_id = $1 ORDER BY l.created_at DESC`,
      [req.user.id]
    );
    res.json({ success: true, listings: result.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error fetching listings.' });
  }
};

// GET /api/listings/:id
const getListingById = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT l.*, u.name as farmer_name, u.location as farmer_location, u.phone as farmer_phone
       FROM listings l JOIN users u ON l.farmer_id = u.id WHERE l.id = $1`,
      [req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ success: false, message: 'Listing not found.' });

    const bids = await pool.query(
      `SELECT b.*, u.name as retailer_name FROM bids b JOIN users u ON b.retailer_id = u.id
       WHERE b.listing_id = $1 ORDER BY b.bid_amount DESC`,
      [req.params.id]
    );

    res.json({ success: true, listing: result.rows[0], bids: bids.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error fetching listing.' });
  }
};

// PATCH /api/listings/:id/status
const updateListingStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const validStatuses = ['active', 'sold', 'cancelled'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status.' });
    }

    const listing = await pool.query('SELECT * FROM listings WHERE id = $1 AND farmer_id = $2', [req.params.id, req.user.id]);
    if (listing.rows.length === 0) return res.status(404).json({ success: false, message: 'Listing not found or unauthorized.' });

    const result = await pool.query(
      'UPDATE listings SET status = $1 WHERE id = $2 RETURNING *',
      [status, req.params.id]
    );
    res.json({ success: true, message: `Listing ${status} successfully!`, listing: result.rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error updating listing.' });
  }
};

// DELETE /api/listings/:id
const deleteListing = async (req, res) => {
  try {
    const listing = await pool.query('SELECT id FROM listings WHERE id = $1 AND farmer_id = $2', [req.params.id, req.user.id]);
    if (listing.rows.length === 0) return res.status(404).json({ success: false, message: 'Listing not found or unauthorized.' });

    await pool.query('DELETE FROM listings WHERE id = $1', [req.params.id]);
    res.json({ success: true, message: 'Listing deleted successfully.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error deleting listing.' });
  }
};

// GET /api/listings/:id/requests  (farmer views requests on listing)
const getListingRequests = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT r.*, u.name as retailer_name, u.phone as retailer_phone, u.email as retailer_email, u.location as retailer_location
       FROM requests r JOIN users u ON r.retailer_id = u.id
       WHERE r.listing_id = $1 AND r.farmer_id = $2
       ORDER BY r.created_at DESC`,
      [req.params.id, req.user.id]
    );
    res.json({ success: true, requests: result.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error fetching requests.' });
  }
};

// GET /api/listings/farmer/all-requests  (all requests across all farmer listings)
const getAllFarmerRequests = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT r.*, l.crop_name, l.unit, l.price_per_unit,
       u.name as retailer_name, u.phone as retailer_phone, u.email as retailer_email, u.location as retailer_location
       FROM requests r
       JOIN listings l ON r.listing_id = l.id
       JOIN users u ON r.retailer_id = u.id
       WHERE r.farmer_id = $1
       ORDER BY r.created_at DESC`,
      [req.user.id]
    );
    res.json({ success: true, requests: result.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error fetching requests.' });
  }
};

// PATCH /api/listings/requests/:requestId/respond
const respondToRequest = async (req, res) => {
  try {
    const { status } = req.body;
    if (!['accepted', 'rejected'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Status must be accepted or rejected.' });
    }

    const request = await pool.query(
      'SELECT r.*, l.crop_name FROM requests r JOIN listings l ON r.listing_id = l.id WHERE r.id = $1 AND r.farmer_id = $2',
      [req.params.requestId, req.user.id]
    );
    if (request.rows.length === 0) return res.status(404).json({ success: false, message: 'Request not found or unauthorized.' });

    const req_data = request.rows[0];
    await pool.query('UPDATE requests SET status = $1 WHERE id = $2', [status, req.params.requestId]);

    const farmer = await pool.query('SELECT name FROM users WHERE id = $1', [req.user.id]);
    const emoji = status === 'accepted' ? '✅' : '❌';
    const contactMsg = status === 'accepted' ? ' You can now contact the farmer.' : '';

    await pool.query(
      `INSERT INTO notifications (user_id, title, message, type, reference_id, reference_type)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [req_data.retailer_id, `${emoji} Request ${status.charAt(0).toUpperCase() + status.slice(1)}`,
       `Your request for ${req_data.crop_name} has been ${status} by ${farmer.rows[0].name}.${contactMsg}`,
       status === 'accepted' ? 'success' : 'warning', req.params.requestId, 'request']
    );

    res.json({ success: true, message: `Request ${status} successfully!` });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error responding to request.' });
  }
};

// PATCH /api/listings/bids/:bidId/respond
const respondToBid = async (req, res) => {
  try {
    const { status } = req.body;
    if (!['accepted', 'rejected'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Status must be accepted or rejected.' });
    }

    const bid = await pool.query(
      'SELECT b.*, l.crop_name FROM bids b JOIN listings l ON b.listing_id = l.id WHERE b.id = $1 AND b.farmer_id = $2',
      [req.params.bidId, req.user.id]
    );
    if (bid.rows.length === 0) return res.status(404).json({ success: false, message: 'Bid not found or unauthorized.' });

    const bid_data = bid.rows[0];
    await pool.query('UPDATE bids SET status = $1 WHERE id = $2', [status, req.params.bidId]);

    const emoji = status === 'accepted' ? '🎉' : '❌';
    await pool.query(
      `INSERT INTO notifications (user_id, title, message, type, reference_id, reference_type)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [bid_data.retailer_id, `${emoji} Bid ${status.charAt(0).toUpperCase() + status.slice(1)}`,
       `Your bid of ₹${bid_data.bid_amount}/unit on ${bid_data.crop_name} has been ${status}.`,
       status === 'accepted' ? 'success' : 'warning', req.params.bidId, 'bid']
    );

    res.json({ success: true, message: `Bid ${status} successfully!` });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error responding to bid.' });
  }
};

module.exports = {
  createListing, getMyListings, getListingById, updateListingStatus,
  deleteListing, getListingRequests, getAllFarmerRequests, respondToRequest, respondToBid
};
