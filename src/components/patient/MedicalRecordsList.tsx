import React, { useState, useEffect, useCallback } from 'react';
import {
  FileText,
  Eye,
  Download,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Loader2,
  FolderOpen,
  Plus,
  RefreshCw,
  ExternalLink,
  HardDrive,
  FileSpreadsheet,
  Image as ImageIcon,
  Activity,
  CheckCircle2,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { MedicalRecordDto, PaginatedMedicalRecordsResponse } from '../../types/medicalRecord';
import {
  fetchPaginatedMedicalRecordsApi,
  MEDICAL_RECORDS_API_BASE,
} from '../../services/medicalRecordsService';
import { ViewMedicalRecordModal } from './ViewMedicalRecordModal';

interface MedicalRecordsListProps {
  pageSize?: number;
  patientId?: number | string;
  onViewRecord?: (record: MedicalRecordDto) => void;
  onUploadClick?: () => void;
  refreshTrigger?: number;
}

export const MedicalRecordsList: React.FC<MedicalRecordsListProps> = ({
  pageSize = 10,
  onViewRecord,
  onUploadClick,
  refreshTrigger = 0,
}) => {
  // State Management according to requirement 1
  const [records, setRecords] = useState<MedicalRecordDto[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [pageNumber, setPageNumber] = useState<number>(1);
  const [totalItems, setTotalItems] = useState<number>(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [localSelectedRecord, setLocalSelectedRecord] = useState<MedicalRecordDto | null>(null);

  /**
   * Fetch paginated records from GET /api/patients/me/medical-records?pageNumber={page}&pageSize={size}
   * The patientId parameter has been removed entirely; backend relies on JWT token.
   */
  const fetchRecords = useCallback(
    async (page: number) => {
      setLoading(true);
      setErrorMessage(null);

      try {
        const response: PaginatedMedicalRecordsResponse = await fetchPaginatedMedicalRecordsApi(
          page,
          pageSize
        );

        setRecords(response.data || []);
        setPageNumber(response.pageNumber || page);
        setTotalItems(response.totalItems || 0);
      } catch (err: any) {
        console.error('Error fetching medical records list:', err);
        setErrorMessage('Failed to load medical records. Please try again.');
        setRecords([]);
      } finally {
        setLoading(false);
      }
    },
    [pageSize]
  );

  // Fetch data on component mount and whenever current page or refreshTrigger changes
  useEffect(() => {
    fetchRecords(pageNumber);
  }, [pageNumber, fetchRecords, refreshTrigger]);

  // Derived pagination variables
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const hasPrevious = pageNumber > 1;
  const hasNext = pageNumber < totalPages;

  const handlePrevPage = () => {
    if (hasPrevious && !loading) {
      setPageNumber((prev) => Math.max(1, prev - 1));
    }
  };

  const handleNextPage = () => {
    if (hasNext && !loading) {
      setPageNumber((prev) => Math.min(totalPages, prev + 1));
    }
  };

  /**
   * Format dates nicely (e.g., "Oct 26, 2026 • 02:30 PM")
   */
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

  /**
   * Format time nicely
   */
  const formatTime = (dateStr?: string): string => {
    if (!dateStr) return '';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return '';
      return d.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '';
    }
  };

  /**
   * Helper to resolve file URL from filePath or fileUrl
   */
  const resolveFileUrl = (record: MedicalRecordDto): string => {
    if (record.fileUrl) return record.fileUrl;
    if (record.filePath) {
      if (record.filePath.startsWith('http://') || record.filePath.startsWith('https://') || record.filePath.startsWith('data:')) {
        return record.filePath;
      }
      return `${MEDICAL_RECORDS_API_BASE}${record.filePath.startsWith('/') ? '' : '/'}${record.filePath}`;
    }
    return '';
  };

  /**
   * Handle File Viewing (opens file using filePath URL or invokes viewer modal)
   */
  const handleViewFile = (record: MedicalRecordDto, e: React.MouseEvent) => {
    e.stopPropagation();

    if (onViewRecord) {
      onViewRecord(record);
      return;
    }

    setLocalSelectedRecord(record);
  };

  /**
   * Handle File Download
   */
  const handleDownloadFile = (record: MedicalRecordDto, e: React.MouseEvent) => {
    e.stopPropagation();
    const targetUrl = resolveFileUrl(record);

    if (targetUrl && (targetUrl.startsWith('data:') || targetUrl.startsWith('blob:'))) {
      const link = document.createElement('a');
      link.href = targetUrl;
      link.download = record.fileName || `${record.title.replace(/\s+/g, '_')}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      return;
    }

    if (targetUrl) {
      const link = document.createElement('a');
      link.href = targetUrl;
      link.download = record.fileName || `${record.title.replace(/\s+/g, '_')}.pdf`;
      link.target = '_blank';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      return;
    }

    // Fallback document generation
    const content = `Medical Record #${record.id}\nTitle: ${record.title}\nType: ${record.recordType}\nDate: ${record.uploadedAt || record.uploadDate}\n\nClinical Notes:\n${record.description || 'No description provided.'}`;
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = record.fileName || `${record.title.replace(/\s+/g, '_')}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const getRecordBadgeClass = (type: string) => {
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
      return <ImageIcon className="w-4 h-4 text-sky-600" />;
    }
    return <FileText className="w-4 h-4 text-sky-600" />;
  };

  return (
    <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs overflow-hidden flex flex-col">
      {/* Table Header Bar */}
      <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-slate-50/70 to-white">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-sky-50 text-sky-600 flex items-center justify-center shadow-2xs border border-sky-100">
            <FolderOpen className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 tracking-tight flex items-center gap-2">
              Uploaded Records Directory
              {!loading && (
                <span className="text-[11px] font-semibold text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">
                  {totalItems} {totalItems === 1 ? 'file' : 'files'}
                </span>
              )}
            </h3>
            <p className="text-xs text-slate-500 font-medium">
              View and download your official health reports and scans
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto">
          <button
            type="button"
            onClick={() => fetchRecords(pageNumber)}
            disabled={loading}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            title="Refresh list"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-sky-600' : ''}`} />
          </button>

          {onUploadClick && (
            <button
              type="button"
              onClick={onUploadClick}
              className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Upload Record</span>
            </button>
          )}
        </div>
      </div>

      {/* Error Banner */}
      {errorMessage && (
        <div className="mx-5 mt-4 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center justify-between">
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={() => fetchRecords(pageNumber)}
            className="underline font-bold hover:text-rose-900 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Main Content: Table or Loading or Empty State */}
      <div className="overflow-x-auto min-h-[300px]">
        {loading ? (
          /* Loading Skeleton Table */
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/80 border-b border-slate-100 uppercase tracking-wider text-[10px] font-bold text-slate-400">
              <tr>
                <th className="px-6 py-3.5">Title</th>
                <th className="px-6 py-3.5">Type</th>
                <th className="px-6 py-3.5">Date</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {[1, 2, 3, 4, 5].map((idx) => (
                <tr key={idx} className="animate-pulse">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-slate-200 shrink-0" />
                      <div className="space-y-1.5 flex-1 max-w-sm">
                        <div className="h-3.5 bg-slate-200 rounded-md w-3/4" />
                        <div className="h-2.5 bg-slate-100 rounded-md w-1/2" />
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="h-5 bg-slate-200 rounded-full w-20" />
                  </td>
                  <td className="px-6 py-4">
                    <div className="h-3.5 bg-slate-200 rounded-md w-24" />
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="inline-flex gap-2">
                      <div className="h-7 bg-slate-200 rounded-xl w-14" />
                      <div className="h-7 bg-slate-200 rounded-xl w-7" />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : records.length === 0 ? (
          /* Requirement 5: Visually Appealing "No records found" Empty State */
          <div className="py-16 px-6 text-center flex flex-col items-center justify-center space-y-3">
            <div className="w-16 h-16 rounded-3xl bg-slate-100 text-slate-400 flex items-center justify-center shadow-inner">
              <FolderOpen className="w-8 h-8 text-slate-400" />
            </div>
            <div className="max-w-sm space-y-1">
              <h4 className="text-sm font-bold text-slate-800">No medical records found</h4>
              <p className="text-xs text-slate-500 leading-relaxed">
                You have not uploaded any lab results, medical scans, or clinical notes yet.
              </p>
            </div>
            {onUploadClick && (
              <button
                type="button"
                onClick={onUploadClick}
                className="mt-2 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Upload First Record</span>
              </button>
            )}
          </div>
        ) : (
          /* Requirement 2: Clean, Modern Data Table */
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/80 border-b border-slate-100 uppercase tracking-wider text-[10px] font-bold text-slate-400">
              <tr>
                <th className="px-6 py-3.5">Title</th>
                <th className="px-6 py-3.5">Type</th>
                <th className="px-6 py-3.5">Date</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {records.map((record, index) => {
                const dateDisplay = formatDate(record.uploadedAt || record.uploadDate);
                const timeDisplay = formatTime(record.uploadedAt || record.uploadDate);

                return (
                  <tr
                    key={`med-rec-row-${record.id || 'rec'}-${index}`}
                    onClick={(e) => handleViewFile(record, e)}
                    className="hover:bg-slate-50/80 transition-colors cursor-pointer group"
                  >
                    {/* 1. Title Column */}
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-600 group-hover:bg-sky-600 group-hover:text-white transition-colors flex items-center justify-center shrink-0 shadow-2xs">
                          {getFileIcon(record)}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 group-hover:text-sky-600 transition-colors leading-snug truncate max-w-xs sm:max-w-sm md:max-w-md">
                            {record.title}
                          </p>
                          {record.description ? (
                            <p className="text-[11px] text-slate-400 truncate max-w-xs sm:max-w-sm mt-0.5">
                              {record.description}
                            </p>
                          ) : record.filePath ? (
                            <p className="text-[11px] text-slate-400 truncate max-w-xs sm:max-w-sm mt-0.5 font-mono">
                              {record.filePath}
                            </p>
                          ) : null}
                        </div>
                      </div>
                    </td>

                    {/* 2. Type Column */}
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span
                        className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${getRecordBadgeClass(
                          record.recordType
                        )}`}
                      >
                        {record.recordType}
                      </span>
                    </td>

                    {/* 3. Date Column (Formatted Nicely) */}
                    <td className="px-6 py-4 whitespace-nowrap text-slate-600 font-medium">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <div>
                          <span>{dateDisplay}</span>
                          {timeDisplay && (
                            <span className="text-[10px] text-slate-400 block font-normal">
                              {timeDisplay}
                            </span>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* 4. Actions Column: View / Download */}
                    <td className="px-6 py-4 whitespace-nowrap text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={(e) => handleViewFile(record, e)}
                          className="px-3 py-1.5 rounded-xl font-bold text-xs bg-sky-50 text-sky-700 hover:bg-sky-100 hover:text-sky-800 transition-colors cursor-pointer flex items-center gap-1.5 shadow-2xs"
                          title="View document"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>View</span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => handleDownloadFile(record, e)}
                          className="p-1.5 rounded-xl text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
                          title="Download file"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Requirement 3: Pagination Controls at the bottom of the table */}
      <div className="p-4 px-6 border-t border-slate-100 bg-slate-50/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="text-slate-500 font-medium">
          {totalItems > 0 ? (
            <span>
              Showing{' '}
              <strong className="text-slate-800">
                {(pageNumber - 1) * pageSize + 1}
              </strong>{' '}
              to{' '}
              <strong className="text-slate-800">
                {Math.min(pageNumber * pageSize, totalItems)}
              </strong>{' '}
              of <strong className="text-slate-800">{totalItems}</strong> records
            </span>
          ) : (
            <span>0 records</span>
          )}
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto">
          <button
            type="button"
            onClick={handlePrevPage}
            disabled={!hasPrevious || loading}
            className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white font-bold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 shadow-2xs"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Previous</span>
          </button>

          <span className="px-2 text-xs font-bold text-slate-600">
            Page {pageNumber} of {totalPages}
          </span>

          <button
            type="button"
            onClick={handleNextPage}
            disabled={!hasNext || loading}
            className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white font-bold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 shadow-2xs"
          >
            <span>Next</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Inline Document Preview Modal */}
      <ViewMedicalRecordModal
        record={localSelectedRecord}
        isOpen={!!localSelectedRecord}
        onClose={() => setLocalSelectedRecord(null)}
      />
    </div>
  );
};
