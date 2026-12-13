import { useRef, useState } from 'react';
import { ImagePlus, RefreshCw, Star, Trash2, UploadCloud } from 'lucide-react';
import { toast } from 'sonner';
import {
  MAX_IMAGE_SIZE_BYTES,
  removeFileFromStorage,
  type StorageBucket,
  uploadFileToStorage,
  validateUploadFile,
} from '@/lib/storage';

export interface UploadedImageItem {
  id?: string;
  storage_path: string;
  public_url: string;
  file_size: number;
  mime_type: string;
  is_primary?: boolean;
}

interface ImageUploaderProps {
  bucket: StorageBucket;
  userId: string;
  folder: string;
  value: UploadedImageItem[];
  onChange: (items: UploadedImageItem[]) => void;
  multiple?: boolean;
  maxFiles?: number;
  label?: string;
  helperText?: string;
}

export function ImageUploader({
  bucket,
  userId,
  folder,
  value,
  onChange,
  multiple = true,
  maxFiles = 6,
  label = 'Upload Photographs',
  helperText,
}: ImageUploaderProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [replaceIndex, setReplaceIndex] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const maxMb = Math.round(MAX_IMAGE_SIZE_BYTES / (1024 * 1024));

  const processFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setErrorMsg(null);

    const files = Array.from(fileList);
    if (!multiple && files.length > 1) {
      files.splice(1);
    }

    if (multiple && value.length + files.length > maxFiles) {
      const msg = `You can upload at most ${maxFiles} images.`;
      setErrorMsg(msg);
      toast.error(msg);
      return;
    }

    for (const file of files) {
      const err = validateUploadFile(file, 'image');
      if (err) {
        setErrorMsg(err);
        toast.error(err);
        return;
      }
    }

    setUploading(true);
    setProgress(10);

    try {
      const uploaded: UploadedImageItem[] = [];
      for (let i = 0; i < files.length; i++) {
        const res = await uploadFileToStorage({
          file: files[i],
          bucket,
          userId,
          folder,
          kind: 'image',
          onProgress: (p) => {
            const totalPct = Math.round(((i + p / 100) / files.length) * 100);
            setProgress(totalPct);
          },
        });
        uploaded.push({
          storage_path: res.path,
          public_url: res.publicUrl,
          file_size: res.fileSize,
          mime_type: res.mimeType,
          is_primary: value.length === 0 && i === 0,
        });
      }

      if (!multiple) {
        // Delete previous single image if replacing
        if (value[0]?.storage_path) {
          await removeFileFromStorage(bucket, value[0].storage_path).catch(() => undefined);
        }
        onChange([{ ...uploaded[0], is_primary: true }]);
      } else {
        const merged = [...value, ...uploaded].map((item, idx) => ({
          ...item,
          is_primary: idx === 0,
        }));
        onChange(merged);
      }
      toast.success(`Uploaded ${uploaded.length} image(s) successfully.`);
    } catch (err) {
      const msg = (err as Error).message || 'Upload failed.';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setUploading(false);
      setProgress(0);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleReplaceFile = async (fileList: FileList | null) => {
    if (!fileList || !fileList[0] || replaceIndex === null) return;
    const file = fileList[0];
    const err = validateUploadFile(file, 'image');
    if (err) {
      setErrorMsg(err);
      toast.error(err);
      return;
    }

    setUploading(true);
    setProgress(15);
    try {
      const old = value[replaceIndex];
      const res = await uploadFileToStorage({
        file,
        bucket,
        userId,
        folder,
        kind: 'image',
        onProgress: setProgress,
      });
      if (old?.storage_path) {
        await removeFileFromStorage(bucket, old.storage_path).catch(() => undefined);
      }
      const next = value.map((item, idx) =>
        idx === replaceIndex
          ? {
              ...item,
              storage_path: res.path,
              public_url: res.publicUrl,
              file_size: res.fileSize,
              mime_type: res.mimeType,
            }
          : item,
      );
      onChange(next);
      toast.success('Image replaced.');
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setUploading(false);
      setProgress(0);
      setReplaceIndex(null);
      if (replaceInputRef.current) replaceInputRef.current.value = '';
    }
  };

  const handleRemove = async (idx: number) => {
    const target = value[idx];
    if (target?.storage_path) {
      await removeFileFromStorage(bucket, target.storage_path).catch(() => undefined);
    }
    const next = value
      .filter((_, i) => i !== idx)
      .map((item, i) => ({ ...item, is_primary: i === 0 }));
    onChange(next);
  };

  const makePrimary = (idx: number) => {
    if (idx === 0) return;
    const selected = value[idx];
    const rest = value.filter((_, i) => i !== idx);
    const reordered = [selected, ...rest].map((item, i) => ({
      ...item,
      is_primary: i === 0,
    }));
    onChange(reordered);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <label className="block text-sm font-semibold text-brand-dark">{label}</label>
        <span className="text-xs text-brand-muted">
          JPG, PNG, WEBP up to {maxMb}MB {multiple ? `(max ${maxFiles})` : ''}
        </span>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          processFiles(e.dataTransfer.files);
        }}
        onClick={() => fileInputRef.current?.click()}
        className={`cursor-pointer rounded-2xl border-2 border-dashed p-6 text-center transition ${
          dragging
            ? 'border-brand-primary bg-brand-light/70'
            : 'border-brand-border bg-brand-cream/60 hover:border-brand-secondary hover:bg-brand-light/30'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
          multiple={multiple}
          className="hidden"
          onChange={(e) => processFiles(e.target.files)}
        />
        <input
          ref={replaceInputRef}
          type="file"
          accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => handleReplaceFile(e.target.files)}
        />

        <div className="mx-auto mb-2.5 flex h-12 w-12 items-center justify-center rounded-xl bg-white text-brand-primary shadow-sm">
          <UploadCloud className="h-6 w-6" />
        </div>
        <p className="text-sm font-semibold text-brand-dark">
          Drag & drop actual photos here, or <span className="text-brand-primary underline">browse files</span>
        </p>
        <p className="mt-1 text-xs text-brand-muted">
          {helperText || 'First image is used as the primary listing photograph.'}
        </p>

        {uploading && (
          <div className="mx-auto mt-4 max-w-xs">
            <div className="h-2 w-full overflow-hidden rounded-full bg-brand-border">
              <div
                className="h-full bg-brand-primary transition-all duration-200"
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="mt-1 text-xs font-medium text-brand-primary">Uploading... {progress}%</p>
          </div>
        )}
      </div>

      {errorMsg && (
        <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
          {errorMsg}
        </p>
      )}

      {value.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {value.map((img, idx) => (
            <div
              key={`${img.storage_path}-${idx}`}
              className="group relative overflow-hidden rounded-xl border border-brand-border bg-white shadow-sm"
            >
              <img
                src={img.public_url}
                alt={`Uploaded preview ${idx + 1}`}
                className="h-28 w-full object-cover"
              />
              {idx === 0 && multiple && (
                <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-brand-primary px-2 py-0.5 text-[10px] font-bold text-white shadow">
                  <Star className="h-2.5 w-2.5 fill-current" /> Primary
                </span>
              )}
              <div className="flex items-center justify-between gap-1 border-t border-brand-border bg-white px-2 py-1.5">
                {multiple && idx !== 0 ? (
                  <button
                    type="button"
                    onClick={() => makePrimary(idx)}
                    className="text-[11px] font-semibold text-brand-primary hover:underline"
                  >
                    Set Primary
                  </button>
                ) : (
                  <span className="text-[11px] text-brand-muted">
                    {(img.file_size / 1024).toFixed(0)} KB
                  </span>
                )}
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    title="Replace image"
                    onClick={() => {
                      setReplaceIndex(idx);
                      replaceInputRef.current?.click();
                    }}
                    className="rounded-lg p-1 text-brand-muted hover:bg-brand-cream hover:text-brand-primary"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Remove image"
                    onClick={() => handleRemove(idx)}
                    className="rounded-lg p-1 text-rose-500 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {value.length === 0 && (
        <div className="flex items-center gap-2 rounded-xl border border-brand-border bg-white px-3 py-2 text-xs text-brand-muted">
          <ImagePlus className="h-4 w-4 text-brand-secondary" />
          <span>No photos uploaded yet. Only real photographs uploaded by you will appear.</span>
        </div>
      )}
    </div>
  );
}
