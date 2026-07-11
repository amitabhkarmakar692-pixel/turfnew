import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/src/lib/supabase';
import { Button } from '@/src/components/ui/Button';
import { format } from 'date-fns';
import { Upload, Loader2, Video, Image as ImageIcon, CheckCircle, AlertTriangle, ArrowUp, ArrowDown, Plus, Trash2, Calendar as CalendarIcon, Clock, Lock, Unlock, User, ShieldAlert, Check, X } from 'lucide-react';
import { DayPicker } from 'react-day-picker';
import 'react-day-picker/dist/style.css';

interface PricingSetting {
  id: string;
  name: string;
  type: string;
  price: number;
  description: string;
  time_range: string;
}

interface MediaItem {
  id: string;
  url: string;
  type: 'video' | 'image';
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
  const [uploading, setUploading] = useState<Record<string, boolean>>({});
  const [uploadError, setUploadError] = useState<Record<string, string>>({});
  const [sqlCopied, setSqlCopied] = useState(false);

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
                id: `media-${idx}-${Math.random().toString(36).substring(2, 5)}`,
                url: item,
                type: isImg ? 'image' as const : 'video' as const
              };
            }
            const itemUrl = item.url || '';
            const isImg = itemUrl.match(/\.(jpeg|jpg|gif|png|webp|svg)/i) || itemUrl.includes('unsplash.com') || itemUrl.includes('images.unsplash.com');
            return {
              id: item.id || `media-${idx}-${Math.random().toString(36).substring(2, 5)}`,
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

  const updateMediaItems = async (pitchId: string, items: MediaItem[]) => {
    const serialized = JSON.stringify(items.map(item => ({ url: item.url, type: item.type })));
    handlePitchChange(pitchId, 'video_url', serialized);
    try {
      await supabase
        .from('pitch_settings')
        .update({ video_url: serialized })
        .eq('id', pitchId);
    } catch (e) {
      console.warn("Auto-save of sequence failed, but changes will save on Save Settings click:", e);
    }
  };

  const handleFileUpload = async (pitchId: string, file: File) => {
    if (!file) return;

    const isVideo = file.type.startsWith("video/");
    const isImage = file.type.startsWith("image/");
    if (!isVideo && !isImage) {
      setUploadError(prev => ({ ...prev, [pitchId]: "Please upload a valid image or video file (MP4, PNG, JPG, etc)." }));
      return;
    }

    if (file.size > 100 * 1024 * 1024) {
      setUploadError(prev => ({ ...prev, [pitchId]: "File size exceeds the 100MB limit." }));
      return;
    }

    setUploading(prev => ({ ...prev, [pitchId]: true }));
    setUploadError(prev => ({ ...prev, [pitchId]: "" }));

    try {
      let fileToUpload: File | Blob = file;

      // Automatically compress images to optimize space and upload faster
      if (isImage && file.size > 1 * 1024 * 1024) {
        try {
          fileToUpload = await new Promise<File>((resolve) => {
            const reader = new FileReader();
            reader.readAsDataURL(file);
            reader.onload = (event) => {
              const img = new Image();
              img.src = event.target?.result as string;
              img.onload = () => {
                const canvas = document.createElement('canvas');
                let width = img.width;
                let height = img.height;
                const MAX_WIDTH = 1600;
                const MAX_HEIGHT = 1600;
                
                if (width > height) {
                  if (width > MAX_WIDTH) {
                    height *= MAX_WIDTH / width;
                    width = MAX_WIDTH;
                  }
                } else {
                  if (height > MAX_HEIGHT) {
                    width *= MAX_HEIGHT / height;
                    height = MAX_HEIGHT;
                  }
                }
                
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                ctx?.drawImage(img, 0, 0, width, height);
                
                canvas.toBlob(
                  (blob) => {
                    if (blob && blob.size < file.size) {
                      resolve(new File([blob], file.name, { type: 'image/jpeg' }));
                    } else {
                      resolve(file);
                    }
                  },
                  'image/jpeg',
                  0.82
                );
              };
              img.onerror = () => resolve(file);
            };
            reader.onerror = () => resolve(file);
          });
        } catch (compressErr) {
          console.warn("Image compression failed, uploading original:", compressErr);
        }
      }

      let uploadedUrl = "";
      const bucketName = 'pitch-media';
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
      const ext = file.name.substring(file.name.lastIndexOf('.'));
      const filename = `uploads/${uniqueSuffix}${ext}`;

      // Layer 1: Try to upload directly to Supabase Storage
      try {
        let { data: uploadData, error: uploadErr } = await supabase.storage
          .from(bucketName)
          .upload(filename, fileToUpload, {
            cacheControl: '3600',
            upsert: true
          });

        if (uploadErr && (uploadErr.message?.includes('not found') || uploadErr.message?.includes('bucket'))) {
          console.log("Bucket not found. Attempting to create bucket:", bucketName);
          const { error: createErr } = await supabase.storage.createBucket(bucketName, {
            public: true
          });
          
          if (!createErr) {
            const retry = await supabase.storage
              .from(bucketName)
              .upload(filename, fileToUpload, {
                cacheControl: '3600',
                upsert: true
              });
            uploadData = retry.data;
            uploadErr = retry.error;
          }
        }

        if (uploadErr) {
          throw uploadErr;
        }

        const { data: publicUrlData } = supabase.storage
          .from(bucketName)
          .getPublicUrl(filename);

        if (publicUrlData?.publicUrl) {
          uploadedUrl = publicUrlData.publicUrl;
        } else {
          throw new Error("Failed to retrieve public URL from Supabase Storage.");
        }
      } catch (storageError: any) {
        console.warn("Direct Supabase Storage upload failed. Checking local backup option:", storageError.message || storageError);
        
        // Layer 2 Fallback: If Supabase Storage upload fails, and file is small enough (< 4MB), upload to Local API
        if (fileToUpload.size <= 4 * 1024 * 1024) {
          try {
            const formData = new FormData();
            formData.append("file", fileToUpload);

            const res = await fetch("/api/upload", {
              method: "POST",
              body: formData,
            });

            if (res.ok) {
              const data = await res.json();
              if (data.url) {
                uploadedUrl = data.url;
              } else {
                throw new Error("No URL returned from local server.");
              }
            } else {
              throw new Error(`Local server returned status: ${res.status}`);
            }
          } catch (localError: any) {
            throw new Error(`Both direct Supabase upload and local backup failed.\nDirect: ${storageError.message || storageError}\nLocal backup: ${localError.message || localError}`);
          }
        } else {
          // File is too large for local upload fallback (over 4MB limit), so throw the original Supabase storage error
          throw new Error(
            `Supabase Storage upload failed: ${storageError.message || storageError}. \n\n` +
            `Your file is too large (${(fileToUpload.size / 1024 / 1024).toFixed(1)}MB) for serverless local uploads, meaning it must be uploaded directly to Supabase Storage. Please create the public bucket and policies in your Supabase project to allow direct uploads.`
          );
        }
      }

      if (!uploadedUrl) {
        throw new Error("Failed to obtain a valid upload URL.");
      }

      const currentPitch = pitchSettings.find(p => p.id === pitchId);
      const currentItems = parseMediaItems(currentPitch?.video_url);
      const newItem: MediaItem = {
        id: `media-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`,
        url: uploadedUrl,
        type: isImage ? 'image' : 'video'
      };
      await updateMediaItems(pitchId, [...currentItems, newItem]);
      setVideoErrors(prev => ({ ...prev, [pitchId]: "OK" }));
    } catch (error: any) {
      console.error("Upload error:", error);
      setUploadError(prev => ({ ...prev, [pitchId]: `Upload failed: ${error.message || error}` }));
    } finally {
      setUploading(prev => ({ ...prev, [pitchId]: false }));
    }
  };

  const addPreset = (pitchId: string, url: string, type: 'video' | 'image') => {
    const currentPitch = pitchSettings.find(p => p.id === pitchId);
    const currentItems = parseMediaItems(currentPitch?.video_url);
    const newItem: MediaItem = {
      id: `media-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`,
      url,
      type
    };
    updateMediaItems(pitchId, [...currentItems, newItem]);
  };

  const moveMediaItem = (pitchId: string, index: number, direction: 'up' | 'down') => {
    const currentPitch = pitchSettings.find(p => p.id === pitchId);
    if (!currentPitch) return;
    const items = [...parseMediaItems(currentPitch.video_url)];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= items.length) return;
    
    const temp = items[index];
    items[index] = items[targetIndex];
    items[targetIndex] = temp;
    
    updateMediaItems(pitchId, items);
  };

  const deleteMediaItem = (pitchId: string, index: number) => {
    const currentPitch = pitchSettings.find(p => p.id === pitchId);
    if (!currentPitch) return;
    const items = [...parseMediaItems(currentPitch.video_url)];
    items.splice(index, 1);
    updateMediaItems(pitchId, items);
  };

  const updateMediaItemField = (pitchId: string, index: number, field: keyof MediaItem, value: string) => {
    const currentPitch = pitchSettings.find(p => p.id === pitchId);
    if (!currentPitch) return;
    const items = [...parseMediaItems(currentPitch.video_url)];
    items[index] = { ...items[index], [field]: value } as any;
    updateMediaItems(pitchId, items);
  };
  
  // Manual booking state
  const [customUrl, setCustomUrl] = useState('');
  const [customType, setCustomType] = useState<'video' | 'image'>('image');
  const [manualDate, setManualDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [manualHour, setManualHour] = useState<number>(12);
  const [manualName, setManualName] = useState('');
  const [manualPhone, setManualPhone] = useState('');
  const [manualPrice, setManualPrice] = useState<number>(30);

  // Calendar & Slot Control states
  const [controlDate, setControlDate] = useState<Date>(new Date());
  const [blockReasons, setBlockReasons] = useState<Record<number, string>>({});
  const [isBlocking, setIsBlocking] = useState<boolean>(false);

  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'bookings' | 'manual' | 'settings' | 'calendar'>('bookings');

  const handleBlockSlot = async (hour: number, reason?: string) => {
    setIsBlocking(true);
    try {
      const dateStr = format(controlDate, 'yyyy-MM-dd');
      const peakPlan = pricing.find(p => p.type === 'peak');
      const offPeakPlan = pricing.find(p => p.type === 'off-peak');
      const peakPrice = peakPlan ? peakPlan.price : 50;
      const offPeakPrice = offPeakPlan ? offPeakPlan.price : 30;
      const price = hour >= 16 ? peakPrice : offPeakPrice;

      const { error } = await supabase.from('bookings').insert({
        date: dateStr,
        hour: hour,
        customer_name: reason?.trim() || 'Blocked by Admin',
        customer_phone: 'N/A',
        price: price,
        status: 'blocked'
      });

      if (error) {
        if (error.code === '23505') {
          throw new Error('This slot is already booked or blocked.');
        }
        throw error;
      }

      setMessage({ type: 'success', text: `Slot at ${hour === 12 ? 12 : hour % 12}:00 ${hour >= 12 ? 'PM' : 'AM'} blocked successfully.` });
      setBlockReasons(prev => ({ ...prev, [hour]: '' }));
      await fetchBookings();
    } catch (err: any) {
      console.error('Error blocking slot:', err);
      setMessage({ type: 'error', text: err.message || 'Failed to block slot.' });
    } finally {
      setIsBlocking(false);
    }
  };

  const handleUnblockSlot = async (bookingId: string, hour: number) => {
    setIsBlocking(true);
    try {
      const { error } = await supabase.from('bookings').delete().eq('id', bookingId);
      if (error) throw error;

      setMessage({ type: 'success', text: `Slot at ${hour === 12 ? 12 : hour % 12}:00 ${hour >= 12 ? 'PM' : 'AM'} unblocked successfully.` });
      await fetchBookings();
    } catch (err: any) {
      console.error('Error unblocking slot:', err);
      setMessage({ type: 'error', text: err.message || 'Failed to unblock slot.' });
    } finally {
      setIsBlocking(false);
    }
  };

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
    setMessage(null);
    try {
      const [pricingRes, pitchRes] = await Promise.all([
        supabase.from('pricing_settings').select('*').order('type'),
        supabase.from('pitch_settings').select('*').limit(1)
      ]);

      // 1. Check if tables do not exist (suggest running the SQL file)
      const dbError = pricingRes.error || pitchRes.error;
      if (dbError) {
        if (dbError.message?.includes('relation') || dbError.message?.includes('does not exist')) {
          setMessage({
            type: 'error',
            text: 'Database tables not found in Supabase! To fix this, please go to your Supabase Dashboard SQL Editor, copy the contents of the "supabase_schema.sql" file from this project root, and run it to create the required tables.'
          });
          setLoading(false);
          return;
        }
        throw dbError;
      }

      let pricingData = pricingRes.data || [];
      let pitchData = pitchRes.data || [];

      // 2. Auto-seed Pricing Settings if empty
      if (pricingData.length === 0) {
        const defaultPricing = [
          {
            name: 'Off-Peak (Morning)',
            type: 'off-peak',
            price: 30,
            description: 'Perfect for early risers and morning practices.',
            time_range: '6:00 AM - 4:00 PM (Mon-Fri)',
            features: ['Standard 5v5/7v7 Pitch', 'Locker room access']
          },
          {
            name: 'Peak Hours (Evening)',
            type: 'peak',
            price: 50,
            description: 'The prime time for competitive matches after work.',
            time_range: '4:00 PM - 12:00 AM (Mon-Fri)',
            features: ['Stadium Floodlights', 'Complimentary water bottles']
          },
          {
            name: 'Weekends & Holidays',
            type: 'weekend',
            price: 40,
            description: 'Full day access rates for weekend warriors.',
            time_range: 'All Day (Sat-Sun)',
            features: ['Tournament support available', 'Free bibs & balls rental']
          }
        ];

        const { data: insertedPricing, error: insertPricingErr } = await supabase
          .from('pricing_settings')
          .insert(defaultPricing)
          .select();

        if (!insertPricingErr && insertedPricing) {
          pricingData = insertedPricing;
        } else if (insertPricingErr) {
          console.error('Failed to auto-seed pricing settings:', insertPricingErr);
        }
      }

      // 3. Auto-seed Pitch Settings if empty
      if (pitchData.length === 0) {
        const defaultPitch = {
          name: 'Main Pitch',
          open_time: 6,
          close_time: 23,
          video_url: 'https://assets.mixkit.co/videos/preview/mixkit-playing-football-on-a-wet-field-40093-large.mp4'
        };

        const { data: insertedPitch, error: insertPitchErr } = await supabase
          .from('pitch_settings')
          .insert(defaultPitch)
          .select();

        if (!insertPitchErr && insertedPitch) {
          pitchData = insertedPitch;
        } else if (insertPitchErr) {
          console.error('Failed to auto-seed pitch settings:', insertPitchErr);
        }
      }

      setPricing(pricingData);
      setPitchSettings(pitchData);
    } catch (error: any) {
      console.error('Error fetching settings:', error);
      setMessage({ type: 'error', text: error.message || 'Failed to load settings.' });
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
    <div className="mx-auto max-w-5xl px-4 py-8 sm:py-12 sm:px-6 lg:px-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8 border-b border-zinc-200 pb-4 text-left">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-zinc-900">Admin Dashboard</h1>
          <p className="text-zinc-600 text-sm mt-1">Manage reservations, pricing, and operational hours.</p>
        </div>
        <Button variant="outline" onClick={handleSignOut} className="self-start sm:self-auto">Sign Out</Button>
      </div>

      <div className="mb-8 border-b border-zinc-200 overflow-x-auto scrollbar-none">
        <nav className="-mb-px flex space-x-8 min-w-max">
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
            onClick={() => setActiveTab('calendar')}
            className={`whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm ${
              activeTab === 'calendar'
                ? 'border-emerald-500 text-emerald-600'
                : 'border-transparent text-zinc-500 hover:text-zinc-700 hover:border-zinc-300'
            }`}
          >
            Calendar & Slots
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
          <div className="space-y-4">
            {/* Desktop Table View */}
            <div className="hidden md:block bg-white rounded-2xl border border-zinc-200 shadow-sm overflow-hidden">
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

            {/* Mobile Card List View */}
            <div className="block md:hidden space-y-4">
              {bookings.map((booking) => {
                const isAdvancePaid = booking.status.includes('advance');
                const advanceAmount = isAdvancePaid ? 500 : (booking.status === 'confirmed' || booking.status === 'completed' || booking.status.includes('full') || booking.status === 'completed_cash' ? booking.price : 0);
                const dueAmount = booking.price - advanceAmount;

                return (
                  <div key={booking.id} className="bg-white rounded-xl border border-zinc-200 p-4 shadow-sm space-y-3 text-left">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="text-[10px] text-zinc-400 font-semibold uppercase tracking-wider">Date & Time</p>
                        <p className="text-sm font-semibold text-zinc-900 mt-0.5">
                          {booking.date} at {booking.hour === 12 ? 12 : booking.hour % 12}:00 {booking.hour >= 12 ? 'PM' : 'AM'}
                        </p>
                      </div>
                      <span className={`px-2.5 py-0.5 text-[11px] font-semibold rounded-full capitalize shrink-0 ${
                        booking.status === 'cancelled' ? 'bg-red-100 text-red-800' :
                        (booking.status === 'confirmed' || booking.status.includes('full') || booking.status === 'completed_cash') ? 'bg-emerald-100 text-emerald-800' : 
                        booking.status.startsWith('paid_') ? 'bg-blue-100 text-blue-800' :
                        'bg-zinc-100 text-zinc-800'
                      }`}>
                        {booking.status.replace(/_/g, ' ')}
                      </span>
                    </div>

                    <div className="border-t border-zinc-100 pt-2.5 text-xs">
                      <p className="text-[10px] text-zinc-400 font-semibold uppercase tracking-wider mb-0.5">Customer Info</p>
                      <p className="font-semibold text-zinc-800">{booking.customer_name}</p>
                      <p className="text-zinc-500">{booking.customer_phone}</p>
                    </div>

                    <div className="grid grid-cols-2 gap-2 border-t border-zinc-100 pt-2.5 text-xs">
                      <div>
                        <span className="text-zinc-400 block font-medium">Total</span>
                        <span className="font-semibold text-zinc-800 mt-0.5 block">৳{booking.price}</span>
                      </div>
                      <div>
                        <span className="text-zinc-400 block font-medium">Due</span>
                        <span className={dueAmount > 0 ? "font-bold mt-0.5 block text-red-600" : "font-bold mt-0.5 block text-zinc-500"}>
                          {dueAmount > 0 ? `৳${dueAmount}` : 'None'}
                        </span>
                      </div>
                    </div>

                    {booking.status === 'cancelled' && booking.cancel_reason && (
                      <div className="bg-red-50 p-2.5 rounded-lg text-[11px] text-red-800 border border-red-100 leading-relaxed">
                        <span className="font-semibold">Cancellation Reason:</span> {booking.cancel_reason}
                      </div>
                    )}

                    {booking.status !== 'cancelled' && (
                      <div className="flex gap-2 pt-2 border-t border-zinc-100">
                        {dueAmount > 0 ? (
                          <Button size="sm" variant="outline" onClick={() => handleClearDue(booking.id)} className="flex-1 text-emerald-600 border-emerald-200 hover:bg-emerald-50 h-9">
                            Clear Due
                          </Button>
                        ) : (
                          <span className="flex-1 text-center py-1.5 text-zinc-400 text-xs font-semibold border border-dashed border-zinc-200 rounded-lg">All settled</span>
                        )}
                        <Button size="sm" variant="outline" onClick={() => { setBookingToCancel(booking.id); setCancelModalOpen(true); }} className="flex-1 text-red-600 border-red-200 hover:bg-red-50 h-9">
                          Cancel
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
              {bookings.length === 0 && (
                <div className="p-8 text-center text-sm text-zinc-500 bg-white rounded-xl border border-dashed border-zinc-200">
                  No bookings found.
                </div>
              )}
            </div>
          </div>
        </section>
        )}

        {/* Calendar & Slots Control */}
        {activeTab === 'calendar' && (
        <section className="mb-12">
          <div className="mb-6 text-left">
            <h2 className="text-2xl font-semibold text-zinc-900">Booking Calendar & Slots</h2>
            <p className="text-sm text-zinc-500 mt-1">Select a date to view reservations, block or unblock specific hours, and manage bookings.</p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left: Interactive Calendar */}
            <div className="lg:col-span-5 bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm flex flex-col items-center">
              <h3 className="text-lg font-semibold text-zinc-900 mb-4 flex items-center gap-2 self-start w-full border-b border-zinc-100 pb-2">
                <CalendarIcon className="h-5 w-5 text-emerald-600" />
                Select Date
              </h3>
              <div className="w-full overflow-x-auto flex justify-center py-2">
                <DayPicker
                  mode="single"
                  selected={controlDate}
                  onSelect={(date) => {
                    if (date) {
                      setControlDate(date);
                    }
                  }}
                  className="p-1 max-w-full text-sm"
                  modifiersClassNames={{
                    selected: "bg-emerald-600 text-white font-bold rounded-full",
                    today: "font-bold text-emerald-600",
                  }}
                />
              </div>
              <div className="mt-4 p-3 bg-zinc-50 rounded-xl border border-zinc-100 text-xs text-zinc-500 text-left w-full space-y-1">
                <p className="font-semibold text-zinc-700">Quick Stats for {format(controlDate, 'MMMM d, yyyy')}:</p>
                {(() => {
                  const dateStr = format(controlDate, 'yyyy-MM-dd');
                  const dayBookings = bookings.filter(b => b.date === dateStr && b.status !== 'cancelled');
                  const blockedCount = dayBookings.filter(b => b.status === 'blocked').length;
                  const customerCount = dayBookings.length - blockedCount;
                  
                  let openTime = pitchSettings[0]?.open_time || 6;
                  let closeTime = pitchSettings[0]?.close_time || 23;
                  const totalSlots = closeTime - openTime + 1;
                  const availableCount = totalSlots - dayBookings.length;

                  return (
                    <>
                      <p>• Total Slots: <span className="font-medium text-zinc-800">{totalSlots}</span></p>
                      <p>• Booked by Customers: <span className="font-medium text-emerald-600">{customerCount}</span></p>
                      <p>• Blocked by Admin: <span className="font-medium text-amber-600">{blockedCount}</span></p>
                      <p>• Remaining Available: <span className="font-medium text-blue-600">{availableCount}</span></p>
                    </>
                  );
                })()}
              </div>
            </div>

            {/* Right: Slots Controlling list */}
            <div className="lg:col-span-7 space-y-4 text-left">
              <div className="bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-zinc-100 pb-4 mb-4 gap-2">
                  <div>
                    <h3 className="text-lg font-semibold text-zinc-900 flex items-center gap-2">
                      <Clock className="h-5 w-5 text-emerald-600" />
                      Slots for {format(controlDate, 'EEEE, MMMM d, yyyy')}
                    </h3>
                    <p className="text-xs text-zinc-500 mt-0.5">Control availability of each hour segment.</p>
                  </div>
                </div>

                {/* Slots Grid/List */}
                <div className="space-y-3">
                  {(() => {
                    const dateStr = format(controlDate, 'yyyy-MM-dd');
                    const dayBookings = bookings.filter(b => b.date === dateStr);
                    
                    let openTime = pitchSettings[0]?.open_time || 6;
                    let closeTime = pitchSettings[0]?.close_time || 23;
                    const peakPlan = pricing.find(p => p.type === 'peak');
                    const offPeakPlan = pricing.find(p => p.type === 'off-peak');
                    const peakPrice = peakPlan ? peakPlan.price : 50;
                    const offPeakPrice = offPeakPlan ? offPeakPlan.price : 30;

                    const list = [];
                    for (let hour = openTime; hour <= closeTime; hour++) {
                      const activeBooking = dayBookings.find(b => b.hour === hour && b.status !== 'cancelled');
                      const basePrice = hour >= 16 ? peakPrice : offPeakPrice;
                      
                      list.push({ hour, booking: activeBooking, basePrice });
                    }

                    return list.map(({ hour, booking, basePrice }) => {
                      const timeStr = `${hour === 12 ? 12 : hour % 12}:00 ${hour >= 12 ? 'PM' : 'AM'}`;
                      
                      if (booking) {
                        const isBlocked = booking.status === 'blocked';
                        
                        if (isBlocked) {
                          return (
                            <div key={hour} className="flex flex-col sm:flex-row sm:items-center justify-between p-4 bg-zinc-50 rounded-xl border border-zinc-200 gap-3 transition-colors">
                              <div className="flex items-start gap-3">
                                <div className="p-2 bg-amber-100 rounded-lg text-amber-700 mt-0.5 shrink-0">
                                  <Lock className="h-4 w-4" />
                                </div>
                                <div>
                                  <div className="flex items-center gap-2">
                                    <span className="font-semibold text-zinc-800 text-sm">{timeStr}</span>
                                    <span className="px-2 py-0.5 text-[10px] font-semibold bg-amber-100 text-amber-800 rounded-full">Blocked</span>
                                  </div>
                                  <p className="text-xs text-zinc-500 mt-1 font-medium">Reason: {booking.customer_name}</p>
                                </div>
                              </div>
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={isBlocking}
                                onClick={() => handleUnblockSlot(booking.id, hour)}
                                className="self-end sm:self-auto text-amber-700 border-amber-200 hover:bg-amber-50 h-9"
                              >
                                {isBlocking ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Unblock Slot'}
                              </Button>
                            </div>
                          );
                        }

                        // Regular customer booking
                        const isAdvancePaid = booking.status.includes('advance');
                        const advanceAmount = isAdvancePaid ? 500 : (booking.status === 'confirmed' || booking.status === 'completed' || booking.status.includes('full') || booking.status === 'completed_cash' ? booking.price : 0);
                        const dueAmount = booking.price - advanceAmount;

                        return (
                          <div key={hour} className="flex flex-col p-4 bg-emerald-50/40 rounded-xl border border-emerald-100 gap-3 transition-colors">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-emerald-100/50 pb-2">
                              <div className="flex items-start gap-3">
                                <div className="p-2 bg-emerald-100 rounded-lg text-emerald-700 mt-0.5 shrink-0">
                                  <User className="h-4 w-4" />
                                </div>
                                <div>
                                  <div className="flex items-center gap-2">
                                    <span className="font-semibold text-zinc-900 text-sm">{timeStr}</span>
                                    <span className={`px-2 py-0.5 text-[10px] font-semibold rounded-full capitalize ${
                                      booking.status.includes('full') || booking.status === 'completed_cash' ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-blue-800'
                                    }`}>
                                      {booking.status.replace(/_/g, ' ')}
                                    </span>
                                  </div>
                                  <p className="text-xs text-zinc-700 mt-1">
                                    <span className="font-semibold">{booking.customer_name}</span> ({booking.customer_phone})
                                  </p>
                                </div>
                              </div>
                              <div className="text-right text-xs shrink-0">
                                <div className="text-zinc-500">Total: ৳{booking.price}</div>
                                <div className={dueAmount > 0 ? "text-red-600 font-semibold" : "text-zinc-500 font-semibold"}>
                                  {dueAmount > 0 ? `Due: ৳${dueAmount}` : 'Settled'}
                                </div>
                              </div>
                            </div>
                            
                            <div className="flex justify-end gap-2">
                              {dueAmount > 0 && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleClearDue(booking.id)}
                                  className="text-emerald-700 border-emerald-200 hover:bg-emerald-50 h-8"
                                >
                                  Clear Due
                                </Button>
                              )}
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setBookingToCancel(booking.id);
                                  setCancelModalOpen(true);
                                }}
                                className="text-red-600 border-red-200 hover:bg-red-50 h-8"
                              >
                                Cancel Booking
                              </Button>
                            </div>
                          </div>
                        );
                      }

                      // Available slot
                      return (
                        <div key={hour} className="flex flex-col sm:flex-row sm:items-center justify-between p-4 bg-white rounded-xl border border-zinc-200 hover:border-emerald-300 gap-3 transition-all hover:shadow-sm">
                          <div className="flex items-start gap-3">
                            <div className="p-2 bg-zinc-100 rounded-lg text-zinc-500 mt-0.5 shrink-0">
                              <Unlock className="h-4 w-4 text-emerald-600" />
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-zinc-800 text-sm">{timeStr}</span>
                                <span className="px-2 py-0.5 text-[10px] font-semibold bg-zinc-100 text-zinc-600 rounded-full">Available</span>
                              </div>
                              <p className="text-xs text-zinc-500 mt-1">Rate: ৳{basePrice}</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 self-end sm:self-auto w-full sm:w-auto justify-end">
                            <input
                              type="text"
                              placeholder="Reason (optional)"
                              value={blockReasons[hour] || ''}
                              onChange={(e) => setBlockReasons({ ...blockReasons, [hour]: e.target.value })}
                              className="px-2.5 py-1.5 text-xs border border-zinc-200 rounded-lg focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 w-full sm:w-[130px]"
                            />
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={isBlocking}
                              onClick={() => handleBlockSlot(hour, blockReasons[hour])}
                              className="text-zinc-700 border-zinc-200 hover:bg-zinc-50 h-9 shrink-0"
                            >
                              {isBlocking ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Block'}
                            </Button>
                            <Button
                              size="sm"
                              onClick={() => {
                                setManualDate(format(controlDate, 'yyyy-MM-dd'));
                                setManualHour(hour);
                                setManualPrice(basePrice);
                                setActiveTab('manual');
                              }}
                              className="bg-emerald-600 hover:bg-emerald-700 text-white shrink-0 h-9"
                            >
                              Book
                            </Button>
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>
              </div>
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
                    <div className="md:col-span-2 space-y-6">
                      <div>
                        <h3 className="text-base font-semibold text-zinc-900 flex items-center gap-2">
                          🖼️ Hero Background Media Sequence
                        </h3>
                        <p className="text-xs text-zinc-500 mt-1">
                          Manage the videos and images played on the Home Page hero section. If there is a video, it plays in a loop. If there are multiple images, they transition/crossfade one after another in a loop, sorted by your sequence below.
                        </p>
                      </div>

                      {/* Display current media sequence */}
                      <div className="space-y-3">
                        <span className="text-xs font-semibold text-zinc-500 uppercase tracking-wider block">Current Sequence:</span>
                        {parseMediaItems(pitch.video_url).length === 0 ? (
                          <div className="p-6 bg-zinc-50 rounded-xl border border-dashed border-zinc-300 text-center text-sm text-zinc-500">
                            No background media items set. A beautiful fallback stadium image will be used.
                          </div>
                        ) : (
                          <div className="space-y-3 max-h-[350px] overflow-y-auto pr-1">
                            {parseMediaItems(pitch.video_url).map((media, index, arr) => (
                              <div key={media.id} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 p-3 bg-zinc-50 rounded-xl border border-zinc-200 shadow-sm">
                                <div className="flex items-center gap-2.5">
                                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold shrink-0">
                                    {index + 1}
                                  </span>
                                  <div className="h-12 w-12 rounded-lg bg-zinc-800 flex items-center justify-center overflow-hidden border border-zinc-200 shrink-0">
                                    {media.type === 'image' ? (
                                      <img src={media.url} alt="Thumbnail" className="h-full w-full object-cover" />
                                    ) : (
                                      <Video className="h-5 w-5 text-emerald-400" />
                                    )}
                                  </div>
                                </div>

                                <div className="flex-1 min-w-0">
                                  <input
                                    type="text"
                                    value={media.url}
                                    onChange={(e) => updateMediaItemField(pitch.id, index, 'url', e.target.value)}
                                    className="block w-full rounded-md border-zinc-300 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 text-xs border p-1.5 font-mono"
                                    placeholder="Media URL"
                                  />
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                  <select
                                    value={media.type}
                                    onChange={(e) => updateMediaItemField(pitch.id, index, 'type', e.target.value as any)}
                                    className="rounded-md border-zinc-300 text-xs shadow-sm focus:border-emerald-500 focus:ring-emerald-500 border p-1.5"
                                  >
                                    <option value="image">🖼️ Image</option>
                                    <option value="video">📹 Video</option>
                                  </select>

                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      disabled={index === 0}
                                      onClick={() => moveMediaItem(pitch.id, index, 'up')}
                                      className="p-1.5 text-zinc-500 hover:text-emerald-600 hover:bg-emerald-50 rounded disabled:opacity-30 transition"
                                      title="Move Up"
                                    >
                                      <ArrowUp className="h-4 w-4" />
                                    </button>
                                    <button
                                      type="button"
                                      disabled={index === arr.length - 1}
                                      onClick={() => moveMediaItem(pitch.id, index, 'down')}
                                      className="p-1.5 text-zinc-500 hover:text-emerald-600 hover:bg-emerald-50 rounded disabled:opacity-30 transition"
                                      title="Move Down"
                                    >
                                      <ArrowDown className="h-4 w-4" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => deleteMediaItem(pitch.id, index)}
                                      className="p-1.5 text-zinc-500 hover:text-red-600 hover:bg-red-50 rounded transition"
                                      title="Delete"
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </button>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Add new link item manually */}
                      <div className="p-4 bg-zinc-50 rounded-xl border border-zinc-200">
                        <span className="text-xs font-semibold text-zinc-600 block mb-2">➕ Add Custom Media Link to Sequence:</span>
                        <div className="flex flex-col sm:flex-row gap-3">
                          <input
                            type="text"
                            value={customUrl}
                            onChange={(e) => setCustomUrl(e.target.value)}
                            placeholder="Paste direct MP4 video link or Unsplash image link..."
                            className="flex-1 rounded-md border-zinc-300 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 text-sm border p-2"
                          />
                          <div className="flex gap-2">
                            <select
                              value={customType}
                              onChange={(e) => setCustomType(e.target.value as any)}
                              className="rounded-md border-zinc-300 text-sm shadow-sm focus:border-emerald-500 focus:ring-emerald-500 border p-2"
                            >
                              <option value="image">🖼️ Image</option>
                              <option value="video">📹 Video</option>
                            </select>
                            <Button
                              type="button"
                              onClick={() => {
                                if (!customUrl.trim()) return;
                                addPreset(pitch.id, customUrl.trim(), customType);
                                setCustomUrl('');
                              }}
                              className="flex items-center gap-1.5"
                            >
                              <Plus className="h-4 w-4" /> Add
                            </Button>
                          </div>
                        </div>
                      </div>

                      {/* Direct File Upload Zone */}
                      <div>
                        <label className="block text-sm font-medium text-zinc-700 mb-2">Upload New Hero Background Media File</label>
                        <div 
                          onDragOver={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            e.currentTarget.classList.add('border-emerald-500', 'bg-emerald-50/50');
                          }}
                          onDragLeave={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            e.currentTarget.classList.remove('border-emerald-500', 'bg-emerald-50/50');
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            e.currentTarget.classList.remove('border-emerald-500', 'bg-emerald-50/50');
                            const file = e.dataTransfer.files?.[0];
                            if (file) {
                              handleFileUpload(pitch.id, file);
                            }
                          }}
                          className="border-2 border-dashed border-zinc-300 rounded-xl p-6 flex flex-col items-center justify-center bg-white cursor-pointer hover:border-emerald-500 hover:bg-zinc-50/50 transition-all duration-200"
                        >
                          <input 
                            type="file" 
                            id={`file-upload-${pitch.id}`}
                            className="hidden" 
                            accept="video/*,image/*" 
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                handleFileUpload(pitch.id, file);
                              }
                            }}
                          />
                          <label htmlFor={`file-upload-${pitch.id}`} className="cursor-pointer flex flex-col items-center justify-center w-full">
                            {uploading[pitch.id] ? (
                              <div className="flex flex-col items-center gap-2">
                                <Loader2 className="h-8 w-8 text-emerald-500 animate-spin" />
                                <span className="text-sm font-medium text-zinc-600">Uploading your file to server...</span>
                                <span className="text-xs text-zinc-400">Please do not close this page</span>
                              </div>
                            ) : (
                              <div className="flex flex-col items-center gap-2 text-center">
                                <div className="p-3 bg-zinc-50 rounded-full border border-zinc-200 text-zinc-400 hover:text-emerald-500">
                                  <Upload className="h-6 w-6" />
                                </div>
                                <p className="text-sm font-semibold text-zinc-700">
                                  Click to upload <span className="text-emerald-600">or drag and drop</span>
                                </p>
                                <p className="text-xs text-zinc-500">
                                  Direct MP4, WEBM video or JPG, PNG, WEBP image (max. 100MB)
                                </p>
                              </div>
                            )}
                          </label>
                        </div>
                        
                        {uploadError[pitch.id] && (() => {
                          const isStorageError = uploadError[pitch.id].includes("Supabase Storage") || 
                                                 uploadError[pitch.id].includes("bucket") || 
                                                 uploadError[pitch.id].includes("policies");
                          
                          if (isStorageError) {
                            return (
                              <div className="mt-3 bg-amber-50 border border-amber-200 rounded-xl p-5 text-zinc-800 space-y-4 shadow-sm text-left">
                                <div className="flex items-start gap-3">
                                  <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600 mt-0.5" />
                                  <div>
                                    <h4 className="font-semibold text-zinc-900 text-sm">Supabase Storage Setup Required</h4>
                                    <p className="text-xs text-zinc-600 mt-1 leading-relaxed">
                                      Your file is too large for local server backup and must be uploaded directly to Supabase Storage. However, the <code className="bg-amber-100/80 text-amber-900 px-1 rounded font-mono text-[10px]">pitch-media</code> public bucket and policy are not fully set up in your Supabase project.
                                    </p>
                                  </div>
                                </div>
                                
                                <div className="text-xs space-y-2 border-t border-amber-200/60 pt-3">
                                  <p className="font-semibold text-zinc-700">Follow these 3 simple steps to fix this in under a minute:</p>
                                  <ol className="list-decimal list-inside space-y-1.5 text-zinc-600 pl-1">
                                    <li>Go to your <a href="https://supabase.com/dashboard" target="_blank" rel="noreferrer" className="text-emerald-600 hover:text-emerald-700 font-semibold underline">Supabase Dashboard</a>.</li>
                                    <li>Select your project, click on <strong>Storage</strong> in the left menu, and create a new <strong>public</strong> bucket named <code className="bg-amber-100/80 text-amber-900 px-1 rounded font-mono font-bold">pitch-media</code>.</li>
                                    <li>Go to the <strong>SQL Editor</strong>, paste the script below, and click <strong>Run</strong> to configure policies:</li>
                                  </ol>
                                </div>

                                <div className="relative">
                                  <pre className="bg-zinc-950 text-zinc-200 text-[10px] font-mono p-3 rounded-lg overflow-x-auto border border-zinc-800 max-h-[150px] leading-relaxed select-all">
                                    {`INSERT INTO storage.buckets (id, name, public) 
VALUES ('pitch-media', 'pitch-media', true) 
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Allow Public Access" ON storage.objects 
  FOR SELECT USING (bucket_id = 'pitch-media');

CREATE POLICY "Allow Public Uploads" ON storage.objects 
  FOR INSERT WITH CHECK (bucket_id = 'pitch-media');

CREATE POLICY "Allow Public Updates" ON storage.objects 
  FOR UPDATE USING (bucket_id = 'pitch-media');

CREATE POLICY "Allow Public Deletes" ON storage.objects 
  FOR DELETE USING (bucket_id = 'pitch-media');`}
                                  </pre>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const sql = `INSERT INTO storage.buckets (id, name, public) VALUES ('pitch-media', 'pitch-media', true) ON CONFLICT (id) DO NOTHING;\n\nCREATE POLICY "Allow Public Access" ON storage.objects FOR SELECT USING (bucket_id = 'pitch-media');\n\nCREATE POLICY "Allow Public Uploads" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'pitch-media');\n\nCREATE POLICY "Allow Public Updates" ON storage.objects FOR UPDATE USING (bucket_id = 'pitch-media');\n\nCREATE POLICY "Allow Public Deletes" ON storage.objects FOR DELETE USING (bucket_id = 'pitch-media');`;
                                      navigator.clipboard.writeText(sql);
                                      setSqlCopied(true);
                                      setTimeout(() => setSqlCopied(false), 2000);
                                    }}
                                    className="absolute right-2 top-2 px-2.5 py-1 bg-zinc-800 hover:bg-zinc-700 active:bg-zinc-900 text-zinc-100 font-medium text-[11px] rounded border border-zinc-700 transition shadow-sm cursor-pointer"
                                  >
                                    {sqlCopied ? "✓ Copied!" : "📋 Copy SQL"}
                                  </button>
                                </div>
                                <div className="text-[10px] text-zinc-500 text-center font-medium">
                                  Once done, try uploading your file again. It will upload and save automatically!
                                </div>
                              </div>
                            );
                          }
                          
                          return (
                            <div className="mt-2.5 p-3 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2.5 text-xs text-red-700 text-left">
                              <AlertTriangle className="h-4 w-4 shrink-0 text-red-500 mt-0.5" />
                              <div>
                                <p className="font-semibold">Upload failed</p>
                                <p className="mt-0.5 whitespace-pre-line">{uploadError[pitch.id]}</p>
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                      
                      {/* Presets and Helpers */}
                      <div className="mt-3 flex flex-col gap-2">
                        <span className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">Add Turf & Stadium Presets to Sequence:</span>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => addPreset(pitch.id, 'https://images.unsplash.com/photo-1508098682722-e99c43a406b2?q=80&w=1920&auto=format&fit=crop', 'image')}
                            className="px-2.5 py-1 text-xs bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-lg hover:bg-emerald-100 transition"
                          >
                            🏟️ Stadium Lights (Preset Image)
                          </button>
                          <button
                            type="button"
                            onClick={() => addPreset(pitch.id, 'https://images.unsplash.com/photo-1556056504-517173641017?q=80&w=1920&auto=format&fit=crop', 'image')}
                            className="px-2.5 py-1 text-xs bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-lg hover:bg-emerald-100 transition"
                          >
                            ⚽ Matchday Ball & Grass (Preset Image)
                          </button>
                          <button
                            type="button"
                            onClick={() => addPreset(pitch.id, 'https://images.unsplash.com/photo-1529900748604-07564a03e7a6?q=80&w=1920&auto=format&fit=crop', 'image')}
                            className="px-2.5 py-1 text-xs bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-lg hover:bg-emerald-100 transition"
                          >
                            🥅 Green Pitch Turf (Preset Image)
                          </button>
                          <button
                            type="button"
                            onClick={() => addPreset(pitch.id, 'https://assets.mixkit.co/videos/preview/mixkit-playing-football-on-a-wet-field-40093-large.mp4', 'video')}
                            className="px-2.5 py-1 text-xs bg-zinc-100 border border-zinc-200 text-zinc-700 rounded-lg hover:bg-zinc-200 transition"
                          >
                            🎥 Match Playing (Preset Video)
                          </button>
                        </div>
                      </div>

                      {/* Live Media Preview Box */}
                      {pitch.video_url && parseMediaItems(pitch.video_url).length > 0 && (
                        <div className="mt-4 p-4 bg-zinc-50 rounded-xl border border-zinc-200">
                          <span className="text-xs font-semibold text-zinc-500 block mb-2">Live Sequence Preview:</span>
                          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                            {parseMediaItems(pitch.video_url).map((media, index) => (
                              <div key={media.id} className="relative aspect-video rounded-lg overflow-hidden bg-black border border-zinc-300 group">
                                {media.type === 'image' ? (
                                  <img
                                    src={media.url}
                                    className="w-full h-full object-cover"
                                    alt={`Preview ${index + 1}`}
                                  />
                                ) : (
                                  <video
                                    key={media.url}
                                    src={media.url}
                                    muted
                                    playsInline
                                    className="w-full h-full object-cover"
                                  />
                                )}
                                <div className="absolute top-1 left-1 bg-black/60 text-white font-bold text-[10px] px-1.5 py-0.5 rounded flex items-center gap-1">
                                  <span>#{index + 1}</span>
                                  <span className="text-[9px] uppercase font-semibold text-emerald-400">
                                    {media.type}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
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
