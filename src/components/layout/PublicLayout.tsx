import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  ShoppingBag,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { BrandLogo } from '@/components/common/BrandLogo';
import { useAuth } from '@/contexts/AuthContext';
import { useCart } from '@/contexts/CartContext';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';

const NAV_LINKS = [
  { label: 'Home', to: '/' },
  { label: 'Explore Food', to: '/explore' },
  { label: 'How It Works', to: '/how-it-works' },
  { label: 'For Businesses', to: '/for-businesses' },
  { label: 'About Us', to: '/about' },
  { label: 'Contact', to: '/contact' },
];

export function PublicLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [subscribing, setSubscribing] = useState(false);
  const { user, profile, signOut } = useAuth();
  const { totalItems } = useCart();
  const navigate = useNavigate();

  const dashboardPath =
    profile?.role === 'admin'
      ? '/admin'
      : profile?.role === 'seller'
        ? '/seller'
        : '/customer';

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newsletterEmail.trim().toLowerCase();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      toast.error('Please enter a valid email address.');
      return;
    }
    if (!isSupabaseConfigured) {
      toast.error('Supabase database is not configured yet. Add your project keys in .env.');
      return;
    }

    setSubscribing(true);
    try {
      const { error } = await supabase
        .from('newsletter_subscribers')
        .insert({ email: trimmed, is_active: true });

      if (error) {
        if (error.code === '23505') {
          toast.info('This email is already subscribed to RescueBite updates.');
        } else {
          throw error;
        }
      } else {
        toast.success('Subscribed! You will receive RescueBite sustainability updates.');
        setNewsletterEmail('');
      }
    } catch (err) {
      toast.error((err as Error).message || 'Could not subscribe right now.');
    } finally {
      setSubscribing(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-brand-cream text-brand-dark">
      {/* Sticky Header */}
      <header className="sticky top-0 z-40 border-b border-brand-border/80 bg-white/90 shadow-sm backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
          <BrandLogo />

          {/* Desktop Navigation */}
          <nav className="hidden items-center gap-1 lg:flex" aria-label="Main navigation">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `rounded-xl px-3.5 py-2 text-sm font-semibold transition-all duration-200 ${
                    isActive
                      ? 'bg-brand-light text-brand-primary shadow-sm'
                      : 'text-brand-muted hover:bg-brand-cream hover:text-brand-primary'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-2.5">
            <Link
              to="/cart"
              aria-label="Shopping cart"
              className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-brand-border bg-brand-cream text-brand-dark shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-secondary hover:bg-brand-light hover:shadow-card active:scale-95"
            >
              <ShoppingBag className="h-5 w-5" />
              {totalItems > 0 && (
                <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-brand-accent px-1 text-[11px] font-extrabold text-brand-dark shadow-sm">
                  {totalItems}
                </span>
              )}
            </Link>

            {user ? (
              <div className="hidden items-center gap-2 sm:flex">
                <Link to={dashboardPath} className="rb-btn-primary px-4 py-2">
                  <LayoutDashboard className="h-4 w-4" />
                  Dashboard
                </Link>
                <button
                  type="button"
                  onClick={async () => {
                    await signOut();
                    navigate('/');
                    toast.success('Signed out successfully.');
                  }}
                  title="Logout"
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-brand-border bg-white text-brand-muted shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-rose-50 hover:text-rose-600 active:scale-95"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div className="hidden items-center gap-2 sm:flex">
                <Link to="/login" className="rb-btn-outline px-4 py-2">
                  Login
                </Link>
                <Link to="/register" className="rb-btn-primary px-4 py-2">
                  Sign Up
                </Link>
              </div>
            )}

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label="Toggle mobile menu"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-brand-border bg-white text-brand-dark shadow-sm transition hover:bg-brand-light lg:hidden"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden border-t border-brand-border bg-white lg:hidden"
            >
              <div className="space-y-2 px-4 py-4">
                {NAV_LINKS.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `block rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                        isActive
                          ? 'bg-brand-light text-brand-primary'
                          : 'text-brand-dark hover:bg-brand-cream'
                      }`
                    }
                  >
                    {item.label}
                  </NavLink>
                ))}
                <div className="flex flex-col gap-2 border-t border-brand-border pt-3">
                  {user ? (
                    <>
                      <Link
                        to={dashboardPath}
                        onClick={() => setMobileOpen(false)}
                        className="rb-btn-primary w-full py-2.5"
                      >
                        Go to Dashboard
                      </Link>
                      <button
                        type="button"
                        onClick={async () => {
                          await signOut();
                          setMobileOpen(false);
                          navigate('/');
                        }}
                        className="rounded-xl border border-rose-200 px-4 py-2.5 text-sm font-semibold text-rose-600 transition hover:bg-rose-50"
                      >
                        Logout
                      </button>
                    </>
                  ) : (
                    <>
                      <Link
                        to="/login"
                        onClick={() => setMobileOpen(false)}
                        className="rb-btn-outline w-full py-2.5"
                      >
                        Login
                      </Link>
                      <Link
                        to="/register"
                        onClick={() => setMobileOpen(false)}
                        className="rb-btn-primary w-full py-2.5"
                      >
                        Sign Up
                      </Link>
                    </>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="border-t border-brand-border bg-brand-dark text-white">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-secondary text-white font-extrabold shadow-sm">
                  R
                </div>
                <span className="text-xl font-extrabold tracking-tight text-white">
                  Rescue<span className="text-brand-accent">Bite</span>
                </span>
              </div>
              <p className="text-sm leading-relaxed text-emerald-100/80">
                Save Food. Save Money. Save Our Planet. Connecting local food businesses across
                Pakistan with conscious customers.
              </p>
              <div className="flex items-center gap-2.5 text-xs text-emerald-100/80">
                <a
                  href="https://instagram.com"
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-xl border border-white/15 px-3 py-1.5 font-semibold transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-accent hover:bg-white/10 hover:text-white"
                >
                  Instagram
                </a>
                <a
                  href="https://facebook.com"
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-xl border border-white/15 px-3 py-1.5 font-semibold transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-accent hover:bg-white/10 hover:text-white"
                >
                  Facebook
                </a>
                <a
                  href="https://linkedin.com"
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-xl border border-white/15 px-3 py-1.5 font-semibold transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-accent hover:bg-white/10 hover:text-white"
                >
                  LinkedIn
                </a>
              </div>
            </div>

            <div>
              <h4 className="text-sm font-bold uppercase tracking-wider text-brand-accent">
                Marketplace
              </h4>
              <ul className="mt-4 space-y-2.5 text-sm text-emerald-100/80">
                <li>
                  <Link to="/explore" className="transition hover:text-white hover:underline">
                    Explore Food
                  </Link>
                </li>
                <li>
                  <Link to="/how-it-works" className="transition hover:text-white hover:underline">
                    How It Works
                  </Link>
                </li>
                <li>
                  <Link to="/for-businesses" className="transition hover:text-white hover:underline">
                    Become a Partner
                  </Link>
                </li>
                <li>
                  <Link to="/about" className="transition hover:text-white hover:underline">
                    About Us
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="text-sm font-bold uppercase tracking-wider text-brand-accent">
                Support &amp; Legal
              </h4>
              <ul className="mt-4 space-y-2.5 text-sm text-emerald-100/80">
                <li>
                  <Link to="/contact" className="transition hover:text-white hover:underline">
                    Contact Us
                  </Link>
                </li>
                <li>
                  <Link to="/privacy-policy" className="transition hover:text-white hover:underline">
                    Privacy Policy
                  </Link>
                </li>
                <li>
                  <Link to="/terms" className="transition hover:text-white hover:underline">
                    Terms &amp; Conditions
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="text-sm font-bold uppercase tracking-wider text-brand-accent">
                Newsletter
              </h4>
              <p className="mt-4 text-sm text-emerald-100/80">
                Stay updated on new food rescue cities and sustainability milestones.
              </p>
              <form onSubmit={handleNewsletterSubmit} className="mt-4 flex gap-2">
                <div className="relative flex-1">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-200/60" />
                  <input
                    type="email"
                    value={newsletterEmail}
                    onChange={(e) => setNewsletterEmail(e.target.value)}
                    placeholder="you@example.com"
                    aria-label="Newsletter email"
                    className="w-full rounded-xl border border-white/15 bg-white/10 py-2.5 pl-9 pr-3 text-sm text-white placeholder:text-emerald-100/50 transition focus:border-brand-accent focus:bg-white/15 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={subscribing}
                  className="rb-btn-accent px-4 py-2.5"
                >
                  {subscribing ? '...' : 'Join'}
                </button>
              </form>
            </div>
          </div>

          <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-8 text-xs text-emerald-100/60 sm:flex-row">
            <p>&copy; {new Date().getFullYear()} RescueBite Pakistan. All rights reserved.</p>
            <p>Built for zero food waste across Pakistan (PKT / PKR).</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
