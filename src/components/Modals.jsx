import React, { useState, useEffect, useRef } from 'react';
import { X, AlertTriangle, Loader2, Upload, File as FileIcon } from 'lucide-react';
import { MHADA_STAGE_TAGS, WORK_STATUSES, formatBytes } from '../utils.js';

function ModalShell({ title, subtitle, onClose, children, maxWidth = 'max-w-[440px]' }) {
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className={`w-full ${maxWidth} rounded-2xl border border-[#E6E5E0] bg-white p-6 dark:border-[#2A2927] dark:bg-[#181715]`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-[16px] font-semibold text-[#1C1B18] dark:text-[#F4F3EF]">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 text-[12.5px] text-[#7A776F] dark:text-[#8E8C85]">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#7A776F] hover:bg-[#F2F1EC] hover:text-[#1C1B18] dark:text-[#8E8C85] dark:hover:bg-[#252422] dark:hover:text-[#F4F3EF]"
            aria-label="Close dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-5">{children}</div>
      </div>
    </div>
  );
}

export function AddMlaModal({ onClose, onSubmit, isSubmitting }) {
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('MLA Name is required.');
      return;
    }
    setError('');
    try {
      await onSubmit(trimmed);
      onClose();
    } catch (err) {
      setError(err?.message || 'Failed to create MLA folder.');
    }
  };

  return (
    <ModalShell
      title="Add MLA"
      subtitle="Creates a top-level folder inside MHADA Vault."
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="mla-name"
            className="mb-1.5 block text-[12.5px] font-medium text-[#3C3A35] dark:text-[#D5D2CA]"
          >
            MLA Name
          </label>
          <input
            ref={inputRef}
            id="mla-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Rajesh Deshmukh"
            required
            className="h-10 w-full rounded-lg border border-[#E6E5E0] bg-[#F7F7F5] px-3 text-[13.5px] text-[#1C1B18] placeholder-[#9A978F] outline-none transition-colors focus:border-[#D9621F] focus:bg-white dark:border-[#2A2927] dark:bg-[#121110] dark:text-[#F4F3EF] dark:placeholder-[#66645E] dark:focus:border-[#D9621F] dark:focus:bg-[#181715]"
          />
        </div>

        {error && <p className="text-[12px] text-red-600 dark:text-red-400">{error}</p>}

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="h-9 rounded-lg border border-[#E6E5E0] bg-white px-3.5 text-[13px] font-medium text-[#4B4944] hover:bg-[#F7F7F5] dark:border-[#2A2927] dark:bg-[#121110] dark:text-[#C5C3BC] dark:hover:bg-[#201F1D]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#D9621F] px-4 text-[13px] font-medium text-white hover:bg-[#C25418] disabled:opacity-60"
          >
            {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Create Folder
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

export function AddWorkModal({ mlaName, onClose, onSubmit, isSubmitting }) {
  const [workId, setWorkId] = useState('');
  const [workName, setWorkName] = useState('');
  const [status, setStatus] = useState('Sanctioned');
  const [financialYear, setFinancialYear] = useState('');
  const [estimatedCost, setEstimatedCost] = useState('');
  const [error, setError] = useState('');
  const idInputRef = useRef(null);

  useEffect(() => {
    idInputRef.current?.focus();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleanId = workId.trim();
    const cleanName = workName.trim();
    if (!cleanId || !cleanName) {
      setError('Both Work ID / Number and Name of Work are required.');
      return;
    }
    setError('');
    try {
      await onSubmit({
        workId: cleanId,
        workName: cleanName,
        status,
        financialYear: financialYear.trim(),
        estimatedCost: estimatedCost.trim(),
      });
      onClose();
    } catch (err) {
      setError(err?.message || 'Failed to create work folder.');
    }
  };

  return (
    <ModalShell
      title="Add Work"
      subtitle={`Folder will be created inside ${mlaName}.`}
      onClose={onClose}
      maxWidth="max-w-[460px]"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="work-id"
            className="mb-1.5 block text-[12.5px] font-medium text-[#3C3A35] dark:text-[#D5D2CA]"
          >
            Work ID / Number
          </label>
          <input
            ref={idInputRef}
            id="work-id"
            type="text"
            value={workId}
            onChange={(e) => setWorkId(e.target.value)}
            placeholder="e.g. MH-2026-104"
            required
            className="h-10 w-full rounded-lg border border-[#E6E5E0] bg-[#F7F7F5] px-3 font-mono text-[13px] text-[#1C1B18] placeholder-[#9A978F] outline-none transition-colors focus:border-[#D9621F] focus:bg-white dark:border-[#2A2927] dark:bg-[#121110] dark:text-[#F4F3EF] dark:placeholder-[#66645E] dark:focus:border-[#D9621F] dark:focus:bg-[#181715]"
          />
        </div>

        <div>
          <label
            htmlFor="work-name"
            className="mb-1.5 block text-[12.5px] font-medium text-[#3C3A35] dark:text-[#D5D2CA]"
          >
            Name of Work
          </label>
          <input
            id="work-name"
            type="text"
            value={workName}
            onChange={(e) => setWorkName(e.target.value)}
            placeholder="e.g. Internal Road Concreting, Sector 4"
            required
            className="h-10 w-full rounded-lg border border-[#E6E5E0] bg-[#F7F7F5] px-3 text-[13.5px] text-[#1C1B18] placeholder-[#9A978F] outline-none transition-colors focus:border-[#D9621F] focus:bg-white dark:border-[#2A2927] dark:bg-[#121110] dark:text-[#F4F3EF] dark:placeholder-[#66645E] dark:focus:border-[#D9621F] dark:focus:bg-[#181715]"
          />
        </div>

        {/* Optional Work Metadata */}
        <div className="border-t border-[#E6E5E0] pt-4 dark:border-[#2A2927]">
          <p className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-[#908D85] dark:text-[#706E68]">
            Optional Metadata
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label
                htmlFor="work-status"
                className="mb-1 block text-[12px] font-medium text-[#5A5852] dark:text-[#B3B0A8]"
              >
                Status
              </label>
              <select
                id="work-status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="h-9 w-full rounded-lg border border-[#E6E5E0] bg-[#F7F7F5] px-2.5 text-[12.5px] text-[#1C1B18] outline-none transition-colors focus:border-[#D9621F] focus:bg-white dark:border-[#2A2927] dark:bg-[#121110] dark:text-[#F4F3EF] dark:focus:border-[#D9621F] dark:focus:bg-[#181715]"
              >
                {WORK_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="work-fy"
                className="mb-1 block text-[12px] font-medium text-[#5A5852] dark:text-[#B3B0A8]"
              >
                Financial Year
              </label>
              <input
                id="work-fy"
                type="text"
                value={financialYear}
                onChange={(e) => setFinancialYear(e.target.value)}
                placeholder="2026-27"
                className="h-9 w-full rounded-lg border border-[#E6E5E0] bg-[#F7F7F5] px-2.5 text-[12.5px] text-[#1C1B18] placeholder-[#9A978F] outline-none transition-colors focus:border-[#D9621F] focus:bg-white dark:border-[#2A2927] dark:bg-[#121110] dark:text-[#F4F3EF] dark:placeholder-[#66645E] dark:focus:border-[#D9621F] dark:focus:bg-[#181715]"
              />
            </div>

            <div>
              <label
                htmlFor="work-cost"
                className="mb-1 block text-[12px] font-medium text-[#5A5852] dark:text-[#B3B0A8]"
              >
                Estimated Cost
              </label>
              <input
                id="work-cost"
                type="text"
                value={estimatedCost}
                onChange={(e) => setEstimatedCost(e.target.value)}
                placeholder="₹12.5 Lakhs"
                className="h-9 w-full rounded-lg border border-[#E6E5E0] bg-[#F7F7F5] px-2.5 text-[12.5px] text-[#1C1B18] placeholder-[#9A978F] outline-none transition-colors focus:border-[#D9621F] focus:bg-white dark:border-[#2A2927] dark:bg-[#121110] dark:text-[#F4F3EF] dark:placeholder-[#66645E] dark:focus:border-[#D9621F] dark:focus:bg-[#181715]"
              />
            </div>
          </div>
        </div>

        {error && <p className="text-[12px] text-red-600 dark:text-red-400">{error}</p>}

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="h-9 rounded-lg border border-[#E6E5E0] bg-white px-3.5 text-[13px] font-medium text-[#4B4944] hover:bg-[#F7F7F5] dark:border-[#2A2927] dark:bg-[#121110] dark:text-[#C5C3BC] dark:hover:bg-[#201F1D]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#D9621F] px-4 text-[13px] font-medium text-white hover:bg-[#C25418] disabled:opacity-60"
          >
            {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Create Work
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

export function UploadFilesModal({ workLabel, onClose, onUpload }) {
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [stageTag, setStageTag] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const pickerRef = useRef(null);

  const addFiles = (list) => {
    if (!list?.length) return;
    setSelectedFiles((prev) => [...prev, ...Array.from(list)]);
  };

  const removeAt = (idx) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!selectedFiles.length) return;
    onUpload(selectedFiles, stageTag);
    onClose();
  };

  return (
    <ModalShell
      title="Upload Documents"
      subtitle={`Adding files to ${workLabel}`}
      onClose={onClose}
      maxWidth="max-w-[480px]"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <input
          ref={pickerRef}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = '';
          }}
        />

        {/* Dropzone */}
        <button
          type="button"
          onClick={() => pickerRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            addFiles(e.dataTransfer?.files);
          }}
          className={`flex w-full flex-col items-center justify-center rounded-xl border border-dashed px-4 py-7 text-center transition-colors ${
            dragActive
              ? 'border-[#D9621F] bg-[#D9621F]/5'
              : 'border-[#D5D3CC] bg-[#F7F7F5] hover:border-[#B8B5AC] dark:border-[#32312E] dark:bg-[#121110] dark:hover:border-[#474540]'
          }`}
        >
          <Upload className="mb-2 h-5 w-5 text-[#D9621F]" />
          <span className="text-[13px] font-medium text-[#1C1B18] dark:text-[#F4F3EF]">
            Click to choose files or drag & drop
          </span>
          <span className="mt-0.5 text-[11.5px] text-[#7A776F] dark:text-[#8E8C85]">
            Multiple PDFs, spreadsheets, images, or records supported
          </span>
        </button>

        {/* Selected Files List */}
        {selectedFiles.length > 0 && (
          <div className="max-h-36 space-y-1 overflow-y-auto rounded-lg border border-[#E6E5E0] p-2 dark:border-[#2A2927]">
            {selectedFiles.map((file, idx) => (
              <div
                key={`${file.name}-${idx}`}
                className="flex items-center justify-between gap-2 rounded-md px-2 py-1 text-[12px] hover:bg-[#F7F7F5] dark:hover:bg-[#201F1D]"
              >
                <span className="flex min-w-0 items-center gap-2 text-[#1C1B18] dark:text-[#EAE8E1]">
                  <FileIcon className="h-3.5 w-3.5 shrink-0 text-[#8A877F]" />
                  <span className="truncate">{file.name}</span>
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  <span className="tabular-nums text-[11px] text-[#8A877F]">
                    {formatBytes(file.size)}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeAt(idx)}
                    className="text-[#9A978F] hover:text-red-600 dark:hover:text-red-400"
                    aria-label={`Remove ${file.name}`}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Stage Tag Picker */}
        <div>
          <span className="mb-2 block text-[12px] font-medium text-[#5A5852] dark:text-[#B3B0A8]">
            MHADA Stage Tag <span className="font-normal text-[#9A978F]">(optional)</span>
          </span>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setStageTag('')}
              className={`rounded-full border px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                stageTag === ''
                  ? 'border-[#1C1B18] bg-[#1C1B18] text-white dark:border-[#F4F3EF] dark:bg-[#F4F3EF] dark:text-[#121110]'
                  : 'border-[#E6E5E0] bg-white text-[#5A5852] hover:bg-[#F7F7F5] dark:border-[#2A2927] dark:bg-[#121110] dark:text-[#A5A39C] dark:hover:bg-[#201F1D]'
              }`}
            >
              None
            </button>
            {MHADA_STAGE_TAGS.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => setStageTag(tag)}
                className={`rounded-full border px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                  stageTag === tag
                    ? 'border-[#0F766E] bg-[#0F766E] text-white dark:border-[#2DD4BF] dark:bg-[#2DD4BF] dark:text-[#121110]'
                    : 'border-[#E6E5E0] bg-white text-[#5A5852] hover:bg-[#F7F7F5] dark:border-[#2A2927] dark:bg-[#121110] dark:text-[#A5A39C] dark:hover:bg-[#201F1D]'
                }`}
              >
                {tag}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-lg border border-[#E6E5E0] bg-white px-3.5 text-[13px] font-medium text-[#4B4944] hover:bg-[#F7F7F5] dark:border-[#2A2927] dark:bg-[#121110] dark:text-[#C5C3BC] dark:hover:bg-[#201F1D]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!selectedFiles.length}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#D9621F] px-4 text-[13px] font-medium text-white hover:bg-[#C25418] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Upload className="h-3.5 w-3.5" />
            Upload {selectedFiles.length > 0 ? `(${selectedFiles.length})` : ''}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

export function ConfirmDeleteModal({ title, description, onClose, onConfirm, isSubmitting }) {
  return (
    <ModalShell title={title} onClose={onClose}>
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-600 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400">
          <AlertTriangle className="h-4 w-4" />
        </div>
        <p className="text-[13px] leading-relaxed text-[#5A5852] dark:text-[#A5A39C]">
          {description}
        </p>
      </div>

      <div className="mt-6 flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          disabled={isSubmitting}
          className="h-9 rounded-lg border border-[#E6E5E0] bg-white px-3.5 text-[13px] font-medium text-[#4B4944] hover:bg-[#F7F7F5] dark:border-[#2A2927] dark:bg-[#121110] dark:text-[#C5C3BC] dark:hover:bg-[#201F1D]"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={isSubmitting}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-red-600 px-4 text-[13px] font-medium text-white hover:bg-red-700 disabled:opacity-60"
        >
          {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          Delete
        </button>
      </div>
    </ModalShell>
  );
}
