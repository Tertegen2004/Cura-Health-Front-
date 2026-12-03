import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  FileText,
  Download,
  Calendar,
  Tag,
  FileCheck,
  ExternalLink,
  Trash2,
  HardDrive,
  FileCode,
  Image as ImageIcon,
} from 'lucide-react';
import { MedicalRecordDto } from '../../types/medicalRecord';
import {
  MEDICAL_RECORDS_API_BASE,
  buildResolvedFileUrl,
} from '../../services/medicalRecordsService';
import { DocumentPreview } from '../common/DocumentPreview';

interface ViewMedicalRecordModalProps {
  record: MedicalRecordDto | null;
  isOpen: boolean;
  onClose: () => void;
  onDelete?: (recordId: number | string) => void;
}

export const ViewMedicalRecordModal: React.FC<ViewMedicalRecordModalProps> = ({
  record,
  isOpen,
  onClose,
  onDelete,
}) => {
  if (!record) return null;

  const effectiveFileName =
    record.fileName ||
    (record.filePath ? String(record.filePath).replace(/\\/g, '/').split('/').pop() : '') ||
    `${record.title.replace(/\s+/g, '_')}.pdf`;

  // Safely resolve file URL with support for backslashes, localhost, data URLs, etc.
  const resolvedFileUrl = buildResolvedFileUrl(record.fileUrl || record.filePath);

  const rawPath = (resolvedFileUrl || effectiveFileName || record.filePath || '').toLowerCase();
  const fileExt = rawPath.split('?')[0].split('#')[0].split('.').pop() || '';

  const isImage =
    record.fileType?.startsWith('image/') ||
    ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'svg'].includes(fileExt) ||
    effectiveFileName.toLowerCase().endsWith('.png') ||
    effectiveFileName.toLowerCase().endsWith('.jpg') ||
    effectiveFileName.toLowerCase().endsWith('.jpeg') ||
    effectiveFileName.toLowerCase().endsWith('.webp');

  const isPdf =
    record.fileType === 'application/pdf' ||
    fileExt === 'pdf' ||
    effectiveFileName.toLowerCase().endsWith('.pdf');

  const formatFileSize = (bytes?: number): string => {
    if (!bytes) return 'N/A';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const rawDate = record.uploadedAt || record.uploadDate || new Date().toISOString();
  const formattedDate = new Date(rawDate).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const handleDownload = () => {
    if (resolvedFileUrl) {
      const link = document.createElement('a');
      link.href = resolvedFileUrl;
      link.download = effectiveFileName;
      if (!resolvedFileUrl.startsWith('data:') && !resolvedFileUrl.startsWith('blob:')) {
        link.target = '_blank';
      }
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      return;
    }

    // Fallback synthetic download if fileUrl is placeholder
    const dummyContent = `Medical Record: ${record.title}\nType: ${record.recordType}\nDate: ${rawDate}\n\nDescription:\n${record.description || 'No description provided.'}`;
    const blob = new Blob([dummyContent], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = effectiveFileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const getBadgeStyle = (type: string) => {
    switch (type.toLowerCase()) {
      case 'lab result':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'x-ray':
        return 'bg-indigo-50 text-indigo-700 border-indigo-200';
      case 'mri':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'ultrasound':
        return 'bg-purple-50 text-purple-700 border-purple-200';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs cursor-pointer"
          />

          {/* Modal Container */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 15 }}
            transition={{ type: 'spring', damping: 25, stiffness: 350 }}
            className="relative w-full max-w-4xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden z-10 my-6 flex flex-col max-h-[92vh]"
          >
            {/* Header */}
            <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-sky-50/50 via-blue-50/20 to-white shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-sky-600 text-white flex items-center justify-center shadow-md shadow-sky-600/20">
                  {isImage ? <ImageIcon className="w-5 h-5" /> : <FileText className="w-5 h-5" />}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${getBadgeStyle(
                        record.recordType
                      )}`}
                    >
                      {record.recordType}
                    </span>
                    <span className="text-[11px] text-slate-400 font-medium">#{record.id}</span>
                  </div>
                  <h3 className="text-base font-bold text-slate-900 tracking-tight mt-0.5 truncate max-w-sm sm:max-w-md">
                    {record.title}
                  </h3>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="p-6 space-y-5 overflow-y-auto text-xs">
              {/* Metadata Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80">
                  <div className="flex items-center gap-1.5 text-slate-400 mb-1">
                    <Calendar className="w-3.5 h-3.5" />
                    <span className="text-[10px] uppercase font-bold tracking-wider">Uploaded</span>
                  </div>
                  <p className="font-bold text-slate-800">{formattedDate}</p>
                </div>

                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80">
                  <div className="flex items-center gap-1.5 text-slate-400 mb-1">
                    <HardDrive className="w-3.5 h-3.5" />
                    <span className="text-[10px] uppercase font-bold tracking-wider">File Size</span>
                  </div>
                  <p className="font-bold text-slate-800">{formatFileSize(record.fileSizeBytes)}</p>
                </div>

                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 col-span-2 sm:col-span-1">
                  <div className="flex items-center gap-1.5 text-slate-400 mb-1">
                    <FileCode className="w-3.5 h-3.5" />
                    <span className="text-[10px] uppercase font-bold tracking-wider">Format</span>
                  </div>
                  <p className="font-bold text-slate-800 truncate" title={effectiveFileName}>
                    {effectiveFileName}
                  </p>
                </div>
              </div>

              {/* Description */}
              {record.description && (
                <div className="p-4 rounded-2xl bg-sky-50/40 border border-sky-100 space-y-1">
                  <h4 className="font-bold text-slate-700 flex items-center gap-1.5">
                    <FileCheck className="w-4 h-4 text-sky-600" />
                    Clinical Notes & Findings
                  </h4>
                  <p className="text-slate-600 leading-relaxed font-medium pl-5">
                    {record.description}
                  </p>
                </div>
              )}

              {/* File Preview Area */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="block font-bold text-slate-800 text-xs uppercase tracking-wider">
                    Document Preview
                  </label>
                  <span className="text-[11px] font-semibold text-slate-400 bg-slate-100 px-2.5 py-0.5 rounded-full">
                    {isImage ? 'Image File' : isPdf ? 'PDF Document' : 'Document'}
                  </span>
                </div>

                {/* Standard DocumentPreview Component */}
                <DocumentPreview
                  record={record}
                  fileUrl={resolvedFileUrl}
                  minHeight="500px"
                />
              </div>
            </div>

            {/* Footer - Primary Action Buttons */}
            <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between shrink-0">
              <div>
                {onDelete && (
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm('Are you sure you want to delete this medical record?')) {
                        onDelete(record.id);
                        onClose();
                      }
                    }}
                    className="px-3 py-2 rounded-xl font-bold text-rose-600 hover:bg-rose-50 hover:text-rose-700 transition-colors flex items-center gap-1.5 cursor-pointer text-xs"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Record</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl font-bold text-slate-600 hover:text-slate-800 hover:bg-slate-200/60 transition-colors cursor-pointer text-xs"
                >
                  Close
                </button>

                {resolvedFileUrl && (
                  <a
                    href={resolvedFileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
                    title="Open file in separate tab"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open in New Tab</span>
                  </a>
                )}

                <button
                  type="button"
                  onClick={handleDownload}
                  className="px-5 py-2 rounded-xl font-bold text-white bg-gradient-to-r from-sky-600 to-blue-600 hover:from-sky-700 hover:to-blue-700 shadow-md shadow-sky-600/20 flex items-center gap-1.5 transition-all cursor-pointer text-xs"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download</span>
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
