import { Button } from "@/src/components/ui/Button";
import { Clock, MapPin, Shield, Star, Trophy, Users } from "lucide-react";
import { Link } from "react-router-dom";

export default function Home() {
  return (
    <div className="flex flex-col">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-zinc-900 pt-32 pb-40 lg:pt-48 lg:pb-56">
        <div className="absolute inset-0">
          <img
            src="https://images.unsplash.com/photo-1579952363873-27f3bade9f55?q=80&w=2000&auto=format&fit=crop"
            alt="Football turf at night"
            className="h-full w-full object-cover opacity-30"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-zinc-900 via-zinc-900/40 to-transparent" />
        </div>
        
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 text-center">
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
            <Button size="lg" variant="outline" className="bg-transparent text-white border-white hover:bg-white hover:text-zinc-900" asChild>
              <Link to="/pricing">View Pricing</Link>
            </Button>
          </div>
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
