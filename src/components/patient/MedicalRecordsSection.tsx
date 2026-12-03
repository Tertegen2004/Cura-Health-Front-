import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  FileText,
  Upload,
  Search,
  Filter,
  Eye,
  Download,
  Calendar,
  Layers,
  Sparkles,
  FileCheck2,
  HardDrive,
  RefreshCw,
  FolderOpen,
  Image as ImageIcon,
  Activity,
  Plus,
  Table as TableIcon,
  LayoutGrid,
  CheckCircle2,
  AlertCircle,
  FileUp,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { MedicalRecordDto, MedicalRecordType, UploadRecordPayload } from '../../types/medicalRecord';
import {
  fetchMedicalRecordsApi,
  uploadMedicalRecordApi,
  deleteMedicalRecordApi,
} from '../../services/medicalRecordsService';
import { getStoredPatientId } from '../../utils/tokenStorage';
import { UploadMedicalRecordModal } from './UploadMedicalRecordModal';
import { ViewMedicalRecordModal } from './ViewMedicalRecordModal';
import { MedicalRecordsList } from './MedicalRecordsList';

interface MedicalRecordsSectionProps {
  onShowToast?: (message: string) => void;
}

export const MedicalRecordsSection: React.FC<MedicalRecordsSectionProps> = ({ onShowToast }) => {
  const patientId = getStoredPatientId();

  const [records, setRecords] = useState<MedicalRecordDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('table');
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  // Modal States
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [viewingRecord, setViewingRecord] = useState<MedicalRecordDto | null>(null);

  // Load records for current authenticated patient (/api/patients/me/medical-records)
  const loadRecords = useCallback(async (showRefreshIndicator = false) => {
    if (showRefreshIndicator) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }

    try {
      const data = await fetchMedicalRecordsApi();
      setRecords(data);
    } catch (err) {
      console.warn('Failed to fetch medical records:', err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  // Handle record upload submit
  const handleUploadSubmit = async (payload: UploadRecordPayload) => {
    const uploadedRecord = await uploadMedicalRecordApi(patientId, payload);
    
    // Add to list and refresh
    setRecords((prev) => [uploadedRecord, ...prev.filter((r) => String(r.id) !== String(uploadedRecord.id))]);
    setRefreshTrigger((prev) => prev + 1);
    
    // Close modal
    setIsUploadModalOpen(false);

    // Display success toast
    if (onShowToast) {
      onShowToast(`Medical record "${payload.title}" has been successfully uploaded and saved.`);
    }
  };

  // Handle record delete
  const handleDeleteRecord = async (recordId: number | string) => {
    await deleteMedicalRecordApi(patientId, recordId);
    setRecords((prev) => prev.filter((r) => String(r.id) !== String(recordId)));
    setRefreshTrigger((prev) => prev + 1);
    if (onShowToast) {
      onShowToast('Medical record deleted successfully.');
    }
  };

  // Filter records
  const filteredRecords = useMemo(() => {
    return records.filter((rec) => {
      // Category filter
      if (selectedCategory !== 'all') {
        if (rec.recordType.toLowerCase() !== selectedCategory.toLowerCase()) {
          return false;
        }
      }

      // Search filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesTitle = rec.title.toLowerCase().includes(q);
        const matchesType = rec.recordType.toLowerCase().includes(q);
        const matchesNotes = rec.description?.toLowerCase().includes(q) || false;
        const matchesFile = (rec.fileName || rec.filePath || '').toLowerCase().includes(q);
        return matchesTitle || matchesType || matchesNotes || matchesFile;
      }

      return true;
    });
  }, [records, selectedCategory, searchQuery]);

  // Category counts
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {
      all: records.length,
      'lab result': 0,
      'x-ray': 0,
      mri: 0,
      ultrasound: 0,
      other: 0,
    };

    records.forEach((r) => {
      const key = r.recordType.toLowerCase();
      if (counts[key] !== undefined) {
        counts[key]++;
      } else {
        counts.other = (counts.other || 0) + 1;
      }
    });

    return counts;
  }, [records]);

  // Formatting helpers
  const formatFileSize = (bytes?: number): string => {
    if (!bytes) return 'N/A';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const getRecordTypeBadge = (type: string) => {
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

  const handleDownloadFile = (record: MedicalRecordDto, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!record.fileUrl) {
      const dummyContent = `Medical Record: ${record.title}\nType: ${record.recordType}\nDate: ${record.uploadDate}\n\nDescription:\n${record.description || 'No description provided.'}`;
      const blob = new Blob([dummyContent], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = record.fileName || `${record.title.replace(/\s+/g, '_')}.txt`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      return;
    }

    const fileName =
      record.fileName ||
      (record.filePath ? record.filePath.split('/').pop() : `${record.title.replace(/\s+/g, '_')}.pdf`) ||
      'document.pdf';

    const link = document.createElement('a');
    link.href = record.fileUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      {/* 1. Header Banner & Quick Actions */}
      <div className="bg-gradient-to-r from-sky-600 via-blue-600 to-indigo-700 rounded-3xl p-6 sm:p-8 text-white shadow-xl shadow-sky-600/10 relative overflow-hidden">
        {/* Subtle background decoration */}
        <div className="absolute right-0 top-0 bottom-0 w-96 opacity-10 pointer-events-none flex items-center justify-end pr-10">
          <FolderOpen className="w-64 h-64 text-white" />
        </div>

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md text-sky-100 text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Digital Health Records</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Medical Records & History
            </h2>
            <p className="text-sky-100/90 text-xs sm:text-sm leading-relaxed">
              Securely view, organize, and upload your clinical documents, laboratory test results,
              and radiology scans in one central repository.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => loadRecords(true)}
              disabled={isRefreshing}
              className="p-3 bg-white/10 hover:bg-white/20 text-white rounded-2xl transition-all cursor-pointer backdrop-blur-sm"
              title="Refresh records"
            >
              <RefreshCw className={`w-5 h-5 ${isRefreshing ? 'animate-spin' : ''}`} />
            </button>

            <button
              type="button"
              onClick={() => setIsUploadModalOpen(true)}
              className="px-5 py-3 rounded-2xl bg-white hover:bg-sky-50 text-sky-700 font-extrabold text-xs sm:text-sm shadow-lg shadow-black/10 flex items-center gap-2.5 transition-all transform hover:-translate-y-0.5 cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              <span>Upload Record</span>
            </button>
          </div>
        </div>

        {/* Quick Stats Grid inside Header */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-6 border-t border-white/15">
          <div className="bg-white/10 backdrop-blur-xs rounded-2xl p-3 border border-white/10">
            <p className="text-[11px] text-sky-200 font-semibold">Total Documents</p>
            <p className="text-xl font-extrabold mt-0.5">{records.length}</p>
          </div>
          <div className="bg-white/10 backdrop-blur-xs rounded-2xl p-3 border border-white/10">
            <p className="text-[11px] text-sky-200 font-semibold">Lab Results</p>
            <p className="text-xl font-extrabold mt-0.5">{categoryCounts['lab result'] || 0}</p>
          </div>
          <div className="bg-white/10 backdrop-blur-xs rounded-2xl p-3 border border-white/10">
            <p className="text-[11px] text-sky-200 font-semibold">Imaging & Scans</p>
            <p className="text-xl font-extrabold mt-0.5">
              {(categoryCounts['x-ray'] || 0) + (categoryCounts.mri || 0) + (categoryCounts.ultrasound || 0)}
            </p>
          </div>
          <div className="bg-white/10 backdrop-blur-xs rounded-2xl p-3 border border-white/10">
            <p className="text-[11px] text-sky-200 font-semibold">Storage Status</p>
            <p className="text-xl font-extrabold mt-0.5 text-emerald-300">Encrypted</p>
          </div>
        </div>
      </div>

      {/* 2. Search, Filter Tabs & Layout Controls */}
      <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200/80 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          {/* Search Input */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by title, record type, notes, or filename..."
              className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20 text-xs text-slate-800 placeholder-slate-400 outline-none transition-all font-medium"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>

          {/* View Mode Toggle (Grid vs Table) */}
          <div className="flex items-center gap-2 self-end md:self-auto">
            <div className="bg-slate-100 p-1 rounded-xl flex items-center gap-1 border border-slate-200/60">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  viewMode === 'grid'
                    ? 'bg-white text-sky-600 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
                title="Grid view"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`p-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  viewMode === 'table'
                    ? 'bg-white text-sky-600 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
                title="Table view"
              >
                <TableIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs no-scrollbar">
          {[
            { id: 'all', label: 'All Records', count: categoryCounts.all },
            { id: 'lab result', label: 'Lab Results', count: categoryCounts['lab result'] },
            { id: 'x-ray', label: 'X-Rays', count: categoryCounts['x-ray'] },
            { id: 'mri', label: 'MRI Scans', count: categoryCounts.mri },
            { id: 'ultrasound', label: 'Ultrasound', count: categoryCounts.ultrasound },
            { id: 'other', label: 'Other', count: categoryCounts.other },
          ].map((tab) => {
            const isActive = selectedCategory === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSelectedCategory(tab.id)}
                className={`px-3.5 py-2 rounded-xl font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-2 ${
                  isActive
                    ? 'bg-sky-600 text-white shadow-xs'
                    : 'bg-slate-100/80 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
                }`}
              >
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full font-extrabold ${
                      isActive ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Records Content Area */}
      {isLoading ? (
        <div className="bg-white rounded-3xl p-12 border border-slate-200 text-center flex flex-col items-center justify-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-sky-50 text-sky-600 flex items-center justify-center animate-spin">
            <RefreshCw className="w-6 h-6" />
          </div>
          <p className="text-sm font-bold text-slate-800">Loading Medical Records...</p>
          <p className="text-xs text-slate-400">Retrieving your secure health history</p>
        </div>
      ) : filteredRecords.length === 0 ? (
        /* Empty State */
        <div className="bg-white rounded-3xl p-12 sm:p-16 border border-dashed border-slate-300 text-center flex flex-col items-center justify-center space-y-4">
          <div className="w-20 h-20 rounded-3xl bg-gradient-to-tr from-sky-100 to-blue-100 text-sky-600 flex items-center justify-center shadow-inner">
            <FolderOpen className="w-10 h-10" />
          </div>

          <div className="max-w-md space-y-1">
            <h3 className="text-base sm:text-lg font-bold text-slate-900">
              {searchQuery || selectedCategory !== 'all'
                ? 'No matching medical records found'
                : 'No medical records uploaded yet'}
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              {searchQuery || selectedCategory !== 'all'
                ? 'Try adjusting your search criteria or resetting the category filter.'
                : 'Keep all your clinical documents, blood tests, and scans in one secure place. Upload your first medical record now.'}
            </p>
          </div>

          <div className="flex items-center gap-3 pt-2">
            {searchQuery || selectedCategory !== 'all' ? (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('all');
                }}
                className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
              >
                Clear Filters
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => setIsUploadModalOpen(true)}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-sky-600 to-blue-600 hover:from-sky-700 hover:to-blue-700 text-white text-xs font-bold shadow-md shadow-sky-600/20 flex items-center gap-2 cursor-pointer transition-all"
            >
              <FileUp className="w-4 h-4" />
              <span>Upload Medical Record</span>
            </button>
          </div>
        </div>
      ) : viewMode === 'grid' ? (
        /* Grid View */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <AnimatePresence>
            {filteredRecords.map((record, index) => {
              const rawDate = record.uploadedAt || record.uploadDate || new Date().toISOString();
              const formattedDate = new Date(rawDate).toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              });

              const effectiveName = (record.fileName || record.filePath || '').toLowerCase();
              const isImage =
                record.fileType?.startsWith('image/') ||
                effectiveName.endsWith('.png') ||
                effectiveName.endsWith('.jpg');

              return (
                <motion.div
                  key={`med-rec-grid-${record.id || 'rec'}-${index}`}
                  layout
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  onClick={() => setViewingRecord(record)}
                  className="bg-white rounded-3xl p-5 border border-slate-200/90 hover:border-sky-300 hover:shadow-lg hover:shadow-sky-500/5 transition-all group cursor-pointer flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    {/* Top Row: Type Badge + Date */}
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${getRecordTypeBadge(
                          record.recordType
                        )}`}
                      >
                        {record.recordType}
                      </span>
                      <span className="text-[11px] text-slate-400 font-medium flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {formattedDate}
                      </span>
                    </div>

                    {/* Icon + Title */}
                    <div className="flex items-start gap-3 pt-1">
                      <div className="w-10 h-10 rounded-2xl bg-sky-50 text-sky-600 group-hover:bg-sky-600 group-hover:text-white flex items-center justify-center shrink-0 transition-colors shadow-2xs">
                        {isImage ? <ImageIcon className="w-5 h-5" /> : <FileText className="w-5 h-5" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h4 className="text-sm font-bold text-slate-900 line-clamp-2 leading-snug group-hover:text-sky-600 transition-colors">
                          {record.title}
                        </h4>
                        <p className="text-[11px] text-slate-400 truncate mt-0.5 font-medium">
                          {record.fileName} • {formatFileSize(record.fileSizeBytes)}
                        </p>
                      </div>
                    </div>

                    {/* Description excerpt */}
                    {record.description && (
                      <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed bg-slate-50/70 p-2.5 rounded-xl border border-slate-100 font-normal">
                        {record.description}
                      </p>
                    )}
                  </div>

                  {/* Bottom Action Buttons */}
                  <div className="pt-4 mt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setViewingRecord(record);
                      }}
                      className="px-3 py-1.5 rounded-xl text-xs font-bold text-sky-700 bg-sky-50 hover:bg-sky-100 flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>View</span>
                    </button>

                    <button
                      type="button"
                      onClick={(e) => handleDownloadFile(record, e)}
                      className="p-2 rounded-xl text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
                      title="Download document"
                    >
                      <Download className="w-4 h-4" />
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      ) : (
        /* Paginated Table View */
        <MedicalRecordsList
          onViewRecord={(r) => setViewingRecord(r)}
          onUploadClick={() => setIsUploadModalOpen(true)}
          refreshTrigger={refreshTrigger}
        />
      )}

      {/* 4. Modals */}
      <UploadMedicalRecordModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        onUpload={handleUploadSubmit}
      />

      <ViewMedicalRecordModal
        isOpen={!!viewingRecord}
        record={viewingRecord}
        onClose={() => setViewingRecord(null)}
        onDelete={handleDeleteRecord}
      />
    </div>
  );
};
