import { useEffect, useState } from "react";
import { Button } from "@/src/components/ui/Button";
import { Check, Loader2 } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "@/src/lib/utils";
import { supabase } from "@/src/lib/supabase";
import { motion } from "motion/react";

interface PricingPlan {
  id: string;
  name: string;
  type: string;
  price: number;
  description: string;
  time_range: string;
  features: string[];
}

const fallbackPricing: PricingPlan[] = [
  {
    id: '1',
    name: 'Off-Peak (Morning)',
    type: 'off-peak',
    price: 30,
    description: 'Perfect for early risers and morning practices.',
    time_range: '6:00 AM - 4:00 PM (Mon-Fri)',
    features: ['Standard 5v5/7v7 Pitch', 'Locker room access']
  },
  {
    id: '2',
    name: 'Peak Hours (Evening)',
    type: 'peak',
    price: 50,
    description: 'The prime time for competitive matches after work.',
    time_range: '4:00 PM - 12:00 AM (Mon-Fri)',
    features: ['Stadium Floodlights', 'Complimentary water bottles']
  },
  {
    id: '3',
    name: 'Weekends & Holidays',
    type: 'weekend',
    price: 40,
    description: 'Full day access rates for weekend warriors.',
    time_range: 'All Day (Sat-Sun)',
    features: ['Tournament support available', 'Free bibs & balls rental']
  }
];

export default function Pricing() {
  const [plans, setPlans] = useState<PricingPlan[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchPricing = async () => {
      try {
        const { data, error } = await supabase.from('pricing_settings').select('*').order('type');
        if (error) throw error;
        
        if (data && data.length > 0) {
          setPlans(data as PricingPlan[]);
        } else {
          setPlans(fallbackPricing);
        }
      } catch (error) {
        console.error('Error fetching pricing from Supabase:', error);
        setPlans(fallbackPricing); // Fallback if Supabase not configured
      } finally {
        setLoading(false);
      }
    };

    fetchPricing();
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-emerald-600" />
      </div>
    );
  }

  return (
    <div className="bg-zinc-50 py-24 sm:py-32">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="mx-auto max-w-4xl text-center"
        >
          <h2 className="text-base font-semibold leading-7 text-emerald-600">Pricing</h2>
          <p className="mt-2 text-4xl font-bold tracking-tight text-zinc-900 sm:text-5xl">
            Play more, pay less
          </p>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-8 text-zinc-600">
            Choose the right slot for your team. We offer competitive rates for peak and off-peak hours.
          </p>
        </motion.div>

        <div className="isolate mx-auto mt-16 grid max-w-md grid-cols-1 gap-y-8 sm:mt-20 lg:mx-0 lg:max-w-none lg:grid-cols-3 lg:gap-x-8 xl:gap-x-12">
          {plans.map((plan, idx) => (
            <motion.div 
              key={plan.id}
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: idx * 0.1, type: "spring", stiffness: 80 }}
              whileHover={{ y: -8, scale: 1.02 }}
              className={cn(
                "rounded-3xl p-8 xl:p-10 bg-white relative transition-shadow duration-300 hover:shadow-xl",
                plan.type === 'peak' ? "ring-2 ring-emerald-600 shadow-2xl" : "ring-1 ring-zinc-200"
              )}
            >
              {plan.type === 'peak' && (
                <div className="absolute top-0 right-6 -translate-y-1/2 rounded-full bg-emerald-600 px-3 py-1 text-xs font-semibold leading-5 text-white">
                  Most Popular
                </div>
              )}
              <h3 className="text-lg font-semibold leading-8 text-zinc-900">{plan.name}</h3>
              <p className="mt-4 text-sm leading-6 text-zinc-600">{plan.description}</p>
              <p className="mt-6 flex items-baseline gap-x-1">
                <span className="text-4xl font-bold tracking-tight text-zinc-900">৳{plan.price}</span>
                <span className="text-sm font-semibold leading-6 text-zinc-600">/hour</span>
              </p>
              <Button 
                className="mt-6 w-full" 
                variant={plan.type === 'peak' ? 'default' : 'outline'} 
                asChild
              >
                <Link to={`/booking?type=${plan.type}`}>Book Slot</Link>
              </Button>
              <ul className="mt-8 space-y-3 text-sm leading-6 text-zinc-600 text-left">
                <li className="flex gap-x-3">
                  <Check className="h-6 w-5 flex-none text-emerald-600" aria-hidden="true" />
                  {plan.time_range}
                </li>
                {plan.features?.map((feature, idx) => (
                  <li key={idx} className="flex gap-x-3">
                    <Check className="h-6 w-5 flex-none text-emerald-600" aria-hidden="true" />
                    {feature}
                  </li>
                ))}
              </ul>
            </motion.div>
          ))}
        </div>

        <motion.div
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="mt-20 rounded-2xl bg-zinc-900 px-6 py-12 sm:p-16 lg:flex lg:items-center lg:justify-between text-center lg:text-left"
        >
          <div>
            <h3 className="text-2xl font-bold tracking-tight text-white">Need a long-term commitment?</h3>
            <p className="mt-4 text-lg text-zinc-300">
              Get in touch for corporate bookings, academies, and season-long reservations at discounted rates.
            </p>
          </div>
          <div className="mt-8 flex justify-center lg:mt-0 lg:flex-shrink-0">
            <Button size="lg" className="bg-white text-zinc-900 hover:bg-zinc-100 transition-transform hover:scale-105 duration-200">
              Contact Sales
            </Button>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
