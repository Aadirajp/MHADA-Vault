import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Copy,
  Check,
  Upload,
  FolderPlus,
  FileText,
  AlertCircle,
  Loader2,
  ClipboardPaste,
} from 'lucide-react';
import { GEMINI_IMPORT_PROMPT, parseImportPayload } from '../utils.js';

export default function ImportStructureModal({
  defaultMlaName = '',
  onClose,
  onImport,
}) {
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [rawText, setRawText] = useState('');
  const [fileName, setFileName] = useState('');
  const [parsed, setParsed] = useState(null);
  const [error, setError] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [progress, setProgress] = useState(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !isImporting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, isImporting]);

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(GEMINI_IMPORT_PROMPT);
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 2000);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = GEMINI_IMPORT_PROMPT;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      textarea.remove();
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 2000);
    }
  };

  const evaluateRawText = (text) => {
    setRawText(text);
    if (!text.trim()) {
      setParsed(null);
      setError('');
      return;
    }
    try {
      const result = parseImportPayload(text, defaultMlaName);
      setParsed(result);
      setError('');
    } catch (err) {
      setParsed(null);
      setError(err?.message || 'Could not parse file.');
    }
  };

  const handleFile = async (file) => {
    if (!file) return;
    setFileName(file.name);
    const text = await file.text();
    evaluateRawText(text);
  };

  const handleRunImport = async () => {
    if (!parsed || isImporting) return;
    setIsImporting(true);
    setError('');
    try {
      await onImport(parsed, (info) => setProgress(info));
      onClose();
    } catch (err) {
      setError(err?.message || 'Import failed. Please check the file and try again.');
      setIsImporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      onClick={() => {
        if (!isImporting) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Import Folder Structure"
    >
      <div
        className="flex max-h-[90vh] w-full max-w-[540px] flex-col overflow-hidden rounded-2xl border border-[#E6E5E0] bg-white dark:border-[#2A2927] dark:bg-[#181715]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[#E6E5E0] px-6 py-4 dark:border-[#2A2927]">
          <div className="min-w-0">
            <h2 className="text-[16px] font-semibold text-[#1C1B18] dark:text-[#F4F3EF]">
              Import Structure from Gemini
            </h2>
            <p className="mt-0.5 text-[12.5px] text-[#7A776F] dark:text-[#8E8C85]">
              Upload the JSON file generated from your Excel or PDF to create folders and formatted details files.
            </p>
          </div>
          <button
            type="button"
            disabled={isImporting}
            onClick={onClose}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#7A776F] hover:bg-[#F2F1EC] hover:text-[#1C1B18] disabled:opacity-50 dark:text-[#8E8C85] dark:hover:bg-[#252422] dark:hover:text-[#F4F3EF]"
            aria-label="Close dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
          {/* Small Copy Prompt Box */}
          <div className="rounded-xl border border-[#E6E5E0] bg-[#F7F7F5] p-3.5 dark:border-[#2A2927] dark:bg-[#121110]">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[12px] font-semibold text-[#1C1B18] dark:text-[#F4F3EF]">
                  Copy Prompt for Gemini
                </div>
                <p className="mt-0.5 text-[11.5px] text-[#7A776F] dark:text-[#8E8C85]">
                  Attach your Excel/PDF in Gemini and paste this prompt to generate the import file.
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopyPrompt}
                className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-[12px] font-medium transition-colors ${
                  copiedPrompt
                    ? 'border-[#0F766E]/30 bg-[#0F766E]/10 text-[#0F766E] dark:border-[#2DD4BF]/30 dark:bg-[#0F766E]/20 dark:text-[#2DD4BF]'
                    : 'border-[#E6E5E0] bg-white text-[#1C1B18] hover:bg-[#EEEDE8] dark:border-[#2A2927] dark:bg-[#181715] dark:text-[#F4F3EF] dark:hover:bg-[#232220]'
                }`}
              >
                {copiedPrompt ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy Prompt
                  </>
                )}
              </button>
            </div>

            <pre className="mt-2.5 max-h-24 overflow-y-auto whitespace-pre-wrap rounded-lg border border-[#E6E5E0] bg-white p-2.5 font-mono text-[10.5px] leading-relaxed text-[#5A5852] dark:border-[#262522] dark:bg-[#181715] dark:text-[#A5A39C]">
              {GEMINI_IMPORT_PROMPT}
            </pre>
          </div>

          {/* File Upload Dropzone */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[12.5px] font-medium text-[#3C3A35] dark:text-[#D5D2CA]">
                Upload Gemini Output File
              </span>
              <button
                type="button"
                onClick={() => setShowPasteBox((prev) => !prev)}
                className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#0F766E] hover:underline dark:text-[#2DD4BF]"
              >
                <ClipboardPaste className="h-3 w-3" />
                {showPasteBox ? 'Hide JSON input' : 'Or paste JSON'}
              </button>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,.txt,application/json,text/plain"
              className="hidden"
              onChange={(e) => {
                handleFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                handleFile(e.dataTransfer?.files?.[0]);
              }}
              className={`flex w-full flex-col items-center justify-center rounded-xl border border-dashed px-4 py-6 text-center transition-colors ${
                dragActive
                  ? 'border-[#D9621F] bg-[#D9621F]/5'
                  : 'border-[#D5D3CC] bg-[#F7F7F5] hover:border-[#B8B5AC] dark:border-[#32312E] dark:bg-[#121110] dark:hover:border-[#474540]'
              }`}
            >
              <Upload className="mb-2 h-5 w-5 text-[#D9621F]" />
              <span className="text-[13px] font-medium text-[#1C1B18] dark:text-[#F4F3EF]">
                {fileName || 'Choose mhada-vault-import.json or drag & drop'}
              </span>
              <span className="mt-0.5 text-[11.5px] text-[#7A776F] dark:text-[#8E8C85]">
                Accepts .json or .txt files exported from Gemini
              </span>
            </button>

            {showPasteBox && (
              <textarea
                rows={4}
                value={rawText}
                onChange={(e) => {
                  setFileName('');
                  evaluateRawText(e.target.value);
                }}
                placeholder='Paste JSON here (e.g. { "mlas": [...] })'
                className="mt-2.5 w-full rounded-xl border border-[#E6E5E0] bg-[#F7F7F5] p-3 font-mono text-[11.5px] text-[#1C1B18] placeholder-[#9A978F] outline-none focus:border-[#D9621F] focus:bg-white dark:border-[#2A2927] dark:bg-[#121110] dark:text-[#F4F3EF] dark:placeholder-[#66645E] dark:focus:border-[#D9621F] dark:focus:bg-[#181715]"
              />
            )}
          </div>

          {/* Error */}
          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-[12px] text-red-700 dark:border-red-500/25 dark:bg-red-500/10 dark:text-red-300">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Parsed Preview */}
          {parsed && (
            <div className="rounded-xl border border-[#E6E5E0] bg-white p-3.5 dark:border-[#2A2927] dark:bg-[#121110]">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#F0EFEA] dark:border-[#242320]">
                <span className="text-[12px] font-semibold text-[#1C1B18] dark:text-[#F4F3EF]">
                  Ready to Import
                </span>
                <div className="flex items-center gap-2 text-[11.5px] text-[#5A5852] dark:text-[#A5A39C]">
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <FolderPlus className="h-3.5 w-3.5 text-[#D9621F]" />
                    {parsed.totalMlas} {parsed.totalMlas === 1 ? 'MLA' : 'MLAs'}
                  </span>
                  <span>·</span>
                  <span className="tabular-nums">
                    {parsed.totalWorks} {parsed.totalWorks === 1 ? 'work' : 'works'}
                  </span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <FileText className="h-3.5 w-3.5 text-[#0F766E] dark:text-[#2DD4BF]" />
                    {parsed.totalWorks} details .txt
                  </span>
                </div>
              </div>

              <div className="mt-2.5 max-h-40 space-y-2 overflow-y-auto pr-1">
                {parsed.mlas.map((mla, idx) => (
                  <div key={`${mla.name}-${idx}`} className="text-[12px]">
                    <div className="font-medium text-[#1C1B18] dark:text-[#F4F3EF]">
                      {mla.name}
                      <span className="ml-1.5 text-[11px] font-normal text-[#8A877F]">
                        ({mla.works.length})
                      </span>
                    </div>
                    {mla.works.length > 0 && (
                      <ul className="mt-1 space-y-0.5 pl-3 text-[11.5px] text-[#6E6C66] dark:text-[#9C9A94]">
                        {mla.works.map((w, wIdx) => (
                          <li key={`${w.workId}-${wIdx}`} className="flex items-center gap-1.5 truncate">
                            <span className="shrink-0 rounded border border-[#E6E5E0] bg-[#F7F7F5] px-1 font-mono text-[10px] text-[#4B4944] dark:border-[#2A2927] dark:bg-[#181715] dark:text-[#C5C3BC]">
                              {w.workId}
                            </span>
                            <span className="truncate">{w.workName}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Import Progress */}
          {isImporting && progress && (
            <div className="rounded-lg border border-[#E6E5E0] bg-[#F7F7F5] px-3 py-2 text-[12px] dark:border-[#2A2927] dark:bg-[#121110]">
              <div className="flex items-center justify-between text-[#3C3A35] dark:text-[#DDDAD2]">
                <span className="truncate">{progress.label}</span>
                <span className="tabular-nums text-[#7A776F]">
                  {progress.current}/{progress.total}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-[#E6E5E0] px-6 py-3.5 dark:border-[#2A2927]">
          <button
            type="button"
            disabled={isImporting}
            onClick={onClose}
            className="h-9 rounded-lg border border-[#E6E5E0] bg-white px-3.5 text-[13px] font-medium text-[#4B4944] hover:bg-[#F7F7F5] disabled:opacity-50 dark:border-[#2A2927] dark:bg-[#121110] dark:text-[#C5C3BC] dark:hover:bg-[#201F1D]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!parsed || isImporting}
            onClick={handleRunImport}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#D9621F] px-4 text-[13px] font-medium text-white hover:bg-[#C25418] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isImporting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Importing…
              </>
            ) : (
              <>
                <FolderPlus className="h-3.5 w-3.5" />
                Import Folders
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
