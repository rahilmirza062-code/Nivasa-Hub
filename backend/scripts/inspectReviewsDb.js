const mysql = require('mysql2/promise');
require('../src/config/env');

async function inspectReviews() {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: 'nivasa_hub_db'
  });

  try {
    const [dbResult] = await connection.query('SELECT DATABASE() AS active_db');
    console.log(`Active DB: ${dbResult[0].active_db}`);

    console.log('\n--- DESCRIBE reviews ---');
    const [describeRows] = await connection.query('DESCRIBE reviews');
    console.table(describeRows);

    console.log('\n--- SHOW CREATE TABLE reviews ---');
    const [createTableResult] = await connection.query('SHOW CREATE TABLE reviews');
    console.log(createTableResult[0]['Create Table']);

    console.log('\n--- SHOW INDEX FROM reviews ---');
    const [indexRows] = await connection.query('SHOW INDEX FROM reviews');
    console.table(indexRows.map(idx => ({
      Table: idx.Table,
      Non_unique: idx.Non_unique,
      Key_name: idx.Key_name,
      Seq_in_index: idx.Seq_in_index,
      Column_name: idx.Column_name
    })));

    console.log('\n--- Count records in reviews ---');
    const [countResult] = await connection.query('SELECT COUNT(*) AS total FROM reviews');
    console.log(`Total existing records: ${countResult[0].total}`);

  } catch (err) {
    console.error('Error inspecting reviews:', err.message);
  } finally {
    await connection.end();
  }
}

inspectReviews();
