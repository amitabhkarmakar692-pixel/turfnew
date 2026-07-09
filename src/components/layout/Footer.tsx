import { Activity, Facebook, Instagram, Twitter } from "lucide-react";
import { Link } from "react-router-dom";

export function Footer() {
  return (
    <footer className="border-t border-zinc-200 bg-white">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
          <div className="md:col-span-1">
            <Link to="/" className="flex items-center gap-2">
              <Activity className="h-6 w-6 text-emerald-600" />
              <span className="text-xl font-bold tracking-tight text-zinc-900">Xlade Turf</span>
            </Link>
            <p className="mt-4 text-sm text-zinc-600">
              Premium synthetic turf for football and futsal. Play your best game under floodlights.
            </p>
          </div>
          
          <div>
            <h3 className="text-sm font-semibold text-zinc-900 uppercase tracking-wider">Quick Links</h3>
            <ul className="mt-4 space-y-2">
              <li>
                <Link to="/" className="text-sm text-zinc-600 hover:text-emerald-600">Home</Link>
              </li>
              <li>
                <Link to="/pricing" className="text-sm text-zinc-600 hover:text-emerald-600">Pricing</Link>
              </li>
              <li>
                <Link to="/booking" className="text-sm text-zinc-600 hover:text-emerald-600">Book Now</Link>
              </li>
              <li>
                <Link to="/admin/login" className="text-sm text-zinc-600 hover:text-emerald-600">Manager Login</Link>
              </li>
            </ul>
          </div>
          
          <div>
            <h3 className="text-sm font-semibold text-zinc-900 uppercase tracking-wider">Contact</h3>
            <ul className="mt-4 space-y-2">
              <li className="text-sm text-zinc-600">hello@xladeturf.com</li>
              <li className="text-sm text-zinc-600">+1 (555) 123-4567</li>
              <li className="text-sm text-zinc-600">123 Sports Avenue, Athletic District</li>
            </ul>
          </div>
          
          <div>
            <h3 className="text-sm font-semibold text-zinc-900 uppercase tracking-wider">Follow Us</h3>
            <div className="mt-4 flex space-x-4">
              <a href="#" className="text-zinc-400 hover:text-emerald-600">
                <Facebook className="h-5 w-5" />
              </a>
              <a href="#" className="text-zinc-400 hover:text-emerald-600">
                <Instagram className="h-5 w-5" />
              </a>
              <a href="#" className="text-zinc-400 hover:text-emerald-600">
                <Twitter className="h-5 w-5" />
              </a>
            </div>
          </div>
        </div>
        <div className="mt-8 border-t border-zinc-200 pt-8 flex items-center justify-between">
          <p className="text-sm text-zinc-500">
            &copy; {new Date().getFullYear()} Xlade Turf. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}
