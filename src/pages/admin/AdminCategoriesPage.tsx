import React, { useEffect, useState } from 'react';
import { Layers, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { PageTransition } from '@/components/common/MotionPrimitives';
import type { FoodCategory } from '@/types/database';

export function AdminCategoriesPage() {
  const [categories, setCategories] = useState<FoodCategory[]>([]);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  const load = async () => {
    if (!isSupabaseConfigured) return;
    const { data } = await supabase
      .from('food_categories')
      .select('*')
      .order('display_order', { ascending: true });
    setCategories((data as FoodCategory[]) ?? []);
  };

  useEffect(() => {
    load();
  }, []);

  const addCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const slug = name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-');
    const { error } = await supabase.from('food_categories').insert({
      name: name.trim(),
      slug,
      description: description.trim() || null,
      display_order: categories.length + 1,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    setName('');
    setDescription('');
    toast.success('Category added.');
    await load();
  };

  const toggleActive = async (cat: FoodCategory) => {
    const { error } = await supabase
      .from('food_categories')
      .update({ is_active: !cat.is_active })
      .eq('id', cat.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    await load();
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold text-brand-dark">Food Categories</h1>
          <p className="text-sm text-brand-muted">Manage marketplace food categories.</p>
        </div>

        <form
          onSubmit={addCategory}
          className="flex flex-wrap gap-3 rounded-2xl border border-brand-border bg-white p-5 shadow-card"
        >
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Category Name"
            required
            className="rounded-xl border border-brand-border px-3.5 py-2 text-sm"
          />
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short description (optional)"
            className="flex-1 min-w-[200px] rounded-xl border border-brand-border px-3.5 py-2 text-sm"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-primary px-5 py-2 text-sm font-bold text-white"
          >
            <Plus className="h-4 w-4" /> Add Category
          </button>
        </form>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((cat) => (
            <div
              key={cat.id}
              className="flex items-center justify-between rounded-2xl border border-brand-border bg-white p-4 shadow-card"
            >
              <div className="flex items-center gap-3">
                <Layers className="h-5 w-5 text-brand-primary" />
                <div>
                  <p className="font-bold text-brand-dark">{cat.name}</p>
                  <p className="text-xs text-brand-muted">{cat.slug}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => toggleActive(cat)}
                className={`rounded-full px-3 py-1 text-xs font-bold ${
                  cat.is_active
                    ? 'bg-brand-light text-brand-primary'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {cat.is_active ? 'Active' : 'Inactive'}
              </button>
            </div>
          ))}
        </div>
      </div>
    </PageTransition>
  );
}
