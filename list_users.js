const pool = require('./backend/db');
pool.query("SELECT id, name, email, role FROM users")
    .then(res => {
        console.log('--- Registered Users ---');
        console.table(res.rows);
        process.exit(0);
    })
    .catch(err => {
        console.error('Error:', err.message);
        process.exit(1);
    });
