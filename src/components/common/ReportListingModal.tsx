import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Flag, X } from 'lucide-react';
import { toast } from 'sonner';
import { z } from 'zod';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import { complaintSchema } from '@/lib/validation';

type ComplaintForm = z.infer<typeof complaintSchema>;

interface ReportListingModalProps {
  open: boolean;
  onClose: () => void;
  businessId?: string;
  listingId?: string;
  orderId?: string;
  targetTitle?: string;
}

export function ReportListingModal({
  open,
  onClose,
  businessId,
  listingId,
  orderId,
  targetTitle,
}: ReportListingModalProps) {
  const { user } = useAuth();
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ComplaintForm>({
    resolver: zodResolver(complaintSchema),
    defaultValues: {
      category: 'food_safety',
      subject: targetTitle ? `Report regarding ${targetTitle}` : '',
      description: '',
    },
  });

  if (!open) return null;

  const onSubmit = async (values: ComplaintForm) => {
    if (!user) {
      toast.error('Please sign in to submit a report.');
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.from('complaints').insert({
        reporter_id: user.id,
        business_id: businessId ?? null,
        listing_id: listingId ?? null,
        order_id: orderId ?? null,
        category: values.category,
        subject: values.subject,
        description: values.description,
      });

      if (error) throw error;
      toast.success('Report submitted. Our safety & moderation team will review it.');
      reset();
      onClose();
    } catch (err) {
      toast.error((err as Error).message || 'Could not submit report.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-brand-dark/45 p-4 backdrop-blur-xs">
      <div className="relative w-full max-w-lg rounded-2xl border border-brand-border bg-white p-6 shadow-elevated">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1 text-brand-muted hover:bg-brand-cream"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
            <Flag className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-brand-dark">Report Food Safety or Order Issue</h3>
            <p className="text-xs text-brand-muted">
              Reports are reviewed directly by RescueBite administrators.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4">
          <div>
            <label className="block text-sm font-semibold text-brand-dark">Issue Category</label>
            <select
              {...register('category')}
              className="mt-1 w-full rounded-xl border border-brand-border bg-white px-3.5 py-2.5 text-sm focus:border-brand-primary focus:outline-none"
            >
              <option value="food_safety">Food Safety Concern</option>
              <option value="expired_food">Expired / Spoiled Food</option>
              <option value="misleading_listing">Misleading Listing / Missing Allergens</option>
              <option value="order_issue">Order / Pickup Issue</option>
              <option value="behavior">Unprofessional Conduct</option>
              <option value="other">Other</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-semibold text-brand-dark">Subject</label>
            <input
              {...register('subject')}
              placeholder="Brief summary of the concern"
              className="mt-1 w-full rounded-xl border border-brand-border px-3.5 py-2.5 text-sm focus:border-brand-primary focus:outline-none"
            />
            {errors.subject && (
              <p className="mt-1 text-xs text-rose-600">{errors.subject.message}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-semibold text-brand-dark">Details</label>
            <textarea
              {...register('description')}
              rows={4}
              placeholder="Describe what happened so our team can investigate..."
              className="mt-1 w-full rounded-xl border border-brand-border px-3.5 py-2.5 text-sm focus:border-brand-primary focus:outline-none"
            />
            {errors.description && (
              <p className="mt-1 text-xs text-rose-600">{errors.description.message}</p>
            )}
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-brand-border px-4 py-2 text-sm font-semibold text-brand-dark hover:bg-brand-cream"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-rose-600 px-5 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
            >
              {submitting ? 'Submitting...' : 'Submit Report'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
