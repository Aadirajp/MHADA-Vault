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
} from 'lucide-react';
import { formatWorkFolderName } from '../utils.js';

export default function TopBar({
  viewLevel,
  selectedMla,
  selectedWork,
  searchQuery,
  onSearchChange,
  onBack,
  onGoRoot,
  onGoMla,
  onPrimaryAction,
  onOpenMobileSidebar,
  syncMode,
  isSyncing,
  onManualSync,
}) {
  const placeholder =
    viewLevel === 'mla'
      ? 'Search MLA...'
      : viewLevel === 'work'
        ? 'Search by Work Name or Work ID/Number...'
        : 'Search documents...';

  return (
    <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-[#E6E5E0] bg-white px-3 sm:px-5 lg:grid lg:grid-cols-[minmax(0,1.55fr)_minmax(240px,300px)_minmax(0,0.85fr)] dark:border-[#2A2927] dark:bg-[#181715]">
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

      {/* Center: Pill Search Bar */}
      <div className="hidden w-full max-w-[340px] justify-self-center md:block">
        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#8A877F] dark:text-[#787670]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={placeholder}
            className="h-9 w-full rounded-full border border-[#E6E5E0] bg-[#F7F7F5] pl-9 pr-8 text-[12.5px] text-[#1C1B18] placeholder-[#8A877F] outline-none transition-colors focus:border-[#D9621F]/60 focus:bg-white dark:border-[#2A2927] dark:bg-[#121110] dark:text-[#F4F3EF] dark:placeholder-[#706E68] dark:focus:border-[#D9621F]/70 dark:focus:bg-[#181715]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute right-2.5 flex h-4 w-4 items-center justify-center rounded-full text-[#8A877F] hover:bg-[#E6E5E0] hover:text-[#1C1B18] dark:hover:bg-[#2A2927] dark:hover:text-[#F4F3EF]"
              aria-label="Clear search"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      {/* Right: Sync Status + Secondary Action */}
      <div className="flex shrink-0 items-center justify-end gap-2">
        <div
          className="hidden items-center gap-1.5 rounded-full border border-[#E6E5E0] bg-[#F7F7F5] px-2.5 py-1 text-[11.5px] font-medium text-[#5A5852] sm:flex dark:border-[#2A2927] dark:bg-[#121110] dark:text-[#A5A39C]"
          title={
            syncMode === 'drive'
              ? 'IndexedDB local cache mirrored to Google Drive'
              : 'Stored locally on this device in IndexedDB'
          }
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              syncMode === 'drive'
                ? 'bg-[#0F766E] dark:bg-[#2DD4BF]'
                : 'bg-[#D9621F]'
            }`}
          />
          <span>{syncMode === 'drive' ? 'Local + Drive' : 'Local Mode'}</span>
          {syncMode === 'drive' && (
            <button
              type="button"
              onClick={onManualSync}
              disabled={isSyncing}
              className="ml-0.5 text-[#7A776F] transition-colors hover:text-[#1C1B18] disabled:opacity-50 dark:text-[#8E8C85] dark:hover:text-[#F4F3EF]"
              title="Sync with Google Drive"
              aria-label="Sync with Google Drive"
            >
              <RefreshCw className={`h-3 w-3 ${isSyncing ? 'animate-spin' : ''}`} />
            </button>
          )}
        </div>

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
