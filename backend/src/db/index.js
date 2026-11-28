require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const { SUPABASE_URL } = process.env;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY
  || process.env.SUPABASE_ANON_KEY
  || process.env.SUPABASE_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY) {
  const unavailable = () => {
    throw new Error('Supabase is unavailable: configure SUPABASE_URL and a Supabase key.');
  };
  module.exports = { from: unavailable, rpc: unavailable };
} else {
  module.exports = createClient(SUPABASE_URL, SUPABASE_KEY);
}
