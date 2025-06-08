import { Pool } from 'pg';

const pool = new Pool({
  user: 'postgres',
  host: 'localhost',
  database: 'gigi',
  password: '3214433',
  port: 5432,
});

export default pool;