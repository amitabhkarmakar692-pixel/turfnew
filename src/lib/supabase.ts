import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://tzlsqayzyighqedwofak.supabase.co';
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InR6bHNxYXl6eWlnaHFlZHdvZmFrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM1ODcwMTMsImV4cCI6MjA5OTE2MzAxM30.qACcKQIY9BMJlPiT0nB1eQVljADq6bGBb_JohLjwHZk';

export const supabase = createClient(supabaseUrl, supabaseKey);
