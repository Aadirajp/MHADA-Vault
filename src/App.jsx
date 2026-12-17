import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { Search, X, Upload, CheckCircle2, AlertCircle } from 'lucide-react';
import LoginScreen from './components/LoginScreen.jsx';
import Sidebar from './components/Sidebar.jsx';
import TopBar from './components/TopBar.jsx';
import { MlaGrid, WorkGrid, DocumentGrid } from './components/FolderGrid.jsx';
import { AddMlaModal, AddWorkModal, ConfirmDeleteModal } from './components/Modals.jsx';
import DocumentViewerModal from './components/DocumentViewerModal.jsx';
import {
  listMlas,
  saveMla,
  getMlaByDriveId,
  deleteMlaCascade,
  listWorksByMla,
  saveWork,
  getWorkByDriveId,
  deleteWorkCascade,
  listDocumentsByWork,
  saveDocument,
  getDocumentByDriveId,
  hasCachedBlob,
  deleteDocument,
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
  trashDriveFile,
} from './googleDrive.js';
import {
  DOC_CATEGORIES,
  classifyDocument,
  createId,
  formatWorkFolderName,
  parseWorkFolderName,
} from './utils.js';

const THEME_KEY = 'mhada-vault-theme';
const SESSION_MODE_KEY = 'mhada-vault-mode';

