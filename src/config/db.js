const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: {
    rejectUnauthorized: false,
  },
});

pool.on('connect', () => {
  console.log('Terhubung ke PostgreSQL Supabase');
});

pool.on('error', (err) => {
  console.error('Error tak terduga pada koneksi database:', err);
});

module.exports = pool;