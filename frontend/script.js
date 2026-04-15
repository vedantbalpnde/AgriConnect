// AgriConnect - Core JavaScript
// Handles Authentication, API Interactions, and UI Updates

const BACKEND_PORT = 5001;
const API_BASE_URL = (() => {
    if (window.location.protocol === 'file:') {
        return `http://localhost:${BACKEND_PORT}/api`;
    }
    const currentPort = parseInt(window.location.port, 10);
    if (currentPort && currentPort !== BACKEND_PORT) {
        return `http://localhost:${BACKEND_PORT}/api`;
    }
    return '/api';
})();
let currentUser = null;
let token = localStorage.getItem('agriconnect_token');

// --- INITIALIZATION ---
document.addEventListener('DOMContentLoaded', () => {
    // Check if we are on a dashboard page and need auth
    if (window.location.pathname.includes('dashboard')) {
        checkAuth();
    }

    // Attach form listeners if they exist
    initFormListeners();
    
    // If on dashboard, load initial data
    if (window.location.pathname.includes('dashboard')) {
        loadDashboardData();
        // Start polling for notifications every 30 seconds
        setInterval(fetchNotifications, 30000);
    }
});

// --- AUTHENTICATION ---

async function checkAuth() {
    if (!token) {
        window.location.href = 'login.html';
        return;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/auth/me`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const data = await response.json();

        if (data.success) {
            currentUser = data.user;
            updateUserUI();
            
            // Redirect if on wrong dashboard
            const path = window.location.pathname;
            if (currentUser.role === 'farmer' && path.includes('retailer')) {
                window.location.href = 'dashboard-farmer.html';
            } else if (currentUser.role === 'retailer' && path.includes('farmer')) {
                window.location.href = 'dashboard-retailer.html';
            }
        } else {
            logout();
        }
    } catch (err) {
        console.error('Auth check failed:', err);
        logout();
    }
}

function updateUserUI() {
    if (!currentUser) return;
    
    const nameEls = document.querySelectorAll('#user-display-name, #hello-name');
    nameEls.forEach(el => el.innerText = currentUser.name);
    
    const initialsEl = document.getElementById('user-initials');
    if (initialsEl) {
        const initials = currentUser.name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2);
        initialsEl.innerText = initials;
    }

    // Populate profile form if it exists
    const profileName = document.getElementById('profile-name') || document.getElementById('r-profile-name');
    if (profileName) {
        if (currentUser.role === 'farmer') {
            document.getElementById('profile-name').value = currentUser.name;
            document.getElementById('profile-phone').value = currentUser.phone || '';
            document.getElementById('profile-city').value = currentUser.location || '';
            document.getElementById('profile-state').value = currentUser.state || '';
            document.getElementById('profile-land').value = currentUser.land_size || '';
            document.getElementById('profile-soil').value = currentUser.soil_type || 'loamy';
        } else {
            document.getElementById('r-profile-name').value = currentUser.name;
            document.getElementById('r-profile-phone').value = currentUser.phone || '';
            document.getElementById('r-profile-location').value = currentUser.location || '';
        }
    }
}

function logout() {
    localStorage.removeItem('agriconnect_token');
    window.location.href = 'login.html';
}

function initFormListeners() {
    // Login Form
    const loginForm = document.getElementById('login-form');
    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('login-email').value;
            const password = document.getElementById('login-password').value;
            
            try {
                const res = await fetch(`${API_BASE_URL}/auth/login`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email, password })
                });
                const data = await res.json();
                
                if (data.success) {
                    localStorage.setItem('agriconnect_token', data.token);
                    showToast('Login successful!', 'success');
                    setTimeout(() => {
                        window.location.href = data.user.role === 'farmer' ? 'dashboard-farmer.html' : 'dashboard-retailer.html';
                    }, 1000);
                } else {
                    showToast(data.message, 'error');
                }
            } catch (err) {
                showToast('Server connection failed', 'error');
            }
        });
    }

    // Signup Form
    const signupForm = document.getElementById('signup-form');
    if (signupForm) {
        signupForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const role = window.selectedRole; // global from login.html logic
            const payload = {
                name: document.getElementById('signup-name').value,
                email: document.getElementById('signup-email').value,
                password: document.getElementById('signup-password').value,
                phone: document.getElementById('signup-phone').value,
                location: document.getElementById('signup-location').value,
                role: role
            };

            if (role === 'farmer') {
                payload.land_size = document.getElementById('signup-land').value;
                payload.soil_type = document.getElementById('signup-soil').value;
            }

            try {
                const res = await fetch(`${API_BASE_URL}/auth/signup`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                
                if (!res.ok && res.status >= 500) {
                    throw new Error('Server error occurred');
                }
                
                const data = await res.json();

                if (data.success) {
                    localStorage.setItem('agriconnect_token', data.token);
                    showToast('Account created successfully!', 'success');
                    setTimeout(() => {
                        window.location.href = data.user.role === 'farmer' ? 'dashboard-farmer.html' : 'dashboard-retailer.html';
                    }, 1000);
                } else {
                    showToast(data.message, 'error');
                }
            } catch (err) {
                showToast('Signup failed', 'error');
            }
        });
    }

    // Farmer Profile Update
    const farmerProfileForm = document.getElementById('profile-form');
    if (farmerProfileForm) {
        farmerProfileForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const payload = {
                name: document.getElementById('profile-name').value,
                phone: document.getElementById('profile-phone').value,
                location: document.getElementById('profile-city').value,
                state: document.getElementById('profile-state').value,
                land_size: document.getElementById('profile-land').value,
                soil_type: document.getElementById('profile-soil').value
            };
            updateProfile(payload);
        });
    }

    // Retailer Profile Update
    const retailerProfileForm = document.getElementById('retailer-profile-form');
    if (retailerProfileForm) {
        retailerProfileForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const payload = {
                name: document.getElementById('r-profile-name').value,
                phone: document.getElementById('r-profile-phone').value,
                location: document.getElementById('r-profile-location').value
            };
            updateProfile(payload);
        });
    }

    // Create Listing Form
    const listingForm = document.getElementById('create-listing-form');
    if (listingForm) {
        listingForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const payload = {
                crop_name: document.getElementById('list-crop-name').value,
                quantity: document.getElementById('list-qty').value,
                unit: document.getElementById('list-unit').value,
                price_per_unit: document.getElementById('list-price').value,
                description: document.getElementById('list-desc').value
            };

            try {
                const res = await apiFetch('/listings/create', {
                    method: 'POST',
                    body: JSON.stringify(payload)
                });
                if (res.success) {
                    showToast('Listing published successfully!', 'success');
                    closeModal('create-listing-modal');
                    loadMyListings(); // refresh
                    loadFarmerStats();
                    listingForm.reset();
                }
            } catch (err) {
                showToast('Failed to create listing', 'error');
            }
        });
    }

    // Purchase Request Form (Retailer)
    const purchReqForm = document.getElementById('purchase-request-form');
    if (purchReqForm) {
        purchReqForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const isBid = document.getElementById('tab-bid-buy').classList.contains('active');
            const listingId = document.getElementById('buy-listing-id').value;
            const qty = document.getElementById('buy-qty').value;
            const msg = document.getElementById('buy-message').value;

            try {
                let res;
                if (isBid) {
                    const amount = document.getElementById('bid-amount').value;
                    res = await apiFetch('/retailer/place-bid', {
                        method: 'POST',
                        body: JSON.stringify({ listing_id: listingId, bid_amount: amount, quantity: qty, message: msg })
                    });
                } else {
                    const price = document.getElementById('buy-price').value;
                    res = await apiFetch('/retailer/send-request', {
                        method: 'POST',
                        body: JSON.stringify({ listing_id: listingId, quantity_requested: qty, offered_price: price, message: msg })
                    });
                }

                if (res.success) {
                    showToast(isBid ? 'Bid placed!' : 'Request sent!', 'success');
                    closeModal('request-modal');
                    browseCrops(); // Refresh listing to show updated bid count
                }
            } catch (err) {
                showToast('Request failed', 'error');
            }
        });
    }
}

async function updateProfile(payload) {
    try {
        const res = await apiFetch('/profile/update', {
            method: 'PUT',
            body: JSON.stringify(payload)
        });
        if (res.success) {
            currentUser = res.profile;
            updateUserUI();
            showToast('Profile updated!', 'success');
        }
    } catch (err) {
        showToast('Update failed', 'error');
    }
}

// --- API WRAPPER ---
async function apiFetch(endpoint, options = {}) {
    const headers = {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
    };
    
    try {
        const response = await fetch(`${API_BASE_URL}${endpoint}`, {
            ...options,
            headers: { ...headers, ...options.headers }
        });
        
        if (response.status === 401) {
            logout();
            return { success: false, message: 'Unauthorized' };
        }
        
        return await response.json();
    } catch (err) {
        console.error(`API Error (${endpoint}):`, err);
        throw err;
    }
}

// --- UI HELPERS ---

function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast ${type} show`;
    
    const icon = type === 'success' ? '✅' : (type === 'error' ? '❌' : (type === 'warning' ? '⚠️' : 'ℹ️'));
    
    toast.innerHTML = `
        <span class="toast-icon">${icon}</span>
        <div class="toast-msg">${message}</div>
    `;
    
    container.appendChild(toast);
    
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

function openModal(modalId) {
    document.getElementById(modalId).classList.add('open');
}

function closeModal(modalId) {
    document.getElementById(modalId).classList.remove('open');
}

function switchDashboardTab(tabId) {
    // Update Sidebar
    const navItems = document.querySelectorAll('.nav-item');
    navItems.forEach(item => item.classList.remove('active'));
    
    // Find item that matches or has similar text
    const targetItem = Array.from(navItems).find(item => {
        const onClick = item.getAttribute('onclick');
        return onClick && (onClick === `switchDashboardTab('${tabId}')` || onClick.includes(`'${tabId}'`));
    });
    if (targetItem) targetItem.classList.add('active');

    // Update Panels
    const panels = document.querySelectorAll('.tab-panel');
    panels.forEach(p => p.classList.remove('active'));
    document.getElementById(`tab-${tabId}`).classList.add('active');

    // Update Title
    const titles = {
        'overview': 'Dashboard Overview',
        'market': 'Market Price Tracker',
        'recommendation': 'Smart Recommendations',
        'calculator': 'Profit Calculator',
        'lifecycle': 'Crop Lifecycle',
        'listings': 'My Listings',
        'requests': 'Buyer Requests',
        'profile': 'My Profile',
        'browse': 'Browse Crops',
        'my-requests': 'My Purchase Requests',
        'my-bids': 'My Bids'
    };
    const titleEl = document.getElementById('page-title');
    if (titleEl) titleEl.innerText = titles[tabId] || 'Dashboard';

    // Reload specific tab data
    if (tabId === 'market') loadMarketPrices();
    if (tabId === 'listings') loadMyListings();
    if (tabId === 'requests') loadFarmerRequests();
    if (tabId === 'browse') browseCrops();
    if (tabId === 'my-requests') loadRetailerRequests();
    if (tabId === 'my-bids') loadRetailerBids();
    if (tabId === 'recommendation') {
        if (currentUser.soil_type) document.getElementById('reco-soil').value = currentUser.soil_type;
        if (currentUser.location) document.getElementById('reco-location').value = currentUser.location;
    }
}

// --- DATA LOADING ---

async function loadDashboardData() {
    fetchNotifications();
    loadWeather();
    loadMarketPrices(); // Load market prices for alerts/overview
    
    if (currentUser.role === 'farmer') {
        loadFarmerStats();
        initPriceChart();
        loadLifecycle('Wheat');
    } else {
        loadRetailerStats();
        initPriceChart(); 
        loadRecentCrops();
    }
}

async function loadFarmerStats() {
    try {
        const res = await apiFetch('/farmer/dashboard-stats');
        if (res.success) {
            document.getElementById('stats-active-listings').innerText = res.stats.activeListings;
            document.getElementById('stats-total-value').innerText = `₹${res.stats.totalValue.toLocaleString()}`;
            document.getElementById('stats-pending-requests').innerText = res.stats.pendingRequests;
            document.getElementById('stats-bids').innerText = res.stats.activeBids;
            
            if (res.stats.pendingRequests > 0) {
                document.getElementById('request-dot').classList.remove('hidden');
            }
        }
    } catch (err) {
        console.error('Failed to load farmer stats:', err);
    }
}

async function loadRetailerStats() {
    try {
        const res = await apiFetch('/retailer/dashboard-stats');
        if (res.success) {
            document.getElementById('stats-total-requests').innerText = res.stats.totalRequests;
            document.getElementById('stats-active-bids').innerText = res.stats.activeBids;
            document.getElementById('stats-accepted').innerText = '0'; // placeholder logic
            document.getElementById('stats-notifs').innerText = res.stats.unreadNotifications;
        }
    } catch (err) {
        console.error('Failed to load retailer stats:', err);
    }
}

async function loadWeather() {
    try {
        const res = await apiFetch(`/farmer/weather?location=${currentUser.location || ''}`);
        if (res.success) {
            const w = res.weather;
            document.getElementById('weather-location').innerText = w.location;
            document.getElementById('weather-temp').innerText = `${w.temperature}°C`;
            document.getElementById('weather-icon').innerText = w.icon;
            document.getElementById('weather-condition').innerText = w.condition;
            document.getElementById('weather-advice').innerText = w.farmingAdvice;
            document.getElementById('weather-humidity').innerText = `${w.humidity}%`;
            document.getElementById('weather-wind').innerText = `${w.windSpeed} km/h`;
        }
    } catch (err) {
        console.error('Failed to load weather:', err);
    }
}

// --- DASHBOARD FEATURE LOGIC ---

async function loadMarketPrices() {
    const listEl = document.getElementById('market-prices-list') || document.getElementById('retailer-market-prices');
    if (!listEl) return;

    try {
        const res = await apiFetch('/farmer/market-prices');
        if (res.success) {
            listEl.innerHTML = `
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>Crop</th>
                            <th>Current Price</th>
                            <th>Change (%)</th>
                            <th>Mandi / Location</th>
                            <th>Updated</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${res.data.map(p => `
                            <tr>
                                <td>
                                    <div class="crop-cell">
                                        <div class="crop-icon">🌾</div>
                                        <span class="font-semibold">${p.crop}</span>
                                    </div>
                                </td>
                                <td><span class="font-bold">₹${p.price.toLocaleString()}</span>/${p.unit}</td>
                                <td>
                                    <span class="price-change ${p.trend}">
                                        ${p.trend === 'up' ? '↑' : (p.trend === 'down' ? '↓' : '•')} ${Math.abs(p.change)}%
                                    </span>
                                </td>
                                <td class="text-secondary">${p.market}</td>
                                <td class="text-xs text-muted">Just now</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            `;

            // If we are on retailer overview, also update alerts
            const alertEl = document.getElementById('retailer-price-alerts');
            if (alertEl) {
                const ups = res.data.filter(x => x.trend === 'up').slice(0, 3);
                alertEl.innerHTML = ups.map(u => `
                    <div class="price-row">
                        <span class="price-crop">${u.crop}</span>
                        <div>
                            <span class="price-value">₹${u.price}</span>
                            <span class="price-change up">↑ ${u.change}%</span>
                        </div>
                    </div>
                `).join('');
            }
        }
    } catch (err) {
        console.error('Failed to load market prices:', err);
    }
}

async function getRecommendations() {
    const soil = document.getElementById('reco-soil').value;
    const season = document.getElementById('reco-season').value;
    const locationField = document.getElementById('reco-location');
    const resultsEl = document.getElementById('recommendation-results');
    const location = locationField?.value.trim() || (currentUser?.location || '');

    resultsEl.innerHTML = '<div class="loading-center"><div class="spinner"></div></div>';

    try {
        const params = new URLSearchParams({ soil_type: soil, season, location }).toString();
        const res = await apiFetch(`/farmer/crop-recommendation?${params}`);
        if (res.success) {
            const summary = res.location ? `<div class="card w-full"><div class="card-body text-sm text-muted">Location: ${res.location}</div></div>` : '';
            resultsEl.innerHTML = summary + res.recommendations.map(r => `
                <div class="card w-full">
                    <div class="card-body">
                        <div class="flex-between">
                            <div class="flex gap-4">
                                <div class="reco-icon">${r.icon}</div>
                                <div>
                                    <h4 class="reco-name">${r.name}</h4>
                                    <div class="reco-meta">Water: ${r.waterReq} • Growth: ${r.growthDays} days</div>
                                </div>
                            </div>
                            <div class="text-right">
                                <div class="badge badge-success">${r.suitability}% Match</div>
                                <div class="text-xs text-muted mt-1">ROI: ${r.profitMargin}${r.locationMatch ? ' • Good for your region' : ''}</div>
                            </div>
                        </div>
                        <div class="suitability-bar">
                            <div class="suitability-fill" style="width: ${r.suitability}%"></div>
                        </div>
                    </div>
                </div>
            `).join('');
        }
    } catch (err) {
        resultsEl.innerHTML = '<div class="alert alert-error">Failed to fetch suggestions</div>';
    }
}

async function calculateProfit() {
    const crop = document.getElementById('calc-crop').value;
    const land = document.getElementById('calc-land').value;
    const budget = document.getElementById('calc-budget').value;
    const resultEl = document.getElementById('calculator-result');

    if (!land || !budget) {
        showToast('Please enter land size and budget', 'warning');
        return;
    }

    resultEl.innerHTML = '<div class="loading-center"><div class="spinner"></div></div>';

    try {
        const res = await apiFetch('/farmer/profit-calculator', {
            method: 'POST',
            body: JSON.stringify({ crop_name: crop, land_size: land, budget: budget })
        });

        if (res.success) {
            const d = res.data;
            resultEl.innerHTML = `
                <div class="profit-result ${!d.isProfit ? 'loss' : ''}">
                    <div class="flex-between">
                        <div>
                            <div class="text-sm font-semibold opacity-70">Estimated Profit</div>
                            <div class="profit-main ${!d.isProfit ? 'loss' : ''}">₹${Math.abs(d.profit).toLocaleString()}</div>
                        </div>
                        <div class="text-right">
                            <div class="badge ${d.isProfit ? 'badge-success' : 'badge-danger'}">${d.roi}% ROI</div>
                            <div class="text-xs mt-1" style="opacity:0.8">₹${d.profitPerAcre.toLocaleString()} per acre</div>
                        </div>
                    </div>
                    
                    <div class="divider" style="background: rgba(0,0,0,0.1)"></div>
                    
                    <h5 class="mb-3">Cost Breakdown</h5>
                    <div class="profit-breakdown">
                        <div class="breakdown-item">
                            <div class="b-label">Seeds</div>
                            <div class="b-value">₹${d.breakdown.seedCost.toLocaleString()}</div>
                        </div>
                        <div class="breakdown-item">
                            <div class="b-label">Fertilizers</div>
                            <div class="b-value">₹${d.breakdown.fertilizerCost.toLocaleString()}</div>
                        </div>
                        <div class="breakdown-item">
                            <div class="b-label">Labor</div>
                            <div class="b-value">₹${d.breakdown.laborCost.toLocaleString()}</div>
                        </div>
                        <div class="breakdown-item">
                            <div class="b-label">Irrigation</div>
                            <div class="b-value">₹${d.breakdown.irrigationCost.toLocaleString()}</div>
                        </div>
                    </div>
                    
                    <div class="mt-4 flex-between text-sm font-bold">
                        <span>Total Investment: ₹${d.breakdown.totalCost.toLocaleString()}</span>
                        <span>Exp. Yield: ${d.totalYield} quintals</span>
                    </div>
                </div>
            `;
        }
    } catch (err) {
        console.error('Profit calculation failed:', err);
        showToast('Calculation failed', 'error');
    }
}

async function loadLifecycle(crop) {
    const timelineEl = document.getElementById('lifecycle-timeline');
    if (!timelineEl) return;
    
    timelineEl.innerHTML = '<div class="loading-center"><div class="spinner"></div></div>';
    
    try {
        const res = await apiFetch(`/farmer/crop-lifecycle?crop_name=${crop}`);
        if (res.success) {
            timelineEl.innerHTML = res.stages.map(s => `
                <div class="timeline-item">
                    <div class="timeline-dot ${s.status}">
                        ${s.status === 'complete' ? '✓' : ''}
                    </div>
                    <div class="timeline-content ${s.status === 'active' ? 'active-stage' : ''}">
                        <div class="flex-between">
                            <span class="timeline-stage">${s.stage}</span>
                            <span class="timeline-days">Day ${s.days}</span>
                        </div>
                        <p class="text-sm p-1">${s.description || 'Estimated stage details'}</p>
                    </div>
                </div>
            `).join('');
        }
    } catch (err) {
        console.error('Failed to load lifecycle:', err);
    }
}

// --- LISTINGS & MARKETPLACE ---

async function loadMyListings() {
    const grid = document.getElementById('my-listings-grid');
    if (!grid) return;
    
    grid.innerHTML = '<div class="loading-center"><div class="spinner"></div></div>';
    
    try {
        const res = await apiFetch('/listings/my-listings');
        if (res.success) {
            if (res.listings.length === 0) {
                grid.innerHTML = '<div class="card w-full col-span-3 empty-state"><div class="empty-icon">📦</div><h4>No listings yet</h4><p>Create your first crop listing to start selling.</p></div>';
                return;
            }
            
            grid.innerHTML = res.listings.map(l => `
                <div class="listing-card">
                    <div class="listing-card-header">
                        <div class="crop-emoji">🌾</div>
                        <div class="badge ${l.status === 'active' ? 'badge-success' : 'badge-secondary'}">${l.status}</div>
                    </div>
                    <div class="listing-card-body">
                        <h4 class="mb-1">${l.crop_name}</h4>
                        <div class="listing-price">₹${l.price_per_unit.toLocaleString()}<span>/${l.unit}</span></div>
                        <div class="listing-meta">
                            <div class="listing-meta-item">📦 Total: ${l.quantity} ${l.unit}</div>
                            <div class="listing-meta-item">📩 Requests: ${l.pending_requests} pending</div>
                            <div class="listing-meta-item">💰 High Bid: ₹${l.highest_bid || '--'}</div>
                        </div>
                    </div>
                    <div class="listing-card-footer">
                        <button class="btn btn-secondary btn-sm" onclick="showListingDetails(${l.id})">Details</button>
                        <button class="btn btn-danger btn-sm" onclick="deleteListing(${l.id})">Delete</button>
                    </div>
                </div>
            `).join('');
        }
    } catch (err) {
        console.error('Failed to load my listings:', err);
    }
}

async function browseCrops() {
    const grid = document.getElementById('marketplace-grid') || document.getElementById('recent-crops-grid');
    if (!grid) return;

    const search = document.getElementById('browse-search')?.value || '';
    const state = document.getElementById('filter-state')?.value || '';
    const quality = document.getElementById('filter-quality')?.value || '';

    try {
        const res = await apiFetch(`/retailer/browse-crops?crop_name=${search}&state=${state}&quality=${quality}`);
        if (res.success) {
            if (res.listings.length === 0) {
                grid.innerHTML = '<div class="card w-full empty-state"><div class="empty-icon">🔍</div><h4>No crops found</h4><p>Try searching with different keywords.</p></div>';
                return;
            }

            grid.innerHTML = res.listings.map(l => `
                <div class="listing-card">
                    <div class="listing-card-header">
                        <div class="crop-emoji">🌾</div>
                        ${l.quality === 'premium' ? '<span class="badge badge-premium">Premium</span>' : ''}
                    </div>
                    <div class="listing-card-body">
                        <h4 class="mb-1">${l.crop_name}</h4>
                        <div class="listing-price">₹${l.price_per_unit.toLocaleString()}<span>/${l.unit}</span></div>
                        <div class="listing-meta">
                            <div class="listing-meta-item">🧑‍🌾 Farmer: ${l.farmer_name}</div>
                            <div class="listing-meta-item">📍 Location: ${l.location}, ${l.state}</div>
                            <div class="listing-meta-item">📦 Stock: ${l.quantity} ${l.unit}</div>
                            <div class="listing-meta-item">⚡ Bids: ${l.bid_count} • High: ₹${l.highest_bid || '--'}</div>
                        </div>
                    </div>
                    <div class="listing-card-footer">
                        <button class="btn btn-primary w-full" onclick="openRequestModal(${JSON.stringify(l).replace(/"/g, '&quot;')})">Interested / Bid</button>
                    </div>
                </div>
            `).join('');
        }
    } catch (err) {
        console.error('Failed to browse crops:', err);
    }
}

async function loadRecentCrops() {
    const grid = document.getElementById('recent-crops-grid');
    if (!grid) return;
    
    try {
        const res = await apiFetch('/retailer/browse-crops?limit=3');
        if (res.success) {
            if (res.listings.length === 0) {
                 grid.innerHTML = '<p class="text-center text-muted">No recent crops available.</p>';
                 return;
            }
            grid.innerHTML = res.listings.map(l => `
                 <div class="card p-3 flex gap-4">
                    <div class="crop-icon" style="background:var(--primary-pale); border-radius:12px; height:50px; width:50px; display:flex; align-items:center; justify-content:center; font-size:1.5rem">🌾</div>
                    <div class="flex-1">
                        <div class="flex-between">
                            <span class="font-bold">${l.crop_name}</span>
                            <span class="text-green font-bold">₹${l.price_per_unit}</span>
                        </div>
                        <div class="text-xs text-muted mt-1">${l.location}, ${l.state} • ${l.quantity}${l.unit} avail.</div>
                    </div>
                 </div>
            `).join('');
        }
    } catch (err) {
        console.error('Failed to load recent crops:', err);
    }
}

function openRequestModal(listing) {
    const previewEl = document.getElementById('request-listing-preview');
    previewEl.innerHTML = `
        <div class="flex-between">
            <div>
                <h4 class="mb-1">${listing.crop_name}</h4>
                <div class="text-sm text-muted">Seller: ${listing.farmer_name}</div>
            </div>
            <div class="text-right">
                <div class="font-bold text-green">₹${listing.price_per_unit}/${listing.unit}</div>
                <div class="text-xs">Stock: ${listing.quantity} ${listing.unit}</div>
            </div>
        </div>
    `;
    
    document.getElementById('buy-listing-id').value = listing.id;
    document.getElementById('buy-qty').value = listing.quantity;
    document.getElementById('buy-price').value = listing.price_per_unit;
    
    // Switch to request mode by default
    switchRequestMode('request');
    openModal('request-modal');
}

function switchRequestMode(mode) {
    const tabReq = document.getElementById('tab-request-buy');
    const tabBid = document.getElementById('tab-bid-buy');
    const priceGroup = document.getElementById('offered-price-group');
    const bidGroup = document.getElementById('bid-amount-group');
    const submitBtn = document.getElementById('buy-submit-btn');

    if (mode === 'request') {
        tabReq.classList.add('active');
        tabBid.classList.remove('active');
        priceGroup.classList.remove('hidden');
        bidGroup.classList.add('hidden');
        submitBtn.innerText = 'Send Purchase Request';
    } else {
        tabBid.classList.add('active');
        tabReq.classList.remove('active');
        bidGroup.classList.remove('hidden');
        priceGroup.classList.add('hidden');
        submitBtn.innerText = 'Place Best Bid';
    }
}

// --- REQUESTS & BIDS MANAGEMENT ---

async function loadFarmerRequests() {
    const container = document.getElementById('all-requests-list');
    if (!container) return;
    
    container.innerHTML = '<div class="loading-center"><div class="spinner"></div></div>';
    
    try {
        const res = await apiFetch('/listings/farmer/all-requests');
        if (res.success) {
            if (res.requests.length === 0) {
                container.innerHTML = '<div class="empty-state"><div class="empty-icon">📩</div><h4>No buyer requests yet</h4></div>';
                return;
            }

            container.innerHTML = `
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>Crop</th>
                            <th>Retailer</th>
                            <th>Quantity</th>
                            <th>Offered Price</th>
                            <th>Status</th>
                            <th>Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${res.requests.map(r => `
                            <tr>
                                <td><span class="font-semibold">${r.crop_name}</span></td>
                                <td>
                                    <div class="font-bold">${r.retailer_name}</div>
                                    <div class="text-xs text-muted">${r.retailer_phone || ''}</div>
                                </td>
                                <td>${r.quantity_requested} ${r.unit}</td>
                                <td>₹${r.offered_price || '--'}</td>
                                <td><span class="badge ${r.status === 'pending' ? 'badge-warning' : (r.status === 'accepted' ? 'badge-success' : 'badge-danger')}">${r.status}</span></td>
                                <td>
                                    ${r.status === 'pending' ? `
                                        <div class="flex gap-2">
                                            <button class="btn btn-primary btn-sm" onclick="respondToRequest(${r.id}, 'accepted')">Accept</button>
                                            <button class="btn btn-secondary btn-sm" onclick="respondToRequest(${r.id}, 'rejected')">Reject</button>
                                        </div>
                                    ` : '<span class="text-muted">Processed</span>'}
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            `;
        }
    } catch (err) {
        console.error('Failed to load farmer requests:', err);
    }
}

async function respondToRequest(reqId, status) {
    try {
        const res = await apiFetch(`/listings/requests/${reqId}/respond`, {
            method: 'PATCH',
            body: JSON.stringify({ status })
        });
        if (res.success) {
            showToast(`Request ${status}!`, 'success');
            loadFarmerRequests();
            loadFarmerStats();
        }
    } catch (err) {
        console.error('Failed to respond to request:', err);
    }
}

async function loadRetailerRequests() {
    const list = document.getElementById('retailer-requests-list');
    if (!list) return;

    try {
        const res = await apiFetch('/retailer/my-requests');
        if (res.success) {
            list.innerHTML = `
                <table class="data-table">
                    <thead><tr><th>Crop</th><th>Farmer</th><th>Qty</th><th>Price</th><th>Status</th></tr></thead>
                    <tbody>
                        ${res.requests.map(r => `
                            <tr>
                                <td>${r.crop_name}</td>
                                <td>${r.farmer_name} ${r.status === 'accepted' ? `<br><small class="text-green">${r.farmer_phone}</small>` : ''}</td>
                                <td>${r.quantity_requested} ${r.unit}</td>
                                <td>₹${r.offered_price || r.price_per_unit}</td>
                                <td><span class="badge ${r.status === 'pending' ? 'badge-warning' : (r.status === 'accepted' ? 'badge-success' : 'badge-danger')}">${r.status}</span></td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            `;
        }
    } catch (err) {
        console.error('Failed to load retailer requests:', err);
    }
}

async function loadRetailerBids() {
    const list = document.getElementById('retailer-bids-list');
    if (!list) return;

    try {
        const res = await apiFetch('/retailer/my-bids');
        if (res.success) {
             list.innerHTML = `
                <table class="data-table">
                    <thead><tr><th>Crop</th><th>Farmer</th><th>My Bid</th><th>Market Price</th><th>Status</th></tr></thead>
                    <tbody>
                        ${res.bids.map(b => `
                            <tr>
                                <td>${b.crop_name}</td>
                                <td>${b.farmer_name}</td>
                                <td><span class="font-bold text-green">₹${b.bid_amount}</span></td>
                                <td>₹${b.price_per_unit}</td>
                                <td><span class="badge ${b.status === 'active' ? 'badge-warning' : (b.status === 'accepted' ? 'badge-success' : 'badge-secondary')}">${b.status}</span></td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            `;
        }
    } catch (err) {
        console.error('Failed to load retailer bids:', err);
    }
}

// --- NOTIFICATIONS ---

async function fetchNotifications() {
    try {
        const res = await apiFetch('/notifications');
        if (res.success) {
            const count = res.unreadCount;
            const badge = document.getElementById('notif-count');
            if (badge) {
                if (count > 0) {
                    badge.innerText = count;
                    badge.classList.remove('hidden');
                } else {
                    badge.classList.add('hidden');
                }
            }

            const container = document.getElementById('notif-list-container');
            if (container) {
                if (res.notifications.length === 0) {
                    container.innerHTML = '<p class="text-center text-muted p-6">No notifications</p>';
                } else {
                    container.innerHTML = res.notifications.map(n => `
                        <div class="notif-item ${!n.is_read ? 'unread' : ''}" onclick="markNotifRead(${n.id})">
                            <div class="notif-dot ${n.type}"></div>
                            <div class="notif-body">
                                <div class="notif-title">${n.title}</div>
                                <div class="notif-msg">${n.message}</div>
                                <div class="notif-time">${formatTimeAgo(n.created_at)}</div>
                            </div>
                        </div>
                    `).join('');
                }
            }
        }
    } catch (err) {
        console.error('Failed to fetch notifications:', err);
    }
}

async function markNotifRead(id) {
    try {
        await apiFetch(`/notifications/${id}/read`, { method: 'PATCH' });
        fetchNotifications();
    } catch (err) {
        console.error('Failed to mark notification as read:', err);
    }
}

async function markAllNotificationsRead() {
    try {
        await apiFetch('/notifications/read-all', { method: 'PATCH' });
        fetchNotifications();
        showToast('All marked as read');
    } catch (err) {
        console.error('Failed to mark all notifications as read:', err);
    }
}

function toggleNotifications() {
    document.getElementById('notification-panel').classList.toggle('hidden');
}

// --- UTILS ---

function formatTimeAgo(dateStr) {
    const diff = new Date() - new Date(dateStr);
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    return `${Math.floor(hours / 24)}d ago`;
}

function initPriceChart() {
    const canvas = document.getElementById('priceChart') || document.getElementById('retailerPriceChart');
    if (!canvas) return;
    
    // Ensure Chart.js is loaded
    if (typeof Chart === 'undefined') {
        console.warn('Chart.js not loaded yet, retrying in 500ms...');
        setTimeout(initPriceChart, 500);
        return;
    }

    const ctx = canvas.getContext('2d');
    
    new Chart(ctx, {
        type: 'line',
        data: {
            labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
            datasets: [{
                label: 'Wheat Price (₹)',
                data: [1950, 2020, 2150, 2280, 2240, 2310],
                borderColor: '#16a34a',
                tension: 0.4,
                fill: true,
                backgroundColor: 'rgba(22, 163, 74, 0.1)'
            }, {
                label: 'Rice Price (₹)',
                data: [3800, 3950, 4100, 4200, 4150, 4280],
                borderColor: '#3b82f6',
                tension: 0.4,
                fill: true,
                backgroundColor: 'rgba(59, 130, 246, 0.1)'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { position: 'bottom' } },
            scales: { y: { beginAtZero: false } }
        }
    });
}
