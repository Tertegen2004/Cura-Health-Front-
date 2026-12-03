import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  FileText,
  Calendar,
  Eye,
  Download,
  FolderOpen,
  ChevronLeft,
  ChevronRight,
  Loader2,
  RefreshCw,
  Sparkles,
  ExternalLink,
  ShieldCheck,
  Stethoscope,
  Image as ImageIcon,
  AlertCircle,
  FileSpreadsheet,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { MedicalRecordDto, PaginatedMedicalRecordsResponse } from '../../types/medicalRecord';
import {
  fetchPaginatedMedicalRecordsApi,
  extractIntegerPatientId,
  MEDICAL_RECORDS_API_BASE,
  buildResolvedFileUrl,
} from '../../services/medicalRecordsService';
import { ViewMedicalRecordModal } from '../patient/ViewMedicalRecordModal';
import { DocumentPreview } from '../common/DocumentPreview';

interface PatientMedicalHistoryDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  patientId?: number | string | null;
  patientName?: string;
  appointmentId?: number | string;
  authToken?: string | null;
}

export const PatientMedicalHistoryDrawer: React.FC<PatientMedicalHistoryDrawerProps> = ({
  isOpen,
  onClose,
  patientId,
  patientName = 'Patient',
  appointmentId,
  authToken,
}) => {
  const [records, setRecords] = useState<MedicalRecordDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [pageNumber, setPageNumber] = useState(1);
  const [pageSize] = useState(5); // Compact pagination suited for drawer view
  const [totalItems, setTotalItems] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Selected record for full document preview
  const [selectedRecordForPreview, setSelectedRecordForPreview] = useState<MedicalRecordDto | null>(null);
  const [inlinePreviewId, setInlinePreviewId] = useState<number | string | null>(null);

  // Ensure strict integer patientId extracted dynamically from selected appointment
  const validIntegerPatientId = extractIntegerPatientId(patientId);

  /**
   * Fetch paginated medical records using Doctor JWT Bearer token
   * GET /api/patients/{patientId}/medical-records?pageNumber={page}&pageSize={size}
   * Backend strictly requires the integer patientId from the selected appointment, with zero hardcoded fallbacks.
   */
  const loadRecords = useCallback(
    async (page: number) => {
      setLoading(true);
      setErrorMessage(null);

      if (!validIntegerPatientId) {
        console.warn(
          `[PatientMedicalHistoryDrawer] No valid integer patientId provided (received: ${patientId}). Cannot fetch patient medical records.`
        );
        setErrorMessage(
          'No valid patient ID found for this appointment. Cannot load medical records.'
        );
        setRecords([]);
        setLoading(false);
        return;
      }

      try {
        const response: PaginatedMedicalRecordsResponse = await fetchPaginatedMedicalRecordsApi(
          validIntegerPatientId,
          page,
          pageSize,
          authToken
        );

        setRecords(response.data || []);
        setPageNumber(response.pageNumber || page);
        setTotalItems(response.totalItems || 0);
      } catch (err: any) {
        console.error('Doctor fetch medical records error:', err);
        setErrorMessage(
          err?.response?.data?.message ||
            'Unable to retrieve patient records. Please check doctor permissions.'
        );
        setRecords([]);
      } finally {
        setLoading(false);
      }
    },
    [validIntegerPatientId, patientId, pageSize, authToken]
  );

  useEffect(() => {
    if (isOpen) {
      loadRecords(pageNumber);
    }
  }, [isOpen, pageNumber, loadRecords]);

  // Derived pagination
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const hasPrevious = pageNumber > 1;
  const hasNext = pageNumber < totalPages;

  const handlePrevPage = () => {
    if (hasPrevious && !loading) {
      setPageNumber((p) => Math.max(1, p - 1));
    }
  };

  const handleNextPage = () => {
    if (hasNext && !loading) {
      setPageNumber((p) => Math.min(totalPages, p + 1));
    }
  };

  const formatDate = (dateStr?: string): string => {
    if (!dateStr) return 'N/A';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return dateStr;
    }
  };

  const formatFileSize = (bytes?: number): string => {
    if (!bytes) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const resolveFileUrl = (record: MedicalRecordDto): string => {
    return buildResolvedFileUrl(record.fileUrl || record.filePath);
  };

  const handleViewFile = (record: MedicalRecordDto, e: React.MouseEvent) => {
    e.stopPropagation();
    const resolvedUrl = buildResolvedFileUrl(record.fileUrl || record.filePath);
    const effectiveFileName =
      record.fileName ||
      (record.filePath ? String(record.filePath).replace(/\\/g, '/').split('/').pop() : '') ||
      `${record.title.replace(/\s+/g, '_')}.pdf`;

    const ext = (effectiveFileName || resolvedUrl).toLowerCase().split('?')[0].split('.').pop() || '';
    let fileType = record.fileType;
    if (!fileType) {
      if (['jpg', 'jpeg'].includes(ext)) fileType = 'image/jpeg';
      else if (ext === 'png') fileType = 'image/png';
      else if (ext === 'webp') fileType = 'image/webp';
      else if (ext === 'pdf') fileType = 'application/pdf';
    }

    setSelectedRecordForPreview({
      ...record,
      fileUrl: resolvedUrl,
      filePath: resolvedUrl,
      fileName: effectiveFileName,
      fileType,
    });
  };

  const handleDownloadFile = (record: MedicalRecordDto, e: React.MouseEvent) => {
    e.stopPropagation();
    const targetUrl = resolveFileUrl(record);
    const fileName =
      record.fileName ||
      (record.filePath ? record.filePath.split('/').pop() : `${record.title.replace(/\s+/g, '_')}.pdf`) ||
      'document.pdf';

    if (targetUrl && (targetUrl.startsWith('data:') || targetUrl.startsWith('blob:'))) {
      const link = document.createElement('a');
      link.href = targetUrl;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      return;
    }

    if (targetUrl) {
      const link = document.createElement('a');
      link.href = targetUrl;
      link.download = fileName;
      link.target = '_blank';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      return;
    }

    // Fallback generated document
    const content = `Patient Medical Record: ${record.title}\nPatient: ${patientName} (ID: ${patientId})\nType: ${record.recordType}\nDate: ${record.uploadedAt || record.uploadDate}\n\nClinical Findings:\n${record.description || 'No description provided.'}`;
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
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

  const getFileIcon = (record: MedicalRecordDto) => {
    const name = (record.fileName || record.filePath || '').toLowerCase();
    if (name.endsWith('.png') || name.endsWith('.jpg') || name.endsWith('.jpeg')) {
      return <ImageIcon className="w-4 h-4 text-teal-600" />;
    }
    return <FileText className="w-4 h-4 text-teal-600" />;
  };

  if (!isOpen) return null;

  return (
    <>
      <AnimatePresence>
        <div className="fixed inset-0 z-50 overflow-hidden flex justify-end">
          {/* Backdrop (Darkened blur) */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs transition-opacity"
          />

          {/* Drawer Container (Sliding in from Right) */}
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 300 }}
            className="relative w-full max-w-lg bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col z-10 overflow-hidden"
          >
            {/* Drawer Header */}
            <div className="p-5 bg-gradient-to-r from-teal-800 via-teal-700 to-emerald-700 text-white flex items-center justify-between shrink-0 shadow-sm">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-white/15 backdrop-blur-md flex items-center justify-center border border-white/20 text-white shrink-0">
                  <FolderOpen className="w-5 h-5 text-teal-100" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-400/20 text-emerald-200 border border-emerald-400/30 uppercase tracking-wider">
                      Medical Records
                    </span>
                    {appointmentId && (
                      <span className="text-[10px] text-teal-200 font-mono font-medium">
                        Apt #{appointmentId}
                      </span>
                    )}
                  </div>
                  <h3 className="text-sm font-bold text-white tracking-tight truncate mt-0.5">
                    {patientName}&apos;s Medical History
                  </h3>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => loadRecords(pageNumber)}
                  disabled={loading}
                  className="p-2 rounded-xl text-teal-100 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  title="Refresh records"
                >
                  <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  className="p-2 rounded-xl text-teal-100 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  aria-label="Close medical history drawer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Doctor Diagnostic Context Banner */}
            <div className="bg-teal-50/70 border-b border-teal-100 px-5 py-3 text-xs text-teal-900 flex items-center gap-2.5 shrink-0">
              <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0" />
              <p className="text-[11px] leading-relaxed text-teal-800">
                <strong className="font-semibold">Clinical Decision Support:</strong> Review patient
                lab results, radiograph scans, and previous diagnostic reports before issuing a
                prescription.
              </p>
            </div>

            {/* Error Banner */}
            {errorMessage && (
              <div className="m-4 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2 shrink-0">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-500 mt-0.5" />
                <span className="flex-1">{errorMessage}</span>
              </div>
            )}

            {/* Content Area */}
            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {loading ? (
                /* Loading Skeleton */
                <div className="space-y-3">
                  {[1, 2, 3].map((idx) => (
                    <div
                      key={idx}
                      className="p-4 rounded-2xl border border-slate-200/80 bg-slate-50/50 animate-pulse space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <div className="h-4 bg-slate-200 rounded-md w-20" />
                        <div className="h-3 bg-slate-200 rounded-md w-16" />
                      </div>
                      <div className="h-4 bg-slate-200 rounded-md w-3/4" />
                      <div className="h-3 bg-slate-100 rounded-md w-full" />
                      <div className="h-6 bg-slate-200 rounded-xl w-24 mt-2" />
                    </div>
                  ))}
                </div>
              ) : records.length === 0 ? (
                /* Requirement 3: Empty State */
                <div className="h-full min-h-[320px] flex flex-col items-center justify-center text-center p-6 space-y-3">
                  <div className="w-14 h-14 rounded-2xl bg-teal-50 border border-teal-100 text-teal-600 flex items-center justify-center shadow-xs">
                    <FolderOpen className="w-7 h-7" />
                  </div>
                  <div className="max-w-xs space-y-1">
                    <h4 className="text-sm font-bold text-slate-800">
                      No medical records found for this patient
                    </h4>
                    <p className="text-xs text-slate-500 leading-relaxed">
                      {patientName} has not uploaded any past lab test results, imaging scans, or clinical notes yet.
                    </p>
                  </div>
                </div>
              ) : (
                /* Requirement 4: Compact, paginated list/grid */
                <div className="space-y-3">
                  {records.map((record, index) => {
                    const formattedDate = formatDate(record.uploadedAt || record.uploadDate);
                    const sizeStr = formatFileSize(record.fileSizeBytes);

                    return (
                      <div
                        key={`drawer-rec-${record.id || 'rec'}-${index}`}
                        onClick={(e) => handleViewFile(record, e)}
                        className="p-4 rounded-2xl border border-slate-200/90 hover:border-teal-400 bg-white hover:bg-teal-50/20 hover:shadow-md hover:shadow-teal-600/5 transition-all group cursor-pointer space-y-2.5"
                      >
                        {/* Header: Badge & Date */}
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${getBadgeStyle(
                              record.recordType
                            )}`}
                          >
                            {record.recordType}
                          </span>
                          <span className="text-[11px] text-slate-400 font-medium flex items-center gap-1">
                            <Calendar className="w-3 h-3 text-slate-400" />
                            {formattedDate}
                          </span>
                        </div>

                        {/* Title & Icon */}
                        <div className="flex items-start gap-3">
                          <div className="w-9 h-9 rounded-xl bg-teal-50 group-hover:bg-teal-600 group-hover:text-white text-teal-700 flex items-center justify-center shrink-0 transition-colors shadow-2xs">
                            {getFileIcon(record)}
                          </div>
                          <div className="min-w-0 flex-1">
                            <h4 className="text-xs font-bold text-slate-900 group-hover:text-teal-700 transition-colors leading-snug">
                              {record.title}
                            </h4>
                            <p className="text-[10px] text-slate-400 truncate mt-0.5 font-mono">
                              {record.fileName || record.filePath || 'Attached Document'}{' '}
                              {sizeStr ? `• ${sizeStr}` : ''}
                            </p>
                          </div>
                        </div>

                        {/* Description / Findings preview */}
                        {record.description && (
                          <p className="text-[11px] text-slate-600 bg-slate-50/80 p-2 rounded-xl border border-slate-100 line-clamp-2 leading-relaxed">
                            {record.description}
                          </p>
                        )}

                        {/* Inline Document Preview when toggled */}
                        {inlinePreviewId === record.id && (
                          <div className="pt-2 border-t border-slate-100 space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-teal-800">
                                Document Preview
                              </span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setInlinePreviewId(null);
                                }}
                                className="text-[10px] font-bold text-slate-400 hover:text-slate-600 cursor-pointer"
                              >
                                Collapse
                              </button>
                            </div>
                            <DocumentPreview
                              record={record}
                              fileUrl={resolveFileUrl(record)}
                              minHeight="280px"
                            />
                          </div>
                        )}

                        {/* Action Buttons: View, Inline Preview & Download */}
                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={(e) => handleViewFile(record, e)}
                              className="px-3 py-1.5 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
                              title="Open full view modal"
                            >
                              <Eye className="w-3.5 h-3.5 text-teal-600" />
                              <span>View File</span>
                            </button>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setInlinePreviewId((prev) => (prev === record.id ? null : record.id));
                              }}
                              className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer border ${
                                inlinePreviewId === record.id
                                  ? 'bg-teal-700 text-white border-teal-700'
                                  : 'bg-white hover:bg-slate-100 text-slate-600 border-slate-200'
                              }`}
                              title="Toggle inline preview inside drawer"
                            >
                              <span>{inlinePreviewId === record.id ? 'Close Preview' : 'Inline Preview'}</span>
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={(e) => handleDownloadFile(record, e)}
                            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                            title="Download file"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Pagination Controls at Bottom */}
            <div className="p-4 border-t border-slate-200 bg-slate-50/80 flex items-center justify-between text-xs shrink-0">
              <span className="text-slate-500 font-medium text-[11px]">
                {totalItems > 0 ? (
                  <>
                    Page <strong className="text-slate-800">{pageNumber}</strong> of{' '}
                    <strong className="text-slate-800">{totalPages}</strong> ({totalItems} files)
                  </>
                ) : (
                  '0 files'
                )}
              </span>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handlePrevPage}
                  disabled={!hasPrevious || loading}
                  className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white font-bold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 shadow-2xs text-[11px]"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Prev</span>
                </button>

                <button
                  type="button"
                  onClick={handleNextPage}
                  disabled={!hasNext || loading}
                  className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white font-bold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 shadow-2xs text-[11px]"
                >
                  <span>Next</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      </AnimatePresence>

      {/* Inline Document Preview Modal */}
      <ViewMedicalRecordModal
        record={selectedRecordForPreview}
        isOpen={!!selectedRecordForPreview}
        onClose={() => setSelectedRecordForPreview(null)}
      />
    </>
  );
};
