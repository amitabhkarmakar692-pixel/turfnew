import React, { useEffect, useState } from "react";
import { Button } from "@/src/components/ui/Button";
import { Clock, MapPin, Shield, Star, Trophy, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { motion } from "motion/react";
import { supabase } from "@/src/lib/supabase";

export default function Home() {
  const RELIABLE_FALLBACK_VIDEO = "https://cdn.plyr.io/static/demo/View_From_A_Blue_Moon_Trailer-576p.mp4";
  const [videoUrl, setVideoUrl] = useState<string>("https://assets.mixkit.co/videos/preview/mixkit-playing-football-on-a-wet-field-40093-large.mp4");
  const [dbFetchStatus, setDbFetchStatus] = useState<string>("Idle");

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
            console.log("[Home] Successfully retrieved video URL from DB:", fetchedUrl);
            setVideoUrl(fetchedUrl);
            setDbFetchStatus("Success");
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

  return (
    <div className="flex flex-col">
      {/* Hero Section with Ambient Turf Video */}
      <section className="relative overflow-hidden bg-zinc-950 pt-32 pb-40 lg:pt-48 lg:pb-56">
        <div className="absolute inset-0">
          {/* Stunning underlay stadium background image to guarantee we never see a blank screen */}
          <div 
            className="absolute inset-0 bg-cover bg-center opacity-30" 
            style={{ backgroundImage: `url('https://images.unsplash.com/photo-1508098682722-e99c43a406b2?q=80&w=1920&auto=format&fit=crop')` }}
          />
          <video
            key={videoUrl}
            src={videoUrl}
            autoPlay
            loop
            muted
            playsInline
            poster="https://images.unsplash.com/photo-1508098682722-e99c43a406b2?q=80&w=1920&auto=format&fit=crop"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover opacity-35"
            onLoadStart={() => {
              console.log(`[Video Event] Loading started for URL: ${videoUrl}`);
            }}
            onLoadedMetadata={(e) => {
              const target = e.target as HTMLVideoElement;
              console.log(`[Video Event] Metadata loaded successfully! Dimensions: ${target.videoWidth}x${target.videoHeight}, Duration: ${target.duration}s`);
            }}
            onCanPlay={() => {
              console.log(`[Video Event] Can play video: ${videoUrl}`);
            }}
            onPlay={() => {
              console.log(`[Video Event] Video playback started successfully!`);
            }}
            onWaiting={() => {
              console.warn(`[Video Event] Video is waiting/buffering...`);
            }}
            onStalled={() => {
              console.warn(`[Video Event] Video playing is stalled.`);
            }}
            onError={(e) => {
              const target = e.target as HTMLVideoElement;
              const error = target.error;
              let errorMsg = "Unknown error";
              if (error) {
                switch (error.code) {
                  case 1: errorMsg = "MEDIA_ERR_ABORTED (Fetching process aborted by user)"; break;
                  case 2: errorMsg = "MEDIA_ERR_NETWORK (Network error occurred while fetching)"; break;
                  case 3: errorMsg = "MEDIA_ERR_DECODE (Error decoding the media resource)"; break;
                  case 4: errorMsg = "MEDIA_ERR_SRC_NOT_SUPPORTED (Format or URL source not supported)"; break;
                }
              }
              console.error(`[Video Event] Error loading/playing video:`, {
                code: error?.code,
                message: error?.message || errorMsg,
                src: videoUrl
              });

              if (videoUrl !== RELIABLE_FALLBACK_VIDEO) {
                console.warn(`[Video Event] Primary video URL failed to load. Automatically falling back to unblocked high-performance CDN sports video: ${RELIABLE_FALLBACK_VIDEO}`);
                setVideoUrl(RELIABLE_FALLBACK_VIDEO);
              }
            }}
          />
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
            <div className="mt-10 flex items-center justify-center gap-4">
              <Button size="lg" asChild>
                <Link to="/booking">Book a Pitch</Link>
              </Button>
              <Button size="lg" variant="outline" className="bg-transparent text-white border-white hover:bg-white hover:text-zinc-950" asChild>
                <Link to="/pricing">View Pricing</Link>
              </Button>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-24 bg-zinc-50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h2 className="text-3xl font-bold tracking-tight text-zinc-900 sm:text-4xl">Why Choose Xlade?</h2>
            <p className="mt-4 text-lg text-zinc-600">The ultimate destination for amateur and professional players.</p>
          </div>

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
              <div key={idx} className="flex flex-col items-center text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600">
                  <feature.icon className="h-8 w-8" />
                </div>
                <h3 className="mt-6 text-xl font-semibold text-zinc-900">{feature.title}</h3>
                <p className="mt-2 text-zinc-600 leading-relaxed">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="bg-emerald-600 py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">Ready to step onto the pitch?</h2>
          <p className="mt-4 text-lg text-emerald-100">Secure your slot now before someone else takes it.</p>
          <div className="mt-8 flex justify-center">
            <Button size="lg" variant="secondary" className="bg-zinc-900 text-white hover:bg-zinc-800" asChild>
              <Link to="/booking">Check Availability</Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}

