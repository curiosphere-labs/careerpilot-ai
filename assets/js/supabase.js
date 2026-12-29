
import { createClient } from
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const SUPABASE_URL =
  'https://rjtpnhxszuesklebxwxo.supabase.co';

// Replace the placeholder with your publishable key.
const SUPABASE_PUBLISHABLE_KEY = sb_publishable_yix3s-yz9FHYEupjfrbQ5g_UHygBaz5
  'PASTE_YOUR_SB_PUBLISHABLE_KEY_HERE';

export const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true
    }
  }
);
