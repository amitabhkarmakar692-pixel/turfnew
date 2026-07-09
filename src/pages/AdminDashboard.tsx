import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/src/lib/supabase';
import { Button } from '@/src/components/ui/Button';
import { format } from 'date-fns';

interface PricingSetting {
  id: string;
  name: string;
  type: string;
  price: number;
  description: string;
  time_range: string;
}

interface PitchSetting {
  id: string;
  name: string;
  open_time: number;
  close_time: number;
  video_url?: string;
}

interface Booking {
  id: string;
  date: string;
  hour: number;
  customer_name: string;
  customer_phone: string;
  price: number;
  status: string;
  cancel_reason?: string;
}

export default function AdminDashboard() {
  const [pricing, setPricing] = useState<PricingSetting[]>([]);
  const [pitchSettings, setPitchSettings] = useState<PitchSetting[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [bookingToCancel, setBookingToCancel] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [videoErrors, setVideoErrors] = useState<Record<string, string>>({});
  
  // Manual booking state
  const [manualDate, setManualDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [manualHour, setManualHour] = useState<number>(12);
  const [manualName, setManualName] = useState('');
  const [manualPhone, setManualPhone] = useState('');
  const [manualPrice, setManualPrice] = useState<number>(30);

  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'bookings' | 'manual' | 'settings'>('bookings');

  useEffect(() => {
    checkUser();
    fetchSettings();
    fetchBookings();
  }, []);

  const checkUser = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      navigate('/admin/login');
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    navigate('/admin/login');
  };

  const fetchSettings = async () => {
    setLoading(true);
    try {
      const [pricingRes, pitchRes] = await Promise.all([
        supabase.from('pricing_settings').select('*').order('type'),
        supabase.from('pitch_settings').select('*').limit(1)
      ]);

      if (pricingRes.data) setPricing(pricingRes.data);
      if (pitchRes.data) setPitchSettings(pitchRes.data);
    } catch (error) {
      console.error('Error fetching settings:', error);
      setMessage({ type: 'error', text: 'Failed to load settings.' });
    } finally {
      setLoading(false);
    }
  };

  const fetchBookings = async () => {
    try {
      const { data, error } = await supabase.from('bookings').select('*').order('date', { ascending: false }).order('hour', { ascending: true });
      if (error) throw error;
      if (data) setBookings(data);
    } catch (error) {
      console.error('Error fetching bookings:', error);
    }
  };

  const handleManualBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const { error } = await supabase.from('bookings').insert({
        date: manualDate,
        hour: manualHour,
        customer_name: manualName,
        customer_phone: manualPhone,
        price: manualPrice,
        status: 'confirmed'
      });

      if (error) {
        if (error.code === '23505') throw new Error('This slot is already booked.');
        throw error;
      }

      setMessage({ type: 'success', text: 'Manual booking created successfully.' });
      setManualName('');
      setManualPhone('');
      fetchBookings(); // Refresh bookings
    } catch (error: any) {
      console.error('Error creating manual booking:', error);
      setMessage({ type: 'error', text: error.message || 'Failed to create manual booking.' });
    } finally {
      setSaving(false);
    }
  };

  const handlePricingChange = (id: string, field: keyof PricingSetting, value: string | number) => {
    setPricing(prev => prev.map(p => p.id === id ? { ...p, [field]: value } : p));
  };

  const handlePitchChange = (id: string, field: keyof PitchSetting, value: string | number) => {
    setPitchSettings(prev => prev.map(p => p.id === id ? { ...p, [field]: value } : p));
  };

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);
    try {
      // Upsert pricing
      for (const p of pricing) {
        await supabase.from('pricing_settings').update({
          price: p.price,
          name: p.name,
          description: p.description,
          time_range: p.time_range
        }).eq('id', p.id);
      }
      
      // Upsert pitch settings
      for (const p of pitchSettings) {
        await supabase.from('pitch_settings').update({
          open_time: p.open_time,
          close_time: p.close_time,
          video_url: p.video_url
        }).eq('id', p.id);
      }
      
      setMessage({ type: 'success', text: 'Settings saved successfully.' });
    } catch (error) {
      console.error('Error saving:', error);
      setMessage({ type: 'error', text: 'Failed to save settings.' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="flex justify-center p-12">Loading settings...</div>;
  }

  const handleClearDue = async (id: string) => {
    try {
      const { error } = await supabase
        .from('bookings')
        .update({ status: 'completed_cash' })
        .eq('id', id);

      if (error) throw error;
      
      setBookings(bookings.map(b => b.id === id ? { ...b, status: 'completed_cash' } : b));
      setMessage({ type: 'success', text: 'Due cleared successfully.' });
    } catch (error: any) {
      console.error('Error clearing due:', error);
      setMessage({ type: 'error', text: 'Failed to clear due.' });
    }
  };

  const handleCancelBooking = async () => {
    if (!bookingToCancel) return;
    try {
      const { error } = await supabase
        .from('bookings')
        .update({ status: 'cancelled', cancel_reason: cancelReason })
        .eq('id', bookingToCancel);

      if (error) throw error;
      
      setBookings(bookings.map(b => b.id === bookingToCancel ? { ...b, status: 'cancelled', cancel_reason: cancelReason } : b));
      setMessage({ type: 'success', text: 'Booking cancelled successfully.' });
    } catch (error: any) {
      console.error('Error cancelling booking:', error);
      setMessage({ type: 'error', text: 'Failed to cancel booking.' });
    } finally {
      setCancelModalOpen(false);
      setBookingToCancel(null);
      setCancelReason('');
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="flex items-center justify-between mb-8 border-b border-zinc-200 pb-4">
        <div>
          <h1 className="text-3xl font-bold text-zinc-900">Admin Dashboard</h1>
          <p className="text-zinc-600 mt-1">Manage reservations, pricing, and operational hours.</p>
        </div>
        <Button variant="outline" onClick={handleSignOut}>Sign Out</Button>
      </div>

      <div className="mb-8 border-b border-zinc-200">
        <nav className="-mb-px flex space-x-8">
          <button
            onClick={() => setActiveTab('bookings')}
            className={`whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm ${
              activeTab === 'bookings'
                ? 'border-emerald-500 text-emerald-600'
                : 'border-transparent text-zinc-500 hover:text-zinc-700 hover:border-zinc-300'
            }`}
          >
            Recent Bookings
          </button>
          <button
            onClick={() => setActiveTab('manual')}
            className={`whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm ${
              activeTab === 'manual'
                ? 'border-emerald-500 text-emerald-600'
                : 'border-transparent text-zinc-500 hover:text-zinc-700 hover:border-zinc-300'
            }`}
          >
            Manual Booking
          </button>
          <button
            onClick={() => setActiveTab('settings')}
            className={`whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm ${
              activeTab === 'settings'
                ? 'border-emerald-500 text-emerald-600'
                : 'border-transparent text-zinc-500 hover:text-zinc-700 hover:border-zinc-300'
            }`}
          >
            Settings
          </button>
        </nav>
      </div>

      {message && (
        <div className={`mb-6 p-4 rounded-md ${message.type === 'success' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-red-50 text-red-800 border border-red-200'}`}>
          {message.text}
        </div>
      )}

      <div className="space-y-16">
        {/* Bookings View */}
        {activeTab === 'bookings' && (
        <section>
          <div className="mb-6">
            <h2 className="text-2xl font-semibold text-zinc-900">Recent Bookings</h2>
            <p className="text-sm text-zinc-500 mt-1">View all customer reservations.</p>
          </div>
          <div className="bg-white rounded-2xl border border-zinc-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-zinc-200">
                <thead className="bg-zinc-50">
                  <tr>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-zinc-500 uppercase tracking-wider">Date & Time</th>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-zinc-500 uppercase tracking-wider">Customer</th>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-zinc-500 uppercase tracking-wider">Total</th>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-zinc-500 uppercase tracking-wider">Due</th>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-zinc-500 uppercase tracking-wider">Status</th>
                    <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-zinc-500 uppercase tracking-wider">Action</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-zinc-200">
                  {bookings.map((booking) => {
                    const isAdvancePaid = booking.status.includes('advance');
                    const advanceAmount = isAdvancePaid ? 500 : (booking.status === 'confirmed' || booking.status === 'completed' || booking.status.includes('full') || booking.status === 'completed_cash' ? booking.price : 0);
                    const dueAmount = booking.price - advanceAmount;

                    return (
                    <tr key={booking.id}>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-zinc-900">
                        {booking.date} at {booking.hour === 12 ? 12 : booking.hour % 12}:00 {booking.hour >= 12 ? 'PM' : 'AM'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-zinc-900">
                        <div>{booking.customer_name}</div>
                        <div className="text-zinc-500 text-xs">{booking.customer_phone}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-zinc-900">
                        ৳{booking.price}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-red-600">
                        {dueAmount > 0 ? `৳${dueAmount}` : 'None'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-zinc-900 capitalize">
                        <span className={`px-3 py-1 inline-flex text-xs font-semibold rounded-full ${
                          booking.status === 'cancelled' ? 'bg-red-100 text-red-800' :
                          (booking.status === 'confirmed' || booking.status.includes('full') || booking.status === 'completed_cash') ? 'bg-emerald-100 text-emerald-800' : 
                          booking.status.startsWith('paid_') ? 'bg-blue-100 text-blue-800' :
                          'bg-zinc-100 text-zinc-800'
                        }`}>
                          {booking.status.replace(/_/g, ' ')}
                        </span>
                        {booking.status === 'cancelled' && booking.cancel_reason && (
                          <div className="text-xs text-red-600 mt-1 max-w-[200px] truncate" title={booking.cancel_reason}>
                            Reason: {booking.cancel_reason}
                          </div>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        {booking.status !== 'cancelled' && (
                          <div className="flex justify-end gap-2">
                            {dueAmount > 0 ? (
                              <Button size="sm" variant="outline" onClick={() => handleClearDue(booking.id)} className="text-emerald-600 border-emerald-200 hover:bg-emerald-50">
                                Clear Due
                              </Button>
                            ) : (
                              <span className="text-zinc-400 self-center">All settled</span>
                            )}
                            <Button size="sm" variant="outline" onClick={() => { setBookingToCancel(booking.id); setCancelModalOpen(true); }} className="text-red-600 border-red-200 hover:bg-red-50">
                              Cancel
                            </Button>
                          </div>
                        )}
                      </td>
                    </tr>
                  )})}
                  {bookings.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-6 py-4 text-center text-sm text-zinc-500">
                        No bookings found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
        )}

        {/* Manual Booking */}
        {activeTab === 'manual' && (
        <section className="mb-12">
          <div className="mb-6">
            <h2 className="text-2xl font-semibold text-zinc-900">Manual Booking</h2>
            <p className="text-sm text-zinc-500 mt-1">Create a reservation on behalf of a customer.</p>
          </div>
          <form onSubmit={handleManualBooking} className="bg-white p-8 rounded-2xl border border-zinc-200 shadow-sm">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <div>
                <label className="block text-sm font-medium text-zinc-700">Date</label>
                <input
                  type="date"
                  required
                  value={manualDate}
                  onChange={(e) => setManualDate(e.target.value)}
                  className="mt-1 block w-full rounded-md border-zinc-300 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm border p-2"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-700">Hour (0-23)</label>
                <input
                  type="number"
                  min="0"
                  max="23"
                  required
                  value={manualHour}
                  onChange={(e) => setManualHour(parseInt(e.target.value))}
                  className="mt-1 block w-full rounded-md border-zinc-300 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm border p-2"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-700">Customer Name</label>
                <input
                  type="text"
                  required
                  value={manualName}
                  onChange={(e) => setManualName(e.target.value)}
                  className="mt-1 block w-full rounded-md border-zinc-300 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm border p-2"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-700">Phone</label>
                <input
                  type="tel"
                  required
                  value={manualPhone}
                  onChange={(e) => setManualPhone(e.target.value)}
                  className="mt-1 block w-full rounded-md border-zinc-300 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm border p-2"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-700 mb-1">Price (৳)</label>
                <input
                  type="number"
                  required
                  min="0"
                  value={manualPrice}
                  onChange={(e) => setManualPrice(parseFloat(e.target.value))}
                  className="mt-1 block w-full rounded-md border-zinc-300 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm border p-2"
                />
              </div>
            </div>
            <div className="mt-8 flex justify-end">
              <Button type="submit" disabled={saving}>
                Create Manual Booking
              </Button>
            </div>
          </form>
        </section>
        )}

        {/* Operating Hours & Pricing Settings */}
        {activeTab === 'settings' && (
          <div className="space-y-16">
            <section>
              <div className="mb-6">
                <h2 className="text-2xl font-semibold text-zinc-900">Operating Hours</h2>
                <p className="text-sm text-zinc-500 mt-1">Configure when the pitch is open for bookings.</p>
              </div>
              <div className="bg-white p-8 rounded-2xl border border-zinc-200 shadow-sm">
                {pitchSettings.map((pitch) => (
                  <div key={pitch.id} className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-sm font-medium text-zinc-700">Open Time (24h format)</label>
                      <input
                        type="number"
                        min="0"
                        max="23"
                        value={pitch.open_time}
                        onChange={(e) => handlePitchChange(pitch.id, 'open_time', parseInt(e.target.value))}
                        className="mt-1 block w-full rounded-md border-zinc-300 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm border p-2.5"
                      />
                      <p className="text-xs text-zinc-500 mt-1">e.g., 6 for 6:00 AM</p>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-zinc-700">Close Time (24h format)</label>
                      <input
                        type="number"
                        min="1"
                        max="24"
                        value={pitch.close_time}
                        onChange={(e) => handlePitchChange(pitch.id, 'close_time', parseInt(e.target.value))}
                        className="mt-1 block w-full rounded-md border-zinc-300 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm border p-2.5"
                      />
                      <p className="text-xs text-zinc-500 mt-1">e.g., 23 for 11:00 PM</p>
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-sm font-medium text-zinc-700">Hero Background Video URL</label>
                      <input
                        type="text"
                        value={pitch.video_url || ''}
                        onChange={(e) => {
                          handlePitchChange(pitch.id, 'video_url', e.target.value);
                          setVideoErrors(prev => ({ ...prev, [pitch.id]: '' }));
                        }}
                        className="mt-1 block w-full rounded-md border-zinc-300 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm border p-2.5"
                        placeholder="e.g., https://assets.mixkit.co/videos/preview/mixkit-playing-football-on-a-wet-field-40093-large.mp4"
                      />
                      <p className="text-xs text-zinc-500 mt-1">Provide a direct MP4 link to play on the home page background.</p>
                      
                      {/* Presets and Helpers */}
                      <div className="mt-3 flex flex-wrap gap-2 items-center">
                        <span className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">Presets:</span>
                        <button
                          type="button"
                          onClick={() => {
                            handlePitchChange(pitch.id, 'video_url', 'https://cdn.plyr.io/static/demo/View_From_A_Blue_Moon_Trailer-576p.mp4');
                            setVideoErrors(prev => ({ ...prev, [pitch.id]: '' }));
                          }}
                          className="px-2 py-1 text-xs bg-emerald-50 border border-emerald-200 text-emerald-700 rounded hover:bg-emerald-100 transition"
                        >
                          Cinematic Sports (Recommended - Unblocked)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            handlePitchChange(pitch.id, 'video_url', 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4');
                            setVideoErrors(prev => ({ ...prev, [pitch.id]: '' }));
                          }}
                          className="px-2 py-1 text-xs bg-zinc-100 border border-zinc-200 text-zinc-700 rounded hover:bg-zinc-200 transition"
                        >
                          Big Buck Bunny (Unblocked)
                        </button>
                      </div>

                      {/* Live Video Preview Box */}
                      {pitch.video_url && (
                        <div className="mt-4 p-4 bg-zinc-50 rounded-xl border border-zinc-200">
                          <span className="text-xs font-semibold text-zinc-500 block mb-2">Live URL Playback Status & Preview:</span>
                          <div className="relative aspect-video max-w-sm rounded-lg overflow-hidden bg-black border border-zinc-300">
                            <video
                              key={pitch.video_url}
                              src={pitch.video_url}
                              controls
                              muted
                              playsInline
                              className="w-full h-full object-cover"
                              onLoadedMetadata={() => {
                                setVideoErrors(prev => ({ ...prev, [pitch.id]: 'OK' }));
                              }}
                              onError={(e) => {
                                const target = e.target as HTMLVideoElement;
                                const error = target.error;
                                let msg = "Blocked, invalid, or returned an error.";
                                if (error) {
                                  if (error.code === 2) msg = "Network error or CORS block.";
                                  else if (error.code === 4) msg = "Format not supported or 403 Forbidden.";
                                }
                                setVideoErrors(prev => ({ ...prev, [pitch.id]: `Error: ${msg}` }));
                              }}
                            />
                          </div>
                          
                          {videoErrors[pitch.id] === 'OK' ? (
                            <p className="text-xs text-emerald-600 mt-2 font-medium flex items-center gap-1">
                              <span>●</span> Video URL is verified and loading successfully!
                            </p>
                          ) : videoErrors[pitch.id] ? (
                            <div className="mt-2 text-xs text-red-600 bg-red-50 p-2.5 rounded-lg border border-red-200">
                              <p className="font-semibold">⚠️ Playback Error Detected:</p>
                              <p className="mt-0.5">{videoErrors[pitch.id]}</p>
                              <p className="mt-1 text-[11px] text-red-500 leading-normal">
                                Some stock providers (like Mixkit) actively block embedding on external websites (403 Forbidden). 
                                If this URL is blocked, the home page will automatically use the high-performance Cinematic Sports fallback video to keep your site gorgeous.
                              </p>
                            </div>
                          ) : (
                            <p className="text-xs text-zinc-500 mt-2">Checking stream connection...</p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section>
              <div className="mb-6 flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-semibold text-zinc-900">Pricing Plans</h2>
                  <p className="text-sm text-zinc-500 mt-1">Manage rates for different time slots.</p>
                </div>
                <Button onClick={handleSave} disabled={saving}>
                  {saving ? 'Saving...' : 'Save All Changes'}
                </Button>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {pricing.map((plan) => (
                  <div key={plan.id} className="bg-white p-8 rounded-2xl border border-zinc-200 shadow-sm flex flex-col">
                    <div className="flex justify-between items-center mb-6 border-b border-zinc-100 pb-4">
                      <h3 className="text-xl font-semibold text-zinc-900 capitalize">{plan.type} Slot</h3>
                      <div className="flex items-center gap-2 bg-zinc-50 px-3 py-2 rounded-lg border border-zinc-200">
                        <span className="text-sm font-medium text-zinc-700">৳</span>
                        <input
                          type="number"
                          value={plan.price}
                          onChange={(e) => handlePricingChange(plan.id, 'price', parseFloat(e.target.value))}
                          className="block w-24 rounded-md border-zinc-300 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm border p-2"
                        />
                        <span className="text-sm text-zinc-500">/hr</span>
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-zinc-700">Plan Name</label>
                        <input
                          type="text"
                          value={plan.name}
                          onChange={(e) => handlePricingChange(plan.id, 'name', e.target.value)}
                          className="mt-1 block w-full rounded-md border-zinc-300 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm border p-2"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-zinc-700 mb-1">Time Range Text</label>
                        <input
                          type="text"
                          value={plan.time_range}
                          onChange={(e) => handlePricingChange(plan.id, 'time_range', e.target.value)}
                          className="mt-1 block w-full rounded-md border-zinc-300 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm border p-2"
                        />
                      </div>
                      <div className="md:col-span-2 mt-2">
                        <label className="block text-sm font-medium text-zinc-700 mb-1">Description</label>
                        <input
                          type="text"
                          value={plan.description || ''}
                          onChange={(e) => handlePricingChange(plan.id, 'description', e.target.value)}
                          className="mt-1 block w-full rounded-md border-zinc-300 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm border p-2"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}
      </div>

      {cancelModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl shadow-lg p-6 w-full max-w-md animate-in fade-in zoom-in-95 duration-200">
            <h3 className="text-lg font-semibold text-zinc-900 mb-2">Cancel Booking</h3>
            <p className="text-sm text-zinc-500 mb-4">Please provide a brief reason for cancelling this booking. This will be visible to the customer.</p>
            <textarea
              className="w-full border border-zinc-300 rounded-lg p-3 text-sm focus:ring-red-500 focus:border-red-500 mb-4 min-h-[100px]"
              placeholder="e.g., Pitch under maintenance, double booked, etc."
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
            ></textarea>
            <div className="flex justify-end gap-3">
              <Button variant="outline" onClick={() => { setCancelModalOpen(false); setBookingToCancel(null); setCancelReason(''); }}>
                Go Back
              </Button>
              <Button onClick={handleCancelBooking} disabled={!cancelReason.trim()} className="bg-red-600 hover:bg-red-700 text-white border-transparent">
                Confirm Cancellation
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
