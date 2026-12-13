import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail } from 'lucide-react';
import { toast } from 'sonner';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { BrandLogo } from '@/components/common/BrandLogo';
import { PageTransition } from '@/components/common/MotionPrimitives';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    if (!isSupabaseConfigured) {
      toast.error('Supabase is not configured.');
      return;
    }

    setLoading(true);
    try {
      const appUrl = import.meta.env.VITE_APP_URL || window.location.origin;
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${appUrl}/reset-password`,
      });
      if (error) throw error;
      setSent(true);
      toast.success('Password reset instructions sent.');
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <PageTransition>
      <div className="flex min-h-[75vh] items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-3xl border border-brand-border bg-white p-8 shadow-card">
          <div className="text-center">
            <div className="inline-block">
              <BrandLogo />
            </div>
            <h1 className="mt-4 text-2xl font-extrabold text-brand-dark">Reset Your Password</h1>
            <p className="mt-1 text-sm text-brand-muted">
              Enter your registered email to receive a secure password reset link.
            </p>
          </div>

          {sent ? (
            <div className="mt-6 rounded-2xl bg-brand-light p-4 text-center text-sm text-brand-primary">
              Check your inbox at <strong>{email}</strong> for the reset link.
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label className="block text-sm font-semibold text-brand-dark">Email</label>
                <div className="relative mt-1">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-muted" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-brand-border py-2.5 pl-10 pr-4 text-sm focus:border-brand-primary focus:outline-none"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-brand-primary py-3 text-sm font-bold text-white hover:bg-brand-secondary disabled:opacity-60"
              >
                {loading ? 'Sending...' : 'Send Reset Link'}
              </button>
            </form>
          )}

          <p className="mt-6 text-center text-sm">
            <Link to="/login" className="font-bold text-brand-primary hover:underline">
              Back to Login
            </Link>
          </p>
        </div>
      </div>
    </PageTransition>
  );
}
