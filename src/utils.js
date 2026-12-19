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

// --- Gemini Structure Import Helpers ---
export const GEMINI_IMPORT_PROMPT = `You are converting the attached Excel/PDF sheet of MHADA works into a single JSON file for import into the "MHADA Vault" app.

Read every row/entry carefully and return ONLY valid JSON (or a downloadable file named "mhada-vault-import.json") using this exact structure — no extra commentary before or after:

{
  "mlas": [
    {
      "name": "Exact MLA Name",
      "works": [
        {
          "workId": "Work ID or Work Number",
          "workName": "Full Name of Work",
          "status": "Sanctioned | In Progress | Billed | Completed",
          "financialYear": "e.g. 2026-27",
          "estimatedCost": "e.g. ₹12.5 Lakhs",
          "details": {
            "Any Other Column Name": "Exact extracted value"
          }
        }
      ]
    }
  ]
}

Rules:
1. Group works under their respective MLA name in "mlas". If no MLA name is listed in the sheet, use "General Works".
2. Map status to one of: "Sanctioned", "In Progress", "Billed", or "Completed" (default to "Sanctioned" if unclear).
3. Put ALL remaining columns/notes (contractor, sanction number, ward, location, dates, tender amount, remarks, etc.) inside "details" as clean key-value pairs. Do not drop any detail.
4. Keep "workId", "workName", "financialYear", and "estimatedCost" as clean strings (use "" if missing).
5. Ensure the output is strictly valid JSON with double quotes and no trailing commas.`;

const KNOWN_WORK_KEYS = new Set([
  'workId',
  'work_id',
  'id',
  'number',
  'workNo',
  'work_no',
  'workName',
  'work_name',
  'name',
  'title',
  'status',
  'financialYear',
  'financial_year',
  'fy',
  'estimatedCost',
  'estimated_cost',
  'cost',
  'mla',
  'mlaName',
  'mla_name',
  'details',
  'notes',
  'remarks',
]);

function normalizeStatus(rawStatus) {
  if (!rawStatus || typeof rawStatus !== 'string') return { status: 'Sanctioned', original: '' };
  const lower = rawStatus.trim().toLowerCase();
  const match = WORK_STATUSES.find((s) => s.toLowerCase() === lower);
  if (match) return { status: match, original: '' };
  if (lower.includes('complete') || lower.includes('done') || lower.includes('finish')) {
    return { status: 'Completed', original: '' };
  }
  if (lower.includes('bill') || lower.includes('paid')) {
    return { status: 'Billed', original: '' };
  }
  if (lower.includes('progress') || lower.includes('ongoing') || lower.includes('started')) {
    return { status: 'In Progress', original: '' };
  }
  return { status: 'Sanctioned', original: rawStatus.trim() };
}

function normalizeWorkEntry(raw, fallbackIndex = 1) {
  if (!raw || typeof raw !== 'object') return null;

  const workId = String(
    raw.workId ?? raw.work_id ?? raw.workNo ?? raw.work_no ?? raw.number ?? raw.id ?? ''
  ).trim();
  const workName = String(
    raw.workName ?? raw.work_name ?? raw.name ?? raw.title ?? ''
  ).trim();

  if (!workId && !workName) return null;

  const { status, original: originalStatus } = normalizeStatus(raw.status);
  const financialYear = String(raw.financialYear ?? raw.financial_year ?? raw.fy ?? '').trim();
  const estimatedCost = String(raw.estimatedCost ?? raw.estimated_cost ?? raw.cost ?? '').trim();

  const details = {};
  if (originalStatus) {
    details['Original Status'] = originalStatus;
  }

  if (raw.details && typeof raw.details === 'object' && !Array.isArray(raw.details)) {
    for (const [k, v] of Object.entries(raw.details)) {
      if (v !== null && v !== undefined && String(v).trim() !== '') {
        details[k.trim()] = typeof v === 'object' ? JSON.stringify(v) : String(v).trim();
      }
    }
  } else if (typeof raw.details === 'string' && raw.details.trim()) {
    details.Notes = raw.details.trim();
  }

  if (typeof raw.notes === 'string' && raw.notes.trim() && !details.Notes) {
    details.Notes = raw.notes.trim();
  }
  if (typeof raw.remarks === 'string' && raw.remarks.trim() && !details.Remarks) {
    details.Remarks = raw.remarks.trim();
  }

  for (const [k, v] of Object.entries(raw)) {
    if (!KNOWN_WORK_KEYS.has(k) && v !== null && v !== undefined && String(v).trim() !== '') {
      details[k.trim()] = typeof v === 'object' ? JSON.stringify(v) : String(v).trim();
    }
  }

  return {
    workId: workId || `WORK-${String(fallbackIndex).padStart(3, '0')}`,
    workName: workName || workId || `Imported Work ${fallbackIndex}`,
    status,
    financialYear,
    estimatedCost,
    details,
  };
}

