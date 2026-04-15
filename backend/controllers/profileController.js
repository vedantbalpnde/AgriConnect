const pool = require('../db');
const bcrypt = require('bcryptjs');

// GET /api/profile
const getProfile = async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, name, email, role, phone, location, state, land_size, soil_type, created_at FROM users WHERE id = $1',
      [req.user.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ success: false, message: 'User not found.' });
    res.json({ success: true, profile: result.rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error fetching profile.' });
  }
};

// PUT /api/profile/update
const updateProfile = async (req, res) => {
  try {
    const { name, phone, location, state, land_size, soil_type } = req.body;

    const result = await pool.query(
      `UPDATE users SET name = COALESCE($1, name), phone = COALESCE($2, phone),
       location = COALESCE($3, location), state = COALESCE($4, state),
       land_size = COALESCE($5, land_size), soil_type = COALESCE($6, soil_type)
       WHERE id = $7
       RETURNING id, name, email, role, phone, location, state, land_size, soil_type`,
      [name || null, phone || null, location || null, state || null, land_size || null, soil_type || null, req.user.id]
    );

    res.json({ success: true, message: 'Profile updated successfully!', profile: result.rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error updating profile.' });
  }
};

// PUT /api/profile/change-password
const changePassword = async (req, res) => {
  try {
    const { current_password, new_password } = req.body;

    if (!current_password || !new_password) {
      return res.status(400).json({ success: false, message: 'Both current and new password are required.' });
    }
    if (new_password.length < 6) {
      return res.status(400).json({ success: false, message: 'New password must be at least 6 characters.' });
    }

    const user = await pool.query('SELECT password FROM users WHERE id = $1', [req.user.id]);
    const isMatch = await bcrypt.compare(current_password, user.rows[0].password);
    if (!isMatch) return res.status(401).json({ success: false, message: 'Current password is incorrect.' });

    const hashed = await bcrypt.hash(new_password, 10);
    await pool.query('UPDATE users SET password = $1 WHERE id = $2', [hashed, req.user.id]);

    res.json({ success: true, message: 'Password changed successfully!' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error changing password.' });
  }
};

module.exports = { getProfile, updateProfile, changePassword };
