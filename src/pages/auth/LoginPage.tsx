import { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { toast } from 'sonner';
import { z } from 'zod';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { loginSchema } from '@/lib/validation';
import { BrandLogo } from '@/components/common/BrandLogo';
import { PageTransition } from '@/components/common/MotionPrimitives';

type LoginForm = z.infer<typeof loginSchema>;

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const redirectTo =
    searchParams.get('redirect') ||
    (location.state as { from?: string } | null)?.from ||
    null;

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginForm) => {
    if (!isSupabaseConfigured) {
      toast.error('Supabase is not configured. Please add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.');
      return;
    }

    setSubmitting(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: values.email.trim(),
        password: values.password,
      });

      if (error) throw error;
      if (!data.user) throw new Error('Unable to sign in.');

      const { data: profile } = await supabase
        .from('profiles')
        .select('role, status')
        .eq('id', data.user.id)
        .maybeSingle();

      if (profile?.status === 'suspended') {
        await supabase.auth.signOut();
        toast.error('Your account has been suspended.');
        return;
      }

      toast.success('Welcome back to RescueBite!');

      if (redirectTo) {
        navigate(redirectTo, { replace: true });
      } else if (profile?.role === 'admin') {
        navigate('/admin', { replace: true });
      } else if (profile?.role === 'seller') {
        navigate('/seller', { replace: true });
      } else {
        navigate('/customer', { replace: true });
      }
    } catch (err) {
      toast.error((err as Error).message || 'Invalid login credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PageTransition>
      <div className="flex min-h-[80vh] items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-3xl border border-brand-border bg-white p-8 shadow-elevated">
          <div className="text-center">
            <div className="inline-block">
              <BrandLogo />
            </div>
            <h1 className="mt-5 text-2xl font-extrabold text-brand-dark">Welcome Back</h1>
            <p className="mt-1 text-sm text-brand-muted">
              Sign in to manage orders, rescue food, or run your partner kitchen.
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="mt-7 space-y-4">
            <div>
              <label className="block text-sm font-semibold text-brand-dark">Email Address</label>
              <div className="relative mt-1">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-muted" />
                <input
                  {...register('email')}
                  type="email"
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-brand-border py-2.5 pl-10 pr-4 text-sm focus:border-brand-primary focus:outline-none"
                />
              </div>
              {errors.email && (
                <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label className="block text-sm font-semibold text-brand-dark">Password</label>
                <Link
                  to="/forgot-password"
                  className="text-xs font-semibold text-brand-primary hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative mt-1">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-muted" />
                <input
                  {...register('password')}
                  type={showPass ? 'text' : 'password'}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-brand-border py-2.5 pl-10 pr-10 text-sm focus:border-brand-primary focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((p) => !p)}
                  aria-label="Toggle password visibility"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-brand-muted"
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors.password && (
                <p className="mt-1 text-xs text-rose-600">{errors.password.message}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="rb-btn-primary w-full py-3"
            >
              {submitting ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-brand-muted">
            New to RescueBite?{' '}
            <Link to="/register" className="font-bold text-brand-primary hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </PageTransition>
  );
}
