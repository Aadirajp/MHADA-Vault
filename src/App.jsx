import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import JSZip from 'jszip';
import {
  Search,
  X,
  Upload,
  CheckCircle2,
  AlertCircle,
  Camera,
  FolderArchive,
  Link2,
  Loader2,
} from 'lucide-react';
import LoginScreen from './components/LoginScreen.jsx';
import LockScreen from './components/LockScreen.jsx';
import VaultLockModal from './components/VaultLockModal.jsx';
import Sidebar from './components/Sidebar.jsx';
import {
  getLockConfig,
  saveVaultSession,
  updateVaultSessionDriveRoot,
  getVaultSessionState,
  getSessionDaysRemaining,
  clearVaultSession,
} from './vaultLock.js';
import TopBar from './components/TopBar.jsx';
import CommandPalette from './components/CommandPalette.jsx';
import ImportStructureModal from './components/ImportStructureModal.jsx';
import { MlaGrid, WorkGrid, DocumentGrid } from './components/FolderGrid.jsx';
import {
  AddMlaModal,
  AddWorkModal,
  UploadFilesModal,
  ConfirmDeleteModal,
} from './components/Modals.jsx';
import DocumentViewerModal from './components/DocumentViewerModal.jsx';
import {
  listMlas,
  getMlaById,
  saveMla,
  getMlaByDriveId,
  deleteMlaCascade,
  listWorksByMla,
  getWorkById,
  saveWork,
  getWorkByDriveId,
  deleteWorkCascade,
  listDocumentsByWork,
  getDocumentById,
  saveDocument,
  updateDocumentStageTag,
  getDocumentByDriveId,
  getDocumentBlob,
  cacheDocumentBlob,
  hasCachedBlob,
  deleteDocument,
  enqueuePendingUpload,
  listPendingUploads,
  removePendingUpload,
  removePendingUploadsByEntity,
  getVaultCounts,
  getMeta,
  setMeta,
} from './localDb.js';
import {
  requestGoogleAccessToken,
  revokeGoogleToken,
  fetchGoogleUserProfile,
  ensureRootVaultFolder,
  ensureSubFolder,
  listDriveChildren,
  uploadFileToDrive,
  updateDriveFolderMeta,
  updateDriveFileMeta,
  downloadDriveFileBlob,
  trashDriveFile,
  getDriveFolderUrl,
} from './googleDrive.js';
import {
  DOC_CATEGORIES,
  MHADA_STAGE_TAGS,
  WORK_STATUSES,
  classifyDocument,
  createId,
  formatWorkFolderName,
  parseWorkFolderName,
  serializeWorkDriveMeta,
  parseWorkDescriptionMeta,
  generateCameraPhotoName,
  sanitizeFilename,
  getWorkStatusStyles,
  formatWorkDetailsTxt,
} from './utils.js';

const THEME_KEY = 'mhada-vault-theme';
const SESSION_MODE_KEY = 'mhada-vault-mode';

function isNetworkFailure(err) {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return true;
  if (!err) return false;
  if (err.name === 'TypeError') return true;
  if (err.status === 0 || err.status >= 500) return true;
  return /failed to fetch|network|offline/i.test(err.message || '');
}

