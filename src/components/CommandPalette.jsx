import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Search, Folder, FileText, ArrowRight, X, CornerDownLeft } from 'lucide-react';
import { FileTypeBadge } from './FolderGrid.jsx';
import { getGlobalSearchIndex } from '../localDb.js';
import { formatBytes, getWorkStatusStyles } from '../utils.js';

export default function CommandPalette({ onClose, onJumpMla, onJumpWork, onJumpDoc }) {
  const [query, setQuery] = useState('');
  const [indexData, setIndexData] = useState({ mlas: [], works: [], docs: [] });
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef(null);
  const listRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
    let active = true;
    getGlobalSearchIndex().then((data) => {
      if (active) setIndexData(data);
    });
    return () => {
      active = false;
    };
  }, []);

  const lookup = useMemo(() => {
    const mlaById = new Map(indexData.mlas.map((m) => [m.id, m]));
    const workById = new Map(indexData.works.map((w) => [w.id, w]));
    return { mlaById, workById };
  }, [indexData]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const items = [];

    for (const mla of indexData.mlas) {
      if (!q || mla.name.toLowerCase().includes(q)) {
        items.push({
          type: 'mla',
          id: `mla:${mla.id}`,
          title: mla.name,
          subtitle: 'MLA Folder',
          item: mla,
        });
      }
    }

    for (const work of indexData.works) {
      const mla = lookup.mlaById.get(work.mlaId);
      const hay = `${work.workId || ''} ${work.workName || ''} ${work.status || ''} ${work.financialYear || ''}`.toLowerCase();
      if (!q || hay.includes(q)) {
        items.push({
          type: 'work',
          id: `work:${work.id}`,
          title: work.workName,
          code: work.workId,
          status: work.status || 'Sanctioned',
          subtitle: mla ? mla.name : 'Work Folder',
          item: work,
          mla,
        });
      }
    }

    for (const doc of indexData.docs) {
      const work = lookup.workById.get(doc.workDbId);
      const mla = lookup.mlaById.get(doc.mlaId || work?.mlaId);
      const hay = `${doc.name || ''} ${doc.stageTag || ''}`.toLowerCase();
      if (!q || hay.includes(q)) {
        items.push({
          type: 'doc',
          id: `doc:${doc.id}`,
          title: doc.name,
          stageTag: doc.stageTag || '',
          subtitle: [mla?.name, work?.workId].filter(Boolean).join(' / ') || formatBytes(doc.size),
          item: doc,
          work,
          mla,
        });
      }
    }

    return items.slice(0, q ? 40 : 18);
  }, [query, indexData, lookup]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const handleSelect = (entry) => {
    if (!entry) return;
    if (entry.type === 'mla') {
      onJumpMla(entry.item);
    } else if (entry.type === 'work') {
      onJumpWork(entry.item, entry.mla);
    } else if (entry.type === 'doc') {
      onJumpDoc(entry.item, entry.work, entry.mla);
    }
    onClose();
  };

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (results.length ? (prev + 1) % results.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) => (results.length ? (prev - 1 + results.length) % results.length : 0));
      } else if (e.key === 'Enter' && results[activeIndex]) {
        e.preventDefault();
        handleSelect(results[activeIndex]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  useEffect(() => {
    const el = listRef.current?.querySelector(`[data-idx="${activeIndex}"]`);
    el?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/45 px-4 pt-[12vh]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Global Search"
    >
      <div
        className="w-full max-w-[580px] overflow-hidden rounded-2xl border border-[#E6E5E0] bg-white shadow-lg dark:border-[#2A2927] dark:bg-[#181715]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Input Header */}
        <div className="flex items-center gap-2.5 border-b border-[#E6E5E0] px-4 py-3 dark:border-[#2A2927]">
          <Search className="h-4 w-4 shrink-0 text-[#8A877F] dark:text-[#787670]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to any MLA, Work ID, Work Name, or Document..."
            className="w-full bg-transparent text-[14px] text-[#1C1B18] placeholder-[#8A877F] outline-none dark:text-[#F4F3EF] dark:placeholder-[#706E68]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[#8A877F] hover:bg-[#F2F1EC] hover:text-[#1C1B18] dark:hover:bg-[#252422] dark:hover:text-[#F4F3EF]"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          <kbd className="hidden shrink-0 rounded border border-[#E6E5E0] bg-[#F7F7F5] px-1.5 py-0.5 font-mono text-[10px] text-[#7A776F] sm:inline-block dark:border-[#2A2927] dark:bg-[#121110] dark:text-[#8E8C85]">
            ESC
          </kbd>
        </div>

        {/* Results */}
        <div ref={listRef} className="max-h-[55vh] overflow-y-auto p-2">
          {results.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <FileText className="mb-2 h-5 w-5 text-[#A8A59D] dark:text-[#5C5A55]" />
              <p className="text-[13px] font-medium text-[#5A5852] dark:text-[#A5A39C]">
                No matches found
              </p>
              <p className="mt-0.5 text-[12px] text-[#8A877F] dark:text-[#706E68]">
                Try a Work ID, MLA name, filename, or stage tag.
              </p>
            </div>
          ) : (
            <div className="space-y-0.5">
              {results.map((entry, idx) => {
                const isSelected = idx === activeIndex;
                return (
                  <button
                    key={entry.id}
                    data-idx={idx}
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => handleSelect(entry)}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition-colors ${
                      isSelected
                        ? 'bg-[#F2F1EC] dark:bg-[#252422]'
                        : 'hover:bg-[#F7F7F5] dark:hover:bg-[#1E1D1B]'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      {entry.type === 'doc' ? (
                        <FileTypeBadge category={entry.item.category} size="sm" />
                      ) : entry.type === 'work' ? (
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#0F766E]/15 bg-[#0F766E]/10 text-[#0F766E] dark:border-[#2DD4BF]/25 dark:bg-[#0F766E]/20 dark:text-[#2DD4BF]">
                          <Folder className="h-4 w-4" />
                        </div>
                      ) : (
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#D9621F]/15 bg-[#D9621F]/10 text-[#D9621F] dark:border-[#D9621F]/25 dark:bg-[#D9621F]/15">
                          <Folder className="h-4 w-4" />
                        </div>
                      )}

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          {entry.code && (
                            <span className="shrink-0 rounded border border-[#E6E5E0] bg-white px-1 py-0.5 font-mono text-[10px] font-medium text-[#4B4944] dark:border-[#32312E] dark:bg-[#121110] dark:text-[#C5C3BC]">
                              {entry.code}
                            </span>
                          )}
                          <span className="truncate text-[13px] font-medium text-[#1C1B18] dark:text-[#F4F3EF]">
                            {entry.title}
                          </span>
                        </div>
                        <div className="mt-0.5 flex items-center gap-2 truncate text-[11.5px] text-[#7A776F] dark:text-[#8E8C85]">
                          <span className="truncate">{entry.subtitle}</span>
                          {entry.type === 'work' && entry.status && (
                            <span
                              className={`shrink-0 rounded border px-1.5 py-0 text-[10px] font-medium ${getWorkStatusStyles(entry.status)}`}
                            >
                              {entry.status}
                            </span>
                          )}
                          {entry.type === 'doc' && entry.stageTag && (
                            <span className="shrink-0 rounded border border-[#E6E5E0] bg-[#F7F7F5] px-1.5 py-0 text-[10px] font-medium text-[#5A5852] dark:border-[#32312E] dark:bg-[#121110] dark:text-[#B3B0A8]">
                              {entry.stageTag}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <ArrowRight
                      className={`h-3.5 w-3.5 shrink-0 text-[#8A877F] transition-opacity ${
                        isSelected ? 'opacity-100' : 'opacity-0'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer Hints */}
        <div className="flex items-center justify-between border-t border-[#E6E5E0] bg-[#F7F7F5]/70 px-4 py-2 text-[11px] text-[#7A776F] dark:border-[#2A2927] dark:bg-[#121110]/70 dark:text-[#8E8C85]">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <kbd className="rounded border border-[#E6E5E0] bg-white px-1 font-mono text-[10px] dark:border-[#2A2927] dark:bg-[#181715]">
                ↑↓
              </kbd>
              Navigate
            </span>
            <span className="inline-flex items-center gap-1">
              <CornerDownLeft className="h-3 w-3" />
              Open
            </span>
          </div>
          <span className="tabular-nums">
            {results.length} {results.length === 1 ? 'result' : 'results'}
          </span>
        </div>
      </div>
    </div>
  );
}
