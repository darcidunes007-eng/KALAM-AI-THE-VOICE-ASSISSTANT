export const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_ATTACHMENT_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
] as const;

export type AllowedAttachmentMime = (typeof ALLOWED_ATTACHMENT_MIME_TYPES)[number];

export interface FileValidationResult {
  valid: boolean;
  error?: string;
}

export function validateAttachmentFile(file: {
  name: string;
  type: string;
  size: number;
}): FileValidationResult {
  if (!file || typeof file.name !== 'string') {
    return { valid: false, error: 'Invalid file selected.' };
  }

  if (!ALLOWED_ATTACHMENT_MIME_TYPES.includes(file.type as AllowedAttachmentMime)) {
    return {
      valid: false,
      error: 'Unsupported file format. Please upload a PNG, JPG, WebP image, or PDF document.',
    };
  }

  if (typeof file.size !== 'number' || file.size <= 0) {
    return { valid: false, error: 'The selected file is empty.' };
  }

  if (file.size > MAX_ATTACHMENT_BYTES) {
    return {
      valid: false,
      error: 'File exceeds the 5 MB safety limit. Please upload a smaller image or document.',
    };
  }

  return { valid: true };
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
