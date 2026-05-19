import { createClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Sentinel UUID for anonymous taps (avoids needing crypto.getRandomValues at startup)
const ANONYMOUS_USER_ID = 'ffffffff-ffff-ffff-ffff-ffffffffffff';

export const logTap = async (x: number, y: number, userId: string | null = null) => {
  const safeUserId = userId || ANONYMOUS_USER_ID;
  try {
    const { error } = await supabase
      .from('onyx_tap_analytics')
      .insert([{ x: Math.round(x), y: Math.round(y), user_id: safeUserId, platform: Platform.OS }]);
    if (error) {
      console.warn('Tap analytics failed (non-critical):', error.message);
    }
  } catch (e) {
    console.warn('Tap analytics connection error:', e);
  }
};
