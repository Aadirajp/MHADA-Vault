const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3';
const FOLDER_MIME = 'application/vnd.google-apps.folder';
const ROOT_FOLDER_NAME = 'MHADA Vault';
export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive';

function escapeQueryValue(val = '') {
  return val.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

function getAuthHeaders(token, extra = {}) {
  return {
    Authorization: `Bearer ${token}`,
    ...extra,
  };
}

async function handleJsonResponse(res, fallbackMessage) {
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    const err = new Error(errText || fallbackMessage || `Drive API error (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

export function isGoogleAuthConfigured() {
  const id = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  return Boolean(id && id.trim() && !id.includes('your-google-oauth-client-id'));
}

export function requestGoogleAccessToken({ prompt = 'select_account' } = {}) {
  return new Promise((resolve, reject) => {
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
    if (!isGoogleAuthConfigured()) {
      reject(new Error('VITE_GOOGLE_CLIENT_ID is not configured in .env'));
      return;
    }

    const google = window.google;
    if (!google?.accounts?.oauth2?.initTokenClient) {
      reject(
        new Error('Google Identity Services script failed to load. Check your connection and try again.')
      );
      return;
    }

    const tokenClient = google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: `${DRIVE_SCOPE} https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/userinfo.profile`,
      callback: (response) => {
        if (response?.error) {
          reject(new Error(response.error_description || response.error));
          return;
        }
        resolve({
          accessToken: response.access_token,
          expiresIn: Number(response.expires_in) || 3600,
        });
      },
      error_callback: (err) => {
        reject(new Error(err?.message || 'Google sign-in was cancelled or blocked.'));
      },
    });

    tokenClient.requestAccessToken({ prompt });
  });
}

export function revokeGoogleToken(accessToken) {
  if (!accessToken || !window.google?.accounts?.oauth2?.revoke) return;
  try {
    window.google.accounts.oauth2.revoke(accessToken, () => {});
  } catch {
    // Ignore revoke failures on sign out
  }
}

export async function fetchGoogleUserProfile(accessToken) {
  const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: getAuthHeaders(accessToken),
  });
  return handleJsonResponse(res, 'Failed to fetch Google profile');
}

export async function findFolderByName(accessToken, name, parentId = null) {
  const parts = [
    `name = '${escapeQueryValue(name)}'`,
    `mimeType = '${FOLDER_MIME}'`,
    'trashed = false',
  ];
  if (parentId) {
    parts.push(`'${escapeQueryValue(parentId)}' in parents`);
  }
  const q = encodeURIComponent(parts.join(' and '));
  const res = await fetch(
    `${DRIVE_API}/files?q=${q}&fields=files(id,name,parents,modifiedTime,description,appProperties)&pageSize=10&spaces=drive`,
    { headers: getAuthHeaders(accessToken) }
  );
  const data = await handleJsonResponse(res, 'Failed to search Drive folder');
  return data.files?.[0] || null;
}

export async function createDriveFolder(accessToken, name, parentId = null, extraMeta = {}) {
  const metadata = {
    name,
    mimeType: FOLDER_MIME,
    ...(parentId ? { parents: [parentId] } : {}),
    ...(extraMeta.description ? { description: extraMeta.description } : {}),
    ...(extraMeta.appProperties ? { appProperties: extraMeta.appProperties } : {}),
  };
  const res = await fetch(
    `${DRIVE_API}/files?fields=id,name,parents,modifiedTime,description,appProperties`,
    {
      method: 'POST',
      headers: getAuthHeaders(accessToken, { 'Content-Type': 'application/json' }),
      body: JSON.stringify(metadata),
    }
  );
  return handleJsonResponse(res, 'Failed to create Drive folder');
}

export async function updateDriveFolderMeta(accessToken, folderId, { description, appProperties } = {}) {
  const body = {};
  if (description !== undefined) body.description = description;
  if (appProperties !== undefined) body.appProperties = appProperties;
  const res = await fetch(
    `${DRIVE_API}/files/${encodeURIComponent(folderId)}?fields=id,name,description,appProperties,modifiedTime`,
    {
      method: 'PATCH',
      headers: getAuthHeaders(accessToken, { 'Content-Type': 'application/json' }),
      body: JSON.stringify(body),
    }
  );
  return handleJsonResponse(res, 'Failed to update Drive folder metadata');
}

export async function ensureRootVaultFolder(accessToken) {
  const existing = await findFolderByName(accessToken, ROOT_FOLDER_NAME, 'root');
  if (existing) return existing;
  const anyExisting = await findFolderByName(accessToken, ROOT_FOLDER_NAME);
  if (anyExisting) return anyExisting;
  return createDriveFolder(accessToken, ROOT_FOLDER_NAME, 'root');
}

export async function ensureSubFolder(accessToken, name, parentId, extraMeta = {}) {
  const existing = await findFolderByName(accessToken, name, parentId);
  if (existing) {
    if (extraMeta.description || extraMeta.appProperties) {
      await updateDriveFolderMeta(accessToken, existing.id, extraMeta).catch(() => {});
    }
    return existing;
  }
  return createDriveFolder(accessToken, name, parentId, extraMeta);
}

export async function listDriveChildren(
  accessToken,
  parentId,
  { foldersOnly = false, filesOnly = false } = {}
) {
  const parts = [`'${escapeQueryValue(parentId)}' in parents`, 'trashed = false'];
  if (foldersOnly) parts.push(`mimeType = '${FOLDER_MIME}'`);
  if (filesOnly) parts.push(`mimeType != '${FOLDER_MIME}'`);

  const q = encodeURIComponent(parts.join(' and '));
  const files = [];
  let pageToken = '';

  do {
    const tokenParam = pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : '';
    const res = await fetch(
      `${DRIVE_API}/files?q=${q}&fields=nextPageToken,files(id,name,mimeType,size,modifiedTime,webViewLink,parents,description,appProperties)&pageSize=100&spaces=drive${tokenParam}`,
      { headers: getAuthHeaders(accessToken) }
    );
    const data = await handleJsonResponse(res, 'Failed to list Drive contents');
    if (Array.isArray(data.files)) files.push(...data.files);
    pageToken = data.nextPageToken || '';
  } while (pageToken);

  return files;
}

export async function uploadFileToDrive(accessToken, file, parentFolderId, extraMeta = {}) {
  const metadata = {
    name: file.name,
    parents: [parentFolderId],
    ...(extraMeta.appProperties ? { appProperties: extraMeta.appProperties } : {}),
  };

  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('file', file);

  const res = await fetch(
    `${UPLOAD_API}/files?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink,parents,appProperties`,
    {
      method: 'POST',
      headers: getAuthHeaders(accessToken),
      body: form,
    }
  );
  return handleJsonResponse(res, 'Failed to upload file to Google Drive');
}

export async function updateDriveFileMeta(accessToken, fileId, { appProperties } = {}) {
  const body = {};
  if (appProperties !== undefined) body.appProperties = appProperties;
  const res = await fetch(
    `${DRIVE_API}/files/${encodeURIComponent(fileId)}?fields=id,name,appProperties,modifiedTime`,
    {
      method: 'PATCH',
      headers: getAuthHeaders(accessToken, { 'Content-Type': 'application/json' }),
      body: JSON.stringify(body),
    }
  );
  return handleJsonResponse(res, 'Failed to update Drive file metadata');
}

export async function downloadDriveFileBlob(accessToken, driveFileId, mimeType = '') {
  const isGoogleDoc = mimeType.startsWith('application/vnd.google-apps.');
  let url = `${DRIVE_API}/files/${encodeURIComponent(driveFileId)}?alt=media`;

  if (isGoogleDoc) {
    const exportMime =
      mimeType === 'application/vnd.google-apps.spreadsheet'
        ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        : 'application/pdf';
    url = `${DRIVE_API}/files/${encodeURIComponent(driveFileId)}/export?mimeType=${encodeURIComponent(exportMime)}`;
  }

  const res = await fetch(url, {
    headers: getAuthHeaders(accessToken),
  });
  if (!res.ok) {
    const err = new Error(`Failed to download Drive file (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return res.blob();
}

export async function trashDriveFile(accessToken, driveFileId) {
  const res = await fetch(`${DRIVE_API}/files/${encodeURIComponent(driveFileId)}`, {
    method: 'PATCH',
    headers: getAuthHeaders(accessToken, { 'Content-Type': 'application/json' }),
    body: JSON.stringify({ trashed: true }),
  });
  return handleJsonResponse(res, 'Failed to move Drive item to trash');
}

export function getDrivePreviewUrl(driveFileId) {
  return `https://drive.google.com/file/d/${encodeURIComponent(driveFileId)}/preview`;
}

export function getDriveWebViewUrl(driveFileId) {
  return `https://drive.google.com/file/d/${encodeURIComponent(driveFileId)}/view`;
}

export function getDriveFolderUrl(driveFolderId) {
  return `https://drive.google.com/drive/folders/${encodeURIComponent(driveFolderId)}`;
}
