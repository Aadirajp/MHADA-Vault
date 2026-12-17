import React, { useEffect, useState } from 'react';
import {
  X,
  Download,
  ExternalLink,
  HardDrive,
  Cloud,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { FileTypeBadge } from './FolderGrid.jsx';
import {
  formatBytes,
  formatDateShort,
  getDocumentPreviewType,
  getFileExtension,
} from '../utils.js';
import { getDocumentBlob, cacheDocumentBlob } from '../localDb.js';
import {
  downloadDriveFileBlob,
  getDrivePreviewUrl,
  getDriveWebViewUrl,
} from '../googleDrive.js';

export default function DocumentViewerModal({ doc, accessToken, onClose, onBlobCached }) {
  const [blobUrl, setBlobUrl] = useState(null);
  const [textContent, setTextContent] = useState(null);
  const [source, setSource] = useState(null); // 'local' | 'drive-cached' | 'drive-iframe'
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const previewType = getDocumentPreviewType(doc);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    let active = true;
    let objectUrl = null;

    async function load() {
      setLoading(true);
      setError('');
      setTextContent(null);
      setBlobUrl(null);
      setSource(null);

      try {
        // 1. Try local IndexedDB Blob first (instant offline access)
        let blob = await getDocumentBlob(doc.id);
        let origin = 'local';

        // 2. If not cached locally and signed in to Drive, fetch and cache it
        if (!blob && doc.driveId && accessToken) {
          try {
            blob = await downloadDriveFileBlob(accessToken, doc.driveId, doc.mimeType);
            await cacheDocumentBlob(doc.id, blob, doc.mimeType);
            origin = 'drive-cached';
            if (onBlobCached) onBlobCached(doc.id);
          } catch (driveErr) {
            // Fall back to Drive preview iframe if download fails
            if (active) {
              setSource('drive-iframe');
              setLoading(false);
              return;
            }
          }
        }

        if (!active) return;

        if (blob) {
          if (previewType === 'text') {
            const text = await blob.text();
            if (!active) return;
            setTextContent(text);
          }
          objectUrl = URL.createObjectURL(blob);
          setBlobUrl(objectUrl);
          setSource(origin);
        } else if (doc.driveId) {
          setSource('drive-iframe');
        } else {
          setError('File content is not available offline on this device.');
        }
      } catch (err) {
        if (active) {
          setError(err?.message || 'Could not load document preview.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    load();

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [doc, accessToken, previewType, onBlobCached]);

  const handleDownload = () => {
    if (!blobUrl) return;
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = doc.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const driveViewUrl = doc.webViewLink || (doc.driveId ? getDriveWebViewUrl(doc.driveId) : null);
  const drivePreviewUrl = doc.driveId ? getDrivePreviewUrl(doc.driveId) : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="flex h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[#E6E5E0] bg-white dark:border-[#2A2927] dark:bg-[#181715]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#E6E5E0] px-4 py-3 dark:border-[#2A2927]">
          <div className="flex min-w-0 items-center gap-3">
            <FileTypeBadge category={doc.category} size="sm" />
            <div className="min-w-0">
              <h2 className="truncate text-[14px] font-semibold text-[#1C1B18] dark:text-[#F4F3EF]">
                {doc.name}
              </h2>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] text-[#7A776F] dark:text-[#8E8C85]">
                <span className="tabular-nums">
                  {getFileExtension(doc.name)} · {formatBytes(doc.size)}
                </span>
                <span>·</span>
                <span>{formatDateShort(doc.updatedAt)}</span>
                {(source === 'local' || source === 'drive-cached') && (
                  <>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1 text-[#0F766E] dark:text-[#2DD4BF]">
                      <HardDrive className="h-3 w-3" />
                      {source === 'drive-cached' ? 'Cached from Drive' : 'Offline Cache'}
                    </span>
                  </>
                )}
                {source === 'drive-iframe' && (
                  <>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1 text-[#0F766E] dark:text-[#2DD4BF]">
                      <Cloud className="h-3 w-3" />
                      Drive Preview
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {blobUrl && (
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#E6E5E0] bg-[#F7F7F5] px-2.5 text-[12px] font-medium text-[#3C3A35] transition-colors hover:bg-[#EEEDE8] dark:border-[#2A2927] dark:bg-[#121110] dark:text-[#D5D2CA] dark:hover:bg-[#232220]"
              >
                <Download className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Download</span>
              </button>
            )}
            {driveViewUrl && (
              <a
                href={driveViewUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#E6E5E0] bg-[#F7F7F5] px-2.5 text-[12px] font-medium text-[#3C3A35] transition-colors hover:bg-[#EEEDE8] dark:border-[#2A2927] dark:bg-[#121110] dark:text-[#D5D2CA] dark:hover:bg-[#232220]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Open in Drive</span>
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#6E6C66] hover:bg-[#F2F1EC] hover:text-[#1C1B18] dark:text-[#9C9A94] dark:hover:bg-[#252422] dark:hover:text-[#F4F3EF]"
              aria-label="Close viewer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Viewer Body */}
        <div className="relative flex flex-1 items-center justify-center overflow-auto bg-[#F3F2EE] dark:bg-[#0D0C0B]">
          {loading && (
            <div className="flex flex-col items-center gap-2.5 text-[13px] text-[#7A776F] dark:text-[#8E8C85]">
              <Loader2 className="h-5 w-5 animate-spin text-[#D9621F]" />
              <span>Loading document…</span>
            </div>
          )}

          {!loading && error && (
            <div className="flex max-w-sm flex-col items-center px-6 text-center">
              <AlertCircle className="mb-3 h-7 w-7 text-[#D9621F]" />
              <p className="text-[13.5px] font-medium text-[#1C1B18] dark:text-[#F4F3EF]">
                Unable to preview file
              </p>
              <p className="mt-1 text-[12.5px] text-[#7A776F] dark:text-[#8E8C85]">
                {error}
              </p>
            </div>
          )}

          {!loading && !error && source === 'drive-iframe' && drivePreviewUrl && (
            <iframe
              src={drivePreviewUrl}
              title={doc.name}
              className="h-full w-full border-0 bg-white"
              allow="autoplay"
            />
          )}

          {!loading && !error && source !== 'drive-iframe' && blobUrl && previewType === 'pdf' && (
            <iframe
              src={blobUrl}
              title={doc.name}
              className="h-full w-full border-0 bg-white"
            />
          )}

          {!loading && !error && source !== 'drive-iframe' && blobUrl && previewType === 'image' && (
            <div className="flex h-full w-full items-center justify-center p-4 sm:p-8">
              <img
                src={blobUrl}
                alt={doc.name}
                className="max-h-full max-w-full rounded-lg border border-[#E6E5E0] bg-white object-contain dark:border-[#2A2927] dark:bg-[#181715]"
              />
            </div>
          )}

          {!loading && !error && source !== 'drive-iframe' && previewType === 'text' && textContent !== null && (
            <div className="h-full w-full overflow-auto p-4 sm:p-6">
              <pre className="mx-auto max-w-4xl whitespace-pre-wrap break-words rounded-xl border border-[#E6E5E0] bg-white p-5 font-mono text-[12.5px] leading-relaxed text-[#1C1B18] dark:border-[#2A2927] dark:bg-[#181715] dark:text-[#EAE8E1]">
                {textContent}
              </pre>
            </div>
          )}

          {!loading && !error && source !== 'drive-iframe' && previewType === 'unsupported' && (
            <div className="flex max-w-md flex-col items-center rounded-2xl border border-[#E6E5E0] bg-white px-8 py-10 text-center dark:border-[#2A2927] dark:bg-[#181715]">
              <FileTypeBadge category={doc.category} />
              <h3 className="mt-4 break-all text-[15px] font-semibold text-[#1C1B18] dark:text-[#F4F3EF]">
                {doc.name}
              </h3>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#7A776F] dark:text-[#8E8C85]">
                Inline preview is unavailable for <span className="font-mono">{getFileExtension(doc.name)}</span> files.
                Download it locally or open it in Google Drive to inspect the full sheet or document.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
                {blobUrl && (
                  <button
                    type="button"
                    onClick={handleDownload}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#D9621F] px-4 text-[13px] font-medium text-white hover:bg-[#C25418]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download File
                  </button>
                )}
                {driveViewUrl && (
                  <a
                    href={driveViewUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E6E5E0] bg-[#F7F7F5] px-4 text-[13px] font-medium text-[#3C3A35] hover:bg-[#EEEDE8] dark:border-[#2A2927] dark:bg-[#121110] dark:text-[#D5D2CA] dark:hover:bg-[#232220]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Open in Drive
                  </a>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
