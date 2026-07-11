import { useState, useEffect } from "react";
import { Button } from "@/src/components/ui/Button";
import { format, addDays, isSameDay } from "date-fns";
import { Calendar as CalendarIcon, CheckCircle2, Clock, Loader2, CreditCard } from "lucide-react";
import { cn } from "@/src/lib/utils";
import { supabase } from "@/src/lib/supabase";
import { DayPicker } from "react-day-picker";
import "react-day-picker/dist/style.css";
import { motion, AnimatePresence } from "motion/react";

interface Slot {
  time: string;
  hour: number;
  available: boolean;
  price: number;
}

export default function Booking() {
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [bookingStatus, setBookingStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [loadingSlots, setLoadingSlots] = useState(true);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"bkash" | "rocket" | null>(null);
  const [trxId, setTrxId] = useState("");
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        setName(session.user.user_metadata?.full_name || session.user.email?.split('@')[0] || "");
      }
    });
  }, []);

  const [slots, setSlots] = useState<Slot[]>([]);

  // Generate slots dynamically based on settings
  const fetchAndGenerateSlots = async () => {
    setLoadingSlots(true);
    try {
      const dateStr = format(selectedDate, 'yyyy-MM-dd');
      const [pitchRes, pricingRes, bookingsRes] = await Promise.all([
        supabase.from('pitch_settings').select('*').limit(1),
        supabase.from('pricing_settings').select('*'),
        supabase.from('bookings').select('hour, status').eq('date', dateStr)
      ]);

      const bookedHours = new Set(
        bookingsRes.data
          ?.filter(b => b.status !== 'cancelled')
          .map(b => b.hour) || []
      );

      let openTime = 6;
      let closeTime = 23;
      let peakPrice = 50;
      let offPeakPrice = 30;

      if (pitchRes.data && pitchRes.data.length > 0) {
        openTime = pitchRes.data[0].open_time;
        closeTime = pitchRes.data[0].close_time;
      }
      
      if (pricingRes.data && pricingRes.data.length > 0) {
        const peakPlan = pricingRes.data.find(p => p.type === 'peak');
        const offPeakPlan = pricingRes.data.find(p => p.type === 'off-peak');
        if (peakPlan) peakPrice = peakPlan.price;
        if (offPeakPlan) offPeakPrice = offPeakPlan.price;
      }

      const generatedSlots = [];
      for (let i = openTime; i <= closeTime; i++) {
        generatedSlots.push({
          time: `${i === 12 ? 12 : i % 12}:00 ${i >= 12 ? "PM" : "AM"}`,
          hour: i,
          available: !bookedHours.has(i),
          price: i >= 16 ? peakPrice : offPeakPrice, // Peak pricing after 4 PM
        });
      }
      setSlots(generatedSlots);
    } catch (error) {
      console.error('Error fetching settings:', error);
      // Fallback
      const generatedSlots = [];
      for (let i = 6; i <= 23; i++) {
        generatedSlots.push({
          time: `${i === 12 ? 12 : i % 12}:00 ${i >= 12 ? "PM" : "AM"}`,
          hour: i,
          available: true,
          price: i >= 16 ? 50 : 30,
        });
      }
      setSlots(generatedSlots);
    } finally {
      setLoadingSlots(false);
    }
  };

  useEffect(() => {
    fetchAndGenerateSlots();
  }, [selectedDate]);

  const handleConfirm = async () => {
    if (!name || !phone || selectedSlot === null) return;
    
    setBookingStatus("loading");
    setErrorMessage(null);
    
    try {
      const dateStr = format(selectedDate, 'yyyy-MM-dd');
      const selectedSlotData = slots.find((s) => s.hour === selectedSlot);
      
      const { error } = await supabase.from('bookings').insert({
        date: dateStr,
        hour: selectedSlot,
        customer_name: name,
        customer_phone: phone,
        price: selectedSlotData?.price || 0
      });

      if (error) {
        console.error('Supabase error:', error);
        setBookingStatus("error");
        if (error.code === '23505') {
          setErrorMessage("This slot is already booked. Please select another slot.");
        } else {
          setErrorMessage("Failed to save booking. Please try again.");
        }
        return;
      }

      setBookingStatus("success");
      setStep(4);
    } catch (error) {
      console.error('Error saving booking:', error);
      setBookingStatus("error");
      setErrorMessage("An unexpected error occurred. Please try again.");
    }
  };

  const handlePayment = async (provider: 'bkash' | 'nagad') => {
    setPaymentMethod(provider);
    setIsProcessingPayment(true);
    setErrorMessage(null);

    try {
      const dateStr = format(selectedDate, 'yyyy-MM-dd');
      const selectedSlotData = slots.find((s) => s.hour === selectedSlot);
      
      const { data: booking, error: dbError } = await supabase.from('bookings').insert({
        date: dateStr,
        hour: selectedSlot,
        customer_name: name,
        customer_phone: phone,
        price: selectedSlotData?.price || 0,
        status: `pending_payment`
      }).select().single();

      if (dbError) {
        console.error('Supabase error:', dbError);
        if (dbError.code === '23505') {
          setErrorMessage("This slot is already booked. Please select another slot.");
        } else {
          setErrorMessage("Failed to save booking. Please try again.");
        }
        setIsProcessingPayment(false);
        return;
      }

      const advanceAmount = 500;

      const res = await fetch("/api/payment/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider,
          bookingId: booking.id,
          price: advanceAmount, // Only charge advance
        })
      });

      const session = await res.json();
      
      if (session.error) {
        throw new Error(session.error);
      }

      if (session.url) {
        window.location.href = session.url;
      } else {
        setStep(4);
      }
    } catch (error: any) {
      console.error('Error saving booking:', error);
      setErrorMessage(error.message || "An unexpected error occurred. Please try again.");
      setIsProcessingPayment(false);
    }
  };

  const selectedSlotData = slots.find((s) => s.hour === selectedSlot);

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-12 text-center">
        <h1 className="text-3xl font-extrabold tracking-tight text-zinc-900 sm:text-4xl">Book a Pitch</h1>
        <p className="mt-2 text-zinc-600">Secure your match on our FIFA-approved artificial grass turf</p>
      </div>

      {/* Premium Animated Stepper */}
      <div className="mb-14 max-w-md mx-auto px-4">
        <div className="relative flex items-center justify-between">
          {/* Progress Line */}
          <div className="absolute left-0 top-1/2 h-[3px] w-full -translate-y-1/2 bg-zinc-200 rounded-full" />
          <motion.div
            className="absolute left-0 top-1/2 h-[3px] -translate-y-1/2 bg-emerald-600 rounded-full"
            initial={{ width: "0%" }}
            animate={{ width: `${((step - 1) / 3) * 100}%` }}
            transition={{ duration: 0.5, ease: "easeInOut" }}
          />

          {[
            { s: 1, label: "Slot" },
            { s: 2, label: "Details" },
            { s: 3, label: "Payment" },
            { s: 4, label: "Confirm" }
          ].map((item) => {
            const isCompleted = step > item.s;
            const isActive = step === item.s;
            return (
              <div key={item.s} className="relative z-10 flex flex-col items-center">
                <motion.div
                  className={cn(
                    "flex h-9 w-9 items-center justify-center rounded-full border-2 text-xs font-bold transition-all duration-300",
                    isCompleted
                      ? "border-emerald-600 bg-emerald-600 text-white"
                      : isActive
                      ? "border-emerald-600 bg-white text-emerald-600 shadow-md ring-4 ring-emerald-50"
                      : "border-zinc-200 bg-white text-zinc-400"
                  )}
                  animate={{
                    scale: isActive ? 1.15 : 1,
                  }}
                  transition={{ type: "spring", stiffness: 300, damping: 20 }}
                >
                  {isCompleted ? "✓" : item.s}
                </motion.div>
                <span
                  className={cn(
                    "absolute top-11 whitespace-nowrap text-[11px] font-bold transition-colors duration-300",
                    isActive ? "text-emerald-700" : isCompleted ? "text-emerald-600" : "text-zinc-400"
                  )}
                >
                  {item.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm md:p-8">
        {step === 1 && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-zinc-200 pb-8 lg:pb-0 lg:pr-8">
              <h2 className="flex items-center gap-2 text-lg font-semibold text-zinc-900 mb-4">
                <CalendarIcon className="h-5 w-5 text-emerald-600" />
                Select Date
              </h2>
              <div className="flex justify-center w-full overflow-x-auto max-w-full pb-1">
                <div className="inline-block min-w-0">
                  <DayPicker
                    mode="single"
                    selected={selectedDate}
                    onSelect={(date) => {
                      if (date) {
                        setSelectedDate(date);
                        setSelectedSlot(null);
                      }
                    }}
                    disabled={{ before: new Date() }}
                    className="bg-zinc-50/50 p-2 sm:p-4 rounded-xl border border-zinc-100 max-w-full text-sm"
                    modifiersClassNames={{
                      selected: "bg-emerald-600 text-white font-bold",
                      today: "font-bold text-emerald-600",
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="flex items-center justify-between mb-4">
                <h2 className="flex items-center gap-2 text-lg font-semibold text-zinc-900">
                  <Clock className="h-5 w-5 text-emerald-600" />
                  Select Time Slot
                </h2>
                <span className="text-sm font-medium text-zinc-500">{format(selectedDate, 'MMM d, yyyy')}</span>
              </div>
              
              {loadingSlots ? (
                <div className="mt-8 flex justify-center py-12">
                  <Loader2 className="h-8 w-8 animate-spin text-emerald-600" />
                </div>
              ) : (
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {slots.map((slot) => (
                    <button
                      key={slot.time}
                      disabled={!slot.available}
                      onClick={() => setSelectedSlot(slot.hour)}
                      className={cn(
                        "flex flex-col items-center justify-center rounded-xl border p-4 transition-all h-20",
                        !slot.available
                          ? "border-zinc-100 bg-zinc-50 text-zinc-400 opacity-60 cursor-not-allowed"
                          : selectedSlot === slot.hour
                          ? "border-emerald-600 bg-emerald-600 text-white shadow-md shadow-emerald-200"
                          : "border-zinc-200 hover:border-emerald-600 hover:bg-emerald-50 text-zinc-700"
                      )}
                    >
                      <span className={cn("font-medium", selectedSlot === slot.hour ? "text-white" : "text-zinc-900")}>{slot.time}</span>
                      <span className={cn("mt-1 text-sm font-semibold", selectedSlot === slot.hour ? "text-emerald-100" : "text-zinc-500")}>
                        ৳{slot.price}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              <div className="pt-8 flex justify-end">
                <Button
                  size="lg"
                  disabled={selectedSlot === null}
                  onClick={() => setStep(2)}
                  className="w-full sm:w-auto"
                >
                  Continue to Details
                </Button>
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-500 max-w-2xl mx-auto">
            <h2 className="text-2xl font-semibold text-zinc-900">Confirm Booking Details</h2>
            
            <div className="rounded-2xl bg-zinc-50 p-6 border border-zinc-200">
              <dl className="space-y-4 text-sm">
                <div className="flex justify-between items-center">
                  <dt className="text-zinc-500">Date</dt>
                  <dd className="font-medium text-zinc-900 text-base">{format(selectedDate, "MMMM d, yyyy")}</dd>
                </div>
                <div className="flex justify-between items-center">
                  <dt className="text-zinc-500">Time</dt>
                  <dd className="font-medium text-zinc-900 text-base">{selectedSlotData?.time}</dd>
                </div>
                <div className="flex justify-between items-center">
                  <dt className="text-zinc-500">Pitch</dt>
                  <dd className="font-medium text-zinc-900 text-base">Standard Pitch (7v7)</dd>
                </div>
                <div className="border-t border-zinc-200 pt-4 flex justify-between items-center">
                  <dt className="text-zinc-500">Total Pitch Price</dt>
                  <dd className="font-medium text-zinc-900 text-lg">৳{selectedSlotData?.price}</dd>
                </div>
                <div className="flex justify-between items-center">
                  <dt className="font-semibold text-zinc-900">Advance to Pay Now</dt>
                  <dd className="font-bold text-emerald-600 text-xl">৳500</dd>
                </div>
                <div className="flex justify-between items-center bg-orange-50 p-3 -mx-3 rounded-lg border border-orange-100">
                  <dt className="font-medium text-orange-800">Due at Venue</dt>
                  <dd className="font-bold text-orange-600 text-lg">৳{(selectedSlotData?.price || 0) - 500}</dd>
                </div>
              </dl>
            </div>

            <div className="space-y-5 pt-4">
              <div>
                <label htmlFor="name" className="block text-sm font-medium text-zinc-700 mb-1">Full Name</label>
                <input
                  type="text"
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="block w-full rounded-xl border-zinc-300 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm border p-3"
                  placeholder="John Doe"
                />
              </div>
              <div>
                <label htmlFor="phone" className="block text-sm font-medium text-zinc-700 mb-1">Phone Number</label>
                <input
                  type="tel"
                  id="phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="block w-full rounded-xl border-zinc-300 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm border p-3"
                  placeholder="+1 (555) 000-0000"
                />
              </div>
            </div>

            {errorMessage && (
              <div className="rounded-xl bg-red-50 p-4 border border-red-100">
                <span className="text-sm text-red-600 font-medium">{errorMessage}</span>
              </div>
            )}

            <div className="pt-6 flex flex-col sm:flex-row justify-between items-center gap-4">
              <Button variant="ghost" onClick={() => { setStep(1); setBookingStatus("idle"); setErrorMessage(null); }} disabled={bookingStatus === "loading" || isProcessingPayment} className="w-full sm:w-auto">
                Back
              </Button>
              <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
                <Button
                  variant="outline"
                  size="lg"
                  onClick={handleConfirm}
                  disabled={bookingStatus === "loading" || isProcessingPayment || !name || !phone}
                  className="w-full sm:w-auto"
                >
                  {bookingStatus === "loading" ? "Confirming..." : "Pay Later"}
                </Button>
                <Button
                  size="lg"
                  onClick={() => {
                    setErrorMessage(null);
                    setStep(3);
                  }}
                  disabled={bookingStatus === "loading" || !name || !phone}
                  className="w-full sm:w-auto flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white"
                >
                  <CreditCard className="h-4 w-4" />
                  Pay Now
                </Button>
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-500 max-w-xl mx-auto">
            <h2 className="text-2xl font-semibold text-zinc-900 text-center">Complete Payment</h2>
            
            <div className="bg-emerald-50 rounded-xl p-4 border border-emerald-100 text-center mb-6">
               <p className="text-emerald-800 font-medium">Advance Amount to Pay Now</p>
               <p className="text-3xl font-bold text-emerald-600 mt-1">৳500</p>
               <p className="text-sm text-emerald-700 mt-2">The remaining ৳{(selectedSlotData?.price || 0) - 500} will be due at the venue.</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6">
              <button
                onClick={() => handlePayment('bkash')}
                disabled={isProcessingPayment}
                className="flex flex-col items-center justify-center p-6 border-2 border-zinc-200 rounded-2xl hover:border-pink-500 hover:bg-pink-50 transition-all gap-4 disabled:opacity-50"
              >
                <div className="h-12 w-12 rounded-full bg-pink-100 flex items-center justify-center text-pink-600 font-bold text-xl">
                  b
                </div>
                <span className="font-semibold text-zinc-900">
                  {isProcessingPayment && paymentMethod === 'bkash' ? "Processing..." : "Pay with bKash"}
                </span>
              </button>
              <button
                onClick={() => handlePayment('nagad')}
                disabled={isProcessingPayment}
                className="flex flex-col items-center justify-center p-6 border-2 border-zinc-200 rounded-2xl hover:border-orange-500 hover:bg-orange-50 transition-all gap-4 disabled:opacity-50"
              >
                <div className="h-12 w-12 rounded-full bg-orange-100 flex items-center justify-center text-orange-600 font-bold text-xl">
                  N
                </div>
                <span className="font-semibold text-zinc-900">
                  {isProcessingPayment && paymentMethod === 'nagad' ? "Processing..." : "Pay with Nagad"}
                </span>
              </button>
              
              <div className="col-span-full pt-4">
                {errorMessage && (
                  <div className="rounded-xl bg-red-50 p-4 border border-red-100 mb-4">
                    <span className="text-sm text-red-600 font-medium">{errorMessage}</span>
                  </div>
                )}
                <Button variant="ghost" onClick={() => setStep(2)} className="w-full" disabled={isProcessingPayment}>
                  Back to Details
                </Button>
              </div>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="py-12 text-center animate-in zoom-in duration-500 max-w-md mx-auto">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-emerald-100">
              <CheckCircle2 className="h-12 w-12 text-emerald-600" />
            </div>
            <h2 className="mt-6 text-2xl font-bold text-zinc-900">Booking Confirmed!</h2>
            <p className="mt-3 text-zinc-600">
              Your slot for <span className="font-semibold text-zinc-900">{format(selectedDate, "MMM d")}</span> at <span className="font-semibold text-zinc-900">{selectedSlotData?.time}</span> is reserved.
            </p>
            <p className="mt-2 text-zinc-600 text-sm">We've sent a confirmation SMS to your phone.</p>
            
            <div className="mt-10">
              <Button
                size="lg"
                className="w-full"
                onClick={() => {
                  setStep(1);
                  setSelectedSlot(null);
                  setBookingStatus("idle");
                  setErrorMessage(null);
                  fetchAndGenerateSlots();
                }}
              >
                Book Another Slot
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
