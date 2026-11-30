import 'dotenv/config';
import { isSupabaseConfigured, testSupabaseConnection } from './supabaseDb.js';

async function main() {
  console.log('==================================================');
  console.log('MedNav AI — Supabase PostgreSQL Connection Tester');
  console.log('==================================================');

  if (!isSupabaseConfigured) {
    console.log('[STATUS] Supabase is NOT configured yet.');
    console.log('[INFO]   DATABASE_URL in .env has placeholder or is unset.');
    console.log('[INFO]   The system is safely using the local SQLite database (mednav.db).');
    console.log('[NEXT]   To test your Supabase connection:');
    console.log('         1. Paste your connection string into .env under DATABASE_URL');
    console.log('         2. Run: npm run test:supabase');
    return;
  }

  console.log('[STATUS] Testing connection to configured DATABASE_URL...');
  const result = await testSupabaseConnection();

  if (result.connected) {
    console.log('[SUCCESS] Successfully connected to Supabase PostgreSQL!');
    console.log(`[INFO]    Database Version: ${result.version}`);
    console.log(`[INFO]    Server Time:      ${result.now}`);
  } else {
    console.error('[FAILURE] Could not connect to Supabase PostgreSQL:');
    console.error(`[ERROR]   ${result.error}`);
    console.log('\nTroubleshooting Tips:');
    console.log('• Verify that your password does not contain unescaped special characters in the URI.');
    console.log('• If using connection pooling, ensure you are connecting via port 6543 with ?pgbouncer=true.');
    console.log('• Ensure your IP address is not blocked in Supabase network restrictions.');
  }
}

main().catch((err) => {
  console.error('Unexpected error running Supabase connection test:', err);
  process.exit(1);
});
