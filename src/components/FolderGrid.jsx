import React from 'react';
import {
  Folder,
  FileText,
  FileSpreadsheet,
  Image as ImageIcon,
  File,
  Trash2,
  HardDrive,
  Cloud,
  Plus,
  Upload,
  Tag,
  Clock,
} from 'lucide-react';
import {
  DOC_CATEGORIES,
  MHADA_STAGE_TAGS,
  formatBytes,
  getFileExtension,
  getCategoryLabel,
  formatDateShort,
  getWorkStatusStyles,
} from '../utils.js';

export function FileTypeBadge({ category, size = 'md' }) {
  const iconClass = size === 'sm' ? 'h-4 w-4' : 'h-5 w-5';
  const boxClass = size === 'sm' ? 'h-8 w-8 rounded-lg' : 'h-10 w-10 rounded-xl';

  if (category === DOC_CATEGORIES.PDF) {
    return (
      <div
        className={`flex shrink-0 items-center justify-center border border-red-200/70 bg-red-50 text-red-600 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400 ${boxClass}`}
      >
        <FileText className={iconClass} />
      </div>
    );
  }
  if (category === DOC_CATEGORIES.EXCEL) {
    return (
      <div
        className={`flex shrink-0 items-center justify-center border border-emerald-200/70 bg-emerald-50 text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-400 ${boxClass}`}
      >
        <FileSpreadsheet className={iconClass} />
      </div>
    );
  }
  if (category === DOC_CATEGORIES.IMAGE) {
    return (
      <div
        className={`flex shrink-0 items-center justify-center border border-sky-200/70 bg-sky-50 text-sky-700 dark:border-sky-500/20 dark:bg-sky-500/10 dark:text-sky-400 ${boxClass}`}
      >
        <ImageIcon className={iconClass} />
      </div>
    );
  }
  return (
    <div
      className={`flex shrink-0 items-center justify-center border border-[#E2E1DC] bg-[#F2F1EC] text-[#5F5D57] dark:border-[#302F2C] dark:bg-[#232220] dark:text-[#A5A39C] ${boxClass}`}
    >
      <File className={iconClass} />
    </div>
  );
}

function PendingSyncBadge() {
  return (
    <span
      className="inline-flex shrink-0 items-center gap-1 rounded-md border border-amber-200/80 bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-300"
      title="Queued offline — will sync to Google Drive automatically when online"
    >
      <Clock className="h-2.5 w-2.5" />
      Pending Sync
    </span>
  );
}

