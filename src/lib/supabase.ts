import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export const logTap = async (x: number, y: number, userId: string = 'anonymous') => {
  const { error } = await supabase
    .from('onyx_tap_analytics')
    .insert([{ x, y, user_id: userId, platform: 'mobile' }]);
  
  if (error) console.error('Error logging tap:', error);
};
