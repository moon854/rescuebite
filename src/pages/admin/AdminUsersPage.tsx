import { useCallback, useEffect, useState } from 'react';
import { Search, ShieldBan, UserCheck, Users } from 'lucide-react';
import { toast } from 'sonner';
import { formatPKTDate } from '@/lib/constants';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { EmptyState } from '@/components/common/EmptyState';
import { PageTransition } from '@/components/common/MotionPrimitives';
import type { Profile } from '@/types/database';

export function AdminUsersPage({ mode }: { mode: 'customers' | 'sellers' }) {
  const [users, setUsers] = useState<Profile[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'suspended'>('all');
  const [loading, setLoading] = useState(true);

  const targetRole = mode === 'customers' ? 'customer' : 'seller';

  const load = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('role', targetRole)
      .order('created_at', { ascending: false });
    setUsers((data as Profile[]) ?? []);
    setLoading(false);
  }, [targetRole]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleStatus = async (user: Profile) => {
    const nextStatus = user.status === 'active' ? 'suspended' : 'active';
    const { error } = await supabase
      .from('profiles')
      .update({ status: nextStatus })
      .eq('id', user.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(`User account ${nextStatus}.`);
    await load();
  };

  const filtered = users.filter((u) => {
    if (statusFilter !== 'all' && u.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        u.full_name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.city ?? '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-brand-dark">
              {mode === 'customers' ? 'Customer Management' : 'Seller & Business Owners'}
            </h1>
            <p className="text-sm text-brand-muted">
              Search, filter, suspend, or reactivate user accounts.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 rounded-2xl border border-brand-border bg-white p-4 shadow-card">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-muted" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, email, or city..."
              className="w-full rounded-xl border border-brand-border py-2 pl-9 pr-4 text-sm"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'suspended')}
            className="rounded-xl border border-brand-border bg-white px-4 py-2 text-sm font-semibold"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </select>
        </div>

        {loading ? (
          <div className="h-44 animate-pulse rounded-2xl bg-white" />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={Users}
            title={`No ${mode} found`}
            description="Registered accounts matching your search criteria will appear here."
          />
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-brand-border bg-white shadow-card">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead className="border-b border-brand-border bg-brand-cream/70 text-xs uppercase text-brand-muted">
                <tr>
                  <th className="px-5 py-3.5">Name</th>
                  <th className="px-4 py-3.5">Contact</th>
                  <th className="px-4 py-3.5">City</th>
                  <th className="px-4 py-3.5">Joined</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-border">
                {filtered.map((u) => (
                  <tr key={u.id}>
                    <td className="px-5 py-3.5 font-bold text-brand-dark">{u.full_name}</td>
                    <td className="px-4 py-3.5 text-xs text-brand-muted">
                      {u.email}
                      <br />
                      {u.phone}
                    </td>
                    <td className="px-4 py-3.5 text-xs">{u.city || '—'}</td>
                    <td className="px-4 py-3.5 text-xs text-brand-muted">
                      {formatPKTDate(u.created_at)}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold capitalize ${
                          u.status === 'active'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-700'
                        }`}
                      >
                        {u.status}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => toggleStatus(u)}
                        className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold ${
                          u.status === 'active'
                            ? 'border border-rose-200 text-rose-600 hover:bg-rose-50'
                            : 'bg-brand-primary text-white hover:bg-brand-secondary'
                        }`}
                      >
                        {u.status === 'active' ? (
                          <>
                            <ShieldBan className="h-3.5 w-3.5" /> Suspend
                          </>
                        ) : (
                          <>
                            <UserCheck className="h-3.5 w-3.5" /> Reactivate
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
