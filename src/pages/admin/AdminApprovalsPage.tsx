import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, ExternalLink, FileText, Info, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { formatPKTDateTime } from '@/lib/constants';
import { getSignedDocumentUrl } from '@/lib/storage';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { EmptyState } from '@/components/common/EmptyState';
import { PageTransition } from '@/components/common/MotionPrimitives';
import type { Business, BusinessDocument } from '@/types/database';

interface BusinessWithDocs extends Business {
  documents?: BusinessDocument[];
}

export function AdminApprovalsPage() {
  const [businesses, setBusinesses] = useState<BusinessWithDocs[]>([]);
  const [notesMap, setNotesMap] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    const { data } = await supabase
      .from('businesses')
      .select('*, documents:business_documents(*)')
      .order('created_at', { ascending: false });
    setBusinesses((data as unknown as BusinessWithDocs[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleDecision = async (
    businessId: string,
    decision: 'approved' | 'rejected' | 'info_requested',
  ) => {
    const notes = notesMap[businessId]?.trim() || null;
    if (decision !== 'approved' && !notes) {
      toast.error('Please enter reviewer notes explaining the rejection or info request.');
      return;
    }

    const { error } = await supabase.rpc('admin_review_business', {
      p_business_id: businessId,
      p_decision: decision,
      p_notes: notes,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(`Business marked as ${decision.replace('_', ' ')}.`);
    await load();
  };

  const openDocument = async (path: string) => {
    try {
      const url = await getSignedDocumentUrl(path);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      toast.error((err as Error).message);
    }
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold text-brand-dark">Business Approvals</h1>
          <p className="text-sm text-brand-muted">
            Inspect business registration details and private verification documents before
            approving.
          </p>
        </div>

        {loading ? (
          <div className="h-44 animate-pulse rounded-2xl bg-white" />
        ) : businesses.length === 0 ? (
          <EmptyState
            title="No business applications yet"
            description="New partner applications will appear here for review."
          />
        ) : (
          <div className="space-y-4">
            {businesses.map((biz) => (
              <div
                key={biz.id}
                className="rounded-2xl border border-brand-border bg-white p-6 shadow-card"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <h2 className="text-lg font-extrabold text-brand-dark">{biz.name}</h2>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold capitalize ${
                          biz.approval_status === 'approved'
                            ? 'bg-emerald-100 text-emerald-800'
                            : biz.approval_status === 'rejected'
                              ? 'bg-rose-100 text-rose-700'
                              : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {biz.approval_status.replace(/_/g, ' ')}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-brand-muted">
                      {biz.category} • {biz.address}, {biz.city} • {biz.phone} • {biz.email}
                    </p>
                    <p className="mt-0.5 text-xs text-brand-muted">
                      Submitted: {formatPKTDateTime(biz.created_at)}
                    </p>
                  </div>
                </div>

                {/* Private Documents */}
                <div className="mt-4 rounded-xl bg-brand-cream/70 p-3.5">
                  <p className="text-xs font-bold text-brand-dark">Verification Documents:</p>
                  {!biz.documents || biz.documents.length === 0 ? (
                    <p className="mt-1 text-xs text-brand-muted">No documents uploaded yet.</p>
                  ) : (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {biz.documents.map((doc) => (
                        <button
                          key={doc.id}
                          type="button"
                          onClick={() => openDocument(doc.file_path)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-brand-border bg-white px-3 py-1.5 text-xs font-semibold text-brand-primary hover:bg-brand-light"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          {doc.document_type.replace(/_/g, ' ')} ({doc.file_name})
                          <ExternalLink className="h-3 w-3" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Reviewer Controls */}
                <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
                  <input
                    type="text"
                    value={notesMap[biz.id] ?? biz.approval_notes ?? ''}
                    onChange={(e) =>
                      setNotesMap((prev) => ({ ...prev, [biz.id]: e.target.value }))
                    }
                    placeholder="Reviewer notes (required for rejection / info request)"
                    className="flex-1 rounded-xl border border-brand-border px-3.5 py-2 text-xs"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleDecision(biz.id, 'approved')}
                      className="inline-flex items-center gap-1 rounded-xl bg-brand-primary px-4 py-2 text-xs font-bold text-white hover:bg-brand-secondary"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDecision(biz.id, 'info_requested')}
                      className="inline-flex items-center gap-1 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-white hover:bg-amber-600"
                    >
                      <Info className="h-3.5 w-3.5" /> Request Info
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDecision(biz.id, 'rejected')}
                      className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700"
                    >
                      <XCircle className="h-3.5 w-3.5" /> Reject
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </PageTransition>
  );
}
