import React, { useState, useEffect, useRef } from 'react';
import { X, AlertTriangle, Loader2 } from 'lucide-react';

function ModalShell({ title, subtitle, onClose, children }) {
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
        className="w-full max-w-[440px] rounded-2xl border border-[#E6E5E0] bg-white p-6 dark:border-[#2A2927] dark:bg-[#181715]"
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

        {error && (
          <p className="text-[12px] text-red-600 dark:text-red-400">{error}</p>
        )}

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
      await onSubmit({ workId: cleanId, workName: cleanName });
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

        {error && (
          <p className="text-[12px] text-red-600 dark:text-red-400">{error}</p>
        )}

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
