import React, { useState, useEffect, useCallback, useRef } from 'react';
import axios from 'axios';
import {
  X,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  CheckCircle2,
  XCircle,
  Download,
  AlertTriangle,
  RefreshCw,
  Loader2,
} from 'lucide-react';
import { PendingDoctorItem } from '../../types/admin';
import {
  getLicenseFullUrl,
  fetchDoctorLicenseBlob,
  detectLicenseFileKind,
  LicenseFileKind,
} from '../../services/adminApi';

interface ViewLicenseModalProps {
  doctor: PendingDoctorItem;
  onClose: () => void;
  onApprove: (doctor: PendingDoctorItem) => void;
  onReject: (doctor: PendingDoctorItem) => void;
  isProcessing?: boolean;
}

export const ViewLicenseModal: React.FC<ViewLicenseModalProps> = ({
  doctor,
  onClose,
  onApprove,
  onReject,
  isProcessing = false,
}) => {
  const fullUrl = getLicenseFullUrl(doctor.licenseFileUrl);
  const initialDetection = detectLicenseFileKind(null, doctor.licenseFileUrl);
  const defaultFileName =
    (doctor.licenseFileUrl || '').replace(/\\/g, '/').split('?')[0].split('/').pop() ||
    'doctor-license';

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileKind, setFileKind] = useState<LicenseFileKind>(initialDetection.kind);
  const [resolvedFileName, setResolvedFileName] = useState<string>(defaultFileName);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState<number>(0);

  // Track created object URL in a ref so we always revoke it on unmount or reload
  const activeObjectUrlRef = useRef<string | null>(null);

  const revokeCurrentObjectUrl = useCallback(() => {
    if (activeObjectUrlRef.current) {
      URL.revokeObjectURL(activeObjectUrlRef.current);
      activeObjectUrlRef.current = null;
    }
  }, []);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isProcessing) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, isProcessing]);

  // Fetch the license via Axios with JWT auth as a Blob and generate a temporary object URL
  useEffect(() => {
    let isCancelled = false;
    const controller = new AbortController();

    const loadLicenseFile = async () => {
      revokeCurrentObjectUrl();
      setIsLoading(true);
      setErrorMessage(null);
      setPreviewUrl(null);

      if (!fullUrl) {
        setErrorMessage('No license file path was provided for this doctor.');
        setIsLoading(false);
        return;
      }

      // If it is already a data: or blob: URL, display it directly
      if (fullUrl.startsWith('data:') || fullUrl.startsWith('blob:')) {
        const detected = detectLicenseFileKind(null, fullUrl);
        setFileKind(detected.kind);
        setPreviewUrl(fullUrl);
        setIsLoading(false);
        return;
      }

      try {
        const result = await fetchDoctorLicenseBlob(doctor.licenseFileUrl, controller.signal);
        if (isCancelled) {
          URL.revokeObjectURL(result.objectUrl);
          return;
        }

        activeObjectUrlRef.current = result.objectUrl;
        setFileKind(result.kind);
        setResolvedFileName(result.fileName || defaultFileName);
        setPreviewUrl(result.objectUrl);
        setIsLoading(false);
      } catch (err: any) {
        if (isCancelled || axios.isCancel(err) || err?.name === 'CanceledError' || err?.name === 'AbortError') {
          return;
        }

        const status = err?.response?.status;
        const isApiProtectedPath = /\/api\//i.test(fullUrl);

        // If the backend serves a static image without CORS headers for XHR/Axios,
        // fallback cleanly to direct <img> rendering using the full backend URL.
        if (!status && !isApiProtectedPath && initialDetection.kind === 'image') {
          setFileKind('image');
          setPreviewUrl(fullUrl);
          setIsLoading(false);
          return;
        }

        if (status === 401 || status === 403) {
          setErrorMessage(
            'Authentication required to view this license file. Please verify your admin session and try again.'
          );
        } else if (status === 404) {
          setErrorMessage(
            'The license document could not be found on the server (404). It may have been moved or removed.'
          );
        } else {
          setErrorMessage(
            err?.message ||
              'Unable to load the license document for inline preview. You can try again or use the fallback options below.'
          );
        }
        setIsLoading(false);
      }
    };

    loadLicenseFile();

    return () => {
      isCancelled = true;
      controller.abort();
      revokeCurrentObjectUrl();
    };
  }, [doctor.licenseFileUrl, fullUrl, defaultFileName, initialDetection.kind, reloadTick, revokeCurrentObjectUrl]);

  const handleDownload = () => {
    const targetUrl = previewUrl || fullUrl;
    if (!targetUrl) return;

    const link = document.createElement('a');
    link.href = targetUrl;
    link.download = resolvedFileName;
    if (!targetUrl.startsWith('blob:') && !targetUrl.startsWith('data:')) {
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    }
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const openInNewTabHref = previewUrl || fullUrl;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={() => {
        if (!isProcessing) onClose();
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl sm:rounded-3xl shadow-2xl max-w-5xl w-full max-h-[94vh] flex flex-col border border-slate-200 overflow-hidden relative animate-in zoom-in-95 duration-150"
      >
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70 shrink-0 gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0 shadow-xs">
              {fileKind === 'image' ? (
                <ImageIcon className="w-5 h-5" />
              ) : (
                <FileText className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-bold text-slate-900 truncate">
                  Dr. {doctor.fullName}
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-blue-100 text-blue-700">
                  ID #{doctor.doctorId}
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-200/80 text-slate-700 uppercase">
                  {fileKind === 'image' ? 'Image' : fileKind === 'pdf' ? 'PDF' : 'Document'}
                </span>
              </div>
              <p className="text-xs text-slate-500 truncate flex items-center gap-1.5 mt-0.5">
                <span>Medical License:</span>
                <code className="text-[11px] font-mono text-slate-700 bg-slate-200/60 px-1.5 py-0.5 rounded truncate max-w-xs sm:max-w-md">
                  {resolvedFileName}
                </code>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isProcessing}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body: Inline Image / PDF Viewer */}
        <div className="flex-1 bg-slate-100/90 relative overflow-auto flex items-center justify-center p-3 sm:p-5 min-h-[360px]">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
              <Loader2 className="w-9 h-9 text-blue-600 animate-spin" />
              <div>
                <p className="text-sm font-bold text-slate-800">Loading License Document...</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Fetching secure preview for Dr. {doctor.fullName}
                </p>
              </div>
            </div>
          ) : errorMessage ? (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs max-w-md w-full p-6 text-center flex flex-col items-center">
              <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center mb-3">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <h4 className="text-sm font-bold text-slate-900">
                Unable to Preview License Document
              </h4>
              <p className="text-xs text-slate-500 mt-1.5 mb-5 leading-relaxed">
                {errorMessage}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setReloadTick((prev) => prev + 1)}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Retry Preview</span>
                </button>
                {fullUrl && (
                  <a
                    href={fullUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open in New Tab</span>
                  </a>
                )}
              </div>
            </div>
          ) : previewUrl && fileKind === 'image' ? (
            <div className="w-full flex items-center justify-center">
              <img
                src={previewUrl}
                alt={`Medical License for Dr. ${doctor.fullName}`}
                className="max-w-full max-h-[75vh] object-contain rounded-xl shadow-md bg-white border border-slate-200"
                onError={() => {
                  setPreviewUrl(null);
                  setErrorMessage(
                    'The license image could not be displayed inline. Please try opening it in a new tab or downloading it.'
                  );
                }}
              />
            </div>
          ) : previewUrl && fileKind === 'pdf' ? (
            <iframe
              src={previewUrl}
              title={`Medical License PDF for Dr. ${doctor.fullName}`}
              className="w-full h-[75vh] border-0 rounded-xl bg-white shadow-sm"
              onError={() => {
                setErrorMessage(
                  'Your browser could not display this PDF inline. Please use Open in New Tab or Download below.'
                );
              }}
            />
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs max-w-md w-full p-6 text-center flex flex-col items-center">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mb-3">
                <FileText className="w-6 h-6" />
              </div>
              <h4 className="text-sm font-bold text-slate-900">Inline Preview Not Available</h4>
              <p className="text-xs text-slate-500 mt-1.5 mb-5 leading-relaxed">
                This file format cannot be previewed directly in the browser. Use Download or Open in New Tab below to inspect the document.
              </p>
              <button
                type="button"
                onClick={handleDownload}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download File</span>
              </button>
            </div>
          )}
        </div>

        {/* Modal Footer with Fallback Actions & Verification Controls */}
        <div className="px-5 py-3.5 bg-white border-t border-slate-100 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shrink-0">
          {/* Secondary Fallback Buttons: Open in New Tab & Download */}
          <div className="flex items-center gap-2 flex-wrap">
            {openInNewTabHref && (
              <a
                href={openInNewTabHref}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 transition-colors flex items-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5 text-slate-500" />
                <span>Open in New Tab</span>
              </a>
            )}
            {(previewUrl || fullUrl) && (
              <button
                type="button"
                onClick={handleDownload}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-slate-500" />
                <span>Download</span>
              </button>
            )}
          </div>

          {/* Primary Review Actions */}
          <div className="flex items-center gap-2 justify-end flex-wrap">
            <button
              type="button"
              onClick={onClose}
              disabled={isProcessing}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              Close
            </button>

            <button
              type="button"
              onClick={() => onReject(doctor)}
              disabled={isProcessing}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <XCircle className="w-4 h-4" />
              <span>Reject Doctor</span>
            </button>

            <button
              type="button"
              onClick={() => onApprove(doctor)}
              disabled={isProcessing}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm shadow-emerald-600/30 transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Approve Doctor</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
