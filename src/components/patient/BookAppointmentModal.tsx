import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Calendar,
  Clock,
  Building2,
  CheckCircle2,
  HeartPulse,
  CreditCard,
  ShieldCheck,
  Lock,
  ArrowLeft,
  Sparkles,
  AlertCircle,
  AlertTriangle,
  Loader2,
} from 'lucide-react';
import { DoctorItem, DoctorClinic, DoctorSchedule } from '../../types/patientDashboard';
import { getStoredAuthToken, getStoredUserEmail } from '../../utils/tokenStorage';
import {
  getConsolidatedAppointments,
  hasActiveAppointmentForClinic,
  AppointmentDto,
} from '../../services/appointmentsService';
import { showActiveAppointmentAlert } from '../../utils/appointmentAlerts';
import {
  FormGroup,
  FormControl,
  Validators,
} from '../../utils/reactiveForms';

/**
 * Helper function that takes a day of the week (e.g. "Monday", "Tuesday")
 * and automatically calculates the exact Date of the next upcoming occurrence of that day.
 *
 * @param dayOfWeek - Day name such as "Monday", "Tuesday", etc.
 * @param referenceDate - The anchor date (defaults to current date/time)
 * @returns The Date object for the next occurrence of that weekday
 */
export function getNextUpcomingDateForDay(
  dayOfWeek: string,
  referenceDate: Date = new Date()
): Date {
  const dayMap: Record<string, number> = {
    sunday: 0,
    sun: 0,
    monday: 1,
    mon: 1,
    tuesday: 2,
    tue: 2,
    wednesday: 3,
    wed: 3,
    thursday: 4,
    thu: 4,
    friday: 5,
    fri: 5,
    saturday: 6,
    sat: 6,
  };

  const cleanDay = (dayOfWeek || '').toLowerCase().trim();
  const targetDay = dayMap[cleanDay] !== undefined ? dayMap[cleanDay] : 1;
  const currentDay = referenceDate.getDay();

  let diff = (targetDay - currentDay + 7) % 7;
  // If the target day is today, schedule for the next upcoming occurrence (7 days later)
  if (diff === 0) {
    diff = 7;
  }

  const upcomingDate = new Date(referenceDate);
  upcomingDate.setDate(referenceDate.getDate() + diff);
  upcomingDate.setHours(0, 0, 0, 0);
  return upcomingDate;
}

/**
 * Format a Date object to YYYY-MM-DD format using local date parts to prevent timezone offsets
 */
