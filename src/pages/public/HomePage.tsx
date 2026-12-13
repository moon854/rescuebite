import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Apple,
  ArrowRight,
  Award,
  Building2,
  CakeSlice,
  Carrot,
  CheckCircle2,
  Coffee,
  Croissant,
  HeartHandshake,
  Leaf,
  MapPin,
  MessageSquareQuote,
  Package,
  Pizza,
  Sandwich,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Store,
  TrendingDown,
  Utensils,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  EMPTY_STATS,
  fetchActiveFoodListings,
  fetchApprovedBusinesses,
  fetchCategories,
  fetchPublicPlatformStats,
  fetchPublicReviews,
  getEffectivePrice,
  getListingPrimaryImage,
} from '@/lib/api';
import { formatPKR } from '@/lib/constants';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { CardGridSkeleton, EmptyState } from '@/components/common/EmptyState';
import { FoodCard } from '@/components/common/FoodCard';
import {
  AnimatedStatNumber,
  FadeInSection,
  InteractiveBox,
  PageTransition,
  StaggerGrid,
} from '@/components/common/MotionPrimitives';
import type {
  Business,
  FoodCategory,
  FoodListing,
  PublicPlatformStats,
  Review,
} from '@/types/database';

const CATEGORY_ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Croissant,
  Utensils,
  Sandwich,
  Pizza,
  CakeSlice,
  Coffee,
  ShoppingBag,
  Apple,
  Carrot,
  Package,
};

const DEFAULT_CATEGORIES: Array<{ name: string; slug: string; icon_name: string }> = [
  { name: 'Bakery', slug: 'bakery', icon_name: 'Croissant' },
  { name: 'Meals', slug: 'meals', icon_name: 'Utensils' },
  { name: 'Fast Food', slug: 'fast-food', icon_name: 'Sandwich' },
  { name: 'Pizza', slug: 'pizza', icon_name: 'Pizza' },
  { name: 'Desserts', slug: 'desserts', icon_name: 'CakeSlice' },
  { name: 'Beverages', slug: 'beverages', icon_name: 'Coffee' },
  { name: 'Grocery', slug: 'grocery', icon_name: 'ShoppingBag' },
  { name: 'Fruits', slug: 'fruits', icon_name: 'Apple' },
  { name: 'Vegetables', slug: 'vegetables', icon_name: 'Carrot' },
  { name: 'Surprise Food Boxes', slug: 'surprise-food-boxes', icon_name: 'Package' },
];

function FloatingSafetyBadge() {
  const pillRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = pillRef.current;
    if (!el || typeof window === 'undefined') return;

    const navbarTopOffset = 80;
    const edgePadding = 16;

    const getBounds = () => {
      const rect = el.getBoundingClientRect();
      const width = rect.width > 0 ? rect.width : 225;
      const height = rect.height > 0 ? rect.height : 46;
      const maxX = Math.max(edgePadding, window.innerWidth - width - edgePadding);
      const maxY = Math.max(navbarTopOffset, window.innerHeight - height - edgePadding);
      return { minX: edgePadding, minY: navbarTopOffset, maxX, maxY };
    };

    const initial = getBounds();
    let x = Math.min(initial.maxX, Math.max(initial.minX, window.innerWidth * 0.58));
    let y = Math.min(initial.maxY, Math.max(initial.minY, initial.maxY - 24));
    let vx = 52;
    let vy = -38;
    let lastTime = performance.now();
    let rafId = 0;

    el.style.transform = `translate3d(${x}px, ${y}px, 0)`;

    const step = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const { minX, minY, maxX, maxY } = getBounds();
      x += vx * dt;
      y += vy * dt;

      if (x <= minX) {
        x = minX;
        vx = Math.abs(vx);
      } else if (x >= maxX) {
        x = maxX;
        vx = -Math.abs(vx);
      }

      if (y <= minY) {
        y = minY;
        vy = Math.abs(vy);
      } else if (y >= maxY) {
        y = maxY;
        vy = -Math.abs(vy);
      }

      el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      rafId = window.requestAnimationFrame(step);
    };

    const handleResize = () => {
      const { minX, minY, maxX, maxY } = getBounds();
      x = Math.min(maxX, Math.max(minX, x));
      y = Math.min(maxY, Math.max(minY, y));
      el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    };

    window.addEventListener('resize', handleResize);
    rafId = window.requestAnimationFrame(step);

    return () => {
      window.removeEventListener('resize', handleResize);
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  const badge = (
    <div
      ref={pillRef}
      aria-label="Safety and Expiry Checked"
      className="pointer-events-none fixed left-0 top-0 z-40 inline-flex items-center gap-2 rounded-2xl border border-brand-border/90 bg-white/85 px-3.5 py-2 text-xs font-bold text-brand-dark shadow-elevated backdrop-blur-md will-change-transform"
    >
      <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-brand-light text-brand-primary">
        <ShieldCheck className="h-4 w-4" />
      </span>
      <span>Safety &amp; Expiry Checked</span>
    </div>
  );

  if (typeof document === 'undefined') return badge;
  return createPortal(badge, document.body);
}

