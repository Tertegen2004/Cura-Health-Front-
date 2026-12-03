import React, { useState } from 'react';
import { FileText, Image as ImageIcon, HardDrive, AlertCircle } from 'lucide-react';
import { MedicalRecordDto } from '../../types/medicalRecord';
import { buildResolvedFileUrl } from '../../services/medicalRecordsService';

export interface DocumentPreviewProps {
  record: MedicalRecordDto;
  fileUrl?: string;
  className?: string;
  minHeight?: string;
}

export const DocumentPreview: React.FC<DocumentPreviewProps> = ({
  record,
  fileUrl: customFileUrl,
  className = '',
  minHeight = '500px',
}) => {
  const [hasError, setHasError] = useState(false);

  const effectiveFileName =
    record.fileName ||
    (record.filePath ? String(record.filePath).replace(/\\/g, '/').split('/').pop() : '') ||
    `${record.title.replace(/\s+/g, '_')}.pdf`;

  const effectiveUrl = buildResolvedFileUrl(customFileUrl || record.fileUrl || record.filePath);

  const rawPath = (effectiveUrl || effectiveFileName || record.filePath || '').toLowerCase();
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

  if (hasError) {
    return (
      <div
        className={`p-8 rounded-2xl border border-slate-200 bg-slate-50 text-center flex flex-col items-center justify-center gap-3 ${className}`}
      >
        <div className="w-14 h-14 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center shadow-xs">
          <AlertCircle className="w-7 h-7" />
        </div>
        <div>
          <p className="font-bold text-slate-800 text-sm">Preview Unavailable</p>
          <p className="text-xs text-slate-500 mt-0.5">
            The file could not be displayed inline. You can download it directly using the button below.
          </p>
        </div>
      </div>
    );
  }

  // 1. Images (JPG, PNG, JPEG, etc.): Standard <img> tag with maxWidth: '100%', objectFit: 'contain'
  if (isImage && effectiveUrl) {
    return (
      <div
        className={`rounded-2xl border border-slate-200 bg-slate-900/5 p-3 flex items-center justify-center min-h-[280px] max-h-[560px] overflow-hidden ${className}`}
      >
        <img
          src={effectiveUrl}
          alt={record.title}
          onError={() => setHasError(true)}
          style={{ maxWidth: '100%', maxHeight: '520px', objectFit: 'contain' }}
          className="rounded-xl shadow-xs"
        />
      </div>
    );
  }

  // 2. PDFs: <object> and <iframe> with minHeight (default 500px) and width="100%"
  if (isPdf && effectiveUrl) {
    return (
      <div
        className={`rounded-2xl border border-slate-200 overflow-hidden bg-slate-100 shadow-xs ${className}`}
      >
        <object
          data={effectiveUrl}
          type="application/pdf"
          width="100%"
          style={{ width: '100%', minHeight, height: '560px' }}
          className="w-full rounded-2xl bg-white"
        >
          <iframe
            src={effectiveUrl}
            title={record.title}
            width="100%"
            style={{ width: '100%', minHeight, height: '560px', border: 'none' }}
            className="w-full rounded-2xl bg-white"
          >
            <div className="p-8 text-center text-slate-500">
              <p className="font-semibold text-slate-700">
                PDF preview is not supported directly by your browser.
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Please use the download button below to view the PDF document.
              </p>
            </div>
          </iframe>
        </object>
      </div>
    );
  }

  // Fallback for other file types or when URL is empty
  return (
    <div
      className={`p-8 rounded-2xl border border-slate-200 bg-gradient-to-b from-slate-50 to-white text-center flex flex-col items-center justify-center gap-3 ${className}`}
    >
      <div className="w-16 h-16 rounded-3xl bg-sky-100 text-sky-700 flex items-center justify-center shadow-xs">
        {isPdf ? (
          <FileText className="w-8 h-8" />
        ) : isImage ? (
          <ImageIcon className="w-8 h-8" />
        ) : (
          <HardDrive className="w-8 h-8" />
        )}
      </div>
      <div>
        <p className="font-bold text-slate-800 text-sm">{effectiveFileName}</p>
        <p className="text-[11px] text-slate-400 mt-0.5">
          {isPdf
            ? 'Portable Document Format (PDF)'
            : isImage
            ? 'Medical Diagnostic Image'
            : 'Diagnostic Medical Document'}
        </p>
      </div>
    </div>
  );
};
