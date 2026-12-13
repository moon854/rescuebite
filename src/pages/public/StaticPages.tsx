import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Globe2,
  Leaf,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkles,
  Store,
} from 'lucide-react';
import { toast } from 'sonner';
import { z } from 'zod';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { contactSchema } from '@/lib/validation';
import {
  FadeInSection,
  InteractiveBox,
  PageTransition,
} from '@/components/common/MotionPrimitives';

export function HowItWorksPage() {
  return (
    <PageTransition>
      <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6">
        <div className="text-center">
          <span className="rounded-full bg-brand-light px-4 py-1.5 text-xs font-bold text-brand-primary">
            How RescueBite Works
          </span>
          <h1 className="mt-3 text-4xl font-extrabold text-brand-dark">
            Rescuing Fresh Surplus Food Made Simple
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-brand-muted sm:text-base">
            Every day, quality restaurants, bakeries, cafes, and grocery stores across Pakistan end
            up with fresh unsold food. RescueBite turns that surplus into affordable meals.
          </p>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {[
            {
              step: 'Step 01',
              title: 'Discover Food',
              text: 'Browse real-time discounted food near your city and neighborhood, filter by price, category, or pickup time, and inspect allergens and expiry dates.',
            },
            {
              step: 'Step 02',
              title: 'Order Online',
              text: 'Add items from one or multiple partner businesses to your cart and place your order in PKR with instant pickup verification codes.',
            },
            {
              step: 'Step 03',
              title: 'Collect Your Food',
              text: 'Arrive during the business pickup window, show your 6-character pickup code to the partner staff, and enjoy delicious rescued food.',
            },
          ].map((s, idx) => (
            <InteractiveBox key={s.step} delay={idx * 0.08} className="group p-7">
              <span className="inline-block rounded-full bg-brand-light px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-brand-primary transition-colors group-hover:bg-brand-primary group-hover:text-white">
                {s.step}
              </span>
              <h2 className="mt-3 text-xl font-bold text-brand-dark group-hover:text-brand-primary">
                {s.title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-brand-muted">{s.text}</p>
            </InteractiveBox>
          ))}
        </div>

        <div className="mt-12 text-center">
          <Link to="/explore" className="group rb-btn-primary rounded-2xl px-7 py-3.5">
            Explore Available Food
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </Link>
        </div>
      </div>
    </PageTransition>
  );
}

export function ForBusinessesPage() {
  return (
    <PageTransition>
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <InteractiveBox className="border-0 bg-gradient-to-br from-brand-primary via-brand-primary to-brand-secondary px-8 py-14 text-white shadow-elevated hover:border-transparent">
          <span className="rounded-full bg-white/15 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-brand-accent">
            For Restaurants, Bakeries, Hotels &amp; Grocers
          </span>
          <h1 className="mt-4 max-w-3xl text-3xl font-extrabold sm:text-5xl">
            Turn Unsold Daily Surplus Into Revenue &amp; Community Impact
          </h1>
          <p className="mt-4 max-w-2xl text-sm text-emerald-100 sm:text-base">
            RescueBite gives your kitchen a dedicated Seller Dashboard to publish surplus portions,
            Surprise Food Boxes, and Flash Deals with zero wasted effort.
          </p>
          <Link
            to="/register?type=seller"
            className="group rb-btn-accent mt-7 rounded-2xl px-7 py-3.5"
          >
            Register Your Business
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </Link>
        </InteractiveBox>

        <FadeInSection className="mt-12 grid gap-6 md:grid-cols-3">
          {[
            {
              icon: Store,
              title: 'Full Listing Control',
              desc: 'Upload real photos, set original & discounted PKR prices, manage inventory, and schedule pickup windows.',
            },
            {
              icon: ShieldCheck,
              title: 'Food Safety First',
              desc: 'Built-in preparation & expiry timestamps, allergen tags, and automatic deactivation of expired listings.',
            },
            {
              icon: Building2,
              title: 'Verified Pickup Codes',
              desc: 'Confirm every customer collection securely using unique 6-character pickup verification codes.',
            },
          ].map((item, idx) => {
            const Icon = item.icon;
            return (
              <InteractiveBox key={item.title} delay={idx * 0.08} className="group p-6">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-light text-brand-primary transition-all duration-300 group-hover:scale-110 group-hover:bg-brand-primary group-hover:text-white">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="mt-4 text-lg font-bold text-brand-dark group-hover:text-brand-primary">
                  {item.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-brand-muted">{item.desc}</p>
              </InteractiveBox>
            );
          })}
        </FadeInSection>
      </div>
    </PageTransition>
  );
}

export function AboutPage() {
  return (
    <PageTransition>
      <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6">
        <InteractiveBox className="rounded-3xl p-8 sm:p-12">
          <div className="inline-flex items-center gap-2 rounded-full bg-brand-light px-3.5 py-1 text-xs font-bold text-brand-primary">
            <Leaf className="h-3.5 w-3.5" /> About RescueBite
          </div>
          <h1 className="mt-4 text-3xl font-extrabold text-brand-dark sm:text-4xl">
            Save Food. Save Money. Save Our Planet.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-brand-muted sm:text-base">
            RescueBite is a technology-driven food sustainability marketplace tailored for Pakistan.
            We partner with verified restaurants, bakeries, hotels, cafes, and grocery stores so
            fresh surplus food reaches households at affordable prices instead of going to waste.
          </p>

          <div className="mt-8 grid gap-5 sm:grid-cols-3">
            {[
              {
                icon: Globe2,
                title: 'Environmental Impact',
                desc: 'Reducing methane emissions from wasted edible food.',
              },
              {
                icon: Sparkles,
                title: 'Transparent Listings',
                desc: 'Real photos, real seller inventories, and clear allergen & expiry labels.',
              },
              {
                icon: CheckCircle2,
                title: 'Verified Partners',
                desc: 'Every partner business undergoes administrator review before going live.',
              },
            ].map((v, idx) => {
              const Icon = v.icon;
              return (
                <InteractiveBox key={v.title} delay={idx * 0.06} className="bg-brand-cream/70 p-5">
                  <Icon className="h-6 w-6 text-brand-primary" />
                  <h2 className="mt-3 font-bold text-brand-dark">{v.title}</h2>
                  <p className="mt-1 text-xs leading-relaxed text-brand-muted">{v.desc}</p>
                </InteractiveBox>
              );
            })}
          </div>
        </InteractiveBox>
      </div>
    </PageTransition>
  );
}

type ContactForm = z.infer<typeof contactSchema>;

export function ContactPage() {
  const [submitting, setSubmitting] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ContactForm>({
    resolver: zodResolver(contactSchema),
  });

  const onSubmit = async (values: ContactForm) => {
    if (!isSupabaseConfigured) {
      toast.error('Supabase database is not configured.');
      return;
    }
    setSubmitting(true);
    try {
      const { error } = await supabase.from('contact_messages').insert({
        name: values.name,
        email: values.email,
        phone: values.phone || null,
        subject: values.subject,
        message: values.message,
      });
      if (error) throw error;
      toast.success('Message sent! Our team will get back to you shortly.');
      reset();
    } catch (err) {
      toast.error((err as Error).message || 'Could not send message.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PageTransition>
      <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6">
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <h1 className="text-3xl font-extrabold text-brand-dark">Contact RescueBite</h1>
            <p className="text-sm leading-relaxed text-brand-muted">
              Questions about onboarding your restaurant, food safety, or orders? Send us a direct
              message.
            </p>
            <InteractiveBox className="space-y-3 p-6 text-sm">
              <div className="flex items-center gap-3">
                <Mail className="h-4 w-4 text-brand-primary" />
                <span>support@rescuebite.pk</span>
              </div>
              <div className="flex items-center gap-3">
                <Phone className="h-4 w-4 text-brand-primary" />
                <span>+92 51 0000000</span>
              </div>
              <div className="flex items-center gap-3">
                <MapPin className="h-4 w-4 text-brand-primary" />
                <span>Islamabad, Pakistan</span>
              </div>
            </InteractiveBox>
          </div>

          <form
            onSubmit={handleSubmit(onSubmit)}
            className="rb-card space-y-4 p-6 lg:col-span-7"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-semibold text-brand-dark">Your Name</label>
                <input
                  {...register('name')}
                  className="mt-1 w-full rounded-xl border border-brand-border px-3.5 py-2.5 text-sm transition focus:border-brand-primary focus:outline-none"
                />
                {errors.name && <p className="mt-1 text-xs text-rose-600">{errors.name.message}</p>}
              </div>
              <div>
                <label className="block text-sm font-semibold text-brand-dark">Email</label>
                <input
                  {...register('email')}
                  type="email"
                  className="mt-1 w-full rounded-xl border border-brand-border px-3.5 py-2.5 text-sm transition focus:border-brand-primary focus:outline-none"
                />
                {errors.email && (
                  <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>
                )}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-semibold text-brand-dark">
                  Phone (Optional)
                </label>
                <input
                  {...register('phone')}
                  placeholder="+923001234567"
                  className="mt-1 w-full rounded-xl border border-brand-border px-3.5 py-2.5 text-sm transition focus:border-brand-primary focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-brand-dark">Subject</label>
                <input
                  {...register('subject')}
                  className="mt-1 w-full rounded-xl border border-brand-border px-3.5 py-2.5 text-sm transition focus:border-brand-primary focus:outline-none"
                />
                {errors.subject && (
                  <p className="mt-1 text-xs text-rose-600">{errors.subject.message}</p>
                )}
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-brand-dark">Message</label>
              <textarea
                {...register('message')}
                rows={4}
                className="mt-1 w-full rounded-xl border border-brand-border px-3.5 py-2.5 text-sm transition focus:border-brand-primary focus:outline-none"
              />
              {errors.message && (
                <p className="mt-1 text-xs text-rose-600">{errors.message.message}</p>
              )}
            </div>

            <button type="submit" disabled={submitting} className="rb-btn-primary px-6 py-3">
              {submitting ? 'Sending...' : 'Send Message'}
            </button>
          </form>
        </div>
      </div>
    </PageTransition>
  );
}

export function PrivacyPolicyPage() {
  return (
    <PageTransition>
      <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
        <InteractiveBox className="space-y-4 rounded-3xl p-8">
          <h1 className="text-3xl font-extrabold text-brand-dark">Privacy Policy</h1>
          <p className="text-sm leading-relaxed text-brand-muted">
            RescueBite respects customer and partner privacy. Personal phone numbers, email
            addresses, and business verification documents are protected with strict Row Level
            Security and are never publicly exposed.
          </p>
          <p className="text-sm leading-relaxed text-brand-muted">
            Location permissions are only requested when you explicitly choose current-location
            distance filtering.
          </p>
        </InteractiveBox>
      </div>
    </PageTransition>
  );
}

export function TermsPage() {
  return (
    <PageTransition>
      <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
        <InteractiveBox className="space-y-4 rounded-3xl p-8">
          <h1 className="text-3xl font-extrabold text-brand-dark">Terms &amp; Conditions</h1>
          <p className="text-sm leading-relaxed text-brand-muted">
            Partner businesses must list accurate ingredients, allergen disclosures, storage
            instructions, and valid expiry timestamps. Expired food listings are automatically
            deactivated and cannot be purchased.
          </p>
          <p className="text-sm leading-relaxed text-brand-muted">
            Orders must be collected within the specified Pakistan Standard Time (PKT) pickup
            window using the issued pickup verification code.
          </p>
        </InteractiveBox>
      </div>
    </PageTransition>
  );
}