export default function App() {
  // Theme state (Light default)
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  // Vault Lock & Unified 15-Day Session state
  const [initialSessionState] = useState(() => getVaultSessionState());
  const [vaultSession, setVaultSession] = useState(() => initialSessionState.session);
  const [sessionExpired, setSessionExpired] = useState(() => initialSessionState.expired);
  const [lockConfig, setLockConfig] = useState(() => getLockConfig());
  const [isLocked, setIsLocked] = useState(() =>
    Boolean(getLockConfig()?.enabled && initialSessionState.session)
  );

  // Unified Auth state: null (login screen) | 'drive' (15-day Google-linked vault) | 'offline' (same vault offline)
  const [sessionMode, setSessionMode] = useState(() => {
    if (initialSessionState.session) return 'drive';
    return null;
  });
  const [accessToken, setAccessToken] = useState(null);
  const [user, setUser] = useState(() =>
    initialSessionState.session
      ? {
          email: initialSessionState.session.email,
          name: initialSessionState.session.name,
          picture: initialSessionState.session.picture,
        }
      : null
  );
  const [rootDriveId, setRootDriveId] = useState(
    () => initialSessionState.session?.rootDriveId || null
  );
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState('');

  // Connectivity state
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  // Navigation & filter state
  const [selectedMla, setSelectedMla] = useState(null);
  const [selectedWork, setSelectedWork] = useState(null);
  const [activeFilter, setActiveFilter] = useState(DOC_CATEGORIES.ALL);
  const [activeStage, setActiveStage] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // Data state
  const [mlas, setMlas] = useState([]);
  const [works, setWorks] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [cachedMap, setCachedMap] = useState({});
  const [counts, setCounts] = useState({ worksByMla: {}, docsByWork: {}, pendingCount: 0 });
  const [isSyncing, setIsSyncing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [batchProgress, setBatchProgress] = useState(null); // { label, current, total }

  // Modals & notifications
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [showAddMla, setShowAddMla] = useState(false);
  const [showAddWork, setShowAddWork] = useState(false);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [showVaultLockModal, setShowVaultLockModal] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [viewerDoc, setViewerDoc] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isZipping, setIsZipping] = useState(false);
  const [toast, setToast] = useState(null);

  // PWA Install Prompt
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isInstalled, setIsInstalled] = useState(false);

  const cameraInputRef = useRef(null);
  const toastTimerRef = useRef(null);
  const flushingRef = useRef(false);

  const showToast = useCallback((message, type = 'info') => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ message, type });
    toastTimerRef.current = setTimeout(() => setToast(null), 3200);
  }, []);

  // Apply theme to <html> & meta theme-color
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#121110' : '#F7F7F5');
    }
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  // Auto-logout check after 15 days (on tab focus / resume / periodic check)
  useEffect(() => {
    if (!vaultSession) return;
    const checkExpiry = () => {
      if (Date.now() >= Number(vaultSession.expiresAt)) {
        if (accessToken) revokeGoogleToken(accessToken);
        clearVaultSession();
        setVaultSession(null);
        setAccessToken(null);
        setUser(null);
        setRootDriveId(null);
        setSessionMode(null);
        setIsLocked(false);
        setSessionExpired(true);
        try {
          localStorage.removeItem(SESSION_MODE_KEY);
        } catch {
          // Ignore
        }
      }
    };
    checkExpiry();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') checkExpiry();
    };
    document.addEventListener('visibilitychange', onVisibility);
    const interval = setInterval(checkExpiry, 60 * 60 * 1000);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      clearInterval(interval);
    };
  }, [vaultSession, accessToken]);

  // Global Cmd/Ctrl + K shortcut
  useEffect(() => {
    if (!sessionMode || isLocked) return;
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowCommandPalette((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sessionMode, isLocked]);

  // Listen for PWA install prompt
  useEffect(() => {
    const checkStandalone =
      window.matchMedia?.('(display-mode: standalone)').matches ||
      window.navigator.standalone === true;
    if (checkStandalone) setIsInstalled(true);

    const onBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    const onAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      showToast('MHADA Vault installed on your device.', 'success');
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, [showToast]);

  const viewLevel = selectedWork ? 'docs' : selectedMla ? 'work' : 'mla';

  // --- Data Refresh Helpers ---
  const refreshCounts = useCallback(async () => {
    const next = await getVaultCounts();
    setCounts(next);
  }, []);

  const refreshMlas = useCallback(async () => {
    const items = await listMlas();
    setMlas(items);
    await refreshCounts();
  }, [refreshCounts]);

  const refreshWorks = useCallback(
    async (mlaId) => {
      if (!mlaId) {
        setWorks([]);
        return;
      }
      const items = await listWorksByMla(mlaId);
      setWorks(items);
      await refreshCounts();
    },
    [refreshCounts]
  );

  const refreshDocuments = useCallback(
    async (workDbId) => {
      if (!workDbId) {
        setDocuments([]);
        setCachedMap({});
        return;
      }
      const items = await listDocumentsByWork(workDbId);
      setDocuments(items);
      const map = {};
      await Promise.all(
        items.map(async (doc) => {
          map[doc.id] = await hasCachedBlob(doc.id);
        })
      );
      setCachedMap(map);
      await refreshCounts();
    },
    [refreshCounts]
  );

  // Initial local load when entering workspace
  useEffect(() => {
    if (!sessionMode) return;
    refreshMlas();
  }, [sessionMode, refreshMlas]);

  useEffect(() => {
    if (selectedMla) refreshWorks(selectedMla.id);
  }, [selectedMla, refreshWorks]);

  useEffect(() => {
    if (selectedWork) refreshDocuments(selectedWork.id);
  }, [selectedWork, refreshDocuments]);

  // --- Ensure Drive Hierarchy Helpers ---
  const resolveRootDriveId = useCallback(
    async (token) => {
      const existing = rootDriveId || (await getMeta('rootDriveId'));
      if (existing) return existing;
      const rootFolder = await ensureRootVaultFolder(token);
      setRootDriveId(rootFolder.id);
      await setMeta('rootDriveId', rootFolder.id);
      return rootFolder.id;
    },
    [rootDriveId]
  );

  const ensureMlaDriveFolder = useCallback(
    async (token, mla) => {
      if (mla.driveId) return mla;
      const rootId = await resolveRootDriveId(token);
      const folder = await ensureSubFolder(token, mla.name, rootId);
      const updated = { ...mla, driveId: folder.id, pendingSync: false };
      await saveMla(updated);
      if (selectedMla?.id === updated.id) setSelectedMla(updated);
      return updated;
    },
    [resolveRootDriveId, selectedMla]
  );

  const ensureWorkDriveFolder = useCallback(
    async (token, work, mla = null) => {
      if (work.driveId) return work;
      const parentMla = mla || (await getMlaById(work.mlaId));
      if (!parentMla) throw new Error('Parent MLA folder missing.');
      const syncedMla = await ensureMlaDriveFolder(token, parentMla);
      const folderName = work.folderName || formatWorkFolderName(work.workId, work.workName);
      const driveMeta = serializeWorkDriveMeta({
        status: work.status,
        financialYear: work.financialYear,
        estimatedCost: work.estimatedCost,
      });
      const folder = await ensureSubFolder(token, folderName, syncedMla.driveId, driveMeta);
      const updated = { ...work, driveId: folder.id, pendingSync: false };
      await saveWork(updated);
      if (selectedWork?.id === updated.id) setSelectedWork(updated);
      return updated;
    },
    [ensureMlaDriveFolder, selectedWork]
  );

  // --- Offline Queue Flusher ---
  const flushPendingQueue = useCallback(
    async (tokenOverride = null, { silent = false } = {}) => {
      const token = tokenOverride || accessToken;
      if (!token || flushingRef.current || !navigator.onLine) return 0;

      const queued = await listPendingUploads();
      if (queued.length === 0) return 0;

      flushingRef.current = true;
      setIsSyncing(true);

      const priority = { mla: 1, work: 2, doc: 3, work_meta: 4, doc_meta: 5 };
      queued.sort(
        (a, b) =>
          (priority[a.type] || 9) - (priority[b.type] || 9) ||
          (a.createdAt || 0) - (b.createdAt || 0)
      );

      let synced = 0;
      let failed = 0;

      try {
        for (const item of queued) {
          try {
            if (item.type === 'mla') {
              const mla = await getMlaById(item.entityId);
              if (!mla) {
                await removePendingUpload(item.id);
                continue;
              }
              await ensureMlaDriveFolder(token, mla);
              await removePendingUpload(item.id);
              synced += 1;
            } else if (item.type === 'work') {
              const work = await getWorkById(item.entityId);
              if (!work) {
                await removePendingUpload(item.id);
                continue;
              }
              await ensureWorkDriveFolder(token, work);
              await removePendingUpload(item.id);
              synced += 1;
            } else if (item.type === 'doc') {
              const doc = await getDocumentById(item.entityId);
              if (!doc) {
                await removePendingUpload(item.id);
                continue;
              }
              const blob = await getDocumentBlob(doc.id);
              if (!blob) {
                await removePendingUpload(item.id);
                continue;
              }
              const work = await getWorkById(doc.workDbId);
              if (!work) {
                await removePendingUpload(item.id);
                continue;
              }
              const syncedWork = await ensureWorkDriveFolder(token, work);
              const fileObj = new File([blob], doc.name, {
                type: doc.mimeType || blob.type || 'application/octet-stream',
              });
              const appProperties = doc.stageTag ? { mhadaStage: doc.stageTag } : undefined;
              const driveMeta = await uploadFileToDrive(
                token,
                fileObj,
                syncedWork.driveId,
                appProperties ? { appProperties } : {}
              );
              const updatedDoc = {
                ...doc,
                driveId: driveMeta.id,
                webViewLink: driveMeta.webViewLink || null,
                pendingSync: false,
                updatedAt: Date.now(),
              };
              await saveDocument(updatedDoc);
              await removePendingUpload(item.id);
              synced += 1;
            } else if (item.type === 'work_meta') {
              const work = await getWorkById(item.entityId);
              if (!work) {
                await removePendingUpload(item.id);
                continue;
              }
              const syncedWork = await ensureWorkDriveFolder(token, work);
              await updateDriveFolderMeta(
                token,
                syncedWork.driveId,
                serializeWorkDriveMeta({
                  status: work.status,
                  financialYear: work.financialYear,
                  estimatedCost: work.estimatedCost,
                })
              );
              await saveWork({ ...syncedWork, pendingSync: false });
              await removePendingUpload(item.id);
              synced += 1;
            } else if (item.type === 'doc_meta') {
              const doc = await getDocumentById(item.entityId);
              if (!doc || !doc.driveId) {
                if (!doc) await removePendingUpload(item.id);
                continue;
              }
              await updateDriveFileMeta(token, doc.driveId, {
                appProperties: { mhadaStage: doc.stageTag || '' },
              });
              await saveDocument({ ...doc, pendingSync: false });
              await removePendingUpload(item.id);
              synced += 1;
            }
          } catch (err) {
            failed += 1;
            if (isNetworkFailure(err)) break;
          }
        }

        await refreshMlas();
        if (selectedMla) await refreshWorks(selectedMla.id);
        if (selectedWork) await refreshDocuments(selectedWork.id);

        if (!silent && synced > 0) {
          showToast(
            `Synced ${synced} queued ${synced === 1 ? 'item' : 'items'} to Google Drive.`,
            'success'
          );
        } else if (!silent && failed > 0) {
          showToast('Some queued items could not sync yet. Will retry online.', 'error');
        }
      } finally {
        flushingRef.current = false;
        setIsSyncing(false);
      }
      return synced;
    },
    [
      accessToken,
      ensureMlaDriveFolder,
      ensureWorkDriveFolder,
      refreshMlas,
      refreshWorks,
      refreshDocuments,
      selectedMla,
      selectedWork,
      showToast,
    ]
  );

  // Browser online/offline events + automatic queue flush
  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      if (sessionMode === 'drive' && accessToken) {
        flushPendingQueue(accessToken);
      }
    };
    const onOffline = () => {
      setIsOnline(false);
      showToast('Offline mode — uploads will be queued locally.', 'info');
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [sessionMode, accessToken, flushPendingQueue, showToast]);

  // --- Google Drive Sync (Pull) ---
  const syncDriveRoot = useCallback(
    async (token) => {
      if (!navigator.onLine) return;
      setIsSyncing(true);
      try {
        const rootFolder = await ensureRootVaultFolder(token);
        setRootDriveId(rootFolder.id);
        await setMeta('rootDriveId', rootFolder.id);

        const driveMlaFolders = await listDriveChildren(token, rootFolder.id, {
          foldersOnly: true,
        });

        for (const df of driveMlaFolders) {
          const existing = await getMlaByDriveId(df.id);
          if (!existing) {
            await saveMla({
              id: createId('mla'),
              name: df.name,
              driveId: df.id,
              pendingSync: false,
              createdAt: df.modifiedTime ? new Date(df.modifiedTime).getTime() : Date.now(),
              updatedAt: df.modifiedTime ? new Date(df.modifiedTime).getTime() : Date.now(),
            });
          }
        }
        await refreshMlas();
      } catch (err) {
        showToast(err?.message || 'Drive sync paused — showing local archive.', 'error');
      } finally {
        setIsSyncing(false);
      }
    },
    [refreshMlas, showToast]
  );

  const syncDriveMla = useCallback(
    async (token, mla) => {
      if (!token || !mla?.driveId || !navigator.onLine) return;
      setIsSyncing(true);
      try {
        const driveWorkFolders = await listDriveChildren(token, mla.driveId, {
          foldersOnly: true,
        });
        for (const wf of driveWorkFolders) {
          const existing = await getWorkByDriveId(wf.id);
          const meta = parseWorkDescriptionMeta(wf.description, wf.appProperties);
          if (!existing) {
            const parsed = parseWorkFolderName(wf.name);
            await saveWork({
              id: createId('work'),
              mlaId: mla.id,
              workId: parsed.workId,
              workName: parsed.workName,
              folderName: wf.name,
              status: meta.status,
              financialYear: meta.financialYear,
              estimatedCost: meta.estimatedCost,
              driveId: wf.id,
              pendingSync: false,
              createdAt: wf.modifiedTime ? new Date(wf.modifiedTime).getTime() : Date.now(),
              updatedAt: wf.modifiedTime ? new Date(wf.modifiedTime).getTime() : Date.now(),
            });
          } else if (!existing.pendingSync) {
            await saveWork({
              ...existing,
              status: existing.status || meta.status,
              financialYear: existing.financialYear || meta.financialYear,
              estimatedCost: existing.estimatedCost || meta.estimatedCost,
            });
          }
        }
        await refreshWorks(mla.id);
      } catch (err) {
        showToast(err?.message || 'Could not refresh works from Drive.', 'error');
      } finally {
        setIsSyncing(false);
      }
    },
    [refreshWorks, showToast]
  );

  const syncDriveWork = useCallback(
    async (token, work) => {
      if (!token || !work?.driveId || !navigator.onLine) return;
      setIsSyncing(true);
      try {
        const driveFiles = await listDriveChildren(token, work.driveId, {
          filesOnly: true,
        });
        for (const file of driveFiles) {
          const existing = await getDocumentByDriveId(file.id);
          const stageTag = file.appProperties?.mhadaStage || '';
          if (!existing) {
            await saveDocument({
              id: createId('doc'),
              workDbId: work.id,
              mlaId: work.mlaId,
              name: file.name,
              mimeType: file.mimeType || 'application/octet-stream',
              size: Number(file.size) || 0,
              category: classifyDocument(file.name, file.mimeType),
              stageTag,
              driveId: file.id,
              webViewLink: file.webViewLink || null,
              pendingSync: false,
              updatedAt: file.modifiedTime ? new Date(file.modifiedTime).getTime() : Date.now(),
            });
          } else if (!existing.pendingSync && stageTag && !existing.stageTag) {
            await saveDocument({ ...existing, stageTag });
          }
        }
        await refreshDocuments(work.id);
      } catch (err) {
        showToast(err?.message || 'Could not refresh documents from Drive.', 'error');
      } finally {
        setIsSyncing(false);
      }
    },
    [refreshDocuments, showToast]
  );

  const handleManualSync = async () => {
    if (!navigator.onLine) {
      showToast('Still offline. Queued items will sync automatically when online.', 'info');
      return;
    }

    let token = accessToken;
    if (!token) {
      try {
        const res = await requestGoogleAccessToken({ prompt: '' });
        token = res.accessToken;
        setAccessToken(token);
      } catch {
        try {
          const res = await requestGoogleAccessToken({ prompt: 'select_account' });
          token = res.accessToken;
          setAccessToken(token);
        } catch (err) {
          showToast(err?.message || 'Google Drive reconnect cancelled.', 'info');
          return;
        }
      }
    }

    const flushed = await flushPendingQueue(token, { silent: true });
    if (viewLevel === 'mla') {
      await syncDriveRoot(token);
    } else if (viewLevel === 'work' && selectedMla) {
      await syncDriveMla(token, selectedMla);
    } else if (viewLevel === 'docs' && selectedWork) {
      await syncDriveWork(token, selectedWork);
    }
    showToast(
      flushed > 0
        ? `Synced ${flushed} queued ${flushed === 1 ? 'item' : 'items'} & refreshed Drive.`
        : 'Synced with Google Drive.',
      'success'
    );
  };

  // --- Auth Handlers (Unified Single Vault, 15-day Session) ---
  const handleGoogleSignIn = async () => {
    setIsSigningIn(true);
    setAuthError('');
    setSessionExpired(false);
    try {
      const { accessToken: token } = await requestGoogleAccessToken();
      const profile = await fetchGoogleUserProfile(token).catch(() => null);
      const savedSession = saveVaultSession({
        email: profile?.email || '',
        name: profile?.name || '',
        picture: profile?.picture || '',
        rootDriveId: rootDriveId || null,
      });
      setVaultSession(savedSession);
      setAccessToken(token);
      setUser(profile);
      setSessionMode('drive');
      setIsLocked(false);
      try {
        localStorage.removeItem(SESSION_MODE_KEY);
      } catch {
        // Ignore
      }
      await syncDriveRoot(token);
      const updatedRoot = await getMeta('rootDriveId');
      if (updatedRoot) {
        updateVaultSessionDriveRoot(updatedRoot);
        setVaultSession((prev) => (prev ? { ...prev, rootDriveId: updatedRoot } : prev));
      }
      await flushPendingQueue(token, { silent: true });
      showToast('Signed in for 15 days — Drive vault synced.', 'success');
    } catch (err) {
      setAuthError(err?.message || 'Google sign-in failed.');
      throw err;
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleOfflineAccess = () => {
    setAuthError('');
    setSessionExpired(false);
    setSessionMode('offline');
    setIsLocked(false);
    try {
      localStorage.setItem(SESSION_MODE_KEY, 'offline');
    } catch {
      // Ignore
    }
  };

  const handleVaultUnlocked = () => {
    setAuthError('');
    setIsLocked(false);
    if (!sessionMode) {
      setSessionMode(vaultSession ? 'drive' : 'offline');
    }
  };

  const handleLockNow = () => {
    setViewerDoc(null);
    setShowCommandPalette(false);
    setShowAddMla(false);
    setShowAddWork(false);
    setShowUploadModal(false);
    setShowImportModal(false);
    setShowVaultLockModal(false);
    setDeleteTarget(null);
    setIsLocked(true);
  };

  const handleSignOut = () => {
    if (accessToken) revokeGoogleToken(accessToken);
    clearVaultSession();
    setVaultSession(null);
    setSessionExpired(false);
    setAccessToken(null);
    setUser(null);
    setRootDriveId(null);
    setSessionMode(null);
    setSelectedMla(null);
    setSelectedWork(null);
    setSearchQuery('');
    setActiveFilter(DOC_CATEGORIES.ALL);
    setActiveStage('');
    setStatusFilter('All');
    setIsLocked(false);
    try {
      localStorage.removeItem(SESSION_MODE_KEY);
    } catch {
      // Ignore
    }
  };

  // --- Install App ---
  const handleInstallApp = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const result = await deferredPrompt.userChoice;
    if (result?.outcome === 'accepted') {
      setDeferredPrompt(null);
    }
  };

  // --- Navigation Handlers ---
  const handleGoRoot = () => {
    setSelectedMla(null);
    setSelectedWork(null);
    setSearchQuery('');
    setActiveFilter(DOC_CATEGORIES.ALL);
    setActiveStage('');
    setStatusFilter('All');
  };

  const handleGoMla = () => {
    setSelectedWork(null);
    setSearchQuery('');
    setActiveFilter(DOC_CATEGORIES.ALL);
    setActiveStage('');
  };

  const handleBack = () => {
    if (selectedWork) {
      handleGoMla();
    } else if (selectedMla) {
      handleGoRoot();
    }
  };

  const handleOpenMla = (mla) => {
    setSelectedMla(mla);
    setSelectedWork(null);
    setSearchQuery('');
    setActiveFilter(DOC_CATEGORIES.ALL);
    setActiveStage('');
    setStatusFilter('All');
    if (accessToken && mla.driveId && navigator.onLine) {
      syncDriveMla(accessToken, mla);
    }
  };

  const handleOpenWork = (work, mlaOverride = null) => {
    if (mlaOverride) setSelectedMla(mlaOverride);
    setSelectedWork(work);
    setSearchQuery('');
    setActiveFilter(DOC_CATEGORIES.ALL);
    setActiveStage('');
    if (accessToken && work.driveId && navigator.onLine) {
      syncDriveWork(accessToken, work);
    }
  };

  const handleJumpDoc = (doc, work, mla) => {
    if (mla) setSelectedMla(mla);
    if (work) setSelectedWork(work);
    setSearchQuery('');
    setActiveFilter(DOC_CATEGORIES.ALL);
    setActiveStage('');
    setViewerDoc(doc);
  };

  // --- CRUD Handlers ---
  const handleCreateMla = async (name) => {
    setIsSubmitting(true);
    try {
      const mlaId = createId('mla');
      let driveId = null;
      let pendingSync = false;

      if (sessionMode === 'drive') {
        if (!navigator.onLine || !accessToken) {
          pendingSync = true;
        } else {
          try {
            const rootId = await resolveRootDriveId(accessToken);
            const folder = await ensureSubFolder(accessToken, name, rootId);
            driveId = folder.id;
          } catch (err) {
            if (isNetworkFailure(err)) {
              pendingSync = true;
            } else {
              throw err;
            }
          }
        }
      }

      const record = {
        id: mlaId,
        name,
        driveId,
        pendingSync,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      await saveMla(record);
      if (pendingSync) {
        await enqueuePendingUpload({
          id: createId('q'),
          type: 'mla',
          entityId: mlaId,
          createdAt: Date.now(),
        });
      }
      await refreshMlas();
      showToast(
        pendingSync
          ? `Saved "${name}" locally — queued for Drive sync.`
          : `Created MLA folder "${name}".`,
        pendingSync ? 'info' : 'success'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateWork = async ({
    workId,
    workName,
    status = 'Sanctioned',
    financialYear = '',
    estimatedCost = '',
  }) => {
    if (!selectedMla) return;
    setIsSubmitting(true);
    try {
      const dbId = createId('work');
      const folderName = formatWorkFolderName(workId, workName);
      const driveMeta = serializeWorkDriveMeta({ status, financialYear, estimatedCost });
      let driveId = null;
      let pendingSync = false;

      if (sessionMode === 'drive') {
        if (!navigator.onLine || !accessToken) {
          pendingSync = true;
        } else {
          try {
            const syncedMla = await ensureMlaDriveFolder(accessToken, selectedMla);
            const workFolder = await ensureSubFolder(
              accessToken,
              folderName,
              syncedMla.driveId,
              driveMeta
            );
            driveId = workFolder.id;
          } catch (err) {
            if (isNetworkFailure(err)) {
              pendingSync = true;
            } else {
              throw err;
            }
          }
        }
      }

      const record = {
        id: dbId,
        mlaId: selectedMla.id,
        workId,
        workName,
        folderName,
        status,
        financialYear,
        estimatedCost,
        driveId,
        pendingSync,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      await saveWork(record);
      if (pendingSync) {
        await enqueuePendingUpload({
          id: createId('q'),
          type: 'work',
          entityId: dbId,
          createdAt: Date.now(),
        });
      }
      await refreshWorks(selectedMla.id);
      showToast(
        pendingSync
          ? `Added work ${workId} locally — queued for Drive sync.`
          : `Added work ${workId}.`,
        pendingSync ? 'info' : 'success'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateWorkStatus = async (nextStatus) => {
    if (!selectedWork || selectedWork.status === nextStatus) return;
    const updated = {
      ...selectedWork,
      status: nextStatus,
      updatedAt: Date.now(),
    };
    setSelectedWork(updated);
    await saveWork(updated);

    if (sessionMode === 'drive') {
      if (!navigator.onLine || !accessToken || !updated.driveId) {
        const queuedWork = { ...updated, pendingSync: true };
        setSelectedWork(queuedWork);
        await saveWork(queuedWork);
        await removePendingUploadsByEntity(updated.id, ['work_meta']);
        await enqueuePendingUpload({
          id: createId('q'),
          type: 'work_meta',
          entityId: updated.id,
          createdAt: Date.now(),
        });
        showToast(`Status set to ${nextStatus} (queued for Drive sync).`, 'info');
      } else {
        try {
          await updateDriveFolderMeta(
            accessToken,
            updated.driveId,
            serializeWorkDriveMeta({
              status: updated.status,
              financialYear: updated.financialYear,
              estimatedCost: updated.estimatedCost,
            })
          );
          showToast(`Status updated to ${nextStatus}.`, 'success');
        } catch (err) {
          if (isNetworkFailure(err)) {
            const queuedWork = { ...updated, pendingSync: true };
            setSelectedWork(queuedWork);
            await saveWork(queuedWork);
            await enqueuePendingUpload({
              id: createId('q'),
              type: 'work_meta',
              entityId: updated.id,
              createdAt: Date.now(),
            });
            showToast(`Status saved locally — queued for Drive sync.`, 'info');
          } else {
            showToast(err?.message || 'Failed to update status on Drive.', 'error');
          }
        }
      }
    } else {
      showToast(`Status updated to ${nextStatus}.`, 'success');
    }

    if (selectedMla) await refreshWorks(selectedMla.id);
    await refreshCounts();
  };

  const handleUpdateDocumentStageTag = async (doc, nextStageTag) => {
    const updated = await updateDocumentStageTag(doc.id, nextStageTag);
    if (!updated) return;

    if (sessionMode === 'drive') {
      if (!navigator.onLine || !accessToken || !updated.driveId) {
        await saveDocument({ ...updated, pendingSync: true });
        await removePendingUploadsByEntity(updated.id, ['doc_meta']);
        if (updated.driveId) {
          await enqueuePendingUpload({
            id: createId('q'),
            type: 'doc_meta',
            entityId: updated.id,
            createdAt: Date.now(),
          });
        }
      } else {
        try {
          await updateDriveFileMeta(accessToken, updated.driveId, {
            appProperties: { mhadaStage: nextStageTag || '' },
          });
          await saveDocument({ ...updated, pendingSync: false });
        } catch (err) {
          if (isNetworkFailure(err)) {
            await saveDocument({ ...updated, pendingSync: true });
            await enqueuePendingUpload({
              id: createId('q'),
              type: 'doc_meta',
              entityId: updated.id,
              createdAt: Date.now(),
            });
          }
        }
      }
    }

    if (selectedWork) await refreshDocuments(selectedWork.id);
    showToast(
      nextStageTag ? `Tagged as "${nextStageTag}".` : 'Stage tag removed.',
      'success'
    );
  };

  const uploadFiles = useCallback(
    async (fileList, stageTag = '') => {
      if (!selectedWork || !fileList?.length) return;
      const files = Array.from(fileList);
      setIsSyncing(true);
      setBatchProgress({ label: 'Uploading', current: 0, total: files.length });

      let uploaded = 0;
      let queuedOffline = 0;
      try {
        let activeWork = selectedWork;
        let canUseDrive = sessionMode === 'drive' && accessToken && navigator.onLine;

        if (canUseDrive && !activeWork.driveId) {
          try {
            activeWork = await ensureWorkDriveFolder(accessToken, activeWork, selectedMla);
          } catch (err) {
            if (isNetworkFailure(err)) {
              canUseDrive = false;
            }
          }
        }

        for (let i = 0; i < files.length; i++) {
          const file = files[i];
          setBatchProgress({
            label: `Uploading ${file.name}`,
            current: i + 1,
            total: files.length,
          });

          const docId = createId('doc');
          let driveMeta = null;
          let pendingSync = false;

          if (sessionMode === 'drive') {
            if (!canUseDrive || !activeWork.driveId) {
              pendingSync = true;
            } else {
              try {
                driveMeta = await uploadFileToDrive(
                  accessToken,
                  file,
                  activeWork.driveId,
                  stageTag ? { appProperties: { mhadaStage: stageTag } } : {}
                );
              } catch (err) {
                pendingSync = true;
                if (isNetworkFailure(err)) canUseDrive = false;
              }
            }
          }

          const doc = {
            id: docId,
            workDbId: activeWork.id,
            mlaId: activeWork.mlaId,
            name: file.name,
            mimeType: file.type || driveMeta?.mimeType || 'application/octet-stream',
            size: file.size,
            category: classifyDocument(file.name, file.type || driveMeta?.mimeType),
            stageTag: stageTag || '',
            driveId: driveMeta?.id || null,
            webViewLink: driveMeta?.webViewLink || null,
            pendingSync,
            updatedAt: Date.now(),
          };
          await saveDocument(doc, file);

          if (pendingSync) {
            await enqueuePendingUpload({
              id: createId('q'),
              type: 'doc',
              entityId: docId,
              createdAt: Date.now(),
            });
            queuedOffline += 1;
          } else {
            uploaded += 1;
          }
        }

        await refreshDocuments(activeWork.id);
        if (queuedOffline > 0 && uploaded === 0) {
          showToast(
            `Saved ${queuedOffline} ${queuedOffline === 1 ? 'file' : 'files'} locally — queued for Drive sync.`,
            'info'
          );
        } else if (queuedOffline > 0) {
          showToast(
            `Uploaded ${uploaded}, queued ${queuedOffline} for offline sync.`,
            'info'
          );
        } else if (uploaded > 0) {
          showToast(
            `Uploaded ${uploaded} ${uploaded === 1 ? 'document' : 'documents'}.`,
            'success'
          );
        }
      } finally {
        setIsSyncing(false);
        setBatchProgress(null);
      }
    },
    [selectedWork, selectedMla, sessionMode, accessToken, ensureWorkDriveFolder, refreshDocuments, showToast]
  );

  // Mobile Camera Scan handler
  const handleCameraCapture = async (e) => {
    const rawFile = e.target.files?.[0];
    e.target.value = '';
    if (!rawFile) return;
    const timestampedName = generateCameraPhotoName(new Date());
    const renamedFile = new File([rawFile], timestampedName, {
      type: rawFile.type || 'image/jpeg',
    });
    await uploadFiles([renamedFile], 'Site Photos');
  };

  // --- Export Bundle: Download ZIP ---
  const handleDownloadZip = async () => {
    if (!selectedWork || documents.length === 0 || isZipping) return;
    setIsZipping(true);
    setBatchProgress({ label: 'Preparing ZIP', current: 0, total: documents.length });
    try {
      const zip = new JSZip();
      let addedCount = 0;

      for (let i = 0; i < documents.length; i++) {
        const doc = documents[i];
        setBatchProgress({
          label: `Packing ${doc.name}`,
          current: i + 1,
          total: documents.length,
        });
        let blob = await getDocumentBlob(doc.id);
        if (!blob && doc.driveId && accessToken && navigator.onLine) {
          try {
            blob = await downloadDriveFileBlob(accessToken, doc.driveId, doc.mimeType);
            await cacheDocumentBlob(doc.id, blob, doc.mimeType);
          } catch {
            // Skip unavailable file cleanly
          }
        }
        if (blob) {
          zip.file(doc.name, blob);
          addedCount += 1;
        }
      }

      if (addedCount === 0) {
        showToast('No locally cached or downloadable files found for this work.', 'error');
        return;
      }

      const zipBlob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement('a');
      a.href = url;
      const baseName = `${sanitizeFilename(selectedWork.workId)}_${sanitizeFilename(selectedWork.workName)}.zip`;
      a.download = baseName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);

      showToast(`Exported ${addedCount} ${addedCount === 1 ? 'file' : 'files'} as ZIP.`, 'success');
    } catch (err) {
      showToast(err?.message || 'Could not create ZIP bundle.', 'error');
    } finally {
      setIsZipping(false);
      setBatchProgress(null);
    }
  };

  // --- Bulk Structure Import from Gemini JSON ---
  const handleImportStructure = useCallback(
    async (parsed, onProgress) => {
      const existingMlas = await listMlas();
      const mlaLookup = new Map(existingMlas.map((m) => [m.name.trim().toLowerCase(), m]));
      const totalSteps = parsed.totalMlas + parsed.totalWorks;
      let step = 0;
      let createdMlas = 0;
      let createdWorks = 0;
      let savedFiles = 0;
      let queuedCount = 0;
      let canUseDrive = sessionMode === 'drive' && accessToken && navigator.onLine;

      for (const mlaEntry of parsed.mlas) {
        step += 1;
        onProgress?.({ label: `Preparing ${mlaEntry.name}`, current: step, total: totalSteps });

        const mlaKey = mlaEntry.name.trim().toLowerCase();
        let mlaRecord = mlaLookup.get(mlaKey);

        if (!mlaRecord) {
          const mlaId = createId('mla');
          let driveId = null;
          let pendingSync = false;

          if (sessionMode === 'drive') {
            if (!canUseDrive) {
              pendingSync = true;
            } else {
              try {
                const rootId = await resolveRootDriveId(accessToken);
                const folder = await ensureSubFolder(accessToken, mlaEntry.name, rootId);
                driveId = folder.id;
              } catch (err) {
                pendingSync = true;
                if (isNetworkFailure(err)) canUseDrive = false;
              }
            }
          }

          mlaRecord = {
            id: mlaId,
            name: mlaEntry.name,
            driveId,
            pendingSync,
            createdAt: Date.now(),
            updatedAt: Date.now(),
          };
          await saveMla(mlaRecord);
          mlaLookup.set(mlaKey, mlaRecord);
          createdMlas += 1;
          if (pendingSync) {
            await enqueuePendingUpload({
              id: createId('q'),
              type: 'mla',
              entityId: mlaId,
              createdAt: Date.now(),
            });
            queuedCount += 1;
          }
        }

        const existingWorks = await listWorksByMla(mlaRecord.id);
        const workLookup = new Map(
          existingWorks.map((w) => [(w.workId || '').trim().toLowerCase(), w])
        );

        for (const workEntry of mlaEntry.works) {
          step += 1;
          onProgress?.({
            label: `Creating ${workEntry.workId}`,
            current: step,
            total: totalSteps,
          });

          const workKey = workEntry.workId.trim().toLowerCase();
          let workRecord = workLookup.get(workKey);
          const folderName = formatWorkFolderName(workEntry.workId, workEntry.workName);
          const driveMeta = serializeWorkDriveMeta({
            status: workEntry.status,
            financialYear: workEntry.financialYear,
            estimatedCost: workEntry.estimatedCost,
          });

          if (!workRecord) {
            const dbId = createId('work');
            let driveId = null;
            let pendingSync = false;

            if (sessionMode === 'drive') {
              if (!canUseDrive || !mlaRecord.driveId) {
                pendingSync = true;
              } else {
                try {
                  const wf = await ensureSubFolder(
                    accessToken,
                    folderName,
                    mlaRecord.driveId,
                    driveMeta
                  );
                  driveId = wf.id;
                } catch (err) {
                  pendingSync = true;
                  if (isNetworkFailure(err)) canUseDrive = false;
                }
              }
            }

            workRecord = {
              id: dbId,
              mlaId: mlaRecord.id,
              workId: workEntry.workId,
              workName: workEntry.workName,
              folderName,
              status: workEntry.status,
              financialYear: workEntry.financialYear,
              estimatedCost: workEntry.estimatedCost,
              driveId,
              pendingSync,
              createdAt: Date.now(),
              updatedAt: Date.now(),
            };
            await saveWork(workRecord);
            workLookup.set(workKey, workRecord);
            createdWorks += 1;
            if (pendingSync) {
              await enqueuePendingUpload({
                id: createId('q'),
                type: 'work',
                entityId: dbId,
                createdAt: Date.now(),
              });
              queuedCount += 1;
            }
          } else {
            const merged = {
              ...workRecord,
              status: workEntry.status || workRecord.status || 'Sanctioned',
              financialYear: workEntry.financialYear || workRecord.financialYear || '',
              estimatedCost: workEntry.estimatedCost || workRecord.estimatedCost || '',
              updatedAt: Date.now(),
            };
            await saveWork(merged);
            workRecord = merged;
          }

          // Generate nicely formatted Work_Details_[WorkID].txt file
          const detailsFilename = `Work_Details_${sanitizeFilename(workEntry.workId) || 'Record'}.txt`;
          const detailsText = formatWorkDetailsTxt(workEntry, mlaRecord.name, workEntry.details);
          const detailsFile = new File([detailsText], detailsFilename, {
            type: 'text/plain;charset=utf-8',
          });

          const existingDocs = await listDocumentsByWork(workRecord.id);
          const existingDetailsDoc = existingDocs.find((d) => d.name === detailsFilename);

          let driveMetaFile = null;
          let docPendingSync = false;
          if (sessionMode === 'drive') {
            if (!canUseDrive || !workRecord.driveId) {
              docPendingSync = true;
            } else if (!existingDetailsDoc?.driveId) {
              try {
                driveMetaFile = await uploadFileToDrive(
                  accessToken,
                  detailsFile,
                  workRecord.driveId
                );
              } catch (err) {
                docPendingSync = true;
                if (isNetworkFailure(err)) canUseDrive = false;
              }
            }
          }

          const docId = existingDetailsDoc?.id || createId('doc');
          const docRecord = {
            id: docId,
            workDbId: workRecord.id,
            mlaId: mlaRecord.id,
            name: detailsFilename,
            mimeType: 'text/plain;charset=utf-8',
            size: detailsFile.size,
            category: DOC_CATEGORIES.OTHER,
            stageTag: existingDetailsDoc?.stageTag || '',
            driveId: existingDetailsDoc?.driveId || driveMetaFile?.id || null,
            webViewLink: existingDetailsDoc?.webViewLink || driveMetaFile?.webViewLink || null,
            pendingSync: docPendingSync,
            updatedAt: Date.now(),
          };
          await saveDocument(docRecord, detailsFile);
          savedFiles += 1;
          if (docPendingSync) {
            await removePendingUploadsByEntity(docId, ['doc']);
            await enqueuePendingUpload({
              id: createId('q'),
              type: 'doc',
              entityId: docId,
              createdAt: Date.now(),
            });
            queuedCount += 1;
          }
        }
      }

      await refreshMlas();
      if (selectedMla) await refreshWorks(selectedMla.id);
      if (selectedWork) await refreshDocuments(selectedWork.id);

      const summary = [
        createdMlas > 0 ? `${createdMlas} ${createdMlas === 1 ? 'MLA' : 'MLAs'}` : null,
        createdWorks > 0 ? `${createdWorks} ${createdWorks === 1 ? 'work' : 'works'}` : null,
        savedFiles > 0 ? `${savedFiles} details ${savedFiles === 1 ? 'file' : 'files'}` : null,
      ]
        .filter(Boolean)
        .join(', ');

      showToast(
        queuedCount > 0
          ? `Imported ${summary} (queued for Drive sync).`
          : `Imported ${summary}.`,
        queuedCount > 0 ? 'info' : 'success'
      );
    },
    [
      sessionMode,
      accessToken,
      resolveRootDriveId,
      refreshMlas,
      refreshWorks,
      refreshDocuments,
      selectedMla,
      selectedWork,
      showToast,
    ]
  );

  // --- Copy Drive Folder Link ---
  const handleCopyDriveLink = async () => {
    if (!selectedWork?.driveId) {
      showToast('Sign in and sync this work to Google Drive to get a share link.', 'info');
      return;
    }
    const url = getDriveFolderUrl(selectedWork.driveId);
    try {
      await navigator.clipboard.writeText(url);
      showToast('Copied Drive folder link.', 'success');
    } catch {
      showToast(url, 'info');
    }
  };

  const handlePrimaryAction = () => {
    if (viewLevel === 'mla') {
      setShowAddMla(true);
    } else if (viewLevel === 'work') {
      setShowAddWork(true);
    } else {
      setShowUploadModal(true);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsSubmitting(true);
    try {
      const { type, item } = deleteTarget;
      if (sessionMode === 'drive' && accessToken && item.driveId && navigator.onLine) {
        await trashDriveFile(accessToken, item.driveId).catch(() => {});
      }
      if (type === 'mla') {
        await deleteMlaCascade(item.id);
        await refreshMlas();
        showToast(`Deleted "${item.name}".`, 'success');
      } else if (type === 'work') {
        await deleteWorkCascade(item.id);
        await refreshWorks(selectedMla.id);
        showToast(`Deleted work ${item.workId}.`, 'success');
      } else if (type === 'doc') {
        await deleteDocument(item.id);
        await refreshDocuments(selectedWork.id);
        showToast(`Deleted "${item.name}".`, 'success');
      }
      setDeleteTarget(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBlobCached = useCallback((docId) => {
    setCachedMap((prev) => ({ ...prev, [docId]: true }));
  }, []);

  // --- Filtered Lists & Counts ---
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredMlas = useMemo(() => {
    if (!normalizedQuery) return mlas;
    return mlas.filter((m) => m.name.toLowerCase().includes(normalizedQuery));
  }, [mlas, normalizedQuery]);

  const filteredWorks = useMemo(() => {
    return works.filter((w) => {
      const status = w.status || 'Sanctioned';
      if (statusFilter !== 'All' && status !== statusFilter) return false;
      if (
        normalizedQuery &&
        !(w.workId || '').toLowerCase().includes(normalizedQuery) &&
        !(w.workName || '').toLowerCase().includes(normalizedQuery)
      ) {
        return false;
      }
      return true;
    });
  }, [works, statusFilter, normalizedQuery]);

  const categoryCounts = useMemo(() => {
    const map = {
      [DOC_CATEGORIES.ALL]: documents.length,
      [DOC_CATEGORIES.PDF]: 0,
      [DOC_CATEGORIES.EXCEL]: 0,
      [DOC_CATEGORIES.IMAGE]: 0,
      [DOC_CATEGORIES.OTHER]: 0,
    };
    for (const d of documents) {
      map[d.category] = (map[d.category] || 0) + 1;
    }
    return map;
  }, [documents]);

  const stageCounts = useMemo(() => {
    const map = {};
    for (const tag of MHADA_STAGE_TAGS) map[tag] = 0;
    for (const d of documents) {
      if (d.stageTag && map[d.stageTag] !== undefined) {
        map[d.stageTag] += 1;
      }
    }
    return map;
  }, [documents]);

  const filteredDocuments = useMemo(() => {
    return documents.filter((d) => {
      if (activeFilter !== DOC_CATEGORIES.ALL && d.category !== activeFilter) {
        return false;
      }
      if (activeStage && d.stageTag !== activeStage) {
        return false;
      }
      if (normalizedQuery && !d.name.toLowerCase().includes(normalizedQuery)) {
        return false;
      }
      return true;
    });
  }, [documents, activeFilter, activeStage, normalizedQuery]);

  // --- Render Lock Screen (within 15-day session) or Google Login Screen ---
  if (isLocked && lockConfig?.enabled && vaultSession) {
    return (
      <LockScreen
        lockConfig={lockConfig}
        session={vaultSession}
        onUnlocked={handleVaultUnlocked}
        onSignOutSwitchAccount={handleSignOut}
      />
    );
  }

  if (!sessionMode) {
    return (
      <LoginScreen
        onGoogleSignIn={handleGoogleSignIn}
        onOfflineAccess={handleOfflineAccess}
        isSigningIn={isSigningIn}
        authError={authError}
        sessionExpired={sessionExpired}
      />
    );
  }

  const sessionDaysLeft = getSessionDaysRemaining(vaultSession);

  const sectionTitle =
    viewLevel === 'mla'
      ? 'MLA Folders'
      : viewLevel === 'work'
        ? selectedMla?.name
        : selectedWork?.workName;

  const sectionMeta =
    viewLevel === 'mla'
      ? `${filteredMlas.length} ${filteredMlas.length === 1 ? 'MLA' : 'MLAs'}`
      : viewLevel === 'work'
        ? `${filteredWorks.length} ${filteredWorks.length === 1 ? 'work' : 'works'}`
        : `${filteredDocuments.length} ${filteredDocuments.length === 1 ? 'document' : 'documents'}`;

  const mobilePlaceholder =
    viewLevel === 'mla'
      ? 'Search MLA...'
      : viewLevel === 'work'
        ? 'Search by Work Name or Work ID/Number...'
        : 'Search documents...';

  return (
    <div className="flex h-full w-full overflow-hidden bg-[#F7F7F5] text-[#1C1B18] dark:bg-[#121110] dark:text-[#F4F3EF]">
      {/* Mobile Camera Scan Input */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={handleCameraCapture}
      />

      {/* Sidebar */}
      <Sidebar
        viewLevel={viewLevel}
        activeFilter={activeFilter}
        onSelectFilter={setActiveFilter}
        categoryCounts={categoryCounts}
        onGoRoot={handleGoRoot}
        onPrimaryAction={handlePrimaryAction}
        onOpenImport={() => setShowImportModal(true)}
        lockEnabled={Boolean(lockConfig?.enabled)}
        onOpenVaultLock={() => setShowVaultLockModal(true)}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        canInstall={Boolean(deferredPrompt)}
        onInstallApp={handleInstallApp}
        isInstalled={isInstalled}
        onSignOut={handleSignOut}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        user={user}
        syncMode={sessionMode}
        sessionDaysLeft={sessionDaysLeft}
      />

      {/* Main Content Area */}
      <div
        className="relative flex min-w-0 flex-1 flex-col overflow-hidden"
        onDragOver={(e) => {
          if (viewLevel !== 'docs') return;
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={(e) => {
          if (e.currentTarget.contains(e.relatedTarget)) return;
          setIsDragging(false);
        }}
        onDrop={(e) => {
          if (viewLevel !== 'docs') return;
          e.preventDefault();
          setIsDragging(false);
          if (e.dataTransfer?.files?.length) {
            uploadFiles(e.dataTransfer.files);
          }
        }}
      >
        <TopBar
          viewLevel={viewLevel}
          selectedMla={selectedMla}
          selectedWork={selectedWork}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onOpenCommandPalette={() => setShowCommandPalette(true)}
          onBack={handleBack}
          onGoRoot={handleGoRoot}
          onGoMla={handleGoMla}
          onPrimaryAction={handlePrimaryAction}
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
          syncMode={sessionMode}
          hasDriveToken={Boolean(accessToken)}
          isOnline={isOnline}
          isSyncing={isSyncing}
          pendingCount={counts.pendingCount || 0}
          onManualSync={handleManualSync}
        />

        {/* Workspace Scroll Container */}
        <main className="flex-1 overflow-y-auto px-4 py-5 sm:px-7 sm:py-6">
          {/* Mobile Search Bar */}
          <div className="mb-4 md:hidden">
            <div className="relative flex items-center">
              <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#8A877F] dark:text-[#787670]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={mobilePlaceholder}
                className="h-9 w-full rounded-full border border-[#E6E5E0] bg-white pl-9 pr-8 text-[13px] text-[#1C1B18] placeholder-[#8A877F] outline-none focus:border-[#D9621F] dark:border-[#2A2927] dark:bg-[#181715] dark:text-[#F4F3EF] dark:placeholder-[#706E68]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 flex h-4 w-4 items-center justify-center rounded-full text-[#8A877F]"
                  aria-label="Clear search"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>

          {/* Section Heading + Contextual Toolbar */}
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                {viewLevel === 'docs' && selectedWork?.workId && (
                  <span className="rounded-md border border-[#E6E5E0] bg-white px-2 py-0.5 font-mono text-[11.5px] font-medium text-[#4B4944] dark:border-[#2A2927] dark:bg-[#181715] dark:text-[#C5C3BC]">
                    {selectedWork.workId}
                  </span>
                )}
                <h1 className="truncate text-[19px] font-semibold tracking-tight text-[#1C1B18] dark:text-[#F4F3EF]">
                  {sectionTitle}
                </h1>
              </div>

              {/* Work Quick Metadata & Status Editor */}
              {viewLevel === 'docs' && selectedWork && (
                <div className="mt-2 flex flex-wrap items-center gap-2 text-[12px]">
                  <select
                    value={selectedWork.status || 'Sanctioned'}
                    onChange={(e) => handleUpdateWorkStatus(e.target.value)}
                    aria-label="Work status"
                    className={`cursor-pointer rounded-md border px-2 py-0.5 text-[11.5px] font-medium outline-none transition-colors ${getWorkStatusStyles(selectedWork.status || 'Sanctioned')}`}
                  >
                    {WORK_STATUSES.map((st) => (
                      <option key={st} value={st} className="bg-white text-[#1C1B18] dark:bg-[#181715] dark:text-[#F4F3EF]">
                        {st}
                      </option>
                    ))}
                  </select>

                  {selectedWork.financialYear && (
                    <span className="rounded-md border border-[#E6E5E0] bg-white px-2 py-0.5 text-[11.5px] tabular-nums text-[#5A5852] dark:border-[#2A2927] dark:bg-[#181715] dark:text-[#B3B0A8]">
                      FY {selectedWork.financialYear}
                    </span>
                  )}

                  {selectedWork.estimatedCost && (
                    <span className="rounded-md border border-[#E6E5E0] bg-white px-2 py-0.5 text-[11.5px] font-medium tabular-nums text-[#5A5852] dark:border-[#2A2927] dark:bg-[#181715] dark:text-[#B3B0A8]">
                      Est. {selectedWork.estimatedCost}
                    </span>
                  )}

                  <span className="text-[12px] tabular-nums text-[#7A776F] dark:text-[#8E8C85]">
                    · {sectionMeta}
                  </span>
                </div>
              )}

              {viewLevel !== 'docs' && (
                <p className="mt-0.5 text-[12.5px] tabular-nums text-[#7A776F] dark:text-[#8E8C85]">
                  {sectionMeta}
                </p>
              )}
            </div>

            {/* Right Contextual Controls */}
            {viewLevel === 'work' && (
              <div className="flex items-center gap-2">
                <label htmlFor="work-status-filter" className="sr-only">
                  Filter by status
                </label>
                <select
                  id="work-status-filter"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-8 cursor-pointer rounded-lg border border-[#E6E5E0] bg-white px-2.5 text-[12.5px] font-medium text-[#3C3A35] outline-none transition-colors hover:border-[#CFCDC5] focus:border-[#D9621F] dark:border-[#2A2927] dark:bg-[#181715] dark:text-[#DDDAD2] dark:hover:border-[#3D3B37]"
                >
                  <option value="All">All Statuses</option>
                  {WORK_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {viewLevel === 'docs' && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#E6E5E0] bg-white px-2.5 text-[12px] font-medium text-[#3C3A35] transition-colors hover:bg-[#F2F1EC] dark:border-[#2A2927] dark:bg-[#181715] dark:text-[#DDDAD2] dark:hover:bg-[#232220]"
                  title="Capture site photo with camera"
                >
                  <Camera className="h-3.5 w-3.5 text-[#D9621F]" />
                  <span>Take Photo</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadZip}
                  disabled={isZipping || documents.length === 0}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#E6E5E0] bg-white px-2.5 text-[12px] font-medium text-[#3C3A35] transition-colors hover:bg-[#F2F1EC] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#2A2927] dark:bg-[#181715] dark:text-[#DDDAD2] dark:hover:bg-[#232220]"
                  title="Bundle documents into a ZIP archive"
                >
                  {isZipping ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <FolderArchive className="h-3.5 w-3.5 text-[#0F766E] dark:text-[#2DD4BF]" />
                  )}
                  <span>Download ZIP</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyDriveLink}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#E6E5E0] bg-white px-2.5 text-[12px] font-medium text-[#3C3A35] transition-colors hover:bg-[#F2F1EC] dark:border-[#2A2927] dark:bg-[#181715] dark:text-[#DDDAD2] dark:hover:bg-[#232220]"
                  title={
                    selectedWork?.driveId
                      ? 'Copy Google Drive folder link'
                      : 'Sync to Google Drive to copy folder link'
                  }
                >
                  <Link2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Copy Drive Link</span>
                </button>
              </div>
            )}
          </div>

          {/* Stage Filter Pill Bar (Work Documents View) */}
          {viewLevel === 'docs' && (
            <div className="mb-5 flex items-center gap-1.5 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setActiveStage('')}
                className={`shrink-0 rounded-full border px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                  activeStage === ''
                    ? 'border-[#1C1B18] bg-[#1C1B18] text-white dark:border-[#F4F3EF] dark:bg-[#F4F3EF] dark:text-[#121110]'
                    : 'border-[#E6E5E0] bg-white text-[#5A5852] hover:bg-[#F2F1EC] dark:border-[#2A2927] dark:bg-[#181715] dark:text-[#A5A39C] dark:hover:bg-[#232220]'
                }`}
              >
                All Stages
              </button>
              {MHADA_STAGE_TAGS.map((tag) => {
                const count = stageCounts[tag] || 0;
                const active = activeStage === tag;
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setActiveStage(active ? '' : tag)}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                      active
                        ? 'border-[#0F766E] bg-[#0F766E] text-white dark:border-[#2DD4BF] dark:bg-[#2DD4BF] dark:text-[#121110]'
                        : 'border-[#E6E5E0] bg-white text-[#5A5852] hover:bg-[#F2F1EC] dark:border-[#2A2927] dark:bg-[#181715] dark:text-[#A5A39C] dark:hover:bg-[#232220]'
                    }`}
                  >
                    <span>{tag}</span>
                    {count > 0 && (
                      <span
                        className={`text-[10.5px] tabular-nums ${
                          active ? 'opacity-85' : 'text-[#8A877F] dark:text-[#706E68]'
                        }`}
                      >
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
              {activeFilter !== DOC_CATEGORIES.ALL && (
                <button
                  type="button"
                  onClick={() => setActiveFilter(DOC_CATEGORIES.ALL)}
                  className="ml-1 shrink-0 rounded-full border border-[#D9621F]/30 bg-[#D9621F]/10 px-2.5 py-1 text-[11px] font-medium text-[#D9621F] hover:bg-[#D9621F]/15"
                >
                  Type: {activeFilter.toUpperCase()} ×
                </button>
              )}
            </div>
          )}

          {/* Active Card Grid */}
          {viewLevel === 'mla' && (
            <MlaGrid
              mlas={filteredMlas}
              worksByMla={counts.worksByMla}
              onOpenMla={handleOpenMla}
              onDeleteMla={(item) =>
                setDeleteTarget({
                  type: 'mla',
                  item,
                  title: `Delete "${item.name}"?`,
                  description:
                    'This removes the MLA folder along with all nested works and locally cached documents.',
                })
              }
              onAddMla={() => setShowAddMla(true)}
              hasSearch={Boolean(normalizedQuery)}
            />
          )}

          {viewLevel === 'work' && (
            <WorkGrid
              works={filteredWorks}
              docsByWork={counts.docsByWork}
              onOpenWork={(w) => handleOpenWork(w)}
              onDeleteWork={(item) =>
                setDeleteTarget({
                  type: 'work',
                  item,
                  title: `Delete work ${item.workId}?`,
                  description: `This removes "${item.workName}" and all documents stored inside it.`,
                })
              }
              onAddWork={() => setShowAddWork(true)}
              hasSearch={Boolean(normalizedQuery)}
              hasFilter={statusFilter !== 'All'}
            />
          )}

          {viewLevel === 'docs' && (
            <DocumentGrid
              documents={filteredDocuments}
              cachedMap={cachedMap}
              onOpenDoc={setViewerDoc}
              onUpdateStageTag={handleUpdateDocumentStageTag}
              onDeleteDoc={(item) =>
                setDeleteTarget({
                  type: 'doc',
                  item,
                  title: `Delete "${item.name}"?`,
                  description:
                    sessionMode === 'drive' && item.driveId
                      ? 'This removes the file from your local IndexedDB cache and moves it to Google Drive trash.'
                      : 'This permanently deletes the file from your local IndexedDB vault.',
                })
              }
              onUploadClick={() => setShowUploadModal(true)}
              hasSearch={Boolean(normalizedQuery)}
              activeFilter={activeFilter}
              activeStage={activeStage}
            />
          )}
        </main>

        {/* Drag-and-drop overlay inside Work Folder */}
        {isDragging && viewLevel === 'docs' && (
          <div className="pointer-events-none absolute inset-3 z-30 flex items-center justify-center rounded-2xl border-2 border-dashed border-[#D9621F] bg-[#F7F7F5]/95 dark:bg-[#121110]/95">
            <div className="flex flex-col items-center text-center">
              <Upload className="mb-2 h-7 w-7 text-[#D9621F]" />
              <p className="text-[14.5px] font-semibold text-[#1C1B18] dark:text-[#F4F3EF]">
                Drop files to upload to {selectedWork?.workId}
              </p>
              <p className="mt-0.5 text-[12px] text-[#7A776F] dark:text-[#8E8C85]">
                Supports multiple files · Stored in IndexedDB
                {sessionMode === 'drive'
                  ? isOnline
                    ? ' & mirrored to Drive'
                    : ' (queued for Drive sync)'
                  : ''}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Modals */}
      {showCommandPalette && (
        <CommandPalette
          onClose={() => setShowCommandPalette(false)}
          onJumpMla={handleOpenMla}
          onJumpWork={handleOpenWork}
          onJumpDoc={handleJumpDoc}
        />
      )}

      {showAddMla && (
        <AddMlaModal
          onClose={() => setShowAddMla(false)}
          onSubmit={handleCreateMla}
          isSubmitting={isSubmitting}
        />
      )}

      {showAddWork && selectedMla && (
        <AddWorkModal
          mlaName={selectedMla.name}
          onClose={() => setShowAddWork(false)}
          onSubmit={handleCreateWork}
          isSubmitting={isSubmitting}
        />
      )}

      {showUploadModal && selectedWork && (
        <UploadFilesModal
          workLabel={formatWorkFolderName(selectedWork.workId, selectedWork.workName)}
          onClose={() => setShowUploadModal(false)}
          onUpload={uploadFiles}
        />
      )}

      {showImportModal && (
        <ImportStructureModal
          defaultMlaName={selectedMla?.name || ''}
          onClose={() => setShowImportModal(false)}
          onImport={handleImportStructure}
        />
      )}

      {showVaultLockModal && (
        <VaultLockModal
          lockConfig={lockConfig}
          onConfigChange={(next) => {
            setLockConfig(next);
            if (!next?.enabled) setIsLocked(false);
          }}
          onLockNow={handleLockNow}
          onClose={() => setShowVaultLockModal(false)}
        />
      )}

      {deleteTarget && (
        <ConfirmDeleteModal
          title={deleteTarget.title}
          description={deleteTarget.description}
          onClose={() => setDeleteTarget(null)}
          onConfirm={handleConfirmDelete}
          isSubmitting={isSubmitting}
        />
      )}

      {viewerDoc && (
        <DocumentViewerModal
          doc={viewerDoc}
          accessToken={accessToken}
          onClose={() => setViewerDoc(null)}
          onBlobCached={handleBlobCached}
        />
      )}

      {/* Batch Progress Indicator */}
      {batchProgress && (
        <div className="fixed bottom-16 right-5 z-50 w-64 rounded-xl border border-[#E6E5E0] bg-white p-3 shadow-sm dark:border-[#2A2927] dark:bg-[#181715]">
          <div className="flex items-center justify-between gap-2 text-[12px]">
            <span className="truncate font-medium text-[#1C1B18] dark:text-[#F4F3EF]">
              {batchProgress.label}
            </span>
            <span className="shrink-0 tabular-nums text-[#7A776F] dark:text-[#8E8C85]">
              {batchProgress.current}/{batchProgress.total}
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#ECEBE6] dark:bg-[#2A2927]">
            <div
              className="h-full rounded-full bg-[#D9621F] transition-all duration-150"
              style={{
                width: `${Math.round((batchProgress.current / Math.max(batchProgress.total, 1)) * 100)}%`,
              }}
            />
          </div>
        </div>
      )}

      {/* Subtle Toast */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl border border-[#E6E5E0] bg-white px-3.5 py-2.5 text-[12.5px] font-medium text-[#1C1B18] shadow-sm dark:border-[#2A2927] dark:bg-[#181715] dark:text-[#F4F3EF]">
          {toast.type === 'error' ? (
            <AlertCircle className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0F766E] dark:text-[#2DD4BF]" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
