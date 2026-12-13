import { supabase } from '@/lib/supabase';

export type StorageBucket =
  | 'food-images'
  | 'business-logos'
  | 'business-covers'
  | 'profile-images'
  | 'business-documents';

export const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
export const ALLOWED_DOC_MIME_TYPES = ['application/pdf', ...ALLOWED_IMAGE_MIME_TYPES];

export const MAX_IMAGE_SIZE_BYTES =
  (Number(import.meta.env.VITE_MAX_UPLOAD_MB) || 5) * 1024 * 1024;
export const MAX_DOC_SIZE_BYTES = 10 * 1024 * 1024;

export interface UploadResult {
  bucket: StorageBucket;
  path: string;
  publicUrl: string;
  fileSize: number;
  mimeType: string;
}

export function validateUploadFile(
  file: File,
  kind: 'image' | 'document' = 'image',
  maxSizeBytes = kind === 'document' ? MAX_DOC_SIZE_BYTES : MAX_IMAGE_SIZE_BYTES,
): string | null {
  const allowed = kind === 'document' ? ALLOWED_DOC_MIME_TYPES : ALLOWED_IMAGE_MIME_TYPES;
  if (!allowed.includes(file.type)) {
    return kind === 'document'
      ? 'Unsupported file type. Allowed: PDF, JPG, JPEG, PNG, WEBP.'
      : 'Unsupported image format. Allowed: JPG, JPEG, PNG, WEBP.';
  }
  if (file.size <= 0) {
    return 'Selected file is empty.';
  }
  if (file.size > maxSizeBytes) {
    const mb = Math.round(maxSizeBytes / (1024 * 1024));
    return `File exceeds maximum allowed size of ${mb} MB.`;
  }
  return null;
}

export async function uploadFileToStorage(params: {
  file: File;
  bucket: StorageBucket;
  userId: string;
  folder?: string;
  kind?: 'image' | 'document';
  onProgress?: (percent: number) => void;
}): Promise<UploadResult> {
  const { file, bucket, userId, folder = 'general', kind = 'image', onProgress } = params;

  const validationError = validateUploadFile(file, kind);
  if (validationError) {
    throw new Error(validationError);
  }

  onProgress?.(20);

  const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
  const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const path = `${userId}/${folder}/${safeName}`;

  onProgress?.(45);

  const { error } = await supabase.storage.from(bucket).upload(path, file, {
    cacheControl: '3600',
    upsert: false,
    contentType: file.type,
  });

  if (error) {
    throw new Error(error.message || 'Failed to upload file to storage.');
  }

  onProgress?.(90);

  let publicUrl = '';
  if (bucket !== 'business-documents') {
    const { data } = supabase.storage.from(bucket).getPublicUrl(path);
    publicUrl = data.publicUrl;
  }

  onProgress?.(100);

  return {
    bucket,
    path,
    publicUrl,
    fileSize: file.size,
    mimeType: file.type,
  };
}

export async function removeFileFromStorage(bucket: StorageBucket, path: string): Promise<void> {
  if (!path) return;
  const { error } = await supabase.storage.from(bucket).remove([path]);
  if (error) {
    throw new Error(error.message);
  }
}

export async function getSignedDocumentUrl(path: string, expiresInSeconds = 300): Promise<string> {
  const { data, error } = await supabase.storage
    .from('business-documents')
    .createSignedUrl(path, expiresInSeconds);
  if (error || !data?.signedUrl) {
    throw new Error(error?.message || 'Unable to generate secure document link.');
  }
  return data.signedUrl;
}
