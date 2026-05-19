import { createClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

/**
 * Log a tap event to Supabase. Currently a no-op when there's no authenticated
 * user, because `onyx_tap_analytics.user_id` has a foreign key to `auth.users`
 * which rejects sentinel UUIDs. Once anonymous taps are needed, either:
 *   1. Drop the FK constraint, or
 *   2. Allow user_id to be NULL and adjust the policy.
 */
export const logTap = async (x: number, y: number, userId: string | null = null) => {
  if (!userId) return; // skip analytics when not signed in — avoids FK violation
  try {
    const { error } = await supabase
      .from('onyx_tap_analytics')
      .insert([{ x: Math.round(x), y: Math.round(y), user_id: userId, platform: Platform.OS }]);
    if (error) {
      console.warn('Tap analytics failed (non-critical):', error.message);
    }
  } catch (e) {
    console.warn('Tap analytics connection error:', e);
  }
};