export function formatDateToYMD(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Format a Date object for clean user-facing display (e.g., "Monday, Oct 19, 2026")
 */
export function formatFriendlyDate(date: Date): string {
  return date.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export interface BookingDetailsPayload {
  doctorName: string;
  clinicName: string;
  schedule: DoctorSchedule;
  date: string;
  AppointmentDate: string;
  timeSlot: string;
  dayOfWeek?: string;
  notes?: string;
  doctorId?: number;
  clinicId?: number;
  amountPaid?: number;
  paymentMethod?: string;
  paymentStatus?: string;
  cardLast4?: string;
}

interface BookAppointmentModalProps {
  isOpen: boolean;
  doctor: DoctorItem | null;
  clinic: DoctorClinic | null;
  onClose: () => void;
  onConfirm: (bookingDetails: BookingDetailsPayload) => void;
  onNavigateMyAppointments?: () => void;
  patientAppointments?: AppointmentDto[];
}

/**
 * Helper to produce human-readable validation error messages matching Angular Reactive Forms standards
 */
function getControlErrorMessage(
  control: FormControl | null,
  fieldName: string
): string {
  if (!control || !control.errors) return '';
  if (control.hasError('required')) {
    return `${fieldName} is required`;
  }
  if (control.hasError('minlength')) {
    const req = control.getError('minlength')?.requiredLength;
    return `${fieldName} must be at least ${req} characters`;
  }
  if (control.hasError('pattern')) {
    if (fieldName === 'Card Number') {
      return 'Card number must be 16 digits';
    }
    if (fieldName === 'Expires (MM/YY)' || fieldName === 'Expiration Date') {
      return 'Expiration date must be in MM/YY format (e.g. 12/28)';
    }
    if (fieldName === 'CVC') {
      return 'CVC must be 3 or 4 digits';
    }
    return `Invalid format for ${fieldName}`;
  }
  return `Invalid ${fieldName}`;
}

// Directional motion variants for smooth slide and crossfade between steps
const stepVariants: {
  enter: (dir: number) => { x: number; opacity: number; scale: number };
  center: {
    x: number;
    opacity: number;
    scale: number;
    transition: {
      x: { type: 'spring'; stiffness: number; damping: number };
      opacity: { duration: number };
      scale: { duration: number };
    };
  };
  exit: (dir: number) => {
    x: number;
    opacity: number;
    scale: number;
    transition: {
      x: { type: 'spring'; stiffness: number; damping: number };
      opacity: { duration: number };
      scale: { duration: number };
    };
  };
} = {
  enter: (dir: number) => ({
    x: dir > 0 ? 40 : -40,
    opacity: 0,
    scale: 0.98,
  }),
  center: {
    x: 0,
    opacity: 1,
    scale: 1,
    transition: {
      x: { type: 'spring' as const, stiffness: 320, damping: 28 },
      opacity: { duration: 0.22 },
      scale: { duration: 0.22 },
    },
  },
  exit: (dir: number) => ({
    x: dir > 0 ? -40 : 40,
    opacity: 0,
    scale: 0.98,
    transition: {
      x: { type: 'spring' as const, stiffness: 320, damping: 28 },
      opacity: { duration: 0.18 },
      scale: { duration: 0.18 },
    },
  }),
};

export const BookAppointmentModal: React.FC<BookAppointmentModalProps> = ({
  isOpen,
  doctor,
  clinic,
  onClose,
  onConfirm,
  onNavigateMyAppointments,
  patientAppointments,
}) => {
  // Step State: 1 = Slot Selection, 2 = Checkout Form
  const [currentStep, setCurrentStep] = useState<1 | 2>(1);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [selectedScheduleIndex, setSelectedScheduleIndex] = useState(0);

  // Angular Reactive Forms FormGroup setup
  const paymentForm = useMemo(() => {
    return new FormGroup({
      cardholderName: new FormControl('Sophia Martinez', [
        Validators.required,
        Validators.minLength(3),
      ]),
      cardNumber: new FormControl('4242 4242 4242 4242', [
        Validators.required,
        Validators.pattern(/^(?:[0-9]{4}[ ]?){3}[0-9]{4}$|^[0-9]{16}$/),
      ]),
      cardExpiry: new FormControl('12/28', [
        Validators.required,
        Validators.pattern(/^(0[1-9]|1[0-2])\/?([0-9]{2})$/),
      ]),
      cardCvc: new FormControl('888', [
        Validators.required,
        Validators.pattern(/^[0-9]{3,4}$/),
      ]),
      postalCode: new FormControl('98104', [
        Validators.required,
        Validators.minLength(4),
      ]),
    });
  }, []);

  // Subscribe to Reactive Form updates for real-time reactivity in React
  const [, setFormTick] = useState(0);
  useEffect(() => {
    const unsubscribe = paymentForm.subscribe(() => {
      setFormTick((tick) => tick + 1);
    });
    return unsubscribe;
  }, [paymentForm]);

  // Processing & Success State
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [isPaymentSuccess, setIsPaymentSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Step 1 Duplicate Active Appointment Check & Warning Modal State
  const [isCheckingActiveAppointment, setIsCheckingActiveAppointment] = useState(false);
  const [showWarningModal, setShowWarningModal] = useState(false);

  // Reset steps and form state whenever modal is opened
  useEffect(() => {
    if (isOpen) {
      setCurrentStep(1);
      setDirection(1);
      setSelectedScheduleIndex(0);
      setIsProcessingPayment(false);
      setIsPaymentSuccess(false);
      setErrorMessage(null);
      setShowWarningModal(false);
      setIsCheckingActiveAppointment(false);

      const userEmail = getStoredUserEmail();
      let initialCardholder = 'Sophia Martinez';
      if (userEmail) {
        const inferredName = userEmail.split('@')[0].replace(/[._]/g, ' ');
        initialCardholder =
          inferredName.charAt(0).toUpperCase() + inferredName.slice(1);
      }

      // Reset paymentForm with clean initial values
      paymentForm.reset({
        cardholderName: initialCardholder,
        cardNumber: '4242 4242 4242 4242',
        cardExpiry: '12/28',
        cardCvc: '888',
        postalCode: '98104',
      });
    }
  }, [isOpen, paymentForm]);

  if (!isOpen || !doctor || !clinic) return null;

  const activeSchedule =
    clinic.schedules[selectedScheduleIndex] || clinic.schedules[0];
  const calculatedNextDate = getNextUpcomingDateForDay(
    activeSchedule?.day || 'Monday'
  );
  const calculatedDateString = formatDateToYMD(calculatedNextDate);
  const friendlyDateString = formatFriendlyDate(calculatedNextDate);

  // Form Controls aliases for concise JSX binding
  const cardholderNameCtrl = paymentForm.get('cardholderName')!;
  const cardNumberCtrl = paymentForm.get('cardNumber')!;
  const cardExpiryCtrl = paymentForm.get('cardExpiry')!;
  const cardCvcCtrl = paymentForm.get('cardCvc')!;
  const postalCodeCtrl = paymentForm.get('postalCode')!;

  /**
   * Step 1 -> Step 2: Proceed to checkout & payment.
   * Removed strict local frontend pre-blocking validation to prevent stale cache/state
   * from blocking booking attempts after an appointment was completed.
   * The backend API (/api/Appointments/Book) is authoritatively called and validated.
   */
  const handleProceedToPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clinic) return;

    // Use current patient appointments state or fallback to consolidated appointments
    const appointmentsToCheck =
      patientAppointments && patientAppointments.length > 0
        ? patientAppointments
        : getConsolidatedAppointments();

    // Check if the patient already has an active appointment (e.g., 'Scheduled' or 'Pending') for this specific clinicId
    // MUST ignore appointments that are 'Completed' or 'Cancelled'
    const hasActiveAppointment = appointmentsToCheck.some((a) => {
      const matchClinic =
        (a.clinicId !== undefined && a.clinicId !== null && Number(a.clinicId) === Number(clinic.id)) ||
        (a.clinicName &&
          clinic.name &&
          a.clinicName.trim().toLowerCase().replace(/\s+clinic$/i, '') ===
            clinic.name.trim().toLowerCase().replace(/\s+clinic$/i, ''));

      if (!matchClinic) return false;

      const rawStatus = (a.appointmentStatus || a.status || '').toLowerCase().trim();

      // MUST IGNORE appointments that are 'Completed' or 'Cancelled'
      if (rawStatus === 'completed' || rawStatus === 'cancelled') {
        return false;
      }

      // ONLY block if active status (e.g. 'scheduled' or 'pending')
      return rawStatus === 'scheduled' || rawStatus === 'pending';
    });

    if (hasActiveAppointment) {
      showActiveAppointmentAlert(clinic.name, onNavigateMyAppointments);
      onClose();
      return;
    }

    setShowWarningModal(false);
    setErrorMessage(null);
    setIsCheckingActiveAppointment(false);
    setDirection(1);
    setCurrentStep(2);
  };

  // Transition from Step 2 back to Step 1 with animation direction
  const handleBackToStep1 = () => {
    setErrorMessage(null);
    setShowWarningModal(false);
    setDirection(-1);
    setCurrentStep(1);
  };

  // Step 2: Payment Execution & API Integration
  const handlePayNowSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Mark all controls touched to trigger visual errors if invalid
    if (paymentForm.invalid) {
      paymentForm.markAllAsTouched();
      setErrorMessage('Please fix the highlighted errors before submitting.');
      return;
    }

    setErrorMessage(null);
    setIsProcessingPayment(true);

    // 1. Simulate payment processing with a 1.5-second spinner
    await new Promise((resolve) => setTimeout(resolve, 1500));

    const formValues = paymentForm.value;
    const rawCardNumber = String(formValues.cardNumber || '');
    const cardLast4 =
      rawCardNumber.replace(/\s+/g, '').slice(-4) || '4242';

    // 2. Extract formatted timeSlot from the selected card (e.g. "10:00 AM - 02:00 PM")
    const formattedTimeSlot =
      activeSchedule?.startTime && activeSchedule?.endTime
        ? `${activeSchedule.startTime} - ${activeSchedule.endTime}`
        : activeSchedule?.startTime || '';

    // Formulate booking payload with auto-calculated AppointmentDate and timeSlot
    const payload: BookingDetailsPayload = {
      doctorId: doctor.id,
      doctorName: doctor.name,
      clinicId: clinic.id,
      clinicName: clinic.name,
      schedule: activeSchedule,
      date: calculatedDateString,
      AppointmentDate: calculatedDateString,
      timeSlot: formattedTimeSlot,
      dayOfWeek: activeSchedule.day,
      amountPaid: clinic.price,
      paymentMethod: 'Credit Card (Stripe)',
      paymentStatus: 'Paid',
      cardLast4,
    };

    // 3. Make HTTP POST request to https://localhost:7257/api/Appointments/Book wrapped in try-catch
    const authToken = getStoredAuthToken();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };
    if (authToken) {
      headers['Authorization'] = `Bearer ${authToken}`;
    }

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6000);

      // POST to backend Base URL: https://localhost:7257/api/Appointments/Book
      let response: Response | null = null;
      try {
        response = await fetch('https://localhost:7257/api/Appointments/Book', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            doctorId: doctor.id,
            doctorName: doctor.name,
            clinicId: clinic.id,
            clinicName: clinic.name,
            appointmentDate: calculatedDateString,
            AppointmentDate: calculatedDateString,
            dayOfWeek: activeSchedule.day,
            DayOfWeek: activeSchedule.day,
            timeSlot: formattedTimeSlot,
            TimeSlot: formattedTimeSlot,
            startTime: activeSchedule.startTime,
            endTime: activeSchedule.endTime,
            fee: clinic.price,
            amount: clinic.price,
            cardholderName: formValues.cardholderName,
            cardLast4,
            paymentStatus: 'Paid',
          }),
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timeoutId);
      }

      // Check if backend returned an error (e.g. 400 or 500 for duplicate active booking or validation)
      if (response && !response.ok) {
        let extractedErrorMsg = '';
        try {
          const contentType = response.headers.get('content-type') || '';
          if (contentType.includes('application/json')) {
            const errData = await response.json();
            if (typeof errData === 'string') {
              extractedErrorMsg = errData;
            } else if (errData && typeof errData === 'object') {
              extractedErrorMsg =
                errData.message ||
                errData.error ||
                errData.title ||
                errData.detail ||
                (errData.errors && typeof errData.errors === 'object'
                  ? Object.values(errData.errors).flat().join(', ')
                  : '');
            }
          } else {
            const textData = await response.text();
            if (textData && textData.trim().length > 0) {
              extractedErrorMsg = textData.trim();
            }
          }
        } catch {
          // Parsing failure
        }

        const serverError =
          extractedErrorMsg ||
          'Failed to complete appointment booking. Please try again.';
        throw new Error(serverError);
      }
    } catch (apiErr: any) {
      // 1. Catch the error response from backend
      // 2. Stop the loading spinner and do NOT close the modal
      // 3. Display the error message from the backend in the Booking Notice banner
      setIsProcessingPayment(false);

      const errorMsg =
        apiErr?.message ||
        'Unable to complete appointment booking. Please try again.';

      console.warn('Booking rejected/error caught:', errorMsg);
      setErrorMessage(errorMsg);

      // If backend explicitly rejected due to duplicate active appointment, show the warning modal
      if (
        errorMsg.toLowerCase().includes('already have an active appointment') ||
        errorMsg.toLowerCase().includes('active appointment') ||
        errorMsg.toLowerCase().includes('badrequest')
      ) {
        showActiveAppointmentAlert(clinic.name, onNavigateMyAppointments);
        setShowWarningModal(true);
      }
      return;
    }

    // 4. Save to persistent local appointments storage for MyAppointmentsSection
    try {
      const existing = localStorage.getItem('curahealth_patient_appointments');
      const appointmentsList = existing ? JSON.parse(existing) : [];
      const newAppointmentRecord = {
        id: Date.now(),
        doctorName: doctor.name,
        specialization: doctor.specialization,
        clinicName: clinic.name,
        clinicAddress: clinic.address,
        date: friendlyDateString,
        time: formattedTimeSlot,
        price: clinic.price,
        status: 'Scheduled',
        paidOnline: true,
        appointmentDate: `${calculatedDateString}T${activeSchedule.startTime.includes('PM') ? '14:00:00' : '10:00:00'}.000`,
        dayOfWeek: activeSchedule.day,
        timeSlot: formattedTimeSlot,
        appointmentStatus: 'Scheduled',
        amount: clinic.price,
        paymentStatus: 'Paid',
        doctorNotes: null,
      };
      appointmentsList.unshift(newAppointmentRecord);
      localStorage.setItem(
        'curahealth_patient_appointments',
        JSON.stringify(appointmentsList)
      );
      // Dispatch event to inform sidebar to refresh active count dynamically
      window.dispatchEvent(new CustomEvent('appointments-updated'));
    } catch {
      // Storage fallback
    }

    // 5. Show brief success message state
    setIsProcessingPayment(false);
    setIsPaymentSuccess(true);

    // Call onConfirm to update toast or parent notifications
    onConfirm(payload);

    // 6. After brief delay, close modal and navigate to /patient-dashboard/my-appointments
    setTimeout(() => {
      onClose();

      // Trigger navigation to My Appointments
      if (onNavigateMyAppointments) {
        onNavigateMyAppointments();
      }

      // Update URL state to /patient-dashboard/my-appointments
      try {
        window.history.pushState(
          {},
          '',
          '/patient-dashboard/my-appointments'
        );
      } catch {
        // ignore
      }
    }, 1200);
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          className="bg-white rounded-3xl shadow-2xl border border-slate-200/80 w-full max-w-lg overflow-hidden my-8"
        >
          {/* Header with Step Animation */}
          <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
            <div className="min-w-0">
              <AnimatePresence mode="wait" custom={direction}>
                <motion.div
                  key={currentStep}
                  custom={direction}
                  initial={{ opacity: 0, y: direction > 0 ? 8 : -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: direction > 0 ? -8 : 8 }}
                  transition={{ duration: 0.2 }}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider transition-colors ${
                        currentStep === 1
                          ? 'bg-sky-100 text-sky-700'
                          : 'bg-emerald-100 text-emerald-700'
                      }`}
                    >
                      {currentStep === 1 ? 'Step 1 of 2' : 'Step 2 of 2'}
                    </span>
                    <span className="text-xs font-semibold text-slate-500">
                      {currentStep === 1 ? 'Select Slot' : 'Secure Checkout'}
                    </span>
                  </div>
                  <h2 className="text-lg font-bold text-slate-900 mt-1 truncate">
                    {currentStep === 1
                      ? 'Book Appointment'
                      : 'Complete Payment Checkout'}
                  </h2>
                </motion.div>
              </AnimatePresence>
            </div>
            <button
              onClick={onClose}
              disabled={isProcessingPayment}
              className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-colors cursor-pointer disabled:opacity-40"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Stepper Progress Bar Animation */}
          <div className="px-6 pt-3 pb-1 bg-white">
            <div className="flex items-center gap-2">
              <div className="h-1.5 flex-1 rounded-full bg-slate-100 overflow-hidden relative">
                <motion.div
                  className="h-full bg-sky-600 rounded-full"
                  initial={{ width: '100%' }}
                  animate={{ width: '100%' }}
                  transition={{ duration: 0.3 }}
                />
              </div>
              <div className="h-1.5 flex-1 rounded-full bg-slate-100 overflow-hidden relative">
                <motion.div
                  className="h-full bg-emerald-600 rounded-full"
                  initial={false}
                  animate={{ width: currentStep === 2 ? '100%' : '0%' }}
                  transition={{ duration: 0.35, ease: 'easeInOut' }}
                />
              </div>
            </div>
          </div>

          {/* Main Content with Step Transition Animation */}
          <div className="relative overflow-hidden">
            <AnimatePresence mode="wait" custom={direction} initial={false}>
              {/* Success State Overlay */}
              {isPaymentSuccess ? (
                <motion.div
                  key="payment-success"
                  initial={{ opacity: 0, scale: 0.92 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ duration: 0.28 }}
                  className="p-8 text-center space-y-4"
                >
                  <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-inner">
                    <CheckCircle2 className="w-10 h-10 animate-bounce" />
                  </div>
                  <div>
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 mb-2">
                      <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
                      Payment Successful ✅
                    </span>
                    <h3 className="text-xl font-bold text-slate-900">
                      Appointment Confirmed!
                    </h3>
                    <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                      Your payment of{' '}
                      <strong className="text-slate-800">${clinic.price}</strong>{' '}
                      has been processed securely. We are navigating you to your
                      appointments dashboard...
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 text-left space-y-1.5 text-xs text-slate-600 max-w-sm mx-auto">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Doctor:</span>
                      <span className="font-bold text-slate-800">
                        Dr. {doctor.name}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Clinic:</span>
                      <span className="font-semibold text-slate-700">
                        {clinic.name}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Date & Time:</span>
                      <span className="font-bold text-sky-700">
                        {friendlyDateString} ({activeSchedule?.startTime} -{' '}
                        {activeSchedule?.endTime})
                      </span>
                    </div>
                  </div>
                </motion.div>
              ) : currentStep === 1 ? (
                /* Step 1: Slot Selection */
                <motion.div
                  key="step-1"
                  custom={direction}
                  variants={stepVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                >
                  <form onSubmit={handleProceedToPayment} className="p-6 space-y-5">
                    {/* Doctor & Clinic Summary Card */}
                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-start gap-4">
                      <div className="w-12 h-12 rounded-xl bg-gradient-to-tr from-sky-600 to-indigo-600 text-white flex items-center justify-center font-bold text-lg shadow-sm shrink-0">
                        {doctor.name.charAt(0)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h4 className="font-bold text-slate-900 text-sm truncate">
                          Dr. {doctor.name}
                        </h4>
                        <p className="text-xs text-sky-600 font-medium">
                          {doctor.specialization}
                        </p>
                        <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-1">
                          <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="truncate">{clinic.name}</span>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="text-xs text-slate-400 block">Fee</span>
                        <span className="text-base font-extrabold text-emerald-600">
                          ${clinic.price}
                        </span>
                      </div>
                    </div>

                    {/* AVAILABLE TIME SLOTS (Click to select) */}
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                        Available Time Slots
                      </label>
                      <div className="grid grid-cols-2 gap-2.5 max-h-48 overflow-y-auto pr-1">
                        {clinic.schedules.map((sched, idx) => {
                          const isSelected = selectedScheduleIndex === idx;
                          return (
                            <button
                              key={`${sched.day}-${sched.startTime}-${idx}`}
                              type="button"
                              onClick={() => {
                                setSelectedScheduleIndex(idx);
                                setShowWarningModal(false);
                              }}
                              className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col gap-1 ${
                                isSelected
                                  ? 'bg-sky-50 border-sky-500 ring-2 ring-sky-500/20 text-sky-900 shadow-xs'
                                  : 'bg-white border-slate-200 hover:border-sky-300 text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              <div className="flex items-center justify-between text-xs font-bold">
                                <span className="flex items-center gap-1.5">
                                  <Calendar className="w-3.5 h-3.5 text-sky-600" />
                                  {sched.day}
                                </span>
                                {isSelected && (
                                  <CheckCircle2 className="w-3.5 h-3.5 text-sky-600" />
                                )}
                              </div>
                              <span className="text-[11px] text-slate-500 flex items-center gap-1">
                                <Clock className="w-3 h-3 text-slate-400" />
                                {sched.startTime} - {sched.endTime}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Auto-Calculated Appointment Date Information Box */}
                    <div className="p-4 rounded-2xl bg-gradient-to-r from-sky-50 to-indigo-50/60 border border-sky-100 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-white shadow-xs border border-sky-200 text-sky-600 flex items-center justify-center shrink-0">
                          <Calendar className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <span className="text-[11px] font-bold text-sky-700 uppercase tracking-wider block">
                            Upcoming Appointment Date
                          </span>
                          <p className="text-xs sm:text-sm font-bold text-slate-800 truncate">
                            {friendlyDateString}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            Next occurrence of {activeSchedule?.day} (
                            {activeSchedule?.startTime} - {activeSchedule?.endTime})
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <span className="inline-block px-2.5 py-1 rounded-lg text-xs font-mono font-bold bg-white text-sky-700 border border-sky-200 shadow-2xs">
                          {calculatedDateString}
                        </span>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-3">
                      <button
                        type="button"
                        onClick={onClose}
                        disabled={isCheckingActiveAppointment}
                        className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        Cancel
                      </button>

                      <button
                        type="submit"
                        disabled={isCheckingActiveAppointment}
                        className={`px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-sky-600 to-blue-600 hover:from-sky-700 hover:to-blue-700 shadow-md shadow-sky-600/20 transition-all flex items-center gap-2 ${
                          isCheckingActiveAppointment
                            ? 'opacity-70 cursor-not-allowed'
                            : 'cursor-pointer active:scale-95'
                        }`}
                      >
                        {isCheckingActiveAppointment ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin text-white" />
                            <span>Checking...</span>
                          </>
                        ) : (
                          <>
                            <CreditCard className="w-4 h-4" />
                            <span>Proceed to Payment</span>
                          </>
                        )}
                      </button>
                    </div>
                  </form>
                </motion.div>
              ) : (
                /* Step 2: Sleek Stripe-like Checkout Form with Angular Reactive Forms Validation */
                <motion.div
                  key="step-2"
                  custom={direction}
                  variants={stepVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                >
                  <form onSubmit={handlePayNowSubmit} className="p-6 space-y-4">
                    {/* Total Consultation Amount Banner at the top */}
                    <div className="bg-slate-900 text-white p-5 rounded-2xl border border-slate-800 shadow-sm relative overflow-hidden">
                      <div className="absolute right-0 top-0 translate-x-4 -translate-y-4 w-32 h-32 bg-sky-500/10 rounded-full blur-2xl pointer-events-none" />

                      <div className="flex items-start justify-between relative z-10">
                        <div>
                          <span className="text-[11px] uppercase tracking-wider text-sky-400 font-bold block">
                            Total Consultation Amount
                          </span>
                          <div className="flex items-baseline gap-2 mt-1">
                            <span className="text-3xl font-black tracking-tight text-white">
                              ${clinic.price}
                            </span>
                            <span className="text-xs text-slate-400 font-medium">
                              USD • Due Now
                            </span>
                          </div>
                        </div>

                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                          <span>256-Bit SSL</span>
                        </span>
                      </div>

                      <div className="mt-3 pt-3 border-t border-slate-800 flex items-center justify-between text-xs text-slate-300 relative z-10">
                        <div className="flex items-center gap-1.5">
                          <HeartPulse className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                          <span>Dr. {doctor.name}</span>
                          <span className="text-slate-500">•</span>
                          <span className="text-slate-400 truncate">{clinic.name}</span>
                        </div>

                        <span className="text-sky-300 font-semibold shrink-0">
                          {activeSchedule?.day} {activeSchedule?.startTime}
                        </span>
                      </div>
                    </div>

                    {/* Reactive Form Controls with Angular Validation Rules */}
                    <div className="space-y-3.5">
                      {/* 1. Cardholder Name (Required, minLength: 3) */}
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1.5">
                          Cardholder Name <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={cardholderNameCtrl.value}
                          onChange={(e) =>
                            cardholderNameCtrl.setValue(e.target.value)
                          }
                          onBlur={() => cardholderNameCtrl.markAsTouched()}
                          placeholder="e.g. Sophia Martinez"
                          disabled={isProcessingPayment}
                          className={`w-full px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-medium focus:outline-none transition-all disabled:opacity-50 ${
                            cardholderNameCtrl.invalid &&
                            (cardholderNameCtrl.touched || cardholderNameCtrl.dirty)
                              ? 'border-red-500 focus:ring-2 focus:ring-red-500/20 focus:border-red-500 bg-red-50/10'
                              : 'border-slate-300 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-white'
                          }`}
                        />
                        {cardholderNameCtrl.invalid &&
                          (cardholderNameCtrl.touched ||
                            cardholderNameCtrl.dirty) && (
                            <p className="text-xs text-red-500 mt-1">
                              {getControlErrorMessage(
                                cardholderNameCtrl,
                                'Cardholder Name'
                              )}
                            </p>
                          )}
                      </div>

                      {/* 2. Card Number (Required, pattern: 16 digits, spaces allowed) */}
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="block text-xs font-bold text-slate-700">
                            Card Number <span className="text-rose-500">*</span>
                          </label>
                          <div className="flex items-center gap-1 text-[10px] text-slate-400 font-semibold uppercase">
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-600">
                              Visa
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-600">
                              MC
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-600">
                              Amex
                            </span>
                          </div>
                        </div>

                        <div className="relative">
                          <CreditCard className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="text"
                            value={cardNumberCtrl.value}
                            onChange={(e) =>
                              cardNumberCtrl.setValue(e.target.value)
                            }
                            onBlur={() => cardNumberCtrl.markAsTouched()}
                            placeholder="4242  4242  4242  4242"
                            maxLength={19}
                            disabled={isProcessingPayment}
                            className={`w-full pl-10 pr-9 py-2.5 rounded-xl border text-xs sm:text-sm font-mono focus:outline-none transition-all disabled:opacity-50 ${
                              cardNumberCtrl.invalid &&
                              (cardNumberCtrl.touched || cardNumberCtrl.dirty)
                                ? 'border-red-500 focus:ring-2 focus:ring-red-500/20 focus:border-red-500 bg-red-50/10'
                                : 'border-slate-300 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-white'
                            }`}
                          />
                          <Lock className="w-3.5 h-3.5 text-slate-300 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        </div>
                        {cardNumberCtrl.invalid &&
                          (cardNumberCtrl.touched || cardNumberCtrl.dirty) && (
                            <p className="text-xs text-red-500 mt-1">
                              {getControlErrorMessage(
                                cardNumberCtrl,
                                'Card Number'
                              )}
                            </p>
                          )}
                      </div>

                      {/* 3 & 4. Expires (MM/YY) and CVC Row */}
                      <div className="grid grid-cols-2 gap-3.5">
                        {/* Expires (MM/YY) - Required, pattern: ^(0[1-9]|1[0-2])\/?([0-9]{2})$ */}
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1.5">
                            Expires (MM/YY) <span className="text-rose-500">*</span>
                          </label>
                          <input
                            type="text"
                            value={cardExpiryCtrl.value}
                            onChange={(e) =>
                              cardExpiryCtrl.setValue(e.target.value)
                            }
                            onBlur={() => cardExpiryCtrl.markAsTouched()}
                            placeholder="MM/YY"
                            maxLength={5}
                            disabled={isProcessingPayment}
                            className={`w-full px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-mono focus:outline-none transition-all disabled:opacity-50 ${
                              cardExpiryCtrl.invalid &&
                              (cardExpiryCtrl.touched || cardExpiryCtrl.dirty)
                                ? 'border-red-500 focus:ring-2 focus:ring-red-500/20 focus:border-red-500 bg-red-50/10'
                                : 'border-slate-300 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-white'
                            }`}
                          />
                          {cardExpiryCtrl.invalid &&
                            (cardExpiryCtrl.touched || cardExpiryCtrl.dirty) && (
                              <p className="text-xs text-red-500 mt-1">
                                {getControlErrorMessage(
                                  cardExpiryCtrl,
                                  'Expires (MM/YY)'
                                )}
                              </p>
                            )}
                        </div>

                        {/* CVC - Required, pattern: ^[0-9]{3,4}$ */}
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1.5">
                            CVC <span className="text-rose-500">*</span>
                          </label>
                          <input
                            type="text"
                            value={cardCvcCtrl.value}
                            onChange={(e) => cardCvcCtrl.setValue(e.target.value)}
                            onBlur={() => cardCvcCtrl.markAsTouched()}
                            placeholder="CVC"
                            maxLength={4}
                            disabled={isProcessingPayment}
                            className={`w-full px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-mono focus:outline-none transition-all disabled:opacity-50 ${
                              cardCvcCtrl.invalid &&
                              (cardCvcCtrl.touched || cardCvcCtrl.dirty)
                                ? 'border-red-500 focus:ring-2 focus:ring-red-500/20 focus:border-red-500 bg-red-50/10'
                                : 'border-slate-300 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-white'
                            }`}
                          />
                          {cardCvcCtrl.invalid &&
                            (cardCvcCtrl.touched || cardCvcCtrl.dirty) && (
                              <p className="text-xs text-red-500 mt-1">
                                {getControlErrorMessage(cardCvcCtrl, 'CVC')}
                              </p>
                            )}
                        </div>
                      </div>

                      {/* 5. Postal Code - Required, minLength: 4 */}
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1.5">
                          Postal Code <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={postalCodeCtrl.value}
                          onChange={(e) =>
                            postalCodeCtrl.setValue(e.target.value)
                          }
                          onBlur={() => postalCodeCtrl.markAsTouched()}
                          placeholder="e.g. 98104"
                          maxLength={10}
                          disabled={isProcessingPayment}
                          className={`w-full px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-medium focus:outline-none transition-all disabled:opacity-50 ${
                            postalCodeCtrl.invalid &&
                            (postalCodeCtrl.touched || postalCodeCtrl.dirty)
                              ? 'border-red-500 focus:ring-2 focus:ring-red-500/20 focus:border-red-500 bg-red-50/10'
                              : 'border-slate-300 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-white'
                          }`}
                        />
                        {postalCodeCtrl.invalid &&
                          (postalCodeCtrl.touched || postalCodeCtrl.dirty) && (
                            <p className="text-xs text-red-500 mt-1">
                              {getControlErrorMessage(
                                postalCodeCtrl,
                                'Postal code'
                              )}
                            </p>
                          )}
                      </div>
                    </div>

                    {/* Stripe Security Footnote */}
                    <div className="flex items-center justify-center gap-2 text-[11px] text-slate-500 font-medium py-1">
                      <Lock className="w-3 h-3 text-emerald-600" />
                      <span>
                        Payments are secure and processed through{' '}
                        <strong className="text-slate-700">Stripe</strong>.
                      </span>
                    </div>

                    {/* Red Alert Banner above the "Pay Now" button if duplicate active booking or API error */}
                    {errorMessage && (
                      <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-start gap-3 text-xs text-red-700 shadow-sm animate-in fade-in duration-200">
                        <AlertCircle className="w-4 h-4 shrink-0 text-red-600 mt-0.5" />
                        <div className="flex-1">
                          <p className="font-bold text-red-800">Booking Notice</p>
                          <p className="text-red-700 font-medium mt-0.5 leading-relaxed">{errorMessage}</p>
                        </div>
                      </div>
                    )}

                    {/* Actions */}
                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={handleBackToStep1}
                        disabled={isProcessingPayment}
                        className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer flex items-center gap-1.5 disabled:opacity-40"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>Back</span>
                      </button>

                      {/* Pay Now Button with [disabled]="paymentForm.invalid" and opacity-50 cursor-not-allowed */}
                      <button
                        type="submit"
                        disabled={paymentForm.invalid || isProcessingPayment}
                        className={`px-7 py-2.5 rounded-xl text-xs font-bold text-white transition-all flex items-center gap-2 ${
                          paymentForm.invalid || isProcessingPayment
                            ? 'opacity-50 cursor-not-allowed bg-slate-400 shadow-none'
                            : 'bg-gradient-to-r from-emerald-600 via-teal-600 to-sky-600 hover:from-emerald-700 hover:to-sky-700 shadow-md shadow-emerald-600/20 cursor-pointer'
                        }`}
                      >
                        {isProcessingPayment ? (
                          <>
                            <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                            <span>Processing Payment...</span>
                          </>
                        ) : (
                          <>
                            <Lock className="w-3.5 h-3.5" />
                            <span>Pay Now (${clinic.price})</span>
                          </>
                        )}
                      </button>
                    </div>
                  </form>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>

        {/* Step 1 Duplicate Active Appointment Warning Modal / Popup Overlay */}
        <AnimatePresence>
          {showWarningModal && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-gray-900/50 backdrop-blur-sm"
              onClick={(e) => {
                if (e.target === e.currentTarget) {
                  setShowWarningModal(false);
                }
              }}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.92, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.92, y: 12 }}
                transition={{ type: 'spring', damping: 25, stiffness: 350 }}
                className="bg-white rounded-2xl shadow-2xl max-w-sm w-full p-6 text-center border border-gray-100 relative"
              >
                {/* Amber/Yellow Warning Icon (SVG) inside a Soft Amber Circular Background */}
                <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-amber-50 border border-amber-200/80 flex items-center justify-center shadow-xs">
                  <svg
                    className="w-7 h-7 text-amber-500"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                    />
                  </svg>
                </div>

                {/* Bold Dark Title */}
                <h3 className="text-xl font-bold text-gray-900 tracking-tight">
                  Hold on!
                </h3>

                {/* Soft Gray Text Message */}
                <p className="text-sm text-gray-500 mt-2 leading-relaxed">
                  Hold on! You already have an active appointment at this clinic. Please complete or cancel it first.
                </p>

                {/* Full-width Elegantly Styled Amber Action Button */}
                <div className="mt-6">
                  <button
                    type="button"
                    onClick={() => setShowWarningModal(false)}
                    className="w-full py-3 px-5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white font-semibold text-sm rounded-xl shadow-md shadow-amber-500/25 active:scale-[0.98] transition-all duration-200 cursor-pointer"
                  >
                    I Understand
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </AnimatePresence>
  );
};
