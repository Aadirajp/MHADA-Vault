import React from 'react';
import {
  FolderOpen,
  FileText,
  FileSpreadsheet,
  Image as ImageIcon,
  File,
  Files,
  Plus,
  Upload,
  Sun,
  Moon,
  Download,
  LogOut,
  X,
  FileJson2,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { DOC_CATEGORIES } from '../utils.js';

const FILTER_ITEMS = [
  { id: DOC_CATEGORIES.ALL, label: 'All Documents', icon: Files },
  { id: DOC_CATEGORIES.PDF, label: 'PDFs', icon: FileText },
  { id: DOC_CATEGORIES.EXCEL, label: 'Excel Sheets', icon: FileSpreadsheet },
  { id: DOC_CATEGORIES.IMAGE, label: 'Images', icon: ImageIcon },
  { id: DOC_CATEGORIES.OTHER, label: 'Other Files', icon: File },
];

export default function Sidebar({
  viewLevel,
  activeFilter,
  onSelectFilter,
  categoryCounts,
  onGoRoot,
  onPrimaryAction,
  onOpenImport,
  lockEnabled,
  onOpenVaultLock,
  theme,
  onToggleTheme,
  canInstall,
  onInstallApp,
  isInstalled,
  onSignOut,
  mobileOpen,
  onCloseMobile,
  user,
  syncMode,
  sessionDaysLeft,
}) {
  const primaryLabel =
    viewLevel === 'mla' ? 'Add MLA' : viewLevel === 'work' ? 'Add Work' : 'Upload File';
  const PrimaryIcon = viewLevel === 'docs' ? Upload : Plus;
  const inWorkFolder = viewLevel === 'docs';

  const content = (
    <aside className="flex h-full w-60 flex-col border-r border-[#E6E5E0] bg-white dark:border-[#2A2927] dark:bg-[#181715]">
      {/* Brand Header */}
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-[#E6E5E0] px-4 dark:border-[#2A2927]">
        <button
          type="button"
          onClick={() => {
            onGoRoot();
            onCloseMobile();
          }}
          className="flex min-w-0 items-center gap-2.5 text-left"
        >
          <div className="h-8 w-8 shrink-0 overflow-hidden rounded-lg border border-[#E6E5E0] bg-[#F7F7F5] dark:border-[#2A2927]">
            <img
              src="/mhada-vault-icon.png"
              alt="MHADA Vault"
              className="h-full w-full scale-[1.35] object-cover"
            />
          </div>
          <div className="min-w-0">
            <div className="truncate text-[13.5px] font-semibold leading-tight text-[#1C1B18] dark:text-[#F4F3EF]">
              MHADA Vault
            </div>
            <div className="truncate text-[11px] leading-tight text-[#7D7A72] dark:text-[#8E8C85]">
              Document Archive
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          className="flex h-7 w-7 items-center justify-center rounded-lg text-[#6E6C66] hover:bg-[#F2F1EC] lg:hidden dark:text-[#9C9A94] dark:hover:bg-[#232220]"
          aria-label="Close sidebar"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Primary Action */}
      <div className="p-3.5 pb-2">
        <button
          type="button"
          onClick={() => {
            onPrimaryAction();
            onCloseMobile();
          }}
          className="flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-[#D9621F] px-3 text-[13px] font-medium text-white transition-colors hover:bg-[#C25418]"
        >
          <PrimaryIcon className="h-4 w-4 stroke-[2.2]" />
          <span>{primaryLabel}</span>
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-2">
        <div className="space-y-0.5">
          <button
            type="button"
            onClick={() => {
              onGoRoot();
              onCloseMobile();
            }}
            className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors ${
              viewLevel === 'mla'
                ? 'bg-[#F2F1EC] text-[#1C1B18] dark:bg-[#252422] dark:text-[#F4F3EF]'
                : 'text-[#5A5852] hover:bg-[#F7F7F5] hover:text-[#1C1B18] dark:text-[#A5A39C] dark:hover:bg-[#201F1D] dark:hover:text-[#F4F3EF]'
            }`}
          >
            <FolderOpen className="h-4 w-4 shrink-0 text-[#D9621F]" />
            <span className="truncate">All MLAs</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onOpenImport();
              onCloseMobile();
            }}
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-[#5A5852] transition-colors hover:bg-[#F7F7F5] hover:text-[#1C1B18] dark:text-[#A5A39C] dark:hover:bg-[#201F1D] dark:hover:text-[#F4F3EF]"
          >
            <FileJson2 className="h-4 w-4 shrink-0 text-[#0F766E] dark:text-[#2DD4BF]" />
            <span className="truncate">Import Structure</span>
          </button>
        </div>

        {/* Classification Filters */}
        <div className="mt-5">
          <div className="px-2.5 pb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-[#908D85] dark:text-[#706E68]">
            Classification
          </div>
          <div className="space-y-0.5">
            {FILTER_ITEMS.map(({ id, label, icon: Icon }) => {
              const isActive = inWorkFolder && activeFilter === id;
              const count = inWorkFolder ? categoryCounts[id] ?? 0 : null;
              return (
                <button
                  key={id}
                  type="button"
                  disabled={!inWorkFolder}
                  onClick={() => {
                    onSelectFilter(id);
                    onCloseMobile();
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-[13px] transition-colors ${
                    !inWorkFolder
                      ? 'cursor-default text-[#A8A59D] dark:text-[#55534E]'
                      : isActive
                        ? 'bg-[#F2F1EC] font-medium text-[#1C1B18] dark:bg-[#252422] dark:text-[#F4F3EF]'
                        : 'text-[#5A5852] hover:bg-[#F7F7F5] hover:text-[#1C1B18] dark:text-[#A5A39C] dark:hover:bg-[#201F1D] dark:hover:text-[#F4F3EF]'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <Icon
                      className={`h-3.5 w-3.5 shrink-0 ${
                        isActive ? 'text-[#0F766E] dark:text-[#2DD4BF]' : 'opacity-75'
                      }`}
                    />
                    <span className="truncate">{label}</span>
                  </span>
                  {count !== null && (
                    <span
                      className={`ml-2 text-[11px] tabular-nums ${
                        isActive
                          ? 'font-medium text-[#1C1B18] dark:text-[#F4F3EF]'
                          : 'text-[#8F8C84] dark:text-[#706E68]'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          {!inWorkFolder && (
            <p className="mt-2 px-2.5 text-[11px] leading-snug text-[#9A978F] dark:text-[#63615C]">
              Open a work folder to filter documents by type.
            </p>
          )}
        </div>
      </nav>

      {/* Bottom Controls */}
      <div className="shrink-0 border-t border-[#E6E5E0] p-2.5 dark:border-[#2A2927]">
        {user?.email && syncMode === 'drive' && (
          <div className="mb-1.5 flex items-center justify-between gap-2 px-2.5 py-1 text-[11px] text-[#7D7A72] dark:text-[#8E8C85]">
            <span className="truncate">{user.email}</span>
            {sessionDaysLeft > 0 && (
              <span
                className="shrink-0 tabular-nums text-[#0F766E] dark:text-[#2DD4BF]"
                title="Auto-logout after 15 days from Google Sign-In"
              >
                {sessionDaysLeft}d left
              </span>
            )}
          </div>
        )}

        <div className="space-y-0.5">
          <button
            type="button"
            onClick={() => {
              onOpenVaultLock();
              onCloseMobile();
            }}
            className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium text-[#5A5852] transition-colors hover:bg-[#F7F7F5] hover:text-[#1C1B18] dark:text-[#A5A39C] dark:hover:bg-[#201F1D] dark:hover:text-[#F4F3EF]"
          >
            <span className="flex items-center gap-2.5">
              {lockEnabled ? (
                <ShieldCheck className="h-3.5 w-3.5 text-[#0F766E] dark:text-[#2DD4BF]" />
              ) : (
                <Lock className="h-3.5 w-3.5" />
              )}
              <span>Vault Lock</span>
            </span>
            {lockEnabled && (
              <span className="rounded border border-[#0F766E]/25 bg-[#0F766E]/10 px-1.5 py-0.5 text-[10px] font-medium text-[#0F766E] dark:border-[#2DD4BF]/25 dark:bg-[#0F766E]/20 dark:text-[#2DD4BF]">
                On
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium text-[#5A5852] transition-colors hover:bg-[#F7F7F5] hover:text-[#1C1B18] dark:text-[#A5A39C] dark:hover:bg-[#201F1D] dark:hover:text-[#F4F3EF]"
          >
            <span className="flex items-center gap-2.5">
              {theme === 'dark' ? (
                <Sun className="h-3.5 w-3.5 text-[#D9621F]" />
              ) : (
                <Moon className="h-3.5 w-3.5" />
              )}
              <span>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
            </span>
            <span className="rounded border border-[#E6E5E0] px-1.5 py-0.5 text-[10px] font-medium text-[#7D7A72] dark:border-[#2A2927] dark:text-[#8E8C85]">
              {theme === 'dark' ? 'Dark' : 'Light'}
            </span>
          </button>

          {!isInstalled && (
            <button
              type="button"
              onClick={onInstallApp}
              disabled={!canInstall}
              title={
                canInstall
                  ? 'Install MHADA Vault on this device'
                  : 'Use your browser menu ("Add to Home Screen" or "Install app")'
              }
              className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium transition-colors ${
                canInstall
                  ? 'text-[#0F766E] hover:bg-[#0F766E]/10 dark:text-[#2DD4BF] dark:hover:bg-[#2DD4BF]/10'
                  : 'cursor-default text-[#A5A29A] dark:text-[#5F5D57]'
              }`}
            >
              <Download className="h-3.5 w-3.5" />
              <span>Install App</span>
            </button>
          )}

          <button
            type="button"
            onClick={onSignOut}
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium text-[#5A5852] transition-colors hover:bg-red-50 hover:text-red-700 dark:text-[#A5A39C] dark:hover:bg-red-500/10 dark:hover:text-red-400"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <div className="hidden h-full shrink-0 lg:block">{content}</div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/35"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
}
