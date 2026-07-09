-- === HOW TO RUN THIS SQL ===
--
-- OPTION A: IF YOU ALREADY HAVE THE TABLES CREATED AND JUST WANT TO ADD THE VIDEO FEATURE:
-- Run ONLY this line in your Supabase SQL Editor:
-- ALTER TABLE public.pitch_settings ADD COLUMN IF NOT EXISTS video_url text DEFAULT 'https://assets.mixkit.co/videos/preview/mixkit-playing-football-on-a-wet-field-40093-large.mp4';
--
-- OPTION B: IF YOU ARE SETUP FOR THE FIRST TIME:
-- Run the entire script below.

-- Pricing Settings
CREATE TABLE IF NOT EXISTS public.pricing_settings (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  name text NOT NULL,
  type text NOT NULL UNIQUE, -- 'off-peak', 'peak', 'weekend'
  price numeric NOT NULL,
  description text,
  time_range text,
  features text[] DEFAULT '{}'::text[],
  updated_at timestamp with time zone DEFAULT timezone('utc'::text, now())
);

-- Insert default pricing settings (only if table was empty)
INSERT INTO public.pricing_settings (name, type, price, description, time_range, features)
VALUES 
  ('Off-Peak (Morning)', 'off-peak', 30, 'Perfect for early risers and morning practices.', '6:00 AM - 4:00 PM (Mon-Fri)', ARRAY['Standard 5v5/7v7 Pitch', 'Locker room access']),
  ('Peak Hours (Evening)', 'peak', 50, 'The prime time for competitive matches after work.', '4:00 PM - 12:00 AM (Mon-Fri)', ARRAY['Stadium Floodlights', 'Complimentary water bottles']),
  ('Weekends & Holidays', 'weekend', 40, 'Full day access rates for weekend warriors.', 'All Day (Sat-Sun)', ARRAY['Tournament support available', 'Free bibs & balls rental'])
ON CONFLICT (type) DO NOTHING;

-- Pitch Settings
CREATE TABLE IF NOT EXISTS public.pitch_settings (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  name text NOT NULL,
  open_time integer NOT NULL, -- e.g., 6 for 6 AM
  close_time integer NOT NULL, -- e.g., 24 for 12 AM (midnight)
  video_url text DEFAULT 'https://assets.mixkit.co/videos/preview/mixkit-playing-football-on-a-wet-field-40093-large.mp4',
  updated_at timestamp with time zone DEFAULT timezone('utc'::text, now())
);

-- Ensure video_url column exists on public.pitch_settings even if table already existed
ALTER TABLE public.pitch_settings ADD COLUMN IF NOT EXISTS video_url text DEFAULT 'https://assets.mixkit.co/videos/preview/mixkit-playing-football-on-a-wet-field-40093-large.mp4';

-- Insert default pitch settings (only if table was empty)
INSERT INTO public.pitch_settings (name, open_time, close_time, video_url)
SELECT 'Main Pitch', 6, 23, 'https://assets.mixkit.co/videos/preview/mixkit-playing-football-on-a-wet-field-40093-large.mp4'
WHERE NOT EXISTS (SELECT 1 FROM public.pitch_settings);

-- RLS (Row Level Security)
ALTER TABLE public.pricing_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pitch_settings ENABLE ROW LEVEL SECURITY;

-- Allow public read access (using IF NOT EXISTS logic via DROP/CREATE or ignore if standard)
-- Note: Supabase policy creation will throw error if policy exists, so we drop first to recreate or keep simple
DROP POLICY IF EXISTS "Allow public read access on pricing_settings" ON public.pricing_settings;
CREATE POLICY "Allow public read access on pricing_settings" ON public.pricing_settings FOR SELECT USING (true);

DROP POLICY IF EXISTS "Allow public read access on pitch_settings" ON public.pitch_settings;
CREATE POLICY "Allow public read access on pitch_settings" ON public.pitch_settings FOR SELECT USING (true);

-- Allow authenticated users (admin/managers) to update
DROP POLICY IF EXISTS "Allow auth update on pricing_settings" ON public.pricing_settings;
CREATE POLICY "Allow auth update on pricing_settings" ON public.pricing_settings FOR UPDATE USING (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Allow auth update on pitch_settings" ON public.pitch_settings;
CREATE POLICY "Allow auth update on pitch_settings" ON public.pitch_settings FOR UPDATE USING (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Allow auth insert on pricing_settings" ON public.pricing_settings;
CREATE POLICY "Allow auth insert on pricing_settings" ON public.pricing_settings FOR INSERT WITH CHECK (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Allow auth insert on pitch_settings" ON public.pitch_settings;
CREATE POLICY "Allow auth insert on pitch_settings" ON public.pitch_settings FOR INSERT WITH CHECK (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Allow auth delete on pricing_settings" ON public.pricing_settings;
CREATE POLICY "Allow auth delete on pricing_settings" ON public.pricing_settings FOR DELETE USING (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Allow auth delete on pitch_settings" ON public.pitch_settings;
CREATE POLICY "Allow auth delete on pitch_settings" ON public.pitch_settings FOR DELETE USING (auth.role() = 'authenticated');

-- Bookings Table
CREATE TABLE IF NOT EXISTS public.bookings (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  date date NOT NULL,
  hour integer NOT NULL,
  customer_name text NOT NULL,
  customer_phone text NOT NULL,
  price numeric NOT NULL,
  status text DEFAULT 'confirmed',
  cancel_reason text,
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()),
  UNIQUE(date, hour)
);

ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;

-- Allow public to view bookings (to check availability)
DROP POLICY IF EXISTS "Allow public read access on bookings" ON public.bookings;
CREATE POLICY "Allow public read access on bookings" ON public.bookings FOR SELECT USING (true);

-- Allow public to insert bookings
DROP POLICY IF EXISTS "Allow public insert on bookings" ON public.bookings;
CREATE POLICY "Allow public insert on bookings" ON public.bookings FOR INSERT WITH CHECK (true);

-- Allow auth full access on bookings
DROP POLICY IF EXISTS "Allow auth all on bookings" ON public.bookings;
CREATE POLICY "Allow auth all on bookings" ON public.bookings USING (auth.role() = 'authenticated');