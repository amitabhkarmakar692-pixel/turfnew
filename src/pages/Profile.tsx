import { useState, useEffect } from 'react';
import { supabase } from '@/src/lib/supabase';
import { Button } from '@/src/components/ui/Button';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { cn } from '@/src/lib/utils';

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

export default function Profile() {
  const [user, setUser] = useState<any>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const paymentStatus = searchParams.get('payment');

  useEffect(() => {
    const fetchUserAndBookings = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      
      if (!session) {
        navigate('/login');
        return;
      }
      
      setUser(session.user);
      
      // In a real app we might filter by user_id. Here we'll filter by the email/name if we don't have user_id on the bookings table.
      // But since we didn't add user_id to bookings table originally, we'll just fetch by customer_name matching the user's name/email as a hack, or we can fetch all and filter client side for safety (not ideal but works for this demo if RLS allows it).
      // Actually, wait, RLS for bookings was set up:
      // Allow public to insert bookings. Allow auth all on bookings.
      const name = session.user.user_metadata?.full_name || session.user.email?.split('@')[0] || "";
      const { data, error } = await supabase
        .from('bookings')
        .select('*')
        .eq('customer_name', name)
        .order('date', { ascending: false })
        .order('hour', { ascending: true });
      const provider = searchParams.get('provider');
      const bookingId = searchParams.get('bookingId');
      const paymentStatus = searchParams.get('payment');
      
      let finalBookings = data || [];
      
      if (paymentStatus === 'success' && bookingId && provider && finalBookings.length > 0) {
        const bookingToUpdate = finalBookings.find(b => b.id === bookingId && b.status === 'pending_payment');
        if (bookingToUpdate) {
          const newStatus = `paid_${provider}_advance`;
          await supabase.from('bookings').update({ status: newStatus }).eq('id', bookingId);
          finalBookings = finalBookings.map(b => b.id === bookingId ? { ...b, status: newStatus } : b);
        }
      } else if (paymentStatus === 'success_due' && bookingId && provider && finalBookings.length > 0) {
        const bookingToUpdate = finalBookings.find(b => b.id === bookingId && b.status.includes('advance'));
        if (bookingToUpdate) {
          const newStatus = `paid_${provider}_full`;
          await supabase.from('bookings').update({ status: newStatus }).eq('id', bookingId);
          finalBookings = finalBookings.map(b => b.id === bookingId ? { ...b, status: newStatus } : b);
        }
      }

      setBookings(finalBookings);
      setLoading(false);
    };

    fetchUserAndBookings();
  }, [navigate]);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    navigate('/');
  };

  if (loading) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <div className="text-zinc-500">Loading profile...</div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-12 sm:px-6 lg:px-8">
      {paymentStatus === 'success' && (
        <div className="mb-8 p-4 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-xl">
          <h3 className="font-semibold text-lg">Payment Successful!</h3>
          <p>Your booking has been confirmed. Thank you.</p>
        </div>
      )}

      <div className="bg-white rounded-2xl shadow-sm border border-zinc-200 overflow-hidden mb-12">
        <div className="p-8 sm:p-10">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-zinc-900">My Profile</h1>
              <p className="mt-2 text-zinc-600">{user?.email}</p>
            </div>
            <Button variant="outline" onClick={handleSignOut}>
              Sign Out
            </Button>
          </div>
        </div>
      </div>

      <div className="mb-8">
        <h2 className="text-2xl font-bold text-zinc-900 mb-6">My Bookings</h2>
        
        {bookings.length > 0 ? (
          <div className="bg-white rounded-2xl border border-zinc-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-zinc-200">
                <thead className="bg-zinc-50">
                  <tr>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-zinc-500 uppercase tracking-wider">Date & Time</th>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-zinc-500 uppercase tracking-wider">Total</th>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-zinc-500 uppercase tracking-wider">Advance</th>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-zinc-500 uppercase tracking-wider">Due</th>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-zinc-500 uppercase tracking-wider">Status</th>
                    <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-zinc-500 uppercase tracking-wider">Action</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-zinc-200">
                  {bookings.map((booking) => {
                    const isAdvancePaid = booking.status.includes('advance');
                    const advanceAmount = isAdvancePaid ? 500 : (booking.status === 'confirmed' || booking.status === 'completed' || booking.status.includes('full') ? booking.price : 0);
                    const dueAmount = booking.price - advanceAmount;
                    
                    return (
                    <tr key={booking.id}>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-zinc-900">
                        <span className="font-medium">{booking.date}</span> at {booking.hour === 12 ? 12 : booking.hour % 12}:00 {booking.hour >= 12 ? 'PM' : 'AM'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-zinc-900">
                        ৳{booking.price}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-zinc-900">
                        ৳{advanceAmount}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-zinc-900 font-medium text-red-600">
                        {dueAmount > 0 ? `৳${dueAmount}` : 'None'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-zinc-900 capitalize">
                        <span className={cn(
                          "px-3 py-1 inline-flex text-xs font-semibold rounded-full",
                          booking.status === 'cancelled' ? 'bg-red-100 text-red-800' :
                          (booking.status === 'confirmed' || booking.status.includes('full')) ? 'bg-emerald-100 text-emerald-800' : 
                          booking.status.startsWith('paid_') ? 'bg-blue-100 text-blue-800' :
                          'bg-zinc-100 text-zinc-800'
                        )}>
                          {booking.status.replace(/_/g, ' ')}
                        </span>
                        {booking.status === 'cancelled' && booking.cancel_reason && (
                          <div className="text-xs text-red-600 mt-1 max-w-[200px] truncate" title={booking.cancel_reason}>
                            Reason: {booking.cancel_reason}
                          </div>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        {booking.status !== 'cancelled' ? (
                          dueAmount > 0 ? (
                            <div className="flex justify-end gap-2">
                               <Button size="sm" variant="outline" className="text-pink-600 border-pink-200 hover:bg-pink-50" onClick={() => window.location.href = `/api/payment/due?bookingId=${booking.id}&amount=${dueAmount}&provider=bkash`}>Pay bKash</Button>
                               <Button size="sm" variant="outline" className="text-orange-600 border-orange-200 hover:bg-orange-50" onClick={() => window.location.href = `/api/payment/due?bookingId=${booking.id}&amount=${dueAmount}&provider=nagad`}>Pay Nagad</Button>
                            </div>
                          ) : (
                             <span className="text-zinc-400">All settled</span>
                          )
                        ) : (
                           <span className="text-zinc-400">Cancelled</span>
                        )}
                      </td>
                    </tr>
                  )})}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="bg-zinc-50 rounded-2xl border border-zinc-200 border-dashed p-12 text-center">
            <p className="text-zinc-500 mb-4">You have no bookings yet.</p>
            <Button onClick={() => navigate('/booking')}>Book a Pitch</Button>
          </div>
        )}
      </div>
    </div>
  );
}
