import React, { useEffect, useState } from "react";
import { Button } from "@/src/components/ui/Button";
import { Clock, MapPin, Shield, Star, Trophy, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { motion } from "motion/react";
import { supabase } from "@/src/lib/supabase";
import PitchSimulator from "../components/PitchSimulator";

interface MediaItem {
  id: string;
  url: string;
  type: 'video' | 'image';
}

const parseMediaItems = (videoUrlStr: string | undefined): MediaItem[] => {
  if (!videoUrlStr) return [];
  try {
    if (videoUrlStr.startsWith('[') && videoUrlStr.endsWith(']')) {
      const parsed = JSON.parse(videoUrlStr);
      if (Array.isArray(parsed)) {
        return parsed.map((item: any, idx: number) => {
          if (typeof item === 'string') {
            const isImg = item.match(/\.(jpeg|jpg|gif|png|webp|svg)/i) || item.includes('unsplash.com') || item.includes('images.unsplash.com');
            return {
              id: `media-${idx}`,
              url: item,
              type: isImg ? 'image' as const : 'video' as const
            };
          }
          const itemUrl = item.url || '';
          const isImg = itemUrl.match(/\.(jpeg|jpg|gif|png|webp|svg)/i) || itemUrl.includes('unsplash.com') || itemUrl.includes('images.unsplash.com');
          return {
            id: item.id || `media-${idx}`,
            url: itemUrl,
            type: item.type || (isImg ? 'image' as const : 'video' as const)
          };
        });
      }
    }
  } catch (e) {
    console.error("Error parsing video_url field as JSON:", e);
  }
  
  return videoUrlStr.split(',').map(u => u.trim()).filter(Boolean).map((url, idx) => {
    const isImg = url.match(/\.(jpeg|jpg|gif|png|webp|svg)/i) || url.includes('unsplash.com') || url.includes('images.unsplash.com');
    return {
      id: `media-${idx}`,
      url,
      type: isImg ? 'image' as const : 'video' as const
    };
  });
};

export default function Home() {
  const [videoUrl, setVideoUrl] = useState<string>("https://assets.mixkit.co/videos/preview/mixkit-playing-football-on-a-wet-field-40093-large.mp4");
  const [dbFetchStatus, setDbFetchStatus] = useState<string>("Idle");
  const [videoFailed, setVideoFailed] = useState<boolean>(false);
  const [currentImageIndex, setCurrentImageIndex] = useState<number>(0);

  const DEFAULT_TURF_IMAGE = "https://images.unsplash.com/photo-1508098682722-e99c43a406b2?q=80&w=1920&auto=format&fit=crop";

  useEffect(() => {
    async function fetchSettings() {
      console.log("[Home] Querying Supabase 'pitch_settings' table for background video...");
      setDbFetchStatus("Fetching");
      try {
        const { data, error } = await supabase
          .from("pitch_settings")
          .select("video_url")
          .limit(1);

        if (error) {
          console.error("[Home] Supabase error fetching pitch settings:", error);
          setDbFetchStatus(`Error: ${error.message || error.code}`);
          return;
        }

        console.log("[Home] Supabase response received:", data);

        if (data && data.length > 0) {
          const fetchedUrl = data[0].video_url;
          if (fetchedUrl) {
            console.log("[Home] Successfully retrieved video/image URL from DB:", fetchedUrl);
            setVideoUrl(fetchedUrl);
            setDbFetchStatus("Success");
            setVideoFailed(false); // Reset error state on new fetch
          } else {
            console.warn("[Home] Database row exists but 'video_url' is empty or null. Using default fallback.");
            setDbFetchStatus("Warning: Empty video_url in DB");
          }
        } else {
          console.warn("[Home] No rows found in 'pitch_settings' table. Using default fallback.");
          setDbFetchStatus("Warning: No records found");
        }
      } catch (err) {
        console.error("[Home] Critical error catching in fetchSettings:", err);
        setDbFetchStatus("Exception thrown");
      }
    }
    fetchSettings();
  }, []);

  const mediaItems = parseMediaItems(videoUrl);
  const videos = mediaItems.filter(m => m.type === 'video');
  const images = mediaItems.filter(m => m.type === 'image');
  const hasVideo = videos.length > 0 && !videoFailed;

  useEffect(() => {
    if (hasVideo || images.length <= 1) return;
    const interval = setInterval(() => {
      setCurrentImageIndex((prev) => (prev + 1) % images.length);
    }, 5000); // Transitions images every 5 seconds
    return () => clearInterval(interval);
  }, [images.length, hasVideo]);

  return (
    <div className="flex flex-col">
      {/* Hero Section with Ambient Turf Video/Image Sequence */}
      <section className="relative overflow-hidden bg-zinc-950 pt-32 pb-40 lg:pt-48 lg:pb-56">
        <div className="absolute inset-0">
          {hasVideo ? (
            <video
              key={videos[0].url}
              src={videos[0].url}
              autoPlay
              loop
              muted
              playsInline
              poster={DEFAULT_TURF_IMAGE}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover opacity-35"
              onError={(e) => {
                console.error("[Video Event] Error loading/playing video sequence. Falling back to images.", e);
                setVideoFailed(true);
              }}
            />
          ) : (
            <div className="absolute inset-0 bg-black">
              {images.length === 0 ? (
                <div 
                  className="absolute inset-0 bg-cover bg-center transition-all duration-1000" 
                  style={{ 
                    backgroundImage: `url('${DEFAULT_TURF_IMAGE}')`,
                    opacity: 0.35
                  }}
                />
              ) : (
                images.map((image, idx) => (
                  <motion.div
                    key={image.id || image.url}
                    className="absolute inset-0 bg-cover bg-center"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: idx === currentImageIndex ? 0.35 : 0 }}
                    transition={{ duration: 1.5, ease: "easeInOut" }}
                    style={{ 
                      backgroundImage: `url('${image.url}')`,
                    }}
                  />
                ))
              )}
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/40 to-transparent" />
        </div>
        
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
          >
            <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-7xl">
              Unleash Your Game at <span className="text-emerald-500">Xlade Turf</span>
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-lg text-zinc-300 sm:text-xl">
              Premium FIFA-approved artificial grass. Floodlit pitches for 5v5 and 7v7 matches. Open 24/7 for the love of the game.
            </p>
            <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4 max-w-sm mx-auto sm:max-w-none px-4">
              <Button size="lg" className="w-full sm:w-auto" asChild>
                <Link to="/booking">Book a Pitch</Link>
              </Button>
              <Button size="lg" variant="outline" className="w-full sm:w-auto bg-transparent text-white border-white hover:bg-white hover:text-zinc-950" asChild>
                <Link to="/pricing">View Pricing</Link>
              </Button>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Interactive Pitch Simulator Section */}
      <PitchSimulator />

      {/* Features Section */}
      <section className="py-24 bg-zinc-50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-100px" }}
            transition={{ duration: 0.6 }}
            className="text-center"
          >
            <h2 className="text-3xl font-bold tracking-tight text-zinc-900 sm:text-4xl">Why Choose Xlade?</h2>
            <p className="mt-4 text-lg text-zinc-600">The ultimate destination for amateur and professional players.</p>
          </motion.div>

          <div className="mt-20 grid grid-cols-1 gap-12 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                title: "FIFA Quality Turf",
                description: "State-of-the-art synthetic grass that prevents injuries and offers true ball roll.",
                icon: Trophy,
              },
              {
                title: "24/7 Access",
                description: "Play whenever you want. Our automated lighting system keeps the pitch ready all night.",
                icon: Clock,
              },
              {
                title: "Premium Amenities",
                description: "Clean locker rooms, showers, and a viewing gallery with refreshments.",
                icon: Star,
              },
              {
                title: "Easy Booking",
                description: "Book instantly online. Manage your reservations and split payments with teammates.",
                icon: Shield,
              },
              {
                title: "Prime Location",
                description: "Located in the heart of the city with ample free parking for all players.",
                icon: MapPin,
              },
              {
                title: "Tournaments",
                description: "Join our weekly leagues or host your own private corporate tournament.",
                icon: Users,
              }
            ].map((feature, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-50px" }}
                transition={{ duration: 0.5, delay: idx * 0.1, ease: "easeOut" }}
                className="flex flex-col items-center text-center p-6 bg-white rounded-2xl border border-zinc-200/50 shadow-xs hover:shadow-md hover:border-emerald-200 transition-all duration-300"
              >
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600 mb-6 shrink-0 transition-transform hover:scale-110 duration-300">
                  <feature.icon className="h-8 w-8" />
                </div>
                <h3 className="text-xl font-semibold text-zinc-900">{feature.title}</h3>
                <p className="mt-2 text-zinc-600 leading-relaxed text-sm">{feature.description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="bg-emerald-600 py-16 sm:py-24 relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none opacity-10">
          <svg className="w-full h-full" xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100">
            <defs>
              <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
                <path d="M 20 0 L 0 0 0 20" fill="none" stroke="white" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#grid)" />
          </svg>
        </div>
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 text-center">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
          >
            <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">Ready to step onto the pitch?</h2>
            <p className="mt-4 text-lg text-emerald-100">Secure your slot now before someone else takes it.</p>
            <div className="mt-8 flex justify-center">
              <Button size="lg" variant="secondary" className="bg-zinc-900 text-white hover:bg-zinc-800 shadow-lg transform hover:scale-105 transition-all duration-300" asChild>
                <Link to="/booking">Check Availability</Link>
              </Button>
            </div>
          </motion.div>
        </div>
      </section>
    </div>
  );
}

