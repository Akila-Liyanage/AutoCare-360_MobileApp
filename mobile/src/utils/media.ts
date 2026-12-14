export interface PickedFileAsset {
  uri: string;
  fileName: string;
  mimeType: string;
  fileSize?: number | null;
}

export type MediaValidationResult =
  | { valid: true; normalized: PickedFileAsset }
  | { valid: false; message: string };

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB (matches backend IMAGE_MAX_SIZE_BYTES)
export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024; // 10 MB (matches backend DOCUMENT_MAX_SIZE_BYTES)
export const MAX_SERVICE_UPLOAD_FILES = 10; // matches backend serviceRoutes.js files: 10

export const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

export const ALLOWED_DOCUMENT_MIMES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/jpg',
  'image/png',
]);

export const ALLOWED_SERVICE_MEDIA_MIMES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

export const inferMimeTypeFromName = (
  nameOrUri: string,
  fallback = 'application/octet-stream'
): string => {
  const clean = (nameOrUri || '').split('?')[0].toLowerCase();
  if (clean.endsWith('.jpg') || clean.endsWith('.jpeg')) return 'image/jpeg';
  if (clean.endsWith('.png')) return 'image/png';
  if (clean.endsWith('.webp')) return 'image/webp';
  if (clean.endsWith('.pdf')) return 'application/pdf';
  return fallback;
};

export const ensureSafeFileName = (
  rawName: string | null | undefined,
  uri: string,
  mimeType: string
): string => {
  const candidate = (rawName || uri.split('/').pop() || 'upload').split('?')[0].trim();
  const safeBase = candidate.replace(/[^a-zA-Z0-9._-]/g, '_') || 'upload';
  if (/\.[a-z0-9]{2,5}$/i.test(safeBase)) return safeBase;
  if (mimeType === 'application/pdf') return `${safeBase}.pdf`;
  if (mimeType === 'image/png') return `${safeBase}.png`;
  if (mimeType === 'image/webp') return `${safeBase}.webp`;
  return `${safeBase}.jpg`;
};

export const formatFileSize = (bytes?: number | null): string => {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes <= 0) {
    return '';
  }
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

export const validateImageAsset = (input: {
  uri?: string | null;
  fileName?: string | null;
  mimeType?: string | null;
  fileSize?: number | null;
}): MediaValidationResult => {
  if (!input.uri) {
    return { valid: false, message: 'No image file was selected.' };
  }
  const mime = (
    input.mimeType || inferMimeTypeFromName(input.fileName || input.uri, 'image/jpeg')
  ).toLowerCase();

  if (!ALLOWED_IMAGE_MIMES.has(mime)) {
    return {
      valid: false,
      message: 'Only JPG, PNG, and WEBP image files are supported.',
    };
  }

  if (typeof input.fileSize === 'number' && input.fileSize > MAX_IMAGE_BYTES) {
    return {
      valid: false,
      message: 'Image exceeds the 5 MB size limit. Choose a smaller photo.',
    };
  }

  const normalizedMime = mime === 'image/jpg' ? 'image/jpeg' : mime;
  return {
    valid: true,
    normalized: {
      uri: input.uri,
      fileName: ensureSafeFileName(input.fileName, input.uri, normalizedMime),
      mimeType: normalizedMime,
      fileSize: input.fileSize,
    },
  };
};

export const validateServiceAttachmentAsset = (input: {
  uri?: string | null;
  fileName?: string | null;
  mimeType?: string | null;
  fileSize?: number | null;
}): MediaValidationResult => {
  if (!input.uri) {
    return { valid: false, message: 'No attachment file was selected.' };
  }
  const mime = (
    input.mimeType || inferMimeTypeFromName(input.fileName || input.uri)
  ).toLowerCase();

  if (!ALLOWED_SERVICE_MEDIA_MIMES.has(mime)) {
    return {
      valid: false,
      message: 'Only PDF, JPG, PNG, and WEBP files are allowed for service records.',
    };
  }

  if (typeof input.fileSize === 'number' && input.fileSize > MAX_DOCUMENT_BYTES) {
    return {
      valid: false,
      message: 'Attachment exceeds the 10 MB size limit.',
    };
  }

  const normalizedMime = mime === 'image/jpg' ? 'image/jpeg' : mime;
  return {
    valid: true,
    normalized: {
      uri: input.uri,
      fileName: ensureSafeFileName(input.fileName, input.uri, normalizedMime),
      mimeType: normalizedMime,
      fileSize: input.fileSize,
    },
  };
};

export const validateDocumentAsset = (input: {
  uri?: string | null;
  fileName?: string | null;
  mimeType?: string | null;
  fileSize?: number | null;
}): MediaValidationResult => {
  if (!input.uri) {
    return { valid: false, message: 'No document file was selected.' };
  }
  const mime = (
    input.mimeType || inferMimeTypeFromName(input.fileName || input.uri)
  ).toLowerCase();

  if (!ALLOWED_DOCUMENT_MIMES.has(mime)) {
    return {
      valid: false,
      message: 'Only PDF, JPG, and PNG documents are supported.',
    };
  }

  if (typeof input.fileSize === 'number' && input.fileSize > MAX_DOCUMENT_BYTES) {
    return {
      valid: false,
      message: 'Document exceeds the 10 MB size limit.',
    };
  }

  const normalizedMime = mime === 'image/jpg' ? 'image/jpeg' : mime;
  return {
    valid: true,
    normalized: {
      uri: input.uri,
      fileName: ensureSafeFileName(input.fileName, input.uri, normalizedMime),
      mimeType: normalizedMime,
      fileSize: input.fileSize,
    },
  };
};

export interface ReactNativeFilePart {
  uri: string;
  name: string;
  type: string;
}

export const toFormDataFilePart = (
  asset: PickedFileAsset
): ReactNativeFilePart => ({
  uri: asset.uri,
  name: asset.fileName,
  type: asset.mimeType,
});

export const buildSingleFileFormData = (
  fieldName: string,
  asset: PickedFileAsset,
  extraFields?: Record<string, string | undefined>
): FormData => {
  const form = new FormData();
  form.append(fieldName, toFormDataFilePart(asset) as unknown as Blob);
  if (extraFields) {
    for (const [k, v] of Object.entries(extraFields)) {
      if (v !== undefined && v !== '') {
        form.append(k, v);
      }
    }
  }
  return form;
};

export const buildServiceUploadFormData = (
  items: Array<{ fieldName: 'invoice' | 'photos'; asset: PickedFileAsset }>
): FormData => {
  const form = new FormData();
  for (const item of items) {
    form.append(item.fieldName, toFormDataFilePart(item.asset) as unknown as Blob);
  }
  return form;
};

export const isImageFileNameOrMime = (
  fileName?: string | null,
  mimeType?: string | null
): boolean => {
  const mime = (mimeType || '').toLowerCase();
  if (mime.startsWith('image/')) return true;
  const lower = (fileName || '').split('?')[0].toLowerCase();
  return (
    lower.endsWith('.jpg') ||
    lower.endsWith('.jpeg') ||
    lower.endsWith('.png') ||
    lower.endsWith('.webp')
  );
};

export const isPdfFileNameOrMime = (
  fileName?: string | null,
  mimeType?: string | null
): boolean => {
  const mime = (mimeType || '').toLowerCase();
  if (mime === 'application/pdf') return true;
  const lower = (fileName || '').split('?')[0].toLowerCase();
  return lower.endsWith('.pdf');
};
