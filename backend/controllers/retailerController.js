const pool = require('../db');

// GET /api/retailer/browse-crops
const browseCrops = async (req, res) => {
  try {
    const { crop_name, location, state, min_price, max_price, quality, page = 1, limit = 12 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    let conditions = ["l.status = 'active'", 'l.farmer_id != $1'];
    let params = [req.user.id];
    let idx = 2;

    if (crop_name) { conditions.push(`l.crop_name ILIKE $${idx}`); params.push(`%${crop_name}%`); idx++; }
    if (location) { conditions.push(`l.location ILIKE $${idx}`); params.push(`%${location}%`); idx++; }
    if (state) { conditions.push(`l.state ILIKE $${idx}`); params.push(`%${state}%`); idx++; }
    if (min_price) { conditions.push(`l.price_per_unit >= $${idx}`); params.push(parseFloat(min_price)); idx++; }
    if (max_price) { conditions.push(`l.price_per_unit <= $${idx}`); params.push(parseFloat(max_price)); idx++; }
    if (quality) { conditions.push(`l.quality = $${idx}`); params.push(quality); idx++; }

    const whereClause = conditions.join(' AND ');

    const countResult = await pool.query(
      `SELECT COUNT(*) FROM listings l WHERE ${whereClause}`,
      params
    );

    const result = await pool.query(
      `SELECT l.*, u.name as farmer_name, u.location as farmer_location, u.state as farmer_state, u.phone as farmer_phone,
       (SELECT COUNT(*) FROM bids b WHERE b.listing_id = l.id AND b.status = 'active') as bid_count,
       (SELECT MAX(b.bid_amount) FROM bids b WHERE b.listing_id = l.id AND b.status = 'active') as highest_bid
       FROM listings l
       JOIN users u ON l.farmer_id = u.id
       WHERE ${whereClause}
       ORDER BY l.created_at DESC
       LIMIT $${idx} OFFSET $${idx + 1}`,
      [...params, parseInt(limit), offset]
    );

    res.json({
      success: true,
      total: parseInt(countResult.rows[0].count),
      page: parseInt(page),
      totalPages: Math.ceil(parseInt(countResult.rows[0].count) / parseInt(limit)),
      listings: result.rows
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error browsing crops.' });
  }
};

// POST /api/retailer/send-request
const sendRequest = async (req, res) => {
  try {
    const { listing_id, quantity_requested, offered_price, message } = req.body;
    const retailerId = req.user.id;

    if (!listing_id || !quantity_requested) {
      return res.status(400).json({ success: false, message: 'listing_id and quantity_requested are required.' });
    }

    const listing = await pool.query('SELECT * FROM listings WHERE id = $1 AND status = $2', [listing_id, 'active']);
    if (listing.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Listing not found or no longer active.' });
    }

    const existing = await pool.query(
      'SELECT id FROM requests WHERE listing_id = $1 AND retailer_id = $2 AND status = $3',
      [listing_id, retailerId, 'pending']
    );
    if (existing.rows.length > 0) {
      return res.status(409).json({ success: false, message: 'You already have a pending request for this listing.' });
    }

    const farmerId = listing.rows[0].farmer_id;
    const result = await pool.query(
      `INSERT INTO requests (listing_id, retailer_id, farmer_id, quantity_requested, offered_price, message)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [listing_id, retailerId, farmerId, quantity_requested, offered_price || null, message || null]
    );

    const retailer = await pool.query('SELECT name FROM users WHERE id = $1', [retailerId]);
    await pool.query(
      `INSERT INTO notifications (user_id, title, message, type, reference_id, reference_type)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [farmerId, '📦 New Purchase Request', `${retailer.rows[0].name} has requested ${quantity_requested} ${listing.rows[0].unit} of your ${listing.rows[0].crop_name}.`, 'request', result.rows[0].id, 'request']
    );

    res.status(201).json({ success: true, message: 'Request sent successfully!', request: result.rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error sending request.' });
  }
};

// POST /api/retailer/place-bid
const placeBid = async (req, res) => {
  try {
    const { listing_id, bid_amount, quantity, message } = req.body;
    const retailerId = req.user.id;

    if (!listing_id || !bid_amount) {
      return res.status(400).json({ success: false, message: 'listing_id and bid_amount are required.' });
    }

    const listing = await pool.query('SELECT * FROM listings WHERE id = $1 AND status = $2', [listing_id, 'active']);
    if (listing.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Listing not found or no longer active.' });
    }

    const farmerId = listing.rows[0].farmer_id;

    // Withdraw previous active bid on same listing
    await pool.query(
      `UPDATE bids SET status = 'withdrawn' WHERE listing_id = $1 AND retailer_id = $2 AND status = 'active'`,
      [listing_id, retailerId]
    );

    const result = await pool.query(
      `INSERT INTO bids (listing_id, retailer_id, farmer_id, bid_amount, quantity, message)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [listing_id, retailerId, farmerId, bid_amount, quantity || listing.rows[0].quantity, message || null]
    );

    const retailer = await pool.query('SELECT name FROM users WHERE id = $1', [retailerId]);
    await pool.query(
      `INSERT INTO notifications (user_id, title, message, type, reference_id, reference_type)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [farmerId, '💰 New Bid Received', `${retailer.rows[0].name} placed a bid of ₹${bid_amount}/unit on your ${listing.rows[0].crop_name} listing.`, 'bid', result.rows[0].id, 'bid']
    );

    res.status(201).json({ success: true, message: 'Bid placed successfully!', bid: result.rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error placing bid.' });
  }
};

// GET /api/retailer/my-requests
const getMyRequests = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT r.*, l.crop_name, l.quantity as listing_quantity, l.unit, l.price_per_unit,
       u.name as farmer_name, u.phone as farmer_phone, u.location as farmer_location,
       u.email as farmer_email
       FROM requests r
       JOIN listings l ON r.listing_id = l.id
       JOIN users u ON r.farmer_id = u.id
       WHERE r.retailer_id = $1
       ORDER BY r.created_at DESC`,
      [req.user.id]
    );
    res.json({ success: true, requests: result.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error fetching requests.' });
  }
};

// GET /api/retailer/my-bids
const getMyBids = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT b.*, l.crop_name, l.quantity as listing_quantity, l.unit, l.price_per_unit, l.location,
       u.name as farmer_name
       FROM bids b
       JOIN listings l ON b.listing_id = l.id
       JOIN users u ON b.farmer_id = u.id
       WHERE b.retailer_id = $1
       ORDER BY b.created_at DESC`,
      [req.user.id]
    );
    res.json({ success: true, bids: result.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error fetching bids.' });
  }
};

// GET /api/retailer/dashboard-stats
const getDashboardStats = async (req, res) => {
  try {
    const retailerId = req.user.id;
    const [requests, bids, activeBids, notifications] = await Promise.all([
      pool.query('SELECT COUNT(*) FROM requests WHERE retailer_id = $1', [retailerId]),
      pool.query('SELECT COUNT(*) FROM bids WHERE retailer_id = $1', [retailerId]),
      pool.query('SELECT COUNT(*) FROM bids WHERE retailer_id = $1 AND status = $2', [retailerId, 'active']),
      pool.query('SELECT COUNT(*) FROM notifications WHERE user_id = $1 AND is_read = false', [retailerId])
    ]);
    res.json({
      success: true,
      stats: {
        totalRequests: parseInt(requests.rows[0].count),
        totalBids: parseInt(bids.rows[0].count),
        activeBids: parseInt(activeBids.rows[0].count),
        unreadNotifications: parseInt(notifications.rows[0].count)
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error fetching stats.' });
  }
};

module.exports = { browseCrops, sendRequest, placeBid, getMyRequests, getMyBids, getDashboardStats };