export function parseImportPayload(rawText = '', defaultMlaName = '') {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();

  if (!cleaned) {
    throw new Error('Upload a JSON file or paste Gemini’s JSON output.');
  }

  let parsed;
  try {
    parsed = JSON.parse(cleaned);
  } catch (err) {
    throw new Error(`Invalid JSON format: ${err.message}`);
  }

  const mlaMap = new Map();
  const ensureGroup = (name) => {
    const cleanName = String(name || defaultMlaName || 'General Works').trim() || 'General Works';
    const key = cleanName.toLowerCase();
    if (!mlaMap.has(key)) {
      mlaMap.set(key, { name: cleanName, works: [] });
    }
    return mlaMap.get(key);
  };

  let counter = 1;

  if (Array.isArray(parsed?.mlas)) {
    for (const m of parsed.mlas) {
      if (!m || typeof m !== 'object') continue;
      const group = ensureGroup(m.name || m.mlaName || m.mla || defaultMlaName);
      if (Array.isArray(m.works)) {
        for (const w of m.works) {
          const norm = normalizeWorkEntry(w, counter++);
          if (norm) group.works.push(norm);
        }
      }
    }
  } else if (Array.isArray(parsed?.works)) {
    for (const w of parsed.works) {
      const mlaName = w?.mlaName || w?.mla_name || w?.mla || defaultMlaName || 'General Works';
      const norm = normalizeWorkEntry(w, counter++);
      if (norm) ensureGroup(mlaName).works.push(norm);
    }
  } else if (Array.isArray(parsed)) {
    for (const entry of parsed) {
      if (entry && Array.isArray(entry.works)) {
        const group = ensureGroup(entry.name || entry.mlaName || entry.mla || defaultMlaName);
        for (const w of entry.works) {
          const norm = normalizeWorkEntry(w, counter++);
          if (norm) group.works.push(norm);
        }
      } else {
        const mlaName = entry?.mlaName || entry?.mla_name || entry?.mla || defaultMlaName || 'General Works';
        const norm = normalizeWorkEntry(entry, counter++);
        if (norm) ensureGroup(mlaName).works.push(norm);
      }
    }
  } else if (parsed && typeof parsed === 'object' && (parsed.workId || parsed.workName || parsed.name)) {
    const norm = normalizeWorkEntry(parsed, 1);
    if (norm) {
      ensureGroup(parsed.mlaName || parsed.mla || defaultMlaName || 'General Works').works.push(norm);
    }
  }

  const mlas = Array.from(mlaMap.values()).filter((m) => m.name);
  const totalWorks = mlas.reduce((sum, m) => sum + m.works.length, 0);

  if (mlas.length === 0) {
    throw new Error('No folders or works found in the JSON file.');
  }

  return {
    mlas,
    totalMlas: mlas.length,
    totalWorks,
  };
}

export function formatWorkDetailsTxt(work, mlaName = '', details = {}) {
  const divider = '='.repeat(60);
  const subDivider = '-'.repeat(60);
  const pad = (label) => label.padEnd(16, ' ');

  const lines = [
    divider,
    'MHADA VAULT — WORK DETAILS',
    divider,
    '',
    `${pad('MLA Name')}: ${mlaName || '—'}`,
    `${pad('Work ID')}: ${work.workId || '—'}`,
    `${pad('Name of Work')}: ${work.workName || '—'}`,
    `${pad('Status')}: ${work.status || 'Sanctioned'}`,
    `${pad('Financial Year')}: ${work.financialYear || '—'}`,
    `${pad('Estimated Cost')}: ${work.estimatedCost || '—'}`,
  ];

  const detailEntries = Object.entries(details || {}).filter(
    ([, v]) => v !== null && v !== undefined && String(v).trim() !== ''
  );

  if (detailEntries.length > 0) {
    const maxKeyLen = Math.min(
      Math.max(16, ...detailEntries.map(([k]) => k.length)),
      28
    );
    lines.push('', subDivider, 'ADDITIONAL DETAILS', subDivider);
    for (const [key, value] of detailEntries) {
      lines.push(`${key.padEnd(maxKeyLen, ' ')}: ${String(value).trim()}`);
    }
  }

  lines.push(
    '',
    subDivider,
    `Imported on     : ${formatDateShort(Date.now())}`,
    divider,
    ''
  );

  return lines.join('\n');
}