export default function App() {
  // Theme state (Light default)
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  // Auth state: null (login) | 'local' | 'drive'
  const [sessionMode, setSessionMode] = useState(() => {
    try {
      const saved = localStorage.getItem(SESSION_MODE_KEY);
      return saved === 'local' ? 'local' : null;
    } catch {
      return null;
    }
  });
  const [accessToken, setAccessToken] = useState(null);
  const [user, setUser] = useState(null);
  const [rootDriveId, setRootDriveId] = useState(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState('');

  // Navigation state
  const [selectedMla, setSelectedMla] = useState(null);
  const [selectedWork, setSelectedWork] = useState(null);
  const [activeFilter, setActiveFilter] = useState(DOC_CATEGORIES.ALL);
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // Data state
  const [mlas, setMlas] = useState([]);
  const [works, setWorks] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [cachedMap, setCachedMap] = useState({});
  const [counts, setCounts] = useState({ worksByMla: {}, docsByWork: {} });
  const [isSyncing, setIsSyncing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  // Modals & notifications
  const [showAddMla, setShowAddMla] = useState(false);
  const [showAddWork, setShowAddWork] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [viewerDoc, setViewerDoc] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toast, setToast] = useState(null);

  // PWA Install Prompt
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isInstalled, setIsInstalled] = useState(false);

  const fileInputRef = useRef(null);
  const toastTimerRef = useRef(null);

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

  // --- Google Drive Sync ---
  const syncDriveRoot = useCallback(
    async (token) => {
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
      if (!token || !mla?.driveId) return;
      setIsSyncing(true);
      try {
        const driveWorkFolders = await listDriveChildren(token, mla.driveId, {
          foldersOnly: true,
        });
        for (const wf of driveWorkFolders) {
          const existing = await getWorkByDriveId(wf.id);
          if (!existing) {
            const parsed = parseWorkFolderName(wf.name);
            await saveWork({
              id: createId('work'),
              mlaId: mla.id,
              workId: parsed.workId,
              workName: parsed.workName,
              folderName: wf.name,
              driveId: wf.id,
              createdAt: wf.modifiedTime ? new Date(wf.modifiedTime).getTime() : Date.now(),
              updatedAt: wf.modifiedTime ? new Date(wf.modifiedTime).getTime() : Date.now(),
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
      if (!token || !work?.driveId) return;
      setIsSyncing(true);
      try {
        const driveFiles = await listDriveChildren(token, work.driveId, {
          filesOnly: true,
        });
        for (const file of driveFiles) {
          const existing = await getDocumentByDriveId(file.id);
          if (!existing) {
            await saveDocument({
              id: createId('doc'),
              workDbId: work.id,
              mlaId: work.mlaId,
              name: file.name,
              mimeType: file.mimeType || 'application/octet-stream',
              size: Number(file.size) || 0,
              category: classifyDocument(file.name, file.mimeType),
              driveId: file.id,
              webViewLink: file.webViewLink || null,
              updatedAt: file.modifiedTime ? new Date(file.modifiedTime).getTime() : Date.now(),
            });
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
    if (!accessToken) return;
    if (viewLevel === 'mla') {
      await syncDriveRoot(accessToken);
    } else if (viewLevel === 'work' && selectedMla) {
      await syncDriveMla(accessToken, selectedMla);
    } else if (viewLevel === 'docs' && selectedWork) {
      await syncDriveWork(accessToken, selectedWork);
    }
    showToast('Synced with Google Drive.', 'success');
  };

  // --- Auth Handlers ---
  const handleGoogleSignIn = async () => {
    setIsSigningIn(true);
    setAuthError('');
    try {
      const { accessToken: token } = await requestGoogleAccessToken();
      setAccessToken(token);
      setSessionMode('drive');
      try {
        localStorage.removeItem(SESSION_MODE_KEY);
      } catch {
        // Ignore
      }
      const profile = await fetchGoogleUserProfile(token).catch(() => null);
      setUser(profile);
      await syncDriveRoot(token);
      showToast('Connected to Google Drive.', 'success');
    } catch (err) {
      setAuthError(err?.message || 'Google sign-in failed.');
      throw err;
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleLocalMode = () => {
    setAuthError('');
    setAccessToken(null);
    setUser(null);
    setSessionMode('local');
    try {
      localStorage.setItem(SESSION_MODE_KEY, 'local');
    } catch {
      // Ignore
    }
  };

  const handleSignOut = () => {
    if (accessToken) revokeGoogleToken(accessToken);
    setAccessToken(null);
    setUser(null);
    setRootDriveId(null);
    setSessionMode(null);
    setSelectedMla(null);
    setSelectedWork(null);
    setSearchQuery('');
    setActiveFilter(DOC_CATEGORIES.ALL);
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
  };

  const handleGoMla = () => {
    setSelectedWork(null);
    setSearchQuery('');
    setActiveFilter(DOC_CATEGORIES.ALL);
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
    if (accessToken && mla.driveId) {
      syncDriveMla(accessToken, mla);
    }
  };

  const handleOpenWork = (work) => {
    setSelectedWork(work);
    setSearchQuery('');
    setActiveFilter(DOC_CATEGORIES.ALL);
    if (accessToken && work.driveId) {
      syncDriveWork(accessToken, work);
    }
  };

  // --- CRUD Handlers ---
  const handleCreateMla = async (name) => {
    setIsSubmitting(true);
    try {
      let driveId = null;
      if (sessionMode === 'drive' && accessToken) {
        const rootId = rootDriveId || (await getMeta('rootDriveId')) || (await ensureRootVaultFolder(accessToken)).id;
        if (!rootDriveId) {
          setRootDriveId(rootId);
          await setMeta('rootDriveId', rootId);
        }
        const folder = await ensureSubFolder(accessToken, name, rootId);
        driveId = folder.id;
      }

      const record = {
        id: createId('mla'),
        name,
        driveId,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      await saveMla(record);
      await refreshMlas();
      showToast(`Created MLA folder "${name}".`, 'success');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateWork = async ({ workId, workName }) => {
    if (!selectedMla) return;
    setIsSubmitting(true);
    try {
      const folderName = formatWorkFolderName(workId, workName);
      let driveId = null;

      if (sessionMode === 'drive' && accessToken) {
        let mlaDriveId = selectedMla.driveId;
        if (!mlaDriveId) {
          const rootId = rootDriveId || (await getMeta('rootDriveId')) || (await ensureRootVaultFolder(accessToken)).id;
          const mlaFolder = await ensureSubFolder(accessToken, selectedMla.name, rootId);
          mlaDriveId = mlaFolder.id;
          const updatedMla = { ...selectedMla, driveId: mlaDriveId };
          await saveMla(updatedMla);
          setSelectedMla(updatedMla);
        }
        const workFolder = await ensureSubFolder(accessToken, folderName, mlaDriveId);
        driveId = workFolder.id;
      }

      const record = {
        id: createId('work'),
        mlaId: selectedMla.id,
        workId,
        workName,
        folderName,
        driveId,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      await saveWork(record);
      await refreshWorks(selectedMla.id);
      showToast(`Added work ${workId}.`, 'success');
    } finally {
      setIsSubmitting(false);
    }
  };

  const uploadFiles = useCallback(
    async (fileList) => {
      if (!selectedWork || !fileList?.length) return;
      const files = Array.from(fileList);
      setIsSyncing(true);

      let uploaded = 0;
      try {
        let workDriveId = selectedWork.driveId;

        if (sessionMode === 'drive' && accessToken && !workDriveId && selectedMla) {
          let mlaDriveId = selectedMla.driveId;
          if (!mlaDriveId) {
            const rootId =
              rootDriveId ||
              (await getMeta('rootDriveId')) ||
              (await ensureRootVaultFolder(accessToken)).id;
            const mlaFolder = await ensureSubFolder(accessToken, selectedMla.name, rootId);
            mlaDriveId = mlaFolder.id;
            const updatedMla = { ...selectedMla, driveId: mlaDriveId };
            await saveMla(updatedMla);
            setSelectedMla(updatedMla);
          }
          const workFolder = await ensureSubFolder(
            accessToken,
            selectedWork.folderName || formatWorkFolderName(selectedWork.workId, selectedWork.workName),
            mlaDriveId
          );
          workDriveId = workFolder.id;
          const updatedWork = { ...selectedWork, driveId: workDriveId };
          await saveWork(updatedWork);
          setSelectedWork(updatedWork);
        }

        for (const file of files) {
          let driveMeta = null;
          if (sessionMode === 'drive' && accessToken && workDriveId) {
            try {
              driveMeta = await uploadFileToDrive(accessToken, file, workDriveId);
            } catch (err) {
              showToast(`Saved "${file.name}" locally (Drive upload failed).`, 'error');
            }
          }

          const doc = {
            id: createId('doc'),
            workDbId: selectedWork.id,
            mlaId: selectedWork.mlaId,
            name: file.name,
            mimeType: file.type || driveMeta?.mimeType || 'application/octet-stream',
            size: file.size,
            category: classifyDocument(file.name, file.type || driveMeta?.mimeType),
            driveId: driveMeta?.id || null,
            webViewLink: driveMeta?.webViewLink || null,
            updatedAt: Date.now(),
          };
          await saveDocument(doc, file);
          uploaded += 1;
        }

        await refreshDocuments(selectedWork.id);
        if (uploaded > 0) {
          showToast(
            `Uploaded ${uploaded} ${uploaded === 1 ? 'document' : 'documents'}.`,
            'success'
          );
        }
      } finally {
        setIsSyncing(false);
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    },
    [selectedWork, selectedMla, sessionMode, accessToken, rootDriveId, refreshDocuments, showToast]
  );

  const handlePrimaryAction = () => {
    if (viewLevel === 'mla') {
      setShowAddMla(true);
    } else if (viewLevel === 'work') {
      setShowAddWork(true);
    } else {
      fileInputRef.current?.click();
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsSubmitting(true);
    try {
      const { type, item } = deleteTarget;
      if (sessionMode === 'drive' && accessToken && item.driveId) {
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

  // --- Filtered Lists & Category Counts ---
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredMlas = useMemo(() => {
    if (!normalizedQuery) return mlas;
    return mlas.filter((m) => m.name.toLowerCase().includes(normalizedQuery));
  }, [mlas, normalizedQuery]);

  const filteredWorks = useMemo(() => {
    if (!normalizedQuery) return works;
    return works.filter(
      (w) =>
        (w.workId || '').toLowerCase().includes(normalizedQuery) ||
        (w.workName || '').toLowerCase().includes(normalizedQuery)
    );
  }, [works, normalizedQuery]);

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

  const filteredDocuments = useMemo(() => {
    return documents.filter((d) => {
      if (activeFilter !== DOC_CATEGORIES.ALL && d.category !== activeFilter) {
        return false;
      }
      if (normalizedQuery && !d.name.toLowerCase().includes(normalizedQuery)) {
        return false;
      }
      return true;
    });
  }, [documents, activeFilter, normalizedQuery]);

  // --- Render Login Screen ---
  if (!sessionMode) {
    return (
      <LoginScreen
        onGoogleSignIn={handleGoogleSignIn}
        onLocalMode={handleLocalMode}
        isSigningIn={isSigningIn}
        authError={authError}
      />
    );
  }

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
      {/* Hidden File Upload Input */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => uploadFiles(e.target.files)}
      />

      {/* Sidebar */}
      <Sidebar
        viewLevel={viewLevel}
        activeFilter={activeFilter}
        onSelectFilter={setActiveFilter}
        categoryCounts={categoryCounts}
        onGoRoot={handleGoRoot}
        onPrimaryAction={handlePrimaryAction}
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
          onBack={handleBack}
          onGoRoot={handleGoRoot}
          onGoMla={handleGoMla}
          onPrimaryAction={handlePrimaryAction}
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
          syncMode={sessionMode}
          isSyncing={isSyncing}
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

          {/* Section Heading */}
          <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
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
              {viewLevel === 'docs' && activeFilter !== DOC_CATEGORIES.ALL && (
                <p className="mt-0.5 text-[12px] text-[#7A776F] dark:text-[#8E8C85]">
                  Filtered by{' '}
                  <button
                    type="button"
                    onClick={() => setActiveFilter(DOC_CATEGORIES.ALL)}
                    className="font-medium text-[#0F766E] hover:underline dark:text-[#2DD4BF]"
                  >
                    {activeFilter.toUpperCase()} (clear)
                  </button>
                </p>
              )}
            </div>

            <span className="text-[12.5px] tabular-nums text-[#7A776F] dark:text-[#8E8C85]">
              {sectionMeta}
            </span>
          </div>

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
              onOpenWork={handleOpenWork}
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
            />
          )}

          {viewLevel === 'docs' && (
            <DocumentGrid
              documents={filteredDocuments}
              cachedMap={cachedMap}
              onOpenDoc={setViewerDoc}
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
              onUploadClick={() => fileInputRef.current?.click()}
              hasSearch={Boolean(normalizedQuery)}
              activeFilter={activeFilter}
            />
          )}
        </main>

        {/* Drag-and-drop overlay inside Work Folder */}
        {isDragging && viewLevel === 'docs' && (
          <div className="pointer-events-none absolute inset-3 z-30 flex items-center justify-center rounded-2xl border-2 border-dashed border-[#D9621F] bg-[#F7F7F5]/90 dark:bg-[#121110]/90">
            <div className="flex flex-col items-center text-center">
              <Upload className="mb-2 h-7 w-7 text-[#D9621F]" />
              <p className="text-[14px] font-semibold text-[#1C1B18] dark:text-[#F4F3EF]">
                Drop files to upload
              </p>
              <p className="mt-0.5 text-[12px] text-[#7A776F] dark:text-[#8E8C85]">
                Stored in IndexedDB{sessionMode === 'drive' ? ' & mirrored to Drive' : ''}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Modals */}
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
