export const DOC_CATEGORIES = {
  ALL: 'all',
  PDF: 'pdf',
  EXCEL: 'excel',
  IMAGE: 'image',
  OTHER: 'other',
};

export const CATEGORY_OPTIONS = [
  { id: DOC_CATEGORIES.ALL, label: 'All Documents' },
  { id: DOC_CATEGORIES.PDF, label: 'PDFs' },
  { id: DOC_CATEGORIES.EXCEL, label: 'Excel Sheets' },
  { id: DOC_CATEGORIES.IMAGE, label: 'Images' },
  { id: DOC_CATEGORIES.OTHER, label: 'Other Files' },
];

export function classifyDocument(filename = '', mimeType = '') {
  const lower = filename.toLowerCase();
  const mime = (mimeType || '').toLowerCase();

  if (mime === 'application/pdf' || lower.endsWith('.pdf')) {
    return DOC_CATEGORIES.PDF;
  }

  if (
    mime.includes('spreadsheet') ||
    mime.includes('excel') ||
    mime === 'text/csv' ||
    mime === 'application/vnd.google-apps.spreadsheet' ||
    /\.(xlsx?|csv|ods|tsv)$/.test(lower)
  ) {
    return DOC_CATEGORIES.EXCEL;
  }

  if (
    mime.startsWith('image/') ||
    /\.(png|jpe?g|gif|webp|bmp|svg|tiff?|heic)$/.test(lower)
  ) {
    return DOC_CATEGORIES.IMAGE;
  }

  return DOC_CATEGORIES.OTHER;
}

export function getFileExtension(filename = '') {
  const idx = filename.lastIndexOf('.');
  if (idx === -1 || idx === filename.length - 1) return 'FILE';
  return filename.slice(idx + 1).toUpperCase().slice(0, 6);
}

export function formatBytes(bytes = 0) {
  const num = Number(bytes) || 0;
  if (num === 0) return '0 B';
  const k = 1024;
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(Math.floor(Math.log(num) / Math.log(k)), units.length - 1);
  const val = num / Math.pow(k, i);
  return `${val >= 100 || i === 0 ? Math.round(val) : val.toFixed(1)} ${units[i]}`;
}

export function formatWorkFolderName(workId, workName) {
  const cleanId = (workId || '').trim();
  const cleanName = (workName || '').trim();
  if (!cleanId) return cleanName;
  if (!cleanName) return cleanId;
  return `${cleanId} - ${cleanName}`;
}

export function parseWorkFolderName(folderName = '') {
  const match = folderName.match(/^([^–—-]+?)\s*[–—-]\s*(.+)$/);
  if (match) {
    return {
      workId: match[1].trim(),
      workName: match[2].trim(),
    };
  }
  return {
    workId: 'WORK',
    workName: folderName.trim(),
  };
}

export function formatDateShort(isoOrMs) {
  if (!isoOrMs) return '';
  const d = new Date(isoOrMs);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function createId(prefix = 'id') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export function getCategoryLabel(category) {
  switch (category) {
    case DOC_CATEGORIES.PDF:
      return 'PDF';
    case DOC_CATEGORIES.EXCEL:
      return 'Spreadsheet';
    case DOC_CATEGORIES.IMAGE:
      return 'Image';
    default:
      return 'Document';
  }
}

export function getDocumentPreviewType(doc) {
  if (!doc) return 'unsupported';
  const category = doc.category || classifyDocument(doc.name, doc.mimeType);
  if (category === DOC_CATEGORIES.PDF) return 'pdf';
  if (category === DOC_CATEGORIES.IMAGE) return 'image';
  const mime = (doc.mimeType || '').toLowerCase();
  const name = (doc.name || '').toLowerCase();
  if (mime.startsWith('text/') || /\.(txt|md|json|csv|log)$/.test(name)) {
    return 'text';
  }
  return 'unsupported';
}
