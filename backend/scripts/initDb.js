const { Client } = require('pg');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

async function initDatabase() {
  // First connect to postgres default db to create our db if needed
  const adminClient = new Client({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT) || 5432,
    database: 'postgres',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'vedant6234',
  });

  try {
    await adminClient.connect();
    console.log('✅ Connected to PostgreSQL');

    // Create database if it doesn't exist
    const dbName = process.env.DB_NAME || 'agriconnect';
    const dbCheck = await adminClient.query(`SELECT 1 FROM pg_database WHERE datname = $1`, [dbName]);
    
    if (dbCheck.rows.length === 0) {
      await adminClient.query(`CREATE DATABASE ${dbName}`);
      console.log(`✅ Database '${dbName}' created`);
    } else {
      console.log(`ℹ️  Database '${dbName}' already exists`);
    }

    await adminClient.end();

    // Now connect to our db and run schema
    const appClient = new Client({
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT) || 5432,
      database: dbName,
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'vedant6234',
    });

    await appClient.connect();

    const schemaPath = path.join(__dirname, '../../database/schema.sql');
    const schema = fs.readFileSync(schemaPath, 'utf8');
    
    await appClient.query(schema);
    console.log('✅ Schema and sample data loaded successfully!');

    await appClient.end();

    console.log('\n🎉 Database initialization complete!');
    console.log('📋 Sample login credentials:');
    console.log('   Farmer:   farmer@agriconnect.com / Password123!');
    console.log('   Retailer: retailer@agriconnect.com / Password123!\n');
  } catch (err) {
    console.error('❌ Database initialization failed:', err.message);
    process.exit(1);
  }
}

initDatabase();
