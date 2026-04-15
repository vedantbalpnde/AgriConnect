-- AgriConnect Database Schema
-- Run this file to initialize the database

-- Drop existing tables if they exist (for clean setup)
DROP TABLE IF EXISTS notifications CASCADE;
DROP TABLE IF EXISTS bids CASCADE;
DROP TABLE IF EXISTS requests CASCADE;
DROP TABLE IF EXISTS listings CASCADE;
DROP TABLE IF EXISTS crops CASCADE;
DROP TABLE IF EXISTS users CASCADE;

-- Users Table
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('farmer', 'retailer')),
    phone VARCHAR(20),
    location VARCHAR(150),
    state VARCHAR(100),
    land_size DECIMAL(10,2),
    soil_type VARCHAR(50),
    profile_image VARCHAR(255),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Crops Reference Table
CREATE TABLE crops (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    category VARCHAR(50),
    season VARCHAR(50),
    soil_types TEXT[],
    base_price DECIMAL(10,2),
    unit VARCHAR(20) DEFAULT 'quintal',
    description TEXT,
    image_url VARCHAR(255)
);

-- Listings Table (Farmer's crop listings)
CREATE TABLE listings (
    id SERIAL PRIMARY KEY,
    farmer_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    crop_name VARCHAR(100) NOT NULL,
    quantity DECIMAL(10,2) NOT NULL,
    unit VARCHAR(20) DEFAULT 'quintal',
    price_per_unit DECIMAL(10,2) NOT NULL,
    location VARCHAR(150),
    state VARCHAR(100),
    harvest_date DATE,
    quality VARCHAR(50) DEFAULT 'standard',
    description TEXT,
    status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'sold', 'cancelled', 'pending')),
    images TEXT[],
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Requests Table (Retailer's requests on listings)
CREATE TABLE requests (
    id SERIAL PRIMARY KEY,
    listing_id INTEGER REFERENCES listings(id) ON DELETE CASCADE,
    retailer_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    farmer_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    quantity_requested DECIMAL(10,2) NOT NULL,
    offered_price DECIMAL(10,2),
    message TEXT,
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected', 'completed')),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Bids Table
CREATE TABLE bids (
    id SERIAL PRIMARY KEY,
    listing_id INTEGER REFERENCES listings(id) ON DELETE CASCADE,
    retailer_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    farmer_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    bid_amount DECIMAL(10,2) NOT NULL,
    quantity DECIMAL(10,2),
    message TEXT,
    status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'accepted', 'rejected', 'withdrawn')),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Notifications Table
CREATE TABLE notifications (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    message TEXT NOT NULL,
    type VARCHAR(50) DEFAULT 'info' CHECK (type IN ('info', 'success', 'warning', 'error', 'bid', 'request')),
    is_read BOOLEAN DEFAULT FALSE,
    reference_id INTEGER,
    reference_type VARCHAR(50),
    created_at TIMESTAMP DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX idx_listings_farmer ON listings(farmer_id);
CREATE INDEX idx_listings_status ON listings(status);
CREATE INDEX idx_listings_crop ON listings(crop_name);
CREATE INDEX idx_requests_listing ON requests(listing_id);
CREATE INDEX idx_requests_retailer ON requests(retailer_id);
CREATE INDEX idx_requests_farmer ON requests(farmer_id);
CREATE INDEX idx_bids_listing ON bids(listing_id);
CREATE INDEX idx_notifications_user ON notifications(user_id);
CREATE INDEX idx_notifications_read ON notifications(is_read);

-- Sample crop data
INSERT INTO crops (name, category, season, soil_types, base_price, unit, description) VALUES
('Wheat', 'Grain', 'Rabi', ARRAY['loamy', 'clay', 'alluvial'], 2200.00, 'quintal', 'Major food grain crop grown in winter season'),
('Rice', 'Grain', 'Kharif', ARRAY['clay', 'alluvial', 'loamy'], 1950.00, 'quintal', 'Staple food grain grown in monsoon season'),
('Cotton', 'Fiber', 'Kharif', ARRAY['black', 'alluvial'], 6500.00, 'quintal', 'Important fiber crop for textile industry'),
('Sugarcane', 'Cash Crop', 'Zaid', ARRAY['loamy', 'alluvial'], 350.00, 'quintal', 'Major cash crop used for sugar production'),
('Soybean', 'Oilseed', 'Kharif', ARRAY['loamy', 'clay', 'black'], 4200.00, 'quintal', 'Important oilseed and protein crop'),
('Maize', 'Grain', 'Kharif', ARRAY['loamy', 'sandy', 'alluvial'], 1800.00, 'quintal', 'Versatile grain crop used for food and fodder'),
('Tomato', 'Vegetable', 'All Season', ARRAY['loamy', 'sandy'], 1200.00, 'quintal', 'High-value vegetable crop'),
('Potato', 'Vegetable', 'Rabi', ARRAY['loamy', 'sandy', 'alluvial'], 1100.00, 'quintal', 'Major vegetable crop in India'),
('Onion', 'Vegetable', 'Rabi', ARRAY['loamy', 'alluvial'], 2000.00, 'quintal', 'Important condiment crop'),
('Mango', 'Fruit', 'Summer', ARRAY['alluvial', 'loamy', 'laterite'], 4500.00, 'quintal', 'King of fruits, major horticultural crop'),
('Groundnut', 'Oilseed', 'Kharif', ARRAY['sandy', 'loamy', 'red'], 5500.00, 'quintal', 'Major oilseed crop of India'),
('Mustard', 'Oilseed', 'Rabi', ARRAY['loamy', 'clay', 'alluvial'], 5200.00, 'quintal', 'Important Rabi oilseed crop');

-- Sample users (passwords are bcrypt hashed version of 'Password123!')
INSERT INTO users (name, email, password, role, phone, location, state, land_size, soil_type) VALUES
('Ramesh Kumar', 'farmer@agriconnect.com', '$2a$10$2DUwvoyP2bJF5wxBFpNDie14zpOBMxlO8bAh8aClr5UbFUStI8AJu', 'farmer', '9876543210', 'Amritsar', 'Punjab', 5.5, 'loamy'),
('Priya Retailer', 'retailer@agriconnect.com', '$2a$10$2DUwvoyP2bJF5wxBFpNDie14zpOBMxlO8bAh8aClr5UbFUStI8AJu', 'retailer', '9123456780', 'Delhi', 'Delhi', NULL, NULL);

-- Sample listings
INSERT INTO listings (farmer_id, crop_name, quantity, unit, price_per_unit, location, state, harvest_date, quality, description, status) VALUES
(1, 'Wheat', 50, 'quintal', 2300.00, 'Amritsar', 'Punjab', '2026-03-15', 'premium', 'Fresh harvest, grade A quality wheat', 'active'),
(1, 'Rice', 30, 'quintal', 2100.00, 'Amritsar', 'Punjab', '2026-04-01', 'standard', 'Basmati rice, long grain variety', 'active'),
(1, 'Mustard', 20, 'quintal', 5400.00, 'Amritsar', 'Punjab', '2026-02-20', 'premium', 'Cold pressed quality mustard seeds', 'active');

-- Sample notifications
INSERT INTO notifications (user_id, title, message, type, is_read) VALUES
(1, 'Welcome to AgriConnect!', 'Your farmer account has been created successfully. Start by creating your first crop listing.', 'success', false),
(1, 'Market Price Alert', 'Wheat prices have increased by 5% this week. Good time to sell!', 'info', false),
(2, 'Welcome to AgriConnect!', 'Your retailer account is ready. Browse available crop listings and start buying directly from farmers.', 'success', false);

-- Update function for timestamps
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_listings_updated_at BEFORE UPDATE ON listings FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_requests_updated_at BEFORE UPDATE ON requests FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_bids_updated_at BEFORE UPDATE ON bids FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
