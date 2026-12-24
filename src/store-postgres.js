import pg from 'pg';

/** Keeps a town in PostgreSQL, so it outlives the machine it runs on. */
export async function openPostgresStore(url, { pool = new pg.Pool({ connectionString: url, max: 2, connectionTimeoutMillis: 10_000 }) } = {}) {
  pool.on?.('error', (error) => console.error(`The database connection dropped: ${error.message}`));
  await pool.query('CREATE TABLE IF NOT EXISTS town (id int PRIMARY KEY, data text NOT NULL, saved_at timestamptz NOT NULL DEFAULT now())');
  let queue = Promise.resolve();

  return {
    async load() {
      const { rows } = await pool.query('SELECT data FROM town WHERE id = 1');
      return rows[0] ? JSON.parse(rows[0].data) : undefined;
    },
    /** One save at a time, each with the town as it was when asked. */
    save(data) {
      const text = JSON.stringify(data);
      const saved = queue.then(() => pool.query('INSERT INTO town (id, data) VALUES (1, $1) ON CONFLICT (id) DO UPDATE SET data = $1, saved_at = now()', [text]));
      queue = saved.catch(() => {});
      return saved;
    },
  };
}
