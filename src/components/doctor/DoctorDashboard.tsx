import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Menu,
  Stethoscope,
  Building2,
  CalendarDays,
  Users,
  Clock,
  Settings,
  LogOut,
  RefreshCw,
  Plus,
  AlertCircle,
  CheckCircle2,
  X,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { DoctorSidebar } from './DoctorSidebar';
import { MyClinicsSection } from './MyClinicsSection';
import { TodayAppointmentsSection } from './TodayAppointmentsSection';
import { PatientQueueSection } from './PatientQueueSection';
import {
  DoctorConsultationChatModal,
  ChatMessage,
} from './DoctorConsultationChatModal';
import {
  EndConsultationModal,
  AppointmentEndStatus,
} from './EndConsultationModal';
import { CreateClinicModal } from './CreateClinicModal';
import { EditClinicModal } from './EditClinicModal';
import { DeleteClinicModal } from './DeleteClinicModal';
import { ClinicItem } from '../../types/clinic';
import { DoctorTodayAppointmentDto } from '../../types/doctorAppointment';
import { signalRService } from '../../services/signalRService';
import {
  fetchMyClinicsApi,
  deleteClinicApi,
  CLINIC_API_BASE,
  MY_CLINICS_ENDPOINT,
} from '../../services/clinicApi';
import { getStoredAuthToken, getStoredUserEmail, getStoredDoctorId, getStoredUserName, logout } from '../../utils/tokenStorage';
import { updateAppointmentStatusLocally } from '../../services/appointmentsService';

interface DoctorDashboardProps {
  onExitToPortal: () => void;
  onOpenSignIn?: () => void;
}

