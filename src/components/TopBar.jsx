import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Search,
  Plus,
  Upload,
  Menu,
  X,
  RefreshCw,
  WifiOff,
} from 'lucide-react';
import { formatWorkFolderName } from '../utils.js';

export default function TopBar({
  viewLevel,
  selectedMla,
  selectedWork,
  searchQuery,
  onSearchChange,
  onOpenCommandPalette,
  onBack,
  onGoRoot,
  onGoMla,
  onPrimaryAction,
  onOpenMobileSidebar,
  syncMode,
  hasDriveToken,
  isOnline,
  isSyncing,
  pendingCount,
  onManualSync,
}) {
  const placeholder =
    viewLevel === 'mla'
      ? 'Search MLA...'
      : viewLevel === 'work'
        ? 'Search Work Name or ID...'
        : 'Search documents...';

  const isMac =
    typeof navigator !== 'undefined' && /mac|iphone|ipad/i.test(navigator.platform || '');

  return (
    <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-[#E6E5E0] bg-white px-3 sm:px-5 lg:grid lg:grid-cols-[minmax(0,1.4fr)_minmax(250px,320px)_minmax(0,1fr)] dark:border-[#2A2927] dark:bg-[#181715]">
      {/* Left: Mobile Menu + Back + Breadcrumbs */}
      <div className="flex min-w-0 items-center gap-2">
        <button
          type="button"
          onClick={onOpenMobileSidebar}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#5A5852] hover:bg-[#F2F1EC] lg:hidden dark:text-[#A5A39C] dark:hover:bg-[#252422]"
          aria-label="Open menu"
        >
          <Menu className="h-4 w-4" />
        </button>

        {viewLevel !== 'mla' && (
          <button
            type="button"
            onClick={onBack}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E6E5E0] bg-[#F7F7F5] text-[#4B4944] transition-colors hover:bg-[#EEEDE8] dark:border-[#2A2927] dark:bg-[#121110] dark:text-[#C5C3BC] dark:hover:bg-[#252422]"
            title="Go back"
            aria-label="Go back"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        )}

        <nav
          aria-label="Breadcrumb"
          className="flex min-w-0 items-center gap-1 text-[13px]"
        >
          <button
            type="button"
            onClick={onGoRoot}
            className={`shrink-0 rounded px-1.5 py-0.5 transition-colors ${
              viewLevel === 'mla'
                ? 'font-semibold text-[#1C1B18] dark:text-[#F4F3EF]'
                : 'text-[#7A776F] hover:bg-[#F2F1EC] hover:text-[#1C1B18] dark:text-[#8E8C85] dark:hover:bg-[#252422] dark:hover:text-[#F4F3EF]'
            }`}
          >
            MHADA Vault
          </button>

          {selectedMla && (
            <>
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#B3B0A8] dark:text-[#57554F]" />
              <button
                type="button"
                onClick={onGoMla}
                className={`min-w-0 truncate rounded px-1.5 py-0.5 transition-colors ${
                  viewLevel === 'work'
                    ? 'font-semibold text-[#1C1B18] dark:text-[#F4F3EF]'
                    : 'shrink-0 text-[#7A776F] hover:bg-[#F2F1EC] hover:text-[#1C1B18] dark:text-[#8E8C85] dark:hover:bg-[#252422] dark:hover:text-[#F4F3EF]'
                }`}
              >
                {selectedMla.name}
              </button>
            </>
          )}

          {selectedWork && (
            <>
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#B3B0A8] dark:text-[#57554F]" />
              <span className="min-w-0 truncate px-1.5 py-0.5 font-semibold text-[#1C1B18] dark:text-[#F4F3EF]">
                {formatWorkFolderName(selectedWork.workId, selectedWork.workName)}
              </span>
            </>
          )}
        </nav>
      </div>

      {/* Center: Pill Search Bar with Cmd/Ctrl+K trigger */}
      <div className="hidden w-full max-w-[320px] justify-self-center md:block">
        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#8A877F] dark:text-[#787670]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={placeholder}
            className="h-9 w-full rounded-full border border-[#E6E5E0] bg-[#F7F7F5] pl-9 pr-14 text-[12.5px] text-[#1C1B18] placeholder-[#8A877F] outline-none transition-colors focus:border-[#D9621F]/60 focus:bg-white dark:border-[#2A2927] dark:bg-[#121110] dark:text-[#F4F3EF] dark:placeholder-[#706E68] dark:focus:border-[#D9621F]/70 dark:focus:bg-[#181715]"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute right-2.5 flex h-4 w-4 items-center justify-center rounded-full text-[#8A877F] hover:bg-[#E6E5E0] hover:text-[#1C1B18] dark:hover:bg-[#2A2927] dark:hover:text-[#F4F3EF]"
              aria-label="Clear search"
            >
              <X className="h-3 w-3" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenCommandPalette}
              title="Open global instant search"
              className="absolute right-2 rounded-md border border-[#E0DFDA] bg-white px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#7A776F] transition-colors hover:border-[#C7C5BC] hover:text-[#1C1B18] dark:border-[#2E2D2A] dark:bg-[#181715] dark:text-[#8E8C85] dark:hover:border-[#44423D] dark:hover:text-[#F4F3EF]"
            >
              {isMac ? '⌘K' : 'Ctrl K'}
            </button>
          )}
        </div>
      </div>

      {/* Right: Sync Status + Sync Now + Secondary Action */}
      <div className="flex shrink-0 items-center justify-end gap-2">
        <button
          type="button"
          onClick={onOpenCommandPalette}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E6E5E0] bg-[#F7F7F5] text-[#5A5852] md:hidden dark:border-[#2A2927] dark:bg-[#121110] dark:text-[#A5A39C]"
          aria-label="Global search"
        >
          <Search className="h-3.5 w-3.5" />
        </button>

        {!isOnline && (
          <div
            className="hidden items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-800 sm:flex dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-300"
            title="You are offline. Changes are queued in IndexedDB."
          >
            <WifiOff className="h-3 w-3" />
            <span>Offline</span>
          </div>
        )}

        <div
          className="hidden items-center gap-1.5 rounded-full border border-[#E6E5E0] bg-[#F7F7F5] px-2.5 py-1 text-[11.5px] font-medium text-[#5A5852] sm:flex dark:border-[#2A2927] dark:bg-[#121110] dark:text-[#A5A39C]"
          title={
            syncMode === 'drive' && hasDriveToken
              ? 'Single vault synced with Google Drive and cached offline'
              : syncMode === 'drive'
                ? 'Signed in (15-day session). Click Sync Now to refresh Google Drive token.'
                : 'Single vault cached offline on this device'
          }
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              pendingCount > 0
                ? 'bg-amber-500'
                : syncMode === 'drive' && hasDriveToken
                  ? 'bg-[#0F766E] dark:bg-[#2DD4BF]'
                  : syncMode === 'drive'
                    ? 'bg-amber-500'
                    : 'bg-[#D9621F]'
            }`}
          />
          <span>
            {syncMode === 'drive' && hasDriveToken
              ? 'Drive Synced'
              : syncMode === 'drive'
                ? 'Sync Paused'
                : 'Offline'}
          </span>
        </div>

        {syncMode === 'drive' && (
          <button
            type="button"
            onClick={onManualSync}
            disabled={isSyncing}
            title={
              !hasDriveToken
                ? 'Reconnect Google Drive (keeps your 15-day vault session active)'
                : pendingCount > 0
                  ? `Sync ${pendingCount} queued item(s) to Google Drive`
                  : 'Sync now with Google Drive'
            }
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[12px] font-medium transition-colors disabled:opacity-60 ${
              pendingCount > 0 || (!hasDriveToken && isOnline)
                ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300'
                : 'border-[#E6E5E0] bg-white text-[#4B4944] hover:bg-[#F7F7F5] dark:border-[#2A2927] dark:bg-[#121110] dark:text-[#C5C3BC] dark:hover:bg-[#201F1D]'
            }`}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            <span className="hidden xl:inline">
              {!hasDriveToken && isOnline ? 'Reconnect' : 'Sync Now'}
            </span>
            {pendingCount > 0 && (
              <span className="rounded-full bg-amber-600 px-1.5 py-0 text-[10px] font-semibold tabular-nums text-white dark:bg-amber-500 dark:text-[#121110]">
                {pendingCount}
              </span>
            )}
          </button>
        )}

        <button
          type="button"
          onClick={onPrimaryAction}
          className="flex h-8 items-center gap-1.5 rounded-lg border border-[#E6E5E0] bg-white px-2.5 text-[12.5px] font-medium text-[#2E2C28] transition-colors hover:bg-[#F7F7F5] dark:border-[#2A2927] dark:bg-[#121110] dark:text-[#EAE8E1] dark:hover:bg-[#201F1D]"
        >
          {viewLevel === 'docs' ? (
            <>
              <Upload className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Upload</span>
            </>
          ) : (
            <>
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">New</span>
            </>
          )}
        </button>
      </div>
    </header>
  );
}
