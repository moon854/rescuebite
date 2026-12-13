import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Store, User } from 'lucide-react';
import { toast } from 'sonner';
import { z } from 'zod';
import { BUSINESS_CATEGORIES, PAKISTAN_CITIES } from '@/lib/constants';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { businessRegisterSchema, customerRegisterSchema } from '@/lib/validation';
import { BrandLogo } from '@/components/common/BrandLogo';
import { PageTransition } from '@/components/common/MotionPrimitives';

type CustomerForm = z.infer<typeof customerRegisterSchema>;
type BusinessForm = z.infer<typeof businessRegisterSchema>;

export function RegisterPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const initialType = searchParams.get('type') === 'seller' ? 'seller' : 'customer';

  const [accountType, setAccountType] = useState<'customer' | 'seller'>(initialType);
  const [submitting, setSubmitting] = useState(false);
  const [verificationNotice, setVerificationNotice] = useState<string | null>(null);

  const customerForm = useForm<CustomerForm>({
    resolver: zodResolver(customerRegisterSchema),
    defaultValues: { city: 'Islamabad' },
  });

  const businessForm = useForm<BusinessForm>({
    resolver: zodResolver(businessRegisterSchema),
    defaultValues: { city: 'Islamabad', business_category: 'Restaurant' },
  });

  const handleCustomerSubmit = async (values: CustomerForm) => {
    if (!isSupabaseConfigured) {
      toast.error('Supabase is not configured.');
      return;
    }
    setSubmitting(true);
    try {
      const appUrl = import.meta.env.VITE_APP_URL || window.location.origin;
      const { data, error } = await supabase.auth.signUp({
        email: values.email.trim(),
        password: values.password,
        options: {
          emailRedirectTo: `${appUrl}/login`,
          data: {
            account_type: 'customer',
            full_name: values.full_name.trim(),
            phone: values.phone.trim(),
            city: values.city,
          },
        },
      });
      if (error) throw error;

      if (data.session) {
        toast.success('Account created! Welcome to RescueBite.');
        navigate('/customer', { replace: true });
      } else {
        setVerificationNotice(
          `A verification link has been sent to ${values.email}. Please verify your email before logging in.`,
        );
      }
    } catch (err) {
      toast.error((err as Error).message || 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleBusinessSubmit = async (values: BusinessForm) => {
    if (!isSupabaseConfigured) {
      toast.error('Supabase is not configured.');
      return;
    }
    setSubmitting(true);
    try {
      const appUrl = import.meta.env.VITE_APP_URL || window.location.origin;
      const { data, error } = await supabase.auth.signUp({
        email: values.business_email.trim(),
        password: values.password,
        options: {
          emailRedirectTo: `${appUrl}/login`,
          data: {
            account_type: 'seller',
            full_name: values.owner_name.trim(),
            phone: values.phone.trim(),
            city: values.city,
            area: values.area?.trim() || null,
            business_name: values.business_name.trim(),
            business_category: values.business_category,
            business_address: values.business_address.trim(),
          },
        },
      });
      if (error) throw error;

      if (data.session) {
        toast.success('Business account registered! Complete your profile for admin approval.');
        navigate('/seller', { replace: true });
      } else {
        setVerificationNotice(
          `A verification email has been sent to ${values.business_email}. Once verified, sign in to upload verification documents and await admin approval.`,
        );
      }
    } catch (err) {
      toast.error((err as Error).message || 'Business registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  if (verificationNotice) {
    return (
      <PageTransition>
        <div className="mx-auto max-w-md px-4 py-16">
          <div className="rounded-3xl border border-brand-border bg-white p-8 text-center shadow-card">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-light text-brand-primary">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h1 className="mt-4 text-2xl font-extrabold text-brand-dark">Verify Your Email</h1>
            <p className="mt-2 text-sm text-brand-muted">{verificationNotice}</p>
            <Link
              to="/login"
              className="mt-6 inline-block rounded-xl bg-brand-primary px-6 py-3 text-sm font-bold text-white"
            >
              Go to Login
            </Link>
          </div>
        </div>
      </PageTransition>
    );
  }

  return (
    <PageTransition>
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <div className="rounded-3xl border border-brand-border bg-white p-6 shadow-elevated sm:p-10">
          <div className="text-center">
            <div className="inline-block">
              <BrandLogo />
            </div>
            <h1 className="mt-4 text-2xl font-extrabold text-brand-dark sm:text-3xl">
              Create Your RescueBite Account
            </h1>
            <p className="mt-1 text-sm text-brand-muted">
              Choose Customer to rescue discounted food, or Business Partner to sell daily surplus.
            </p>
          </div>

          {/* Account Type Switcher (Strictly Customer or Business only — never Admin) */}
          <div className="mt-6 grid grid-cols-2 gap-3 rounded-2xl bg-brand-cream p-1.5">
            <button
              type="button"
              onClick={() => setAccountType('customer')}
              className={`flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold transition ${
                accountType === 'customer'
                  ? 'bg-brand-primary text-white shadow-sm'
                  : 'text-brand-dark hover:bg-white/70'
              }`}
            >
              <User className="h-4 w-4" /> Customer
            </button>
            <button
              type="button"
              onClick={() => setAccountType('seller')}
              className={`flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold transition ${
                accountType === 'seller'
                  ? 'bg-brand-primary text-white shadow-sm'
                  : 'text-brand-dark hover:bg-white/70'
              }`}
            >
              <Store className="h-4 w-4" /> Business Partner
            </button>
          </div>

          {accountType === 'customer' ? (
            <form
              onSubmit={customerForm.handleSubmit(handleCustomerSubmit)}
              className="mt-6 space-y-4"
            >
              <div>
                <label className="block text-sm font-semibold text-brand-dark">Full Name</label>
                <input
                  {...customerForm.register('full_name')}
                  placeholder="Ayesha Khan"
                  className="mt-1 w-full rounded-xl border border-brand-border px-3.5 py-2.5 text-sm focus:border-brand-primary focus:outline-none"
                />
                {customerForm.formState.errors.full_name && (
                  <p className="mt-1 text-xs text-rose-600">
                    {customerForm.formState.errors.full_name.message}
                  </p>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-semibold text-brand-dark">Email</label>
                  <input
                    {...customerForm.register('email')}
                    type="email"
                    placeholder="you@example.com"
                    className="mt-1 w-full rounded-xl border border-brand-border px-3.5 py-2.5 text-sm focus:border-brand-primary focus:outline-none"
                  />
                  {customerForm.formState.errors.email && (
                    <p className="mt-1 text-xs text-rose-600">
                      {customerForm.formState.errors.email.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-semibold text-brand-dark">
                    Phone (+92)
                  </label>
                  <input
                    {...customerForm.register('phone')}
                    placeholder="+923001234567"
                    className="mt-1 w-full rounded-xl border border-brand-border px-3.5 py-2.5 text-sm focus:border-brand-primary focus:outline-none"
                  />
                  {customerForm.formState.errors.phone && (
                    <p className="mt-1 text-xs text-rose-600">
                      {customerForm.formState.errors.phone.message}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-brand-dark">City</label>
                <select
                  {...customerForm.register('city')}
                  className="mt-1 w-full rounded-xl border border-brand-border bg-white px-3.5 py-2.5 text-sm focus:border-brand-primary focus:outline-none"
                >
                  {PAKISTAN_CITIES.map((c) => (
                    <option key={c.name} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-semibold text-brand-dark">Password</label>
                  <input
                    {...customerForm.register('password')}
                    type="password"
                    className="mt-1 w-full rounded-xl border border-brand-border px-3.5 py-2.5 text-sm focus:border-brand-primary focus:outline-none"
                  />
                  {customerForm.formState.errors.password && (
                    <p className="mt-1 text-xs text-rose-600">
                      {customerForm.formState.errors.password.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-semibold text-brand-dark">
                    Confirm Password
                  </label>
                  <input
                    {...customerForm.register('confirm_password')}
                    type="password"
                    className="mt-1 w-full rounded-xl border border-brand-border px-3.5 py-2.5 text-sm focus:border-brand-primary focus:outline-none"
                  />
                  {customerForm.formState.errors.confirm_password && (
                    <p className="mt-1 text-xs text-rose-600">
                      {customerForm.formState.errors.confirm_password.message}
                    </p>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="rb-btn-primary w-full py-3"
              >
                {submitting ? 'Creating Account...' : 'Create Customer Account'}
              </button>
            </form>
          ) : (
            <form
              onSubmit={businessForm.handleSubmit(handleBusinessSubmit)}
              className="mt-6 space-y-4"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-semibold text-brand-dark">Owner Name</label>
                  <input
                    {...businessForm.register('owner_name')}
                    className="mt-1 w-full rounded-xl border border-brand-border px-3.5 py-2.5 text-sm focus:border-brand-primary focus:outline-none"
                  />
                  {businessForm.formState.errors.owner_name && (
                    <p className="mt-1 text-xs text-rose-600">
                      {businessForm.formState.errors.owner_name.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-semibold text-brand-dark">
                    Business Name
                  </label>
                  <input
                    {...businessForm.register('business_name')}
                    className="mt-1 w-full rounded-xl border border-brand-border px-3.5 py-2.5 text-sm focus:border-brand-primary focus:outline-none"
                  />
                  {businessForm.formState.errors.business_name && (
                    <p className="mt-1 text-xs text-rose-600">
                      {businessForm.formState.errors.business_name.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-semibold text-brand-dark">
                    Business Email
                  </label>
                  <input
                    {...businessForm.register('business_email')}
                    type="email"
                    className="mt-1 w-full rounded-xl border border-brand-border px-3.5 py-2.5 text-sm focus:border-brand-primary focus:outline-none"
                  />
                  {businessForm.formState.errors.business_email && (
                    <p className="mt-1 text-xs text-rose-600">
                      {businessForm.formState.errors.business_email.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-semibold text-brand-dark">
                    Phone (+92)
                  </label>
                  <input
                    {...businessForm.register('phone')}
                    placeholder="+923001234567"
                    className="mt-1 w-full rounded-xl border border-brand-border px-3.5 py-2.5 text-sm focus:border-brand-primary focus:outline-none"
                  />
                  {businessForm.formState.errors.phone && (
                    <p className="mt-1 text-xs text-rose-600">
                      {businessForm.formState.errors.phone.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-sm font-semibold text-brand-dark">
                    Business Category
                  </label>
                  <select
                    {...businessForm.register('business_category')}
                    className="mt-1 w-full rounded-xl border border-brand-border bg-white px-3.5 py-2.5 text-sm"
                  >
                    {BUSINESS_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-brand-dark">City</label>
                  <select
                    {...businessForm.register('city')}
                    className="mt-1 w-full rounded-xl border border-brand-border bg-white px-3.5 py-2.5 text-sm"
                  >
                    {PAKISTAN_CITIES.map((c) => (
                      <option key={c.name} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-brand-dark">
                    Area / Sector
                  </label>
                  <input
                    {...businessForm.register('area')}
                    placeholder="e.g. F-7 Markaz"
                    className="mt-1 w-full rounded-xl border border-brand-border px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-brand-dark">
                  Business Street Address
                </label>
                <input
                  {...businessForm.register('business_address')}
                  placeholder="Shop 14, Ground Floor, Street 5..."
                  className="mt-1 w-full rounded-xl border border-brand-border px-3.5 py-2.5 text-sm focus:border-brand-primary focus:outline-none"
                />
                {businessForm.formState.errors.business_address && (
                  <p className="mt-1 text-xs text-rose-600">
                    {businessForm.formState.errors.business_address.message}
                  </p>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-semibold text-brand-dark">Password</label>
                  <input
                    {...businessForm.register('password')}
                    type="password"
                    className="mt-1 w-full rounded-xl border border-brand-border px-3.5 py-2.5 text-sm"
                  />
                  {businessForm.formState.errors.password && (
                    <p className="mt-1 text-xs text-rose-600">
                      {businessForm.formState.errors.password.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-semibold text-brand-dark">
                    Confirm Password
                  </label>
                  <input
                    {...businessForm.register('confirm_password')}
                    type="password"
                    className="mt-1 w-full rounded-xl border border-brand-border px-3.5 py-2.5 text-sm"
                  />
                  {businessForm.formState.errors.confirm_password && (
                    <p className="mt-1 text-xs text-rose-600">
                      {businessForm.formState.errors.confirm_password.message}
                    </p>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="rb-btn-primary w-full py-3"
              >
                {submitting ? 'Submitting Application...' : 'Register Business Partner'}
              </button>
            </form>
          )}

          <p className="mt-6 text-center text-sm text-brand-muted">
            Already have an account?{' '}
            <Link to="/login" className="font-bold text-brand-primary hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </PageTransition>
  );
}