export const DoctorDashboard: React.FC<DoctorDashboardProps> = ({
  onExitToPortal,
  onOpenSignIn,
}) => {
  const [activeNav, setActiveNav] = useState('patient-queue');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  // Clinics Data State
  const [clinics, setClinics] = useState<ClinicItem[]>([]);
  const [pageNumber, setPageNumber] = useState(1);
  const [pageSize] = useState(10);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [isFallback, setIsFallback] = useState(false);
  const [backendError, setBackendError] = useState<string | undefined>();
  const [currentToken, setCurrentToken] = useState<string | null>(getStoredAuthToken());
  const [userEmail, setUserEmail] = useState<string | null>(getStoredUserEmail());

  // Create Clinic Modal & Notification Toast state
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  
  // Edit Clinic state
  const [clinicToEdit, setClinicToEdit] = useState<ClinicItem | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  // Delete Clinic state
  const [clinicToDelete, setClinicToDelete] = useState<ClinicItem | null>(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Toast notification state supporting both success and error toasts
  interface ToastNotification {
    type: 'success' | 'error';
    title: string;
    message: string;
  }
  const [toast, setToast] = useState<ToastNotification | null>(null);

  const showToast = (type: 'success' | 'error', title: string, message: string) => {
    setToast({ type, title, message });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4500);
  };

  const showSuccessToast = (msg: string) => {
    showToast('success', 'Clinic Created Successfully', msg);
  };

  const handleOpenEditModal = (clinic: ClinicItem) => {
    setClinicToEdit(clinic);
    setIsEditModalOpen(true);
  };

  const handleEditSuccess = (updatedClinic: ClinicItem, message: string) => {
    // Instantly update the specific clinic's data locally in the UI grid (without reloading page)
    setClinics((prev) =>
      prev.map((c) => (c.id === updatedClinic.id ? updatedClinic : c))
    );

    // Show a Success Toast
    showToast('success', 'Clinic Updated Successfully', message);
  };

  // Consultation Real-time Chat State Management
  const [activeChat, setActiveChat] = useState<DoctorTodayAppointmentDto | null>(null);
  const [isPatientOnline, setIsPatientOnline] = useState<boolean>(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isChatModalOpen, setIsChatModalOpen] = useState<boolean>(false);
  const [isEndConsultationModalOpen, setIsEndConsultationModalOpen] = useState<boolean>(false);
  const [appointments, setAppointments] = useState<DoctorTodayAppointmentDto[]>([]);

  const activeChatRef = useRef<DoctorTodayAppointmentDto | null>(null);
  const isPatientOnlineRef = useRef<boolean>(false);

  useEffect(() => {
    activeChatRef.current = activeChat;
  }, [activeChat]);

  // Real-time SignalR Connection & Event Subscriptions on Mount
  useEffect(() => {
    // Retrieve the JWT token from localStorage (key 'token' or app auth storage)
    const token =
      localStorage.getItem('token') ||
      localStorage.getItem('accessToken') ||
      getStoredAuthToken();

    // If the token exists, call signalRService.startConnection(token)
    if (token) {
      signalRService
        .startConnection(token)
        .then(() => {
          console.log('Connected to SignalR');
        })
        .catch((err) => {
          console.warn('SignalR connection error:', err?.message || err);
        });
    } else {
      console.warn('[DoctorDashboard] No JWT token found in localStorage for SignalR connection');
    }

    // 2. Ensure Doctor component is actively listening to signalRService.on('OnPatientJoined', (appointmentId) => { ... })
    // 3. When OnPatientJoined is triggered, Doctor component MUST update its state to hide "Waiting for patient" screen and show the chat.
    const handlePatientJoined = (appointmentId: any) => {
      console.log('[DoctorDashboard] SignalR event OnPatientJoined received with appointmentId:', appointmentId);

      // Update state to hide the "Waiting for patient" screen and show the active chat
      setIsPatientOnline(true);

      // Prevent continuous loop of "Patient has joined the consultation" messages
      if (!isPatientOnlineRef.current) {
        isPatientOnlineRef.current = true;
        setMessages((prevMessages) => {
          const cleanedMessages = prevMessages.filter(
            (m) =>
              !(
                m.sender === 'system' &&
                m.text.toLowerCase().includes('waiting for patient to join')
              )
          );
          const hasJoinMsg = cleanedMessages.some(
            (m) => m.sender === 'system' && m.text === 'Patient has joined the consultation.'
          );
          if (hasJoinMsg) return cleanedMessages;

          return [
            ...cleanedMessages,
            {
              sender: 'system',
              text: 'Patient has joined the consultation.',
              time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            },
          ];
        });
      }
    };

    // Subscribe to SignalR event: ReceiveMessage using functional state update pattern
    const handleReceiveMessage = (senderId: string, messageText: string) => {
      console.log(`[DoctorDashboard] SignalR ReceiveMessage from ${senderId}:`, messageText);
      const currentTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setMessages((prevMessages) => [
        ...prevMessages,
        {
          sender: 'patient',
          text: messageText,
          time: currentTime,
        },
      ]);
    };

    signalRService.on('OnPatientJoined', handlePatientJoined);
    signalRService.on('ReceiveMessage', handleReceiveMessage);

    // Strict cleanup using signalRService.off to prevent duplicate listeners
    return () => {
      signalRService.off('OnPatientJoined', handlePatientJoined);
      signalRService.off('ReceiveMessage', handleReceiveMessage);
    };
  }, []);

  // When "Start Consultation" is clicked:
  // 1. Set activeChat to selected appointment
  // 2. Call SignalRService.invoke('NotifyPatientToJoin', patientId, clinicName, doctorId, appointmentId)
  // 3. Open the Chat Modal
  const handleStartConsultation = async (appointment: DoctorTodayAppointmentDto) => {
    setActiveChat(appointment);
    activeChatRef.current = appointment;
    isPatientOnlineRef.current = false;
    setIsPatientOnline(false);
    setMessages([
      {
        sender: 'system',
        text: `Consultation session opened with ${appointment.patientName}. Waiting for patient to join...`,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
    setIsChatModalOpen(true);

    try {
      const clinicName = appointment.clinicName || 'CuraHealth Medical Center';
      const doctorId = getStoredDoctorId() || localStorage.getItem('doctorId') || 'doc-1';
      const appointmentId = Number(appointment.appointmentId ?? (appointment as any).id ?? 0);

      // Backend Hub method expects 4 arguments in this exact order:
      // invoke('NotifyPatientToJoin', appointment.appUserId, clinicName, doctorId, appointmentId)
      await signalRService.invoke(
        'NotifyPatientToJoin',
        appointment.appUserId,
        clinicName,
        doctorId,
        appointmentId
      );
      console.log(
        `[DoctorDashboard] NotifyPatientToJoin sent for ${appointment.appUserId} (appt: ${appointmentId}, doctor: ${doctorId})`
      );
    } catch (err: any) {
      console.warn('[DoctorDashboard] SignalR NotifyPatientToJoin offline/deferred:', err?.message);
    }
  };

  // On "Send" button click in the chat:
  // 1. Call SignalRService.invoke('SendMessage', appUserId, messageText)
  // 2. Append the message to messages as a 'doctor' message
  const handleSendMessage = async (messageText: string) => {
    if (!activeChat) return;
    const currentTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    setMessages((prev) => [
      ...prev,
      {
        sender: 'doctor',
        text: messageText,
        time: currentTime,
      },
    ]);

    try {
      await signalRService.invoke('SendMessage', activeChat.appUserId, messageText);
    } catch (err: any) {
      console.warn('[DoctorDashboard] SignalR SendMessage error:', err?.message);
    }
  };

  const handleEndConsultationSuccess = (status: AppointmentEndStatus, notes: string) => {
    // Capture the ending appointment before clearing activeChat state
    const endingAppt = activeChat || activeChatRef.current;

    // 1. Immediately close BOTH the End Consultation modal and the main chat window
    setIsEndConsultationModalOpen(false);
    setIsChatModalOpen(false);
    setActiveChat(null);
    activeChatRef.current = null;
    isPatientOnlineRef.current = false;
    setIsPatientOnline(false);
    setMessages([]);

    // 2. Update local appointments state to change this appointment's status to the selected status
    // (Completed/Cancelled/NoShow) so the UI reflects the change instantly without requiring a page refresh
    if (endingAppt) {
      const targetId = Number(endingAppt.appointmentId ?? (endingAppt as any).id ?? 0);
      updateAppointmentStatusLocally(targetId, status, endingAppt.clinicName);
      setAppointments((prev) =>
        prev.map((apt) => {
          const aptId = Number(apt.appointmentId ?? (apt as any).id ?? 0);
          if (aptId === targetId) {
            return {
              ...apt,
              status: status,
              appointmentStatus: status,
            };
          }
          return apt;
        })
      );
    }

    // 3. Show success toast message
    showToast('success', 'Consultation Ended', 'Consultation ended successfully');
  };

  const handleOpenDeleteModal = (clinic: ClinicItem) => {
    setClinicToDelete(clinic);
    setIsDeleteModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!clinicToDelete) return;
    setIsDeleting(true);

    try {
      const result = await deleteClinicApi(clinicToDelete.id, currentToken || undefined);
      setIsDeleting(false);

      if (result.success) {
        const deletedClinicName = clinicToDelete.name;
        const deletedClinicId = clinicToDelete.id;

        // Close confirmation modal
        setIsDeleteModalOpen(false);
        setClinicToDelete(null);

        // Automatically remove the deleted clinic from the local UI array (instant update)
        setClinics((prev) => prev.filter((c) => c.id !== deletedClinicId));
        setTotalItems((prev) => Math.max(0, prev - 1));

        // Display beautiful Success Toast/Snackbar
        showToast(
          'success',
          'Clinic Deleted Successfully',
          `"${deletedClinicName}" has been successfully removed from your clinic branches.`
        );
      } else {
        setIsDeleting(false);
        showToast(
          'error',
          'Failed to Delete Clinic',
          result.error || 'The server could not process the deletion request.'
        );
      }
    } catch (err: any) {
      setIsDeleting(false);
      const backendErrorMsg =
        err?.error?.detail ||
        err?.error?.message ||
        err?.message ||
        'An error occurred while deleting the clinic.';
      showToast('error', 'Delete Clinic Error', backendErrorMsg);
    }
  };

  const loadClinics = useCallback(
    async (page: number, tokenOverride?: string) => {
      setIsLoading(true);
      const activeToken = tokenOverride !== undefined ? tokenOverride : getStoredAuthToken();
      setCurrentToken(activeToken);
      setUserEmail(getStoredUserEmail());

      const result = await fetchMyClinicsApi(page, pageSize, activeToken || undefined);
      setIsLoading(false);

      setClinics(result.data.data);
      setPageNumber(result.data.pageNumber);
      setTotalItems(result.data.totalItems);
      setTotalPages(result.data.totalPages || 1);
      setIsFallback(result.isFallback);
      setBackendError(result.error);
    },
    [pageSize]
  );

  useEffect(() => {
    loadClinics(pageNumber);
  }, [loadClinics, pageNumber]);


  return (
    <div className="min-h-screen bg-[#F4F7FB] text-slate-800 flex flex-col lg:flex-row antialiased">
      {/* 1. Doctor Sidebar */}
      <DoctorSidebar
        clinicsCount={totalItems}
        activeNav={activeNav}
        onSelectNav={setActiveNav}
        onExitToPortal={onExitToPortal}
        isOpenMobile={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
        doctorEmail={userEmail}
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
                Doctor Portal
              </span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 tracking-tight">
                {activeNav === 'patient-queue'
                  ? 'Patient Queue (Daily Queue)'
                  : activeNav === 'my-clinics'
                  ? 'My Clinics'
                  : activeNav === 'appointments'
                  ? 'Appointments Schedule'
                  : 'Practice Management'}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Exit to Public Portal */}
            <button
              type="button"
              onClick={() => {
                logout();
                onExitToPortal();
              }}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Exit</span>
            </button>
          </div>
        </header>

        {/* Main Content Body */}
        <main className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl w-full mx-auto">
          {activeNav === 'patient-queue' ? (
            <PatientQueueSection
              authToken={currentToken}
              onStartConsultation={handleStartConsultation}
              doctorName={getStoredUserName('Dr. Practitioner')}
            />
          ) : activeNav === 'my-clinics' ? (
            <MyClinicsSection
              clinics={clinics}
              isLoading={isLoading}
              pageNumber={pageNumber}
              pageSize={pageSize}
              totalItems={totalItems}
              totalPages={totalPages}
              onPageChange={(page) => setPageNumber(page)}
              onRefresh={() => loadClinics(pageNumber)}
              onOpenCreateClinic={() => setIsCreateModalOpen(true)}
              onEditClinic={handleOpenEditModal}
              onDeleteClinic={handleOpenDeleteModal}
              tokenUsed={currentToken}
              backendError={backendError}
              isFallback={isFallback}
            />
          ) : activeNav === 'appointments' ? (
            <TodayAppointmentsSection
              authToken={currentToken}
              onStartConsultation={handleStartConsultation}
              appointments={appointments}
              setAppointments={setAppointments}
            />
          ) : (
            /* Placeholder state for other navigation tabs */
            <div className="bg-white rounded-3xl border border-slate-200/80 p-12 text-center max-w-xl mx-auto shadow-xs">
              <div className="w-16 h-16 rounded-3xl bg-teal-50 border border-teal-100 text-teal-600 flex items-center justify-center mx-auto mb-4">
                <Clock className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">
                Section Coming Soon
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-sm mx-auto leading-relaxed">
                Appointments and schedule slots for this practice will appear in &ldquo;Appointments&rdquo;. Switch to &ldquo;My Clinics&rdquo; to manage your registered branches.
              </p>
              <button
                type="button"
                onClick={() => setActiveNav('my-clinics')}
                className="mt-6 px-4 py-2 rounded-xl text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 shadow-md shadow-teal-600/20 transition-colors cursor-pointer"
              >
                Return to My Clinics
              </button>
            </div>
          )}
        </main>
      </div>

      {/* Create Clinic Modal */}
      <CreateClinicModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        authToken={currentToken}
        onSuccess={(msg) => {
          showSuccessToast(
            msg || 'New clinic has been successfully registered!'
          );
          // Automatically refresh the clinics list in the background
          loadClinics(1);
        }}
      />

      {/* Edit Clinic Modal */}
      <EditClinicModal
        isOpen={isEditModalOpen}
        clinic={clinicToEdit}
        authToken={currentToken}
        onClose={() => {
          setIsEditModalOpen(false);
          setClinicToEdit(null);
        }}
        onSuccess={(updatedClinic, message) => {
          handleEditSuccess(updatedClinic, message);
        }}
      />

      {/* Delete Clinic Confirmation Modal */}
      <DeleteClinicModal
        isOpen={isDeleteModalOpen}
        clinic={clinicToDelete}
        isDeleting={isDeleting}
        onClose={() => {
          if (!isDeleting) {
            setIsDeleteModalOpen(false);
            setClinicToDelete(null);
          }
        }}
        onConfirm={handleConfirmDelete}
      />

      {/* Dynamic Toast / Snackbar Notification (Success & Error) */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 40, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ type: 'spring', damping: 20, stiffness: 300 }}
            className={`fixed bottom-6 right-6 z-50 max-w-md text-white p-4 rounded-2xl shadow-2xl flex items-start gap-3 backdrop-blur-md ${
              toast.type === 'success'
                ? 'bg-slate-900 border border-teal-500/30'
                : 'bg-slate-900 border border-rose-500/40'
            }`}
          >
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 border ${
                toast.type === 'success'
                  ? 'bg-teal-500/20 text-teal-400 border-teal-500/30'
                  : 'bg-rose-500/20 text-rose-400 border-rose-500/30'
              }`}
            >
              {toast.type === 'success' ? (
                <CheckCircle2 className="w-5 h-5" />
              ) : (
                <AlertCircle className="w-5 h-5" />
              )}
            </div>
            <div className="flex-1 pr-2">
              <p className="text-xs font-bold text-white uppercase tracking-wider">
                {toast.title}
              </p>
              <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                {toast.message}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-slate-400 hover:text-white p-1 rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Real-time Consultation Chat Modal */}
      {isChatModalOpen && activeChat && (
        <DoctorConsultationChatModal
          isOpen={isChatModalOpen}
          activeChat={activeChat}
          isPatientOnline={isPatientOnline}
          messages={messages}
          onSendMessage={handleSendMessage}
          onClose={() => setIsChatModalOpen(false)}
          onOpenEndConsultationModal={() => setIsEndConsultationModalOpen(true)}
        />
      )}

      {/* End Consultation Modal */}
      <EndConsultationModal
        isOpen={isEndConsultationModalOpen}
        appointment={activeChat}
        onClose={() => setIsEndConsultationModalOpen(false)}
        onSuccess={handleEndConsultationSuccess}
      />
    </div>
  );
};
