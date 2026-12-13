import React, { useEffect, useState } from 'react';
import { FileCheck2, Trash2, UploadCloud } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { BUSINESS_CATEGORIES, PAKISTAN_CITIES } from '@/lib/constants';
import { removeFileFromStorage, uploadFileToStorage } from '@/lib/storage';
import { supabase } from '@/lib/supabase';
import { ImageUploader, type UploadedImageItem } from '@/components/common/ImageUploader';
import { PageTransition } from '@/components/common/MotionPrimitives';
import type { BusinessDocument } from '@/types/database';

export function SellerBusinessProfilePage() {
  const { user, business, refreshProfile } = useAuth();

  const [name, setName] = useState('');
  const [category, setCategory] = useState('Restaurant');
  const [description, setDescription] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('Islamabad');
  const [area, setArea] = useState('');
  const [address, setAddress] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [openingHours, setOpeningHours] = useState('Mon–Sun: 9:00 AM – 11:00 PM');
  const [pickupInstructions, setPickupInstructions] = useState('');

  const [logo, setLogo] = useState<UploadedImageItem[]>([]);
  const [cover, setCover] = useState<UploadedImageItem[]>([]);
  const [gallery, setGallery] = useState<UploadedImageItem[]>([]);
  const [documents, setDocuments] = useState<BusinessDocument[]>([]);
  const [docType, setDocType] = useState<BusinessDocument['document_type']>('business_license');
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!business) return;
    setName(business.name);
    setCategory(business.category);
    setDescription(business.description || '');
    setEmail(business.email);
    setPhone(business.phone);
    setCity(business.city);
    setArea(business.area || '');
    setAddress(business.address);
    setLatitude(business.latitude ? String(business.latitude) : '');
    setLongitude(business.longitude ? String(business.longitude) : '');
    setOpeningHours(business.opening_hours?.default || 'Mon–Sun: 9:00 AM – 11:00 PM');
    setPickupInstructions(business.pickup_instructions || '');

    setLogo(
      business.logo_url && business.logo_path
        ? [
            {
              storage_path: business.logo_path,
              public_url: business.logo_url,
              file_size: 1024,
              mime_type: 'image/jpeg',
              is_primary: true,
            },
          ]
        : [],
    );
    setCover(
      business.cover_url && business.cover_path
        ? [
            {
              storage_path: business.cover_path,
              public_url: business.cover_url,
              file_size: 1024,
              mime_type: 'image/jpeg',
              is_primary: true,
            },
          ]
        : [],
    );
    setGallery(
      (business.gallery_images ?? []).map((g) => ({
        storage_path: g.path,
        public_url: g.url,
        file_size: 1024,
        mime_type: 'image/jpeg',
      })),
    );

    supabase
      .from('business_documents')
      .select('*')
      .eq('business_id', business.id)
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        setDocuments((data as BusinessDocument[]) ?? []);
      });
  }, [business]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!business?.id) return;
    setSaving(true);
    try {
      const { error } = await supabase
        .from('businesses')
        .update({
          name: name.trim(),
          category,
          description: description.trim() || null,
          email: email.trim(),
          phone: phone.trim(),
          city,
          area: area.trim() || null,
          address: address.trim(),
          latitude: latitude ? Number(latitude) : null,
          longitude: longitude ? Number(longitude) : null,
          opening_hours: { default: openingHours.trim() },
          pickup_instructions: pickupInstructions.trim() || null,
          logo_url: logo[0]?.public_url ?? null,
          logo_path: logo[0]?.storage_path ?? null,
          cover_url: cover[0]?.public_url ?? null,
          cover_path: cover[0]?.storage_path ?? null,
          gallery_images: gallery.map((g) => ({ url: g.public_url, path: g.storage_path })),
        })
        .eq('id', business.id);

      if (error) throw error;
      await refreshProfile();
      toast.success('Business profile saved.');
    } catch (err) {
      toast.error((err as Error).message || 'Could not update business profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleUploadDocument = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user?.id || !business?.id) return;
    setUploadingDoc(true);
    try {
      const res = await uploadFileToStorage({
        file,
        bucket: 'business-documents',
        userId: user.id,
        folder: 'verification',
        kind: 'document',
      });
      const { data, error } = await supabase
        .from('business_documents')
        .insert({
          business_id: business.id,
          document_type: docType,
          file_name: file.name,
          file_path: res.path,
          mime_type: res.mimeType,
          file_size: res.fileSize,
          uploaded_by: user.id,
        })
        .select('*')
        .single();
      if (error) throw error;
      setDocuments((prev) => [data as BusinessDocument, ...prev]);
      toast.success('Verification document uploaded securely.');
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setUploadingDoc(false);
      e.target.value = '';
    }
  };

  const handleDeleteDoc = async (doc: BusinessDocument) => {
    await removeFileFromStorage('business-documents', doc.file_path).catch(() => undefined);
    await supabase.from('business_documents').delete().eq('id', doc.id);
    setDocuments((prev) => prev.filter((d) => d.id !== doc.id));
    toast.info('Document removed.');
  };

  return (
    <PageTransition>
      <div className="max-w-4xl space-y-8">
        <div>
          <h1 className="text-2xl font-extrabold text-brand-dark">Business Profile &amp; Branding</h1>
          <p className="text-sm text-brand-muted">
            Upload your real business logo, cover photo, gallery, and verification documents.
          </p>
        </div>

        <form
          onSubmit={handleSave}
          className="space-y-6 rounded-2xl border border-brand-border bg-white p-6 shadow-card"
        >
          {user && (
            <div className="space-y-6">
              <ImageUploader
                bucket="business-logos"
                userId={user.id}
                folder="logo"
                multiple={false}
                label="Business Logo"
                value={logo}
                onChange={setLogo}
              />
              <ImageUploader
                bucket="business-covers"
                userId={user.id}
                folder="cover"
                multiple={false}
                label="Business Cover Image"
                value={cover}
                onChange={setCover}
              />
              <ImageUploader
                bucket="business-covers"
                userId={user.id}
                folder="gallery"
                multiple
                maxFiles={6}
                label="Business Gallery Images"
                value={gallery}
                onChange={setGallery}
              />
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2 border-t border-brand-border pt-6">
            <div>
              <label className="block text-sm font-semibold text-brand-dark">Business Name</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="mt-1 w-full rounded-xl border border-brand-border px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-brand-dark">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1 w-full rounded-xl border border-brand-border bg-white px-3.5 py-2.5 text-sm"
              >
                {BUSINESS_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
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
              <label className="block text-sm font-semibold text-brand-dark">Phone (+92)</label>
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
            <div>
              <label className="block text-sm font-semibold text-brand-dark">Area</label>
              <input
                value={area}
                onChange={(e) => setArea(e.target.value)}
                className="mt-1 w-full rounded-xl border border-brand-border px-3.5 py-2.5 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-sm font-semibold text-brand-dark">Address</label>
              <input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                required
                className="mt-1 w-full rounded-xl border border-brand-border px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-brand-dark">
                Latitude (Optional for exact map pin)
              </label>
              <input
                value={latitude}
                onChange={(e) => setLatitude(e.target.value)}
                placeholder="33.6844"
                className="mt-1 w-full rounded-xl border border-brand-border px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-brand-dark">
                Longitude (Optional)
              </label>
              <input
                value={longitude}
                onChange={(e) => setLongitude(e.target.value)}
                placeholder="73.0479"
                className="mt-1 w-full rounded-xl border border-brand-border px-3.5 py-2.5 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-sm font-semibold text-brand-dark">Description</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                className="mt-1 w-full rounded-xl border border-brand-border px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-brand-dark">Opening Hours</label>
              <input
                value={openingHours}
                onChange={(e) => setOpeningHours(e.target.value)}
                className="mt-1 w-full rounded-xl border border-brand-border px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-brand-dark">
                Default Pickup Instructions
              </label>
              <input
                value={pickupInstructions}
                onChange={(e) => setPickupInstructions(e.target.value)}
                className="mt-1 w-full rounded-xl border border-brand-border px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-brand-primary px-7 py-3 text-sm font-bold text-white hover:bg-brand-secondary disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save Business Profile'}
          </button>
        </form>

        {/* Private Verification Documents */}
        <div className="rounded-2xl border border-brand-border bg-white p-6 shadow-card space-y-4">
          <div className="flex items-center gap-2">
            <FileCheck2 className="h-5 w-5 text-brand-primary" />
            <h2 className="text-lg font-extrabold text-brand-dark">
              Private Business Verification Documents
            </h2>
          </div>
          <p className="text-xs text-brand-muted">
            Documents are stored in a private bucket visible only to you and RescueBite
            administrators. Never exposed publicly.
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <select
              value={docType}
              onChange={(e) => setDocType(e.target.value as BusinessDocument['document_type'])}
              className="rounded-xl border border-brand-border bg-white px-3.5 py-2 text-sm"
            >
              <option value="business_license">Business License</option>
              <option value="food_authority_cert">Food Authority Certificate</option>
              <option value="cnic_copy">Owner CNIC Copy</option>
              <option value="tax_registration">NTN / Tax Registration</option>
              <option value="other">Other</option>
            </select>

            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-brand-light px-4 py-2 text-xs font-bold text-brand-primary hover:bg-brand-secondary hover:text-white">
              <UploadCloud className="h-4 w-4" />
              {uploadingDoc ? 'Uploading...' : 'Upload Document (PDF / Image)'}
              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,.webp"
                onChange={handleUploadDocument}
                className="hidden"
              />
            </label>
          </div>

          {documents.length > 0 && (
            <div className="divide-y divide-brand-border rounded-xl border border-brand-border">
              {documents.map((doc) => (
                <div key={doc.id} className="flex items-center justify-between px-4 py-3 text-xs">
                  <div>
                    <p className="font-bold text-brand-dark">{doc.file_name}</p>
                    <p className="text-brand-muted capitalize">
                      {doc.document_type.replace(/_/g, ' ')} • Status: {doc.status}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteDoc(doc)}
                    className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </PageTransition>
  );
}