function EmptyState({ icon: Icon, title, description, actionLabel, onAction }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D8D6CF] bg-white/60 px-6 py-16 text-center dark:border-[#2F2E2B] dark:bg-[#181715]/60">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-[#E6E5E0] bg-[#F7F7F5] text-[#8A877F] dark:border-[#2A2927] dark:bg-[#121110] dark:text-[#787670]">
        <Icon className="h-5 w-5" />
      </div>
      <h3 className="text-[14.5px] font-semibold text-[#1C1B18] dark:text-[#F4F3EF]">
        {title}
      </h3>
      <p className="mt-1 max-w-sm text-[13px] leading-relaxed text-[#7A776F] dark:text-[#8E8C85]">
        {description}
      </p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#D9621F] px-4 text-[13px] font-medium text-white transition-colors hover:bg-[#C25418]"
        >
          {actionLabel === 'Upload File' ? (
            <Upload className="h-3.5 w-3.5" />
          ) : (
            <Plus className="h-4 w-4" />
          )}
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function MlaGrid({ mlas, worksByMla, onOpenMla, onDeleteMla, onAddMla, hasSearch }) {
  if (mlas.length === 0) {
    return (
      <EmptyState
        icon={Folder}
        title={hasSearch ? 'No matching MLAs' : 'No MLA folders yet'}
        description={
          hasSearch
            ? 'Try a different name or clear the search filter.'
            : 'Create an MLA folder to start organizing MHADA works and sanction documents.'
        }
        actionLabel={hasSearch ? null : 'Add MLA'}
        onAction={onAddMla}
      />
    );
  }

  return (
    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
      {mlas.map((mla) => {
        const count = worksByMla[mla.id] || 0;
        return (
          <div
            key={mla.id}
            role="button"
            tabIndex={0}
            onClick={() => onOpenMla(mla)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onOpenMla(mla);
              }
            }}
            className="group relative flex cursor-pointer flex-col justify-between rounded-xl border border-[#E6E5E0] bg-white p-4 text-left transition-colors hover:border-[#CFCDC5] hover:bg-[#FCFCFA] focus:outline-none focus:ring-2 focus:ring-[#D9621F]/30 dark:border-[#2A2927] dark:bg-[#181715] dark:hover:border-[#3D3B37] dark:hover:bg-[#1D1C1A]"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#D9621F]/15 bg-[#D9621F]/10 text-[#D9621F] dark:border-[#D9621F]/25 dark:bg-[#D9621F]/15">
                <Folder className="h-5 w-5 fill-[#D9621F]/20" />
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteMla(mla);
                }}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-[#9A978F] opacity-0 transition-opacity hover:bg-red-50 hover:text-red-600 focus:opacity-100 group-hover:opacity-100 dark:hover:bg-red-500/10 dark:hover:text-red-400"
                title={`Delete ${mla.name}`}
                aria-label={`Delete ${mla.name}`}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="mt-4 min-w-0">
              <h3 className="truncate text-[14px] font-semibold text-[#1C1B18] dark:text-[#F4F3EF]">
                {mla.name}
              </h3>
              <div className="mt-1.5 flex items-center justify-between gap-2 text-[12px] text-[#7A776F] dark:text-[#8E8C85]">
                <span className="tabular-nums">
                  {count} {count === 1 ? 'work' : 'works'}
                </span>
                {mla.pendingSync ? (
                  <PendingSyncBadge />
                ) : mla.driveId ? (
                  <Cloud
                    className="h-3.5 w-3.5 text-[#0F766E] dark:text-[#2DD4BF]"
                    title="Synced to Drive"
                  />
                ) : null}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function WorkGrid({
  works,
  docsByWork,
  onOpenWork,
  onDeleteWork,
  onAddWork,
  hasSearch,
  hasFilter,
}) {
  if (works.length === 0) {
    return (
      <EmptyState
        icon={Folder}
        title={hasSearch || hasFilter ? 'No matching works' : 'No work folders yet'}
        description={
          hasSearch || hasFilter
            ? 'No works matched your current search or status filter.'
            : 'Add a work with its Work ID / Number and Name of Work to file documents.'
        }
        actionLabel={hasSearch || hasFilter ? null : 'Add Work'}
        onAction={onAddWork}
      />
    );
  }

  return (
    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
      {works.map((work) => {
        const count = docsByWork[work.id] || 0;
        const status = work.status || 'Sanctioned';
        return (
          <div
            key={work.id}
            role="button"
            tabIndex={0}
            onClick={() => onOpenWork(work)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onOpenWork(work);
              }
            }}
            className="group relative flex cursor-pointer flex-col justify-between rounded-xl border border-[#E6E5E0] bg-white p-4 text-left transition-colors hover:border-[#CFCDC5] hover:bg-[#FCFCFA] focus:outline-none focus:ring-2 focus:ring-[#D9621F]/30 dark:border-[#2A2927] dark:bg-[#181715] dark:hover:border-[#3D3B37] dark:hover:bg-[#1D1C1A]"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#0F766E]/15 bg-[#0F766E]/10 text-[#0F766E] dark:border-[#2DD4BF]/25 dark:bg-[#0F766E]/20 dark:text-[#2DD4BF]">
                <Folder className="h-5 w-5 fill-[#0F766E]/15 dark:fill-[#2DD4BF]/15" />
              </div>

              <div className="flex items-center gap-1">
                <span
                  className={`rounded-md border px-1.5 py-0.5 text-[10.5px] font-medium ${getWorkStatusStyles(status)}`}
                >
                  {status}
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteWork(work);
                  }}
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-[#9A978F] opacity-0 transition-opacity hover:bg-red-50 hover:text-red-600 focus:opacity-100 group-hover:opacity-100 dark:hover:bg-red-500/10 dark:hover:text-red-400"
                  title={`Delete ${work.workId}`}
                  aria-label={`Delete ${work.workId}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="mt-4 min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-block max-w-full truncate rounded-md border border-[#E6E5E0] bg-[#F7F7F5] px-1.5 py-0.5 font-mono text-[11px] font-medium text-[#4B4944] dark:border-[#2E2D2A] dark:bg-[#121110] dark:text-[#C5C3BC]">
                  {work.workId}
                </span>
                {work.financialYear && (
                  <span className="text-[11px] tabular-nums text-[#8A877F] dark:text-[#787670]">
                    FY {work.financialYear}
                  </span>
                )}
              </div>

              <h3 className="mt-2 line-clamp-2 text-[13.5px] font-semibold leading-snug text-[#1C1B18] dark:text-[#F4F3EF]">
                {work.workName}
              </h3>

              {work.estimatedCost && (
                <p className="mt-1 text-[12px] font-medium tabular-nums text-[#5A5852] dark:text-[#B3B0A8]">
                  Est. {work.estimatedCost}
                </p>
              )}

              <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[#F0EFEA] pt-2 text-[11.5px] text-[#7A776F] dark:border-[#242320] dark:text-[#8E8C85]">
                <span className="tabular-nums">
                  {count} {count === 1 ? 'document' : 'documents'}
                </span>
                {work.pendingSync ? (
                  <PendingSyncBadge />
                ) : work.driveId ? (
                  <Cloud
                    className="h-3.5 w-3.5 text-[#0F766E] dark:text-[#2DD4BF]"
                    title="Synced to Drive"
                  />
                ) : null}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function DocumentGrid({
  documents,
  cachedMap,
  onOpenDoc,
  onDeleteDoc,
  onUpdateStageTag,
  onUploadClick,
  hasSearch,
  activeFilter,
  activeStage,
}) {
  if (documents.length === 0) {
    const filtered =
      hasSearch || activeFilter !== DOC_CATEGORIES.ALL || Boolean(activeStage);
    return (
      <EmptyState
        icon={FileText}
        title={filtered ? 'No matching documents' : 'This work folder is empty'}
        description={
          filtered
            ? 'No documents match your active filter, stage tag, or search term.'
            : 'Upload PDFs, Excel sheets, site images, or supporting records. You can also drag and drop multiple files directly here.'
        }
        actionLabel={filtered ? null : 'Upload File'}
        onAction={onUploadClick}
      />
    );
  }

  return (
    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
      {documents.map((doc) => {
        const isCached = Boolean(cachedMap[doc.id]);
        const ext = getFileExtension(doc.name);
        return (
          <div
            key={doc.id}
            role="button"
            tabIndex={0}
            onClick={() => onOpenDoc(doc)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onOpenDoc(doc);
              }
            }}
            className="group relative flex cursor-pointer flex-col justify-between rounded-xl border border-[#E6E5E0] bg-white p-4 text-left transition-colors hover:border-[#CFCDC5] hover:bg-[#FCFCFA] focus:outline-none focus:ring-2 focus:ring-[#D9621F]/30 dark:border-[#2A2927] dark:bg-[#181715] dark:hover:border-[#3D3B37] dark:hover:bg-[#1D1C1A]"
          >
            <div className="flex items-start justify-between gap-2">
              <FileTypeBadge category={doc.category} />

              <div className="flex items-center gap-1">
                {doc.pendingSync && <PendingSyncBadge />}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteDoc(doc);
                  }}
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-[#9A978F] opacity-0 transition-opacity hover:bg-red-50 hover:text-red-600 focus:opacity-100 group-hover:opacity-100 dark:hover:bg-red-500/10 dark:hover:text-red-400"
                  title={`Delete ${doc.name}`}
                  aria-label={`Delete ${doc.name}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="mt-4 min-w-0">
              <h3
                className="truncate text-[13.5px] font-medium text-[#1C1B18] dark:text-[#F4F3EF]"
                title={doc.name}
              >
                {doc.name}
              </h3>

              <div className="mt-1.5 flex items-center justify-between gap-2 text-[11.5px] text-[#7A776F] dark:text-[#8E8C85]">
                <span className="truncate tabular-nums">
                  {ext} · {formatBytes(doc.size)}
                </span>
                <span
                  className="inline-flex shrink-0 items-center gap-1"
                  title={
                    isCached && doc.driveId
                      ? 'Cached offline & synced to Drive'
                      : isCached
                        ? 'Stored offline in IndexedDB'
                        : 'Available on Google Drive'
                  }
                >
                  {isCached && (
                    <HardDrive className="h-3 w-3 text-[#7A776F] dark:text-[#8E8C85]" />
                  )}
                  {doc.driveId && (
                    <Cloud className="h-3 w-3 text-[#0F766E] dark:text-[#2DD4BF]" />
                  )}
                </span>
              </div>

              {/* Stage Tag Selector */}
              <div
                className="mt-2.5 flex items-center gap-1.5"
                onClick={(e) => e.stopPropagation()}
              >
                <Tag className="h-3 w-3 shrink-0 text-[#9A978F] dark:text-[#66645E]" />
                <select
                  value={doc.stageTag || ''}
                  onChange={(e) => onUpdateStageTag(doc, e.target.value)}
                  aria-label={`Stage tag for ${doc.name}`}
                  className={`max-w-full cursor-pointer truncate rounded-md border px-1.5 py-0.5 text-[10.5px] font-medium outline-none transition-colors ${
                    doc.stageTag
                      ? 'border-[#0F766E]/25 bg-[#0F766E]/10 text-[#0F766E] dark:border-[#2DD4BF]/25 dark:bg-[#0F766E]/20 dark:text-[#2DD4BF]'
                      : 'border-[#E6E5E0] bg-[#F7F7F5] text-[#7A776F] hover:border-[#CFCDC5] dark:border-[#2A2927] dark:bg-[#121110] dark:text-[#8E8C85] dark:hover:border-[#3D3B37]'
                  }`}
                >
                  <option value="">Add stage tag…</option>
                  {MHADA_STAGE_TAGS.map((tag) => (
                    <option key={tag} value={tag}>
                      {tag}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mt-2 flex items-center justify-between border-t border-[#F0EFEA] pt-2 text-[11px] text-[#95928A] dark:border-[#242320] dark:text-[#6E6C66]">
                <span>{getCategoryLabel(doc.category)}</span>
                <span>{formatDateShort(doc.updatedAt)}</span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
