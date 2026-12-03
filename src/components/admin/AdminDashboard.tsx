import React, { useState, useEffect, useCallback } from 'react';
import {
  Menu,
  ShieldCheck,
  UserCheck,
  AlertCircle,
  CheckCircle2,
  XCircle,
  ExternalLink,
  RefreshCw,
  LogOut,
  Info,
  Clock,
  Sparkles,
} from 'lucide-react';
import { PendingDoctorItem, ToastMessage } from '../../types/admin';
import {
  fetchPendingDoctorsApi,
  verifyDoctorApi,
  ADMIN_API_BASE,
  PENDING_DOCTORS_ENDPOINT,
} from '../../services/adminApi';
import { AdminSidebar } from './AdminSidebar';
import { PendingDoctorsTable } from './PendingDoctorsTable';
import { ViewLicenseModal } from './ViewLicenseModal';
import { RejectDoctorModal } from './RejectDoctorModal';
import { logout } from '../../utils/tokenStorage';

interface AdminDashboardProps {
  onExitToPortal: () => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  onExitToPortal,
}) => {
  const [activeNav, setActiveNav] = useState('pending-doctors');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  // Doctors & Pagination state
  const [doctors, setDoctors] = useState<PendingDoctorItem[]>([]);
  const [pageNumber, setPageNumber] = useState(1);
  const [pageSize] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [isFallbackMode, setIsFallbackMode] = useState(false);

  // Active interaction state
  const [processingDoctorId, setProcessingDoctorId] = useState<number | null>(null);
  const [selectedDoctorForLicense, setSelectedDoctorForLicense] =
    useState<PendingDoctorItem | null>(null);
  const [selectedDoctorForReject, setSelectedDoctorForReject] =
    useState<PendingDoctorItem | null>(null);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');

  // Toast notifications state
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const addToast = (type: 'success' | 'error' | 'info', title: string, message: string) => {
    const id = `toast-${Date.now()}-${Math.random()}`;
    const newToast: ToastMessage = { id, type, title, message };
    setToasts((prev) => [newToast, ...prev]);

    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  };

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // Fetch doctors from GET /api/Admin/pending-doctors
  const loadDoctors = useCallback(
    async (page: number) => {
      setIsLoading(true);
      const result = await fetchPendingDoctorsApi(page, pageSize);
      setIsLoading(false);

      setDoctors(result.data.data);
      setPageNumber(result.data.pageNumber);
      setTotalItems(result.data.totalItems);
      setTotalPages(result.data.totalPages || result.data.totalpages || 1);

      setIsFallbackMode(Boolean(result.isFallback));
    },
    [pageSize]
  );

  useEffect(() => {
    loadDoctors(pageNumber);
  }, [loadDoctors, pageNumber]);

  // Handle Approve action
  const handleApproveDoctor = async (doctor: PendingDoctorItem) => {
    setProcessingDoctorId(doctor.doctorId);

    const payload = {
      doctorId: doctor.doctorId,
      isApproved: true,
      rejectionReason: null,
    };

    const res = await verifyDoctorApi(payload);
    setProcessingDoctorId(null);

    if (res.success) {
      // Dynamically remove doctor from the table without full page reload
      setDoctors((prev) => prev.filter((d) => d.doctorId !== doctor.doctorId));
      setTotalItems((prev) => Math.max(0, prev - 1));

      // Close license modal if open for this doctor
      if (selectedDoctorForLicense?.doctorId === doctor.doctorId) {
        setSelectedDoctorForLicense(null);
      }

      addToast(
        'success',
        'Doctor Approved!',
        `Dr. ${doctor.fullName} (ID #${doctor.doctorId}) credentials verified and approved.`
      );
    } else {
      addToast(
        'error',
        'Approval Failed',
        res.error || 'Server rejected verification request.'
      );
    }
  };

  // Handle Reject action confirmation
  const handleConfirmRejectDoctor = async (doctor: PendingDoctorItem, reason: string) => {
    setProcessingDoctorId(doctor.doctorId);

    const payload = {
      doctorId: doctor.doctorId,
      isApproved: false,
      rejectionReason: reason,
    };

    const res = await verifyDoctorApi(payload);
    setProcessingDoctorId(null);

    if (res.success) {
      // Dynamically remove doctor from the table without reload
      setDoctors((prev) => prev.filter((d) => d.doctorId !== doctor.doctorId));
      setTotalItems((prev) => Math.max(0, prev - 1));

      // Close modals
      setSelectedDoctorForReject(null);
      if (selectedDoctorForLicense?.doctorId === doctor.doctorId) {
        setSelectedDoctorForLicense(null);
      }

      addToast(
        'error',
        'Doctor Rejected',
        `Dr. ${doctor.fullName} (ID #${doctor.doctorId}) was rejected. Reason recorded.`
      );
    } else {
      addToast(
        'error',
        'Rejection Failed',
        res.error || 'Server error while processing rejection.'
      );
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F7FB] text-slate-800 flex flex-col lg:flex-row antialiased">
      {/* 1. Sidebar Component */}
      <AdminSidebar
        pendingCount={totalItems}
        activeNav={activeNav}
        onSelectNav={setActiveNav}
        onExitToPortal={onExitToPortal}
        isOpenMobile={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
      />

      {/* 2. Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Navigation Bar */}
        <header className="h-16 px-4 sm:px-8 bg-white border-b border-slate-200/80 flex items-center justify-between sticky top-0 z-20">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setIsMobileSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
              aria-label="Open sidebar"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-400 hidden sm:inline">
                Admin
              </span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 tracking-tight">
                Pending Doctors Verification
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Quick exit to registration portal */}
            <button
              type="button"
              onClick={() => {
                logout();
                onExitToPortal();
              }}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Public Portal</span>
            </button>
          </div>
        </header>

        {/* Main Content Body */}
        <main className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl w-full mx-auto">
          {/* Header Card / Banner */}
          <div className="bg-gradient-to-r from-blue-700 via-blue-600 to-indigo-600 rounded-3xl p-6 sm:p-8 text-white shadow-xl shadow-blue-500/15 relative overflow-hidden">
            <div className="absolute right-0 top-0 translate-x-8 -translate-y-8 w-64 h-64 rounded-full bg-white/10 blur-2xl pointer-events-none"></div>

            <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white/20 backdrop-blur-xs text-white">
                    Credential Verification Queue
                  </span>
                  {isFallbackMode && (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-400 text-amber-950">
                      Local Preview Active
                    </span>
                  )}
                </div>
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                  Doctor Accreditation Review
                </h1>
                <p className="text-xs sm:text-sm text-blue-100 mt-1 max-w-xl leading-relaxed">
                  Verify medical license PDFs, approve certified practitioners, or submit rejection notices with required explanations.
                </p>
              </div>

              {/* Statistics Counters */}
              <div className="flex items-center gap-3">
                <div className="bg-white/15 backdrop-blur-md rounded-2xl px-5 py-3 border border-white/20 text-center">
                  <span className="text-[11px] font-medium text-blue-100 block">
                    Pending Review
                  </span>
                  <span className="text-2xl sm:text-3xl font-extrabold text-white">
                    {totalItems}
                  </span>
                </div>
              </div>
            </div>
          </div>



          {/* Pending Doctors Data Table Component */}
          <PendingDoctorsTable
            doctors={doctors}
            pageNumber={pageNumber}
            totalPages={totalPages}
            totalItems={totalItems}
            pageSize={pageSize}
            isLoading={isLoading}
            processingDoctorId={processingDoctorId}
            onPageChange={(newPage) => setPageNumber(newPage)}
            onRefresh={() => loadDoctors(pageNumber)}
            onViewLicense={(doc) => setSelectedDoctorForLicense(doc)}
            onApprove={handleApproveDoctor}
            onReject={(doc) => setSelectedDoctorForReject(doc)}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
          />
        </main>
      </div>

      {/* 3. Interactive Modals */}
      {/* View License Modal (PDF Viewer) */}
      {selectedDoctorForLicense && (
        <ViewLicenseModal
          doctor={selectedDoctorForLicense}
          onClose={() => setSelectedDoctorForLicense(null)}
          onApprove={(doc) => handleApproveDoctor(doc)}
          onReject={(doc) => {
            setSelectedDoctorForLicense(null);
            setSelectedDoctorForReject(doc);
          }}
          isProcessing={processingDoctorId === selectedDoctorForLicense.doctorId}
        />
      )}

      {/* Reject Doctor Modal (Required Reason Textarea) */}
      {selectedDoctorForReject && (
        <RejectDoctorModal
          doctor={selectedDoctorForReject}
          onClose={() => setSelectedDoctorForReject(null)}
          onConfirmReject={handleConfirmRejectDoctor}
          isProcessing={processingDoctorId === selectedDoctorForReject.doctorId}
        />
      )}

      {/* 4. Floating Toast Notification Container */}
      <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto p-4 rounded-2xl shadow-xl border flex items-start gap-3 animate-in slide-in-from-bottom-5 duration-200 ${
              toast.type === 'success'
                ? 'bg-white border-emerald-200 text-slate-800'
                : toast.type === 'error'
                ? 'bg-white border-rose-200 text-slate-800'
                : 'bg-white border-blue-200 text-slate-800'
            }`}
          >
            <div className="shrink-0 mt-0.5">
              {toast.type === 'success' && (
                <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
              )}
              {toast.type === 'error' && (
                <div className="w-8 h-8 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center">
                  <XCircle className="w-4 h-4" />
                </div>
              )}
              {toast.type === 'info' && (
                <div className="w-8 h-8 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center">
                  <Info className="w-4 h-4" />
                </div>
              )}
            </div>

            <div className="flex-1 min-w-0">
              <h4 className="text-xs font-bold text-slate-900">{toast.title}</h4>
              <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                {toast.message}
              </p>
            </div>

            <button
              onClick={() => removeToast(toast.id)}
              className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 transition-colors"
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
