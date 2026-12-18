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

export const MHADA_STAGE_TAGS = [
  'Work Order',
  'Technical Sanction',
  'B-1 Agreement',
  'BOQ / Estimate',
  'R.A. Bills',
  'Site Photos',
];

export const WORK_STATUSES = [
  'Sanctioned',
  'In Progress',
  'Billed',
  'Completed',
];

export function getWorkStatusStyles(status) {
  switch (status) {
    case 'In Progress':
      return 'border-amber-200/80 bg-amber-50 text-amber-800 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-300';
    case 'Billed':
      return 'border-sky-200/80 bg-sky-50 text-sky-800 dark:border-sky-500/25 dark:bg-sky-500/10 dark:text-sky-300';
    case 'Completed':
      return 'border-emerald-200/80 bg-emerald-50 text-emerald-800 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-300';
    case 'Sanctioned':
    default:
      return 'border-[#E6E5E0] bg-[#F7F7F5] text-[#4B4944] dark:border-[#2E2D2A] dark:bg-[#121110] dark:text-[#C5C3BC]';
  }
}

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

export function serializeWorkDriveMeta({ status = 'Sanctioned', financialYear = '', estimatedCost = '' } = {}) {
  const cleanStatus = WORK_STATUSES.includes(status) ? status : 'Sanctioned';
  const cleanFy = (financialYear || '').trim();
  const cleanCost = (estimatedCost || '').trim();
  const payload = {
    mhadaVault: true,
    status: cleanStatus,
    financialYear: cleanFy,
    estimatedCost: cleanCost,
  };
  const appProperties = {
    mhadaStatus: cleanStatus,
  };
  if (cleanFy) appProperties.mhadaFY = cleanFy;
  if (cleanCost) appProperties.mhadaCost = cleanCost;

  return {
    description: JSON.stringify(payload),
    appProperties,
  };
}

export function parseWorkDescriptionMeta(description = '', appProperties = {}) {
  let status = 'Sanctioned';
  let financialYear = '';
  let estimatedCost = '';

  if (description && typeof description === 'string') {
    try {
      const parsed = JSON.parse(description);
      if (parsed && typeof parsed === 'object') {
        if (WORK_STATUSES.includes(parsed.status)) status = parsed.status;
        if (typeof parsed.financialYear === 'string') financialYear = parsed.financialYear;
        if (typeof parsed.estimatedCost === 'string') estimatedCost = parsed.estimatedCost;
      }
    } catch {
      // Non-JSON description — ignore safely
    }
  }

  if (appProperties && typeof appProperties === 'object') {
    if (WORK_STATUSES.includes(appProperties.mhadaStatus)) {
      status = appProperties.mhadaStatus;
    }
    if (!financialYear && typeof appProperties.mhadaFY === 'string') {
      financialYear = appProperties.mhadaFY;
    }
    if (!estimatedCost && typeof appProperties.mhadaCost === 'string') {
      estimatedCost = appProperties.mhadaCost;
    }
  }

  return { status, financialYear, estimatedCost };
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

export function generateCameraPhotoName(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  const yyyy = date.getFullYear();
  const mm = pad(date.getMonth() + 1);
  const dd = pad(date.getDate());
  const hh = pad(date.getHours());
  const min = pad(date.getMinutes());
  return `Site_Photo_${yyyy}-${mm}-${dd}_${hh}${min}.jpg`;
}

export function sanitizeFilename(name = '') {
  return name
    .trim()
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '')
    .replace(/\s+/g, '_')
    .slice(0, 80);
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
