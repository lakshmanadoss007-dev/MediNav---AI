import pg from 'pg';
const { Pool } = pg;

const rawConnectionString = process.env.DATABASE_URL?.trim();
export const isSupabaseConfigured = Boolean(
  rawConnectionString &&
  rawConnectionString !== 'YOUR_SUPABASE_POSTGRES_CONNECTION_STRING' &&
  !rawConnectionString.includes('YOUR_SUPABASE')
);

let pool: pg.Pool | null = null;

/**
 * Returns a pooled PostgreSQL connection client for Supabase.
 * Uses ssl rejectUnauthorized: false by default for Supabase cloud endpoints.
 */
export function getPostgresPool(): pg.Pool {
  if (!pool) {
    if (!isSupabaseConfigured) {
      throw new Error(
        'DATABASE_URL is not configured with valid Supabase PostgreSQL credentials. Please check .env file.'
      );
    }

    pool = new Pool({
      connectionString: rawConnectionString,
      ssl: {
        rejectUnauthorized: false,
      },
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 8000,
    });

    pool.on('error', (err) => {
      console.error('[Supabase PG Pool] Unexpected error on idle client:', err);
    });
  }

  return pool;
}

/**
 * Execute a parameterized query on the Supabase PostgreSQL database
 */
export async function queryPostgres<T extends pg.QueryResultRow = any>(
  text: string,
  params?: any[]
): Promise<pg.QueryResult<T>> {
  const currentPool = getPostgresPool();
  return currentPool.query<T>(text, params);
}

/**
 * Safe health-check for Supabase PostgreSQL connectivity
 */
export async function testSupabaseConnection(): Promise<{
  connected: boolean;
  version?: string;
  now?: string;
  error?: string;
}> {
  if (!isSupabaseConfigured) {
    return {
      connected: false,
      error: 'DATABASE_URL contains placeholder value or is empty in .env',
    };
  }

  try {
    const res = await queryPostgres('SELECT version(), NOW() as current_time;');
    return {
      connected: true,
      version: res.rows[0]?.version,
      now: res.rows[0]?.current_time,
    };
  } catch (err: any) {
    return {
      connected: false,
      error: err.message || 'Unknown database connection error',
    };
  }
}