export function HomePage() {
  const [stats, setStats] = useState<PublicPlatformStats>(EMPTY_STATS);
  const [listings, setListings] = useState<FoodListing[]>([]);
  const [categories, setCategories] = useState<FoodCategory[]>([]);
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [subscribing, setSubscribing] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchPublicPlatformStats(),
      fetchActiveFoodListings(6),
      fetchCategories(),
      fetchApprovedBusinesses(6),
      fetchPublicReviews(6),
    ])
      .then(([st, fl, cats, biz, revs]) => {
        if (!active) return;
        setStats(st);
        setListings(fl);
        setCategories(cats);
        setBusinesses(biz);
        setReviews(revs);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const heroListing = listings.find((item) => Boolean(getListingPrimaryImage(item)));
  const heroImageUrl = heroListing ? getListingPrimaryImage(heroListing) : null;
  const heroPrice = heroListing ? getEffectivePrice(heroListing) : null;

  const displayCategories =
    categories.length > 0
      ? categories
      : DEFAULT_CATEGORIES.map((c, idx) => ({
          id: c.slug,
          name: c.name,
          slug: c.slug,
          description: null,
          icon_name: c.icon_name,
          display_order: idx,
          is_active: true,
          created_at: '',
        }));

  const handleNewsletter = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = newsletterEmail.trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      toast.error('Please enter a valid email address.');
      return;
    }
    if (!isSupabaseConfigured) {
      toast.error('Supabase is not configured yet.');
      return;
    }
    setSubscribing(true);
    try {
      const { error } = await supabase
        .from('newsletter_subscribers')
        .insert({ email, is_active: true });
      if (error) {
        if (error.code === '23505') {
          toast.info('You are already subscribed!');
        } else {
          throw error;
        }
      } else {
        toast.success('Thank you for subscribing to RescueBite!');
        setNewsletterEmail('');
      }
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setSubscribing(false);
    }
  };

  return (
    <>
      <FloatingSafetyBadge />
      <PageTransition>
      {/* HERO SECTION */}
      <section className="relative overflow-hidden bg-gradient-to-br from-brand-light/90 via-brand-cream to-white pb-20 pt-12 sm:pt-20">
        {/* Subtle Animated Ambient Glows */}
        <motion.div
          animate={{ scale: [1, 1.08, 1], opacity: [0.35, 0.55, 0.35] }}
          transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
          className="pointer-events-none absolute -right-24 -top-24 h-[420px] w-[420px] rounded-full bg-brand-secondary/20 blur-3xl"
        />
        <motion.div
          animate={{ scale: [1, 1.1, 1], opacity: [0.3, 0.5, 0.3] }}
          transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut' }}
          className="pointer-events-none absolute -left-24 bottom-0 h-[360px] w-[360px] rounded-full bg-brand-accent/20 blur-3xl"
        />

        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="lg:col-span-7">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="inline-flex items-center gap-2 rounded-full border border-brand-secondary/35 bg-white/90 px-4 py-1.5 text-xs font-bold text-brand-primary shadow-card backdrop-blur-sm"
            >
              <Leaf className="h-3.5 w-3.5 text-brand-secondary" />
              Save Food. Save Money. Save Our Planet.
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.06 }}
              className="mt-5 text-4xl font-extrabold tracking-tight text-brand-dark sm:text-5xl lg:text-6xl lg:leading-[1.08]"
            >
              Good Food Deserves a{' '}
              <span className="bg-gradient-to-r from-brand-primary to-brand-secondary bg-clip-text text-transparent">
                Second Chance.
              </span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.12 }}
              className="mt-5 max-w-2xl text-base leading-relaxed text-brand-muted sm:text-lg"
            >
              Discover delicious surplus food from your favorite local restaurants and bakeries at
              amazing discounted prices. Save money while fighting food waste.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.18 }}
              className="mt-8 flex flex-wrap items-center gap-4"
            >
              <Link to="/explore" className="group rb-btn-primary rounded-2xl px-7 py-3.5">
                Explore Food
                <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
              </Link>
              <Link
                to="/register?type=seller"
                className="rb-btn-outline rounded-2xl px-7 py-3.5"
              >
                Become a Partner
              </Link>
            </motion.div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.5, delay: 0.25 }}
              className="mt-9 flex flex-wrap items-center gap-3 text-xs font-semibold text-brand-dark/80"
            >
              {[
                'Verified Partner Kitchens',
                'Up to 70% Surplus Savings',
                'PKR & Pakistan-Wide Pickup',
              ].map((pill) => (
                <span
                  key={pill}
                  className="inline-flex items-center gap-1.5 rounded-full border border-brand-border bg-white/80 px-3.5 py-1.5 shadow-sm transition hover:border-brand-secondary/50 hover:shadow-card"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 text-brand-secondary" />
                  {pill}
                </span>
              ))}
            </motion.div>
          </div>

          {/* Visual Composition: Real Uploaded Image if available, else interactive CSS design */}
          <div className="lg:col-span-5">
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.55 }}
              className="relative mx-auto max-w-md pt-4"
            >
              {/* Floating Discount Badge */}
              <div className="rb-float absolute -right-3 -top-1 z-20 rounded-2xl bg-brand-accent px-4 py-2.5 text-brand-dark shadow-accent-glow">
                <p className="text-[10px] font-extrabold uppercase tracking-wider">Surplus Deals</p>
                <p className="text-lg font-extrabold leading-tight">
                  {heroPrice ? `-${heroPrice.discountPercent}% OFF` : 'Up to 70% OFF'}
                </p>
              </div>

              {heroListing && heroImageUrl && heroPrice ? (
                <motion.div whileHover={{ y: -6 }} transition={{ duration: 0.25 }}>
                  <Link
                    to={`/food/${heroListing.id}`}
                    className="block overflow-hidden rounded-3xl border border-brand-border bg-white p-3.5 shadow-elevated transition-shadow hover:border-brand-secondary/50"
                  >
                    <img
                      src={heroImageUrl}
                      alt={heroListing.title}
                      className="h-72 w-full rounded-2xl object-cover"
                    />
                    <div className="p-3.5">
                      <p className="text-xs font-semibold text-brand-primary">
                        {heroListing.business?.name}
                      </p>
                      <h3 className="mt-0.5 text-lg font-bold text-brand-dark">
                        {heroListing.title}
                      </h3>
                      <div className="mt-2.5 flex items-center justify-between">
                        <div className="flex items-baseline gap-2">
                          <span className="text-lg font-extrabold text-brand-primary">
                            {formatPKR(heroPrice.price)}
                          </span>
                          <span className="text-xs text-brand-muted line-through">
                            {formatPKR(heroListing.original_price_pkr)}
                          </span>
                        </div>
                        <span className="rounded-full bg-brand-light px-3 py-1 text-xs font-bold text-brand-primary">
                          {heroListing.quantity_available} left
                        </span>
                      </div>
                    </div>
                  </Link>
                </motion.div>
              ) : (
                <motion.div
                  whileHover={{ y: -6 }}
                  transition={{ duration: 0.25 }}
                  className="rb-card relative overflow-hidden rounded-3xl p-7"
                >
                  <div className="absolute -right-10 -top-10 h-36 w-36 rounded-full bg-brand-light/90" />
                  <div className="absolute -bottom-10 -left-10 h-36 w-36 rounded-full bg-brand-accent/20" />
                  <div className="relative space-y-5">
                    <div className="flex items-center gap-3">
                      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-primary to-brand-secondary text-white shadow-glow">
                        <Leaf className="h-6 w-6" />
                      </div>
                      <span className="rounded-full bg-brand-light px-3.5 py-1 text-xs font-bold text-brand-primary">
                        Live Food Rescue
                      </span>
                    </div>

                    <div>
                      <h2 className="text-xl font-extrabold text-brand-dark">
                        Fresh Surplus, Zero Waste
                      </h2>
                      <p className="mt-1.5 text-sm leading-relaxed text-brand-muted">
                        Approved local bakeries, cafes, and restaurants publish surplus portions
                        right before closing—ready for pickup at honest discounts.
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-3 pt-1">
                      <div className="rounded-2xl border border-brand-border bg-brand-cream p-3.5 transition duration-200 hover:-translate-y-0.5 hover:border-brand-secondary/50 hover:shadow-card">
                        <TrendingDown className="h-5 w-5 text-brand-primary" />
                        <p className="mt-2 text-xs font-semibold text-brand-muted">
                          Active Listings
                        </p>
                        <p className="text-xl font-extrabold text-brand-dark">
                          {stats.active_listings}
                        </p>
                      </div>
                      <div className="rounded-2xl border border-brand-border bg-brand-cream p-3.5 transition duration-200 hover:-translate-y-0.5 hover:border-brand-secondary/50 hover:shadow-card">
                        <Store className="h-5 w-5 text-brand-secondary" />
                        <p className="mt-2 text-xs font-semibold text-brand-muted">
                          Approved Partners
                        </p>
                        <p className="text-xl font-extrabold text-brand-dark">
                          {stats.partner_businesses}
                        </p>
                      </div>
                    </div>

                    <Link
                      to="/explore"
                      className="group flex items-center justify-between rounded-2xl bg-brand-light/80 px-4 py-3 text-xs font-bold text-brand-primary transition hover:bg-brand-primary hover:text-white"
                    >
                      <span>Ready to rescue food near you?</span>
                      <span className="inline-flex items-center gap-1">
                        Browse{' '}
                        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                      </span>
                    </Link>
                  </div>
                </motion.div>
              )}
            </motion.div>
          </div>
        </div>
      </section>

      {/* REAL-TIME DATABASE STATISTICS */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <StaggerGrid className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              label: 'Meals Rescued',
              value: stats.meals_rescued,
              decimals: 0,
              icon: Utensils,
              note: 'Verified completed orders',
            },
            {
              label: 'Partner Businesses',
              value: stats.partner_businesses,
              decimals: 0,
              icon: Building2,
              note: 'Approved local sellers',
            },
            {
              label: 'Happy Customers',
              value: stats.happy_customers,
              decimals: 0,
              icon: HeartHandshake,
              note: 'Registered food rescuers',
            },
            {
              label: 'Food Waste Reduced (Est.)',
              value: stats.food_waste_kg_estimate,
              decimals: 1,
              suffix: ' kg',
              icon: Leaf,
              note: 'Estimated ~0.45 kg per meal',
            },
          ].map((stat, idx) => {
            const Icon = stat.icon;
            return (
              <InteractiveBox
                key={stat.label}
                delay={idx * 0.06}
                className="group flex items-center gap-4 p-5"
              >
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-light text-brand-primary transition-all duration-300 group-hover:scale-110 group-hover:bg-brand-primary group-hover:text-white">
                  <Icon className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-2xl font-extrabold text-brand-dark">
                    <AnimatedStatNumber
                      value={stat.value}
                      decimals={stat.decimals}
                      suffix={stat.suffix}
                    />
                  </p>
                  <p className="text-sm font-bold text-brand-dark">{stat.label}</p>
                  <p className="text-[11px] text-brand-muted">{stat.note}</p>
                </div>
              </InteractiveBox>
            );
          })}
        </StaggerGrid>
      </section>

      {/* HOW IT WORKS */}
      <FadeInSection className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="text-center">
          <span className="rounded-full bg-brand-light px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-brand-primary">
            Simple Process
          </span>
          <h2 className="mt-3 text-3xl font-extrabold text-brand-dark sm:text-4xl">
            How RescueBite Works
          </h2>
          <p className="mx-auto mt-2 max-w-2xl text-sm text-brand-muted sm:text-base">
            Three effortless steps to enjoy fresh surplus meals while protecting the planet.
          </p>
        </div>

        <StaggerGrid className="mt-10 grid gap-6 md:grid-cols-3">
          {[
            {
              step: '01',
              title: 'Discover Food',
              description:
                'Find discounted surplus food from nearby businesses across Pakistani cities and neighborhoods.',
              icon: Search,
            },
            {
              step: '02',
              title: 'Order Online',
              description:
                'Select your favorite food, review allergen & expiry details, and place an order in PKR.',
              icon: ShoppingBag,
            },
            {
              step: '03',
              title: 'Collect Your Food',
              description:
                'Visit the business during the selected pickup window and verify your pickup code.',
              icon: MapPin,
            },
          ].map((item, idx) => {
            const Icon = item.icon;
            return (
              <InteractiveBox key={item.step} delay={idx * 0.08} className="group relative p-7">
                <div className="flex items-center justify-between">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-primary to-brand-secondary text-white shadow-sm transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3">
                    <Icon className="h-6 w-6" />
                  </div>
                  <span className="text-4xl font-extrabold text-brand-light transition-colors duration-300 group-hover:text-brand-secondary/30">
                    {item.step}
                  </span>
                </div>
                <h3 className="mt-5 text-xl font-bold text-brand-dark transition-colors group-hover:text-brand-primary">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-brand-muted">
                  {item.description}
                </p>
              </InteractiveBox>
            );
          })}
        </StaggerGrid>
      </FadeInSection>

      {/* FEATURED FOOD */}
      <FadeInSection className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="rounded-full bg-brand-light px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-brand-primary">
              Live Marketplace
            </span>
            <h2 className="mt-2 text-3xl font-extrabold text-brand-dark">Featured Surplus Food</h2>
          </div>
          <Link to="/explore" className="rb-btn-soft">
            View all listings <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="mt-8">
          {loading ? (
            <CardGridSkeleton count={3} />
          ) : listings.length === 0 ? (
            <EmptyState
              icon={Utensils}
              title="No food listings available yet. Check back soon!"
              description="Approved food businesses publish fresh surplus deals daily. Register as a business partner to list your first surplus item."
              actionLabel="Explore Marketplace"
              actionTo="/explore"
            />
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {listings.map((item) => (
                <FoodCard key={item.id} listing={item} />
              ))}
            </div>
          )}
        </div>
      </FadeInSection>

      {/* FOOD CATEGORIES */}
      <FadeInSection className="bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h2 className="text-3xl font-extrabold text-brand-dark">Browse by Food Category</h2>
            <p className="mt-2 text-sm text-brand-muted">
              From freshly baked artisan bread to curated Surprise Food Boxes.
            </p>
          </div>

          <StaggerGrid className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-5">
            {displayCategories.map((cat, idx) => {
              const Icon = CATEGORY_ICON_MAP[cat.icon_name] ?? Utensils;
              return (
                <motion.div
                  key={cat.slug}
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.08 }}
                  transition={{ duration: 0.35, delay: idx * 0.03 }}
                  whileHover={{ y: -5 }}
                >
                  <Link
                    to={`/explore?category=${encodeURIComponent(cat.slug)}`}
                    className="rb-card group flex flex-col items-center bg-brand-cream/60 p-5 text-center hover:bg-brand-light/70"
                  >
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-brand-primary shadow-sm transition-all duration-300 group-hover:scale-110 group-hover:bg-brand-primary group-hover:text-white">
                      <Icon className="h-6 w-6" />
                    </div>
                    <span className="mt-3 text-sm font-bold text-brand-dark transition-colors group-hover:text-brand-primary">
                      {cat.name}
                    </span>
                  </Link>
                </motion.div>
              );
            })}
          </StaggerGrid>
        </div>
      </FadeInSection>

      {/* WHY RESCUEBITE */}
      <FadeInSection className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="text-center">
          <h2 className="text-3xl font-extrabold text-brand-dark">Why RescueBite?</h2>
          <p className="mt-2 text-sm text-brand-muted">
            Every rescued meal creates measurable economic and environmental value.
          </p>
        </div>

        <StaggerGrid className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              title: 'Affordable Food',
              desc: 'Enjoy restaurant and bakery quality meals at significant PKR discounts.',
              icon: Sparkles,
            },
            {
              title: 'Reduced Food Waste',
              desc: 'Keep perfectly fresh surplus food out of landfills and compost streams.',
              icon: TrendingDown,
            },
            {
              title: 'Support Local Businesses',
              desc: 'Help local Pakistani kitchens recover costs on unsold daily inventory.',
              icon: Store,
            },
            {
              title: 'Sustainable Environment',
              desc: 'Lower methane emissions and conserve water and agricultural resources.',
              icon: Leaf,
            },
          ].map((item, idx) => {
            const Icon = item.icon;
            return (
              <InteractiveBox key={item.title} delay={idx * 0.07} className="group p-6">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-light text-brand-primary transition-all duration-300 group-hover:scale-110 group-hover:bg-brand-primary group-hover:text-white">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-lg font-bold text-brand-dark transition-colors group-hover:text-brand-primary">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-brand-muted">{item.desc}</p>
              </InteractiveBox>
            );
          })}
        </StaggerGrid>
      </FadeInSection>

      {/* FEATURED APPROVED BUSINESSES */}
      <FadeInSection className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-3xl font-extrabold text-brand-dark">Featured Partner Businesses</h2>
            <p className="mt-1 text-sm text-brand-muted">
              Only admin-verified businesses with active profiles appear here.
            </p>
          </div>
          <Link to="/for-businesses" className="rb-btn-soft">
            Partner with us <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="mt-8">
          {businesses.length === 0 ? (
            <EmptyState
              icon={Award}
              title="No approved partner businesses yet"
              description="Local restaurants, bakeries, and cafes can apply to join RescueBite. Verified partners will appear here once approved."
              actionLabel="Join as a Partner"
              actionTo="/register?type=seller"
            />
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {businesses.map((biz, idx) => (
                <InteractiveBox key={biz.id} delay={idx * 0.06} className="overflow-hidden">
                  <Link to={`/businesses/${biz.slug}`} className="group block p-5">
                    <div className="flex items-center gap-4">
                      {biz.logo_url ? (
                        <img
                          src={biz.logo_url}
                          alt={biz.name}
                          className="h-14 w-14 rounded-2xl border border-brand-border object-cover"
                        />
                      ) : (
                        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-light text-lg font-extrabold text-brand-primary transition group-hover:bg-brand-primary group-hover:text-white">
                          {biz.name.charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <h3 className="truncate text-lg font-bold text-brand-dark group-hover:text-brand-primary">
                          {biz.name}
                        </h3>
                        <p className="text-xs font-semibold text-brand-muted">
                          {biz.category} • {biz.city}
                        </p>
                        <div className="mt-1 flex items-center gap-1 text-xs font-bold text-amber-600">
                          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                          <span>{Number(biz.average_rating).toFixed(1)}</span>
                          <span className="font-normal text-brand-muted">
                            ({biz.total_reviews} reviews)
                          </span>
                        </div>
                      </div>
                    </div>
                  </Link>
                </InteractiveBox>
              ))}
            </div>
          )}
        </div>
      </FadeInSection>

      {/* GENUINE CUSTOMER TESTIMONIALS */}
      <FadeInSection className="bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h2 className="text-3xl font-extrabold text-brand-dark">Customer Reviews</h2>
            <p className="mt-2 text-sm text-brand-muted">
              Genuine feedback submitted by verified RescueBite customers after pickup.
            </p>
          </div>

          <div className="mt-10">
            {reviews.length === 0 ? (
              <EmptyState
                icon={MessageSquareQuote}
                title="No customer reviews yet"
                description="Reviews from customers who complete verified food pickups will be displayed here."
              />
            ) : (
              <div className="grid gap-6 md:grid-cols-3">
                {reviews.map((rev, idx) => (
                  <InteractiveBox
                    key={rev.id}
                    delay={idx * 0.07}
                    className="bg-brand-cream/50 p-6"
                  >
                    <div className="flex items-center gap-1 text-amber-500">
                      {Array.from({ length: rev.rating }).map((_, i) => (
                        <Star key={i} className="h-4 w-4 fill-current" />
                      ))}
                    </div>
                    <p className="mt-3 text-sm leading-relaxed text-brand-dark">"{rev.comment}"</p>
                    <div className="mt-4 border-t border-brand-border pt-3 text-xs">
                      <p className="font-bold text-brand-dark">{rev.customer_name}</p>
                      <p className="text-brand-muted">Ordered from {rev.business_name}</p>
                    </div>
                  </InteractiveBox>
                ))}
              </div>
            )}
          </div>
        </div>
      </FadeInSection>

      {/* CALL TO ACTION */}
      <FadeInSection className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <motion.div
          whileHover={{ y: -4 }}
          transition={{ duration: 0.25 }}
          className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-primary via-brand-primary to-brand-secondary px-6 py-14 text-center text-white shadow-elevated sm:px-12"
        >
          <div className="pointer-events-none absolute -left-16 -top-16 h-64 w-64 rounded-full bg-white/10 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-16 -right-16 h-64 w-64 rounded-full bg-brand-accent/25 blur-2xl" />

          <div className="relative mx-auto max-w-2xl">
            <h2 className="text-3xl font-extrabold sm:text-4xl">
              Have Surplus Food? Turn It Into Something Good.
            </h2>
            <p className="mt-3 text-sm text-emerald-100/90 sm:text-base">
              Join RescueBite as a verified food partner to reduce daily waste, earn extra revenue
              on unsold food, and reach eco-conscious customers in your city.
            </p>
            <Link
              to="/register?type=seller"
              className="group rb-btn-accent mt-7 rounded-2xl px-7 py-3.5"
            >
              Join as a Business Partner
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </div>
        </motion.div>
      </FadeInSection>

      {/* NEWSLETTER SECTION */}
      <FadeInSection className="mx-auto max-w-4xl px-4 pb-20 sm:px-6">
        <InteractiveBox className="rounded-3xl p-8 text-center sm:p-10">
          <h3 className="text-2xl font-extrabold text-brand-dark">
            Stay Connected With the Food Rescue Movement
          </h3>
          <p className="mt-2 text-sm text-brand-muted">
            Receive updates when new partner bakeries and restaurants join in your city.
          </p>
          <form
            onSubmit={handleNewsletter}
            className="mx-auto mt-6 flex max-w-md flex-col gap-3 sm:flex-row"
          >
            <input
              type="email"
              value={newsletterEmail}
              onChange={(e) => setNewsletterEmail(e.target.value)}
              placeholder="Enter your email address"
              className="flex-1 rounded-xl border border-brand-border bg-brand-cream/40 px-4 py-3 text-sm transition focus:border-brand-primary focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={subscribing}
              className="rb-btn-primary px-6 py-3"
            >
              {subscribing ? 'Subscribing...' : 'Subscribe'}
            </button>
          </form>
        </InteractiveBox>
      </FadeInSection>
    </PageTransition>
    </>
  );
}
