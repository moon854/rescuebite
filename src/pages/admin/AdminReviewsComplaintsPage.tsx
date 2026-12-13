import { useEffect, useState } from 'react';
import { Flag, Star } from 'lucide-react';
import { toast } from 'sonner';
import { formatPKTDateTime } from '@/lib/constants';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { EmptyState } from '@/components/common/EmptyState';
import { PageTransition } from '@/components/common/MotionPrimitives';
import type { ComplaintRecord, Review } from '@/types/database';

export function AdminReviewsPage() {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    const { data } = await supabase
      .from('reviews')
      .select('*, business:businesses(name)')
      .order('created_at', { ascending: false });
    setReviews(
      ((data ?? []) as Array<Review & { business?: { name: string } }>).map((r) => ({
        ...r,
        business_name: r.business?.name,
      })),
    );
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const toggleVisibility = async (r: Review) => {
    await supabase.from('reviews').update({ is_visible: !r.is_visible }).eq('id', r.id);
    toast.success('Review visibility updated.');
    await load();
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold text-brand-dark">Review Moderation</h1>
          <p className="text-sm text-brand-muted">Moderate genuine customer reviews.</p>
        </div>

        {loading ? (
          <div className="h-36 animate-pulse rounded-2xl bg-white" />
        ) : reviews.length === 0 ? (
          <EmptyState
            icon={Star}
            title="No reviews submitted yet"
            description="Customer reviews will appear here."
          />
        ) : (
          <div className="space-y-3">
            {reviews.map((r) => (
              <div
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-brand-border bg-white p-5 shadow-card"
              >
                <div>
                  <p className="text-sm font-bold text-brand-dark">
                    {r.business_name} • {r.rating}/5 ★
                  </p>
                  <p className="mt-1 text-sm text-brand-muted">"{r.comment}"</p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleVisibility(r)}
                  className={`rounded-xl px-4 py-2 text-xs font-bold ${
                    r.is_visible ? 'bg-brand-light text-brand-primary' : 'bg-rose-100 text-rose-700'
                  }`}
                >
                  {r.is_visible ? 'Visible (Click to Hide)' : 'Hidden (Click to Show)'}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </PageTransition>
  );
}

export function AdminComplaintsPage() {
  const [complaints, setComplaints] = useState<ComplaintRecord[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  const load = async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    const { data } = await supabase
      .from('complaints')
      .select('*')
      .order('created_at', { ascending: false });
    setComplaints((data as ComplaintRecord[]) ?? []);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const updateStatus = async (id: string, status: ComplaintRecord['status']) => {
    const { error } = await supabase
      .from('complaints')
      .update({
        status,
        resolution_notes: notes[id] ?? null,
      })
      .eq('id', id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(`Complaint marked ${status}.`);
    await load();
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold text-brand-dark">
            Complaints &amp; Reported Food
          </h1>
          <p className="text-sm text-brand-muted">
            Investigate food safety reports, expired food claims, and order disputes.
          </p>
        </div>

        {loading ? (
          <div className="h-40 animate-pulse rounded-2xl bg-white" />
        ) : complaints.length === 0 ? (
          <EmptyState
            icon={Flag}
            title="No complaints or reports"
            description="Reported listings and customer complaints will appear here for resolution."
          />
        ) : (
          <div className="space-y-4">
            {complaints.map((c) => (
              <div
                key={c.id}
                className="rounded-2xl border border-brand-border bg-white p-5 shadow-card space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-bold uppercase text-rose-700">
                      {c.category.replace(/_/g, ' ')}
                    </span>
                    <h2 className="mt-1 text-base font-bold text-brand-dark">{c.subject}</h2>
                  </div>
                  <span className="text-xs text-brand-muted">
                    {formatPKTDateTime(c.created_at)} • Status: <strong>{c.status}</strong>
                  </span>
                </div>
                <p className="text-sm text-brand-dark/90">{c.description}</p>
                <div className="flex flex-wrap gap-2">
                  <input
                    value={notes[c.id] ?? c.resolution_notes ?? ''}
                    onChange={(e) => setNotes((p) => ({ ...p, [c.id]: e.target.value }))}
                    placeholder="Resolution notes..."
                    className="flex-1 min-w-[200px] rounded-xl border border-brand-border px-3 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => updateStatus(c.id, 'investigating')}
                    className="rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-bold text-white"
                  >
                    Investigating
                  </button>
                  <button
                    type="button"
                    onClick={() => updateStatus(c.id, 'resolved')}
                    className="rounded-xl bg-brand-primary px-3 py-1.5 text-xs font-bold text-white"
                  >
                    Resolve
                  </button>
                  <button
                    type="button"
                    onClick={() => updateStatus(c.id, 'dismissed')}
                    className="rounded-xl border border-brand-border px-3 py-1.5 text-xs font-bold text-brand-muted"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </PageTransition>
  );
}
