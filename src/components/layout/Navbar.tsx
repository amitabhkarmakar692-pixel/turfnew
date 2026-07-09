import { Link, useLocation } from "react-router-dom";
import { cn } from "@/src/lib/utils";
import { Activity, Menu, X, User } from "lucide-react";
import { useState, useEffect } from "react";
import { Button } from "@/src/components/ui/Button";
import { supabase } from "@/src/lib/supabase";

export function Navbar() {
  const [isOpen, setIsOpen] = useState(false);
  const [user, setUser] = useState<any>(null);
  const location = useLocation();

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
  };

  const links = [
    { name: "Home", path: "/" },
    { name: "Pricing", path: "/pricing" },
    { name: "Book Now", path: "/booking", isButton: true },
  ];

  return (
    <nav className="sticky top-0 z-50 w-full border-b border-zinc-200 bg-white/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2">
          <Activity className="h-6 w-6 text-emerald-600" />
          <span className="text-xl font-bold tracking-tight text-zinc-900">Xlade Turf</span>
        </Link>

        {/* Desktop Nav */}
        <div className="hidden md:flex md:items-center md:gap-6">
          {links.map((link) =>
            link.isButton ? (
              <Button key={link.path} asChild>
                <Link to={link.path}>{link.name}</Link>
              </Button>
            ) : (
              <Link
                key={link.path}
                to={link.path}
                className={cn(
                  "text-sm font-medium transition-colors hover:text-emerald-600",
                  location.pathname === link.path ? "text-emerald-600" : "text-zinc-600"
                )}
              >
                {link.name}
              </Link>
            )
          )}
          {user ? (
            <div className="flex items-center gap-4 border-l border-zinc-200 pl-6">
              <Link to="/profile" className="flex items-center gap-2 text-sm font-medium text-zinc-600 hover:text-emerald-600 transition-colors">
                <User className="h-4 w-4" />
                <span className="truncate max-w-[150px]">{user.email}</span>
              </Link>
              <Button variant="outline" onClick={handleSignOut}>
                Sign Out
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-4 border-l border-zinc-200 pl-6">
              <Button variant="outline" asChild>
                <Link to="/login">Sign In</Link>
              </Button>
            </div>
          )}
        </div>

        {/* Mobile menu button */}
        <button
          className="md:hidden flex items-center justify-center p-2 text-zinc-600 hover:text-zinc-900"
          onClick={() => setIsOpen(!isOpen)}
        >
          {isOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {/* Mobile Nav */}
      {isOpen && (
        <div className="md:hidden border-t border-zinc-200 bg-white px-4 py-4 space-y-4">
          {links.map((link) => (
            <Link
              key={link.path}
              to={link.path}
              onClick={() => setIsOpen(false)}
              className={cn(
                "block text-base font-medium",
                link.isButton
                  ? "bg-emerald-600 text-white px-4 py-2 rounded-md text-center"
                  : location.pathname === link.path
                  ? "text-emerald-600"
                  : "text-zinc-600 hover:text-zinc-900"
              )}
            >
              {link.name}
            </Link>
          ))}
          <div className="border-t border-zinc-200 pt-4 mt-4">
            {user ? (
              <div className="space-y-3">
                <Link to="/profile" className="flex items-center gap-2 text-sm font-medium text-zinc-600 px-2 hover:text-emerald-600" onClick={() => setIsOpen(false)}>
                  <User className="h-4 w-4" />
                  <span className="truncate">{user.email}</span>
                </Link>
                <Button variant="outline" className="w-full" onClick={() => { handleSignOut(); setIsOpen(false); }}>
                  Sign Out
                </Button>
              </div>
            ) : (
              <Button variant="outline" className="w-full" asChild onClick={() => setIsOpen(false)}>
                <Link to="/login">Sign In</Link>
              </Button>
            )}
          </div>
        </div>
      )}
    </nav>
  );
}
