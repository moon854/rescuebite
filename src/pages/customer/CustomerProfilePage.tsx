import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { PAKISTAN_CITIES } from '@/lib/constants';
import { supabase } from '@/lib/supabase';
import { ImageUploader, type UploadedImageItem } from '@/components/common/ImageUploader';
import { PageTransition } from '@/components/common/MotionPrimitives';

export function CustomerProfilePage() {
  const { user, profile, refreshProfile } = useAuth();
  const [fullName, setFullName] = useState(profile?.full_name || '');
  const [email, setEmail] = useState(profile?.email || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [city, setCity] = useState(profile?.city || 'Islamabad');
  const [address, setAddress] = useState(profile?.address || '');
  const [avatar, setAvatar] = useState<UploadedImageItem[]>([]);
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name);
      setEmail(profile.email);
      setPhone(profile.phone);
      setCity(profile.city || 'Islamabad');
      setAddress(profile.address || '');
      if (profile.avatar_url && profile.avatar_path) {
        setAvatar([
          {
            storage_path: profile.avatar_path,
            public_url: profile.avatar_url,
            file_size: 1024,
            mime_type: 'image/jpeg',
            is_primary: true,
          },
        ]);
      } else {
        setAvatar([]);
      }
    }
  }, [profile]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id) return;

    setSaving(true);
    try {
      const nextAvatar = avatar[0] ?? null;
      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: fullName.trim(),
          phone: phone.trim(),
          city,
          address: address.trim() || null,
          avatar_url: nextAvatar?.public_url ?? null,
          avatar_path: nextAvatar?.storage_path ?? null,
        })
        .eq('id', user.id);

      if (error) throw error;

      if (email.trim() !== profile?.email) {
        const { error: emailErr } = await supabase.auth.updateUser({ email: email.trim() });
        if (emailErr) throw emailErr;
        toast.info('Email change confirmation sent to your new email address.');
      }

      if (newPassword.trim()) {
        if (newPassword.trim().length < 8) {
          throw new Error('New password must be at least 8 characters.');
        }
        const { error: passErr } = await supabase.auth.updateUser({
          password: newPassword.trim(),
        });
        if (passErr) throw passErr;
        setNewPassword('');
        toast.success('Password updated.');
      }

      await refreshProfile();
      toast.success('Profile saved successfully.');
    } catch (err) {
      toast.error((err as Error).message || 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <PageTransition>
      <div className="max-w-3xl space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold text-brand-dark">Profile Settings</h1>
          <p className="text-sm text-brand-muted">
            Manage your personal details, profile photo, and security credentials.
          </p>
        </div>

        <form
          onSubmit={handleSaveProfile}
          className="space-y-6 rounded-2xl border border-brand-border bg-white p-6 shadow-card"
        >
          {user && (
            <ImageUploader
              bucket="profile-images"
              userId={user.id}
              folder="avatar"
              multiple={false}
              label="Profile Picture"
              helperText="Upload a real profile photograph (optional)."
              value={avatar}
              onChange={setAvatar}
            />
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-semibold text-brand-dark">Full Name</label>
              <input
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                className="mt-1 w-full rounded-xl border border-brand-border px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-brand-dark">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="mt-1 w-full rounded-xl border border-brand-border px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-brand-dark">
                Phone (+92)
              </label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
                className="mt-1 w-full rounded-xl border border-brand-border px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-brand-dark">City</label>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="mt-1 w-full rounded-xl border border-brand-border bg-white px-3.5 py-2.5 text-sm"
              >
                {PAKISTAN_CITIES.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-brand-dark">Address</label>
            <input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="House / Street / Sector"
              className="mt-1 w-full rounded-xl border border-brand-border px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="border-t border-brand-border pt-4">
            <label className="block text-sm font-semibold text-brand-dark">
              Change Password (Leave blank to keep current)
            </label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              className="mt-1 w-full rounded-xl border border-brand-border px-3.5 py-2.5 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-brand-primary px-6 py-3 text-sm font-bold text-white hover:bg-brand-secondary disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>
      </div>
    </PageTransition>
  );
}
