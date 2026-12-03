import React from 'react';
import {
  FileText,
  CheckCircle2,
  XCircle,
  Eye,
  ChevronLeft,
  ChevronRight,
  ShieldAlert,
  Search,
  RefreshCw,
  Clock,
  User,
} from 'lucide-react';
import { PendingDoctorItem } from '../../types/admin';

interface PendingDoctorsTableProps {
  doctors: PendingDoctorItem[];
  pageNumber: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  isLoading: boolean;
  processingDoctorId: number | null;
  onPageChange: (newPage: number) => void;
  onRefresh: () => void;
  onViewLicense: (doctor: PendingDoctorItem) => void;
  onApprove: (doctor: PendingDoctorItem) => void;
  onReject: (doctor: PendingDoctorItem) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
}

export const PendingDoctorsTable: React.FC<PendingDoctorsTableProps> = ({
  doctors,
  pageNumber,
  totalPages,
  totalItems,
  pageSize,
  isLoading,
  processingDoctorId,
  onPageChange,
  onRefresh,
  onViewLicense,
  onApprove,
  onReject,
  searchQuery,
  onSearchChange,
}) => {
  const filteredDoctors = doctors.filter((doc) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      (doc.fullName || '').toLowerCase().includes(q) ||
      doc.doctorId.toString().includes(q) ||
      (doc.licenseFileUrl || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden flex flex-col">
      {/* Table Toolbar */}
      <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white">
        {/* Search Input */}
        <div className="relative flex-1 max-w-md">
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
            <Search className="w-4 h-4" />
          </div>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search by doctor name, ID, or file..."
            className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
          />
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2.5 justify-end">
          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 bg-slate-50 hover:bg-slate-100 border border-slate-200 transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            title="Reload pending list"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Data Table */}
      <div className="overflow-x-auto min-h-[320px] relative">
        {isLoading && (
          <div className="absolute inset-0 bg-white/70 backdrop-blur-2xs z-10 flex flex-col items-center justify-center gap-2">
            <div className="w-8 h-8 border-3 border-blue-600/30 border-t-blue-600 rounded-full animate-spin"></div>
            <p className="text-xs font-semibold text-slate-600">Loading pending doctors...</p>
          </div>
        )}

        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              <th className="py-3.5 px-4 sm:px-6">Doctor ID</th>
              <th className="py-3.5 px-4 sm:px-6">Physician Name</th>
              <th className="py-3.5 px-4 sm:px-6">License Document</th>
              <th className="py-3.5 px-4 sm:px-6">Status</th>
              <th className="py-3.5 px-4 sm:px-6 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
            {filteredDoctors.length > 0 ? (
              filteredDoctors.map((doc) => {
                const isItemProcessing = processingDoctorId === doc.doctorId;
                const safeLicenseUrl = doc.licenseFileUrl || '';
                const fileName =
                  safeLicenseUrl.replace(/\\/g, '/').split('/').pop() ||
                  safeLicenseUrl ||
                  'license-document';

                return (
                  <tr
                    key={doc.doctorId}
                    className="hover:bg-blue-50/30 transition-colors group"
                  >
                    {/* Doctor ID */}
                    <td className="py-4 px-4 sm:px-6 whitespace-nowrap">
                      <span className="font-mono font-bold text-xs text-blue-700 bg-blue-50 border border-blue-100 px-2 py-1 rounded-lg">
                        #{doc.doctorId}
                      </span>
                    </td>

                    {/* Physician Name */}
                    <td className="py-4 px-4 sm:px-6 whitespace-nowrap">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-slate-100 to-slate-200 text-slate-700 flex items-center justify-center font-bold text-xs shrink-0 border border-slate-200/60">
                          {doc.fullName.charAt(0) || <User className="w-4 h-4" />}
                        </div>
                        <div>
                          <p className="font-bold text-slate-900 group-hover:text-blue-700 transition-colors">
                            Dr. {doc.fullName}
                          </p>
                          {doc.specialization && (
                            <p className="text-[11px] text-slate-500 font-medium">
                              {doc.specialization}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* License Document URL */}
                    <td className="py-4 px-4 sm:px-6 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center shrink-0 border border-rose-100">
                          <FileText className="w-3.5 h-3.5" />
                        </div>
                        <div className="min-w-0 max-w-[200px] sm:max-w-xs">
                          <p className="text-xs font-mono font-medium text-slate-800 truncate" title={doc.licenseFileUrl}>
                            {fileName}
                          </p>
                          <span className="text-[10px] text-slate-400 font-mono block truncate">
                            {doc.licenseFileUrl}
                          </span>
                        </div>
                      </div>
                    </td>

                    {/* Status Badge */}
                    <td className="py-4 px-4 sm:px-6 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200/60">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
                        Pending Review
                      </span>
                    </td>

                    {/* Action Column with 3 Buttons: View License, Approve (Green), Reject (Red) */}
                    <td className="py-4 px-4 sm:px-6 whitespace-nowrap text-right">
                      <div className="flex items-center justify-end gap-1.5 sm:gap-2">
                        {/* 1. View License Button */}
                        <button
                          type="button"
                          onClick={() => onViewLicense(doc)}
                          disabled={isItemProcessing}
                          className="px-3 py-1.5 rounded-xl text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                          title="Preview License Document"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>View License</span>
                        </button>

                        {/* 2. Approve Button (Green) */}
                        <button
                          type="button"
                          onClick={() => onApprove(doc)}
                          disabled={isItemProcessing}
                          className="px-3 py-1.5 rounded-xl text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 shadow-xs shadow-emerald-600/25 transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50 active:scale-95"
                          title="Approve doctor credentials"
                        >
                          {isItemProcessing ? (
                            <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                          ) : (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          )}
                          <span>Approve</span>
                        </button>

                        {/* 3. Reject Button (Red) */}
                        <button
                          type="button"
                          onClick={() => onReject(doc)}
                          disabled={isItemProcessing}
                          className="px-3 py-1.5 rounded-xl text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50 active:scale-95"
                          title="Reject doctor application"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Reject</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={5} className="py-12 px-6 text-center">
                  <div className="flex flex-col items-center justify-center max-w-sm mx-auto">
                    <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3 shadow-xs">
                      <CheckCircle2 className="w-6 h-6" />
                    </div>
                    <h4 className="text-sm font-bold text-slate-800">
                      {searchQuery
                        ? 'No doctors match your search'
                        : 'All Doctors Verified!'}
                    </h4>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                      {searchQuery
                        ? 'Try clearing or modifying your search query.'
                        : 'There are currently no doctor accreditation requests waiting in the verification queue.'}
                    </p>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Controls */}
      <div className="p-4 sm:p-5 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 bg-slate-50/50">
        <div className="text-xs text-slate-500 font-medium">
          Showing <span className="font-semibold text-slate-800">{filteredDoctors.length}</span> of{' '}
          <span className="font-semibold text-slate-800">{totalItems}</span> pending doctors
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onPageChange(pageNumber - 1)}
            disabled={pageNumber <= 1 || isLoading}
            className="p-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer flex items-center gap-1 text-xs font-semibold"
            aria-label="Previous page"
          >
            <ChevronLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Previous</span>
          </button>

          <div className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700">
            Page <span className="text-blue-600 font-bold">{pageNumber}</span> of{' '}
            <span className="text-slate-900">{Math.max(1, totalPages)}</span>
          </div>

          <button
            type="button"
            onClick={() => onPageChange(pageNumber + 1)}
            disabled={pageNumber >= totalPages || isLoading}
            className="p-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer flex items-center gap-1 text-xs font-semibold"
            aria-label="Next page"
          >
            <span className="hidden sm:inline">Next</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
