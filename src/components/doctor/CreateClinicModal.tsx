import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Building2,
  MapPin,
  Phone,
  DollarSign,
  Calendar,
  Clock,
  Plus,
  Trash2,
  AlertCircle,
  Sparkles,
  ShieldCheck,
  CheckCircle2,
  KeyRound,
} from 'lucide-react';
import { createClinicApi } from '../../services/clinicApi';
import { CreateClinicPayload, CreateClinicScheduleDto } from '../../types/clinic';
import { ScheduleConflictModal } from './ScheduleConflictModal';

// Day mapping dictionary supporting both day names and standard 0-6 index
export const DAYS_OF_WEEK = [
  { label: 'Sunday', value: 0 },
  { label: 'Monday', value: 1 },
  { label: 'Tuesday', value: 2 },
  { label: 'Wednesday', value: 3 },
  { label: 'Thursday', value: 4 },
  { label: 'Friday', value: 5 },
  { label: 'Saturday', value: 6 },
];

export interface ScheduleRowState {
  id: string;
  dayOfWeek: number;
  startTime: string; // "HH:mm" or "HH:mm:ss"
  endTime: string;   // "HH:mm" or "HH:mm:ss"
}

interface CreateClinicModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (message?: string) => void;
  authToken?: string | null;
}

export const CreateClinicModal: React.FC<CreateClinicModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  authToken,
}) => {
  // Form fields
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [price, setPrice] = useState<string>('');

  // Dynamic schedules list initialized with 1 default schedule
  const [schedules, setSchedules] = useState<ScheduleRowState[]>([
    {
      id: 'sched-1',
      dayOfWeek: 1, // Monday
      startTime: '10:00',
      endTime: '14:00',
    },
  ]);

  // UI / Submission state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  // 409 Schedule Conflict Error State
  const [isConflictModalOpen, setIsConflictModalOpen] = useState(false);
  const [conflictErrorDetail, setConflictErrorDetail] = useState('');

  // Reset form when modal opens
  useEffect(() => {
    if (isOpen) {
      setName('');
      setAddress('');
      setPhoneNumber('');
      setPrice('');
      setSchedules([
        {
          id: `sched-${Date.now()}`,
          dayOfWeek: 1, // Monday
          startTime: '10:00',
          endTime: '14:00',
        },
      ]);
      setApiError(null);
      setTouched({});
      setIsSubmitting(false);
      setIsConflictModalOpen(false);
      setConflictErrorDetail('');
    }
  }, [isOpen]);

  // Validation logic
  const validate = () => {
    const errors: Record<string, string> = {};

    // 1. Clinic Name
    if (!name.trim()) {
      errors.name = 'Clinic name is required';
    } else if (name.trim().length < 3) {
      errors.name = 'Clinic name must be at least 3 characters';
    }

    // 2. Address
    if (!address.trim()) {
      errors.address = 'Clinic address is required';
    } else if (address.trim().length < 5) {
      errors.address = 'Please provide a full valid address';
    }

    // 3. Phone Number (accepts international or national format, e.g. 01012345678, +201012345678, 123-456-7890)
    const phoneClean = phoneNumber.trim().replace(/[\s\-\(\)]/g, '');
    const phoneRegex = /^(\+?[0-9]{7,15})$/;
    if (!phoneNumber.trim()) {
      errors.phoneNumber = 'Phone number is required';
    } else if (!phoneRegex.test(phoneClean)) {
      errors.phoneNumber = 'Enter a valid phone number (7 to 15 digits)';
    }

    // 4. Price
    const numericPrice = parseFloat(price);
    if (!price || isNaN(numericPrice)) {
      errors.price = 'Consultation price is required';
    } else if (numericPrice <= 0) {
      errors.price = 'Price must be greater than 0';
    }

    // 5. Schedules validation
    if (schedules.length === 0) {
      errors.schedules = 'At least one working schedule day is required';
    } else {
      schedules.forEach((sched, index) => {
        if (!sched.startTime) {
          errors[`schedule_${sched.id}_start`] = 'Start time is required';
        }
        if (!sched.endTime) {
          errors[`schedule_${sched.id}_end`] = 'End time is required';
        }

        if (sched.startTime && sched.endTime) {
          // Normalize to HH:MM comparison
          const [startH, startM] = sched.startTime.split(':').map(Number);
          const [endH, endM] = sched.endTime.split(':').map(Number);
          const startMinutes = startH * 60 + startM;
          const endMinutes = endH * 60 + endM;

          if (startMinutes >= endMinutes) {
            errors[`schedule_${sched.id}_time`] =
              'Start time must be before end time';
          }
        }
      });
    }

    return errors;
  };

  const validationErrors = validate();
  const isFormValid = Object.keys(validationErrors).length === 0;

  // Add new schedule row
  const handleAddSchedule = () => {
    // pick next logical day if available
    const existingDays = schedules.map((s) => s.dayOfWeek);
    let nextDay = 0;
    for (let i = 0; i < 7; i++) {
      if (!existingDays.includes(i)) {
        nextDay = i;
        break;
      }
    }

    const newRow: ScheduleRowState = {
      id: `sched-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      dayOfWeek: nextDay,
      startTime: '10:00',
      endTime: '16:00',
    };
    setSchedules([...schedules, newRow]);
  };

  // Remove schedule row
  const handleRemoveSchedule = (id: string) => {
    if (schedules.length <= 1) return; // Keep at least one
    setSchedules(schedules.filter((s) => s.id !== id));
  };

  // Update schedule row
  const handleUpdateSchedule = (
    id: string,
    field: keyof ScheduleRowState,
    val: any
  ) => {
    setSchedules(
      schedules.map((s) => (s.id === id ? { ...s, [field]: val } : s))
    );
  };

  // Submit Handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Mark all fields as touched
    const allTouched: Record<string, boolean> = {
      name: true,
      address: true,
      phoneNumber: true,
      price: true,
    };
    schedules.forEach((s) => {
      allTouched[`schedule_${s.id}_start`] = true;
      allTouched[`schedule_${s.id}_end`] = true;
    });
    setTouched(allTouched);

    if (!isFormValid) {
      return;
    }

    setIsSubmitting(true);
    setApiError(null);

    // Format schedule times to "HH:mm:ss" as expected by the backend
    const formattedSchedules: CreateClinicScheduleDto[] = schedules.map(
      (s) => ({
        dayOfWeek: s.dayOfWeek,
        startTime:
          s.startTime.length === 5 ? `${s.startTime}:00` : s.startTime,
        endTime: s.endTime.length === 5 ? `${s.endTime}:00` : s.endTime,
      })
    );

    const payload: CreateClinicPayload = {
      name: name.trim(),
      address: address.trim(),
      phoneNumber: phoneNumber.trim(),
      price: parseFloat(price),
      schedules: formattedSchedules,
    };

    try {
      const result = await createClinicApi(payload, authToken || undefined);

      if (result.success) {
        setIsSubmitting(false);
        onClose();
        onSuccess(
          `Clinic "${payload.name}" has been created successfully with ${payload.schedules.length} schedule slots!`
        );
      } else {
        setIsSubmitting(false);
        if (result.status === 409) {
          const conflictMsg =
            result.rawError?.detail ||
            result.error ||
            'Time overlap detected! You already have a clinic operating during one or more of these time slots.';
          setConflictErrorDetail(conflictMsg);
          setIsConflictModalOpen(true);
          setApiError(null);
        } else {
          setApiError(
            result.error ||
              'Failed to create clinic. Please check your inputs and try again.'
          );
        }
      }
    } catch (err: any) {
      setIsSubmitting(false);

      // 1. API Error Handling:
      // In the submit method's error block, check if err.status === 409
      // Extract the backend's custom error message specifically from err.error.detail
      if (err?.status === 409) {
        const detailMessage =
          err?.error?.detail ||
          'Time overlap detected! You already have a clinic operating during one or more of these time slots.';
        setConflictErrorDetail(detailMessage);
        setIsConflictModalOpen(true);
        // Clear standard inline text so error is rendered exclusively in the Conflict Modal
        setApiError(null);
      } else {
        const fallbackMsg =
          err?.error?.detail ||
          err?.error?.message ||
          err?.message ||
          'An unexpected error occurred while creating the clinic.';
        setApiError(fallbackMsg);
      }
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
          {/* 1. Backdrop Overlay */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={!isSubmitting ? onClose : undefined}
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm cursor-pointer"
            aria-hidden="true"
          />

          {/* 2. Modal Dialog Container */}
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 16 }}
            transition={{ type: 'spring', damping: 25, stiffness: 320 }}
            className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden z-10 my-8"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-clinic-title"
          >
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-teal-700 via-teal-600 to-cyan-600 p-6 sm:p-7 text-white relative">
              <div className="absolute right-0 top-0 translate-x-8 -translate-y-8 w-48 h-48 rounded-full bg-white/10 blur-xl pointer-events-none" />

              <div className="flex items-center justify-between relative z-10">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-white/20 backdrop-blur-xs flex items-center justify-center text-white border border-white/20 shadow-sm">
                    <Building2 className="w-6 h-6" />
                  </div>
                  <div>
                    <h3
                      id="create-clinic-title"
                      className="text-xl sm:text-2xl font-black tracking-tight"
                    >
                      Add New Clinic
                    </h3>
                    <p className="text-xs sm:text-sm text-teal-100 mt-0.5">
                      Register a medical branch with custom consultation fees and schedules.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  disabled={isSubmitting}
                  className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
                  aria-label="Close dialog"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Endpoint indication */}
              <div className="mt-3 pt-3 border-t border-white/15 flex items-center justify-between text-[11px] text-teal-100/90 font-mono">
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-teal-200" />
                  POST /api/clinics/create
                </span>
                <span className="text-teal-200 font-sans">
                  DoctorId extracted from Bearer Token
                </span>
              </div>
            </div>

            {/* Form Body */}
            <form onSubmit={handleSubmit} className="p-6 sm:p-7 space-y-6">
              {/* API Error Notification */}
              {apiError && (
                <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 flex items-start gap-3 text-xs sm:text-sm animate-shake">
                  <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p className="font-bold">Error creating clinic</p>
                    <p className="text-rose-700 mt-0.5">{apiError}</p>
                  </div>
                </div>
              )}

              {/* Section 1: Main Clinic Details */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-500 uppercase tracking-wider">
                  <Sparkles className="w-3.5 h-3.5 text-teal-600" />
                  <span>Branch Information</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Clinic Name */}
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Clinic Name <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                        <Building2 className="w-4 h-4" />
                      </div>
                      <input
                        type="text"
                        value={name}
                        onChange={(e) => {
                          setName(e.target.value);
                          setTouched((prev) => ({ ...prev, name: true }));
                        }}
                        onBlur={() =>
                          setTouched((prev) => ({ ...prev, name: true }))
                        }
                        placeholder="e.g. Al-Shifa Specialized Center"
                        className={`w-full pl-10 pr-4 py-2.5 bg-slate-50 border rounded-xl text-xs sm:text-sm text-slate-900 placeholder-slate-400 transition-all focus:bg-white focus:outline-none focus:ring-2 ${
                          touched.name && validationErrors.name
                            ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/20 bg-rose-50/20'
                            : 'border-slate-200 focus:border-teal-500 focus:ring-teal-500/20'
                        }`}
                      />
                    </div>
                    {touched.name && validationErrors.name && (
                      <p className="text-[11px] font-semibold text-rose-500 mt-1 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" />
                        {validationErrors.name}
                      </p>
                    )}
                  </div>

                  {/* Clinic Address */}
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Address <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                        <MapPin className="w-4 h-4" />
                      </div>
                      <input
                        type="text"
                        value={address}
                        onChange={(e) => {
                          setAddress(e.target.value);
                          setTouched((prev) => ({ ...prev, address: true }));
                        }}
                        onBlur={() =>
                          setTouched((prev) => ({ ...prev, address: true }))
                        }
                        placeholder="e.g. 123 Main St, Floor 3, Cairo"
                        className={`w-full pl-10 pr-4 py-2.5 bg-slate-50 border rounded-xl text-xs sm:text-sm text-slate-900 placeholder-slate-400 transition-all focus:bg-white focus:outline-none focus:ring-2 ${
                          touched.address && validationErrors.address
                            ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/20 bg-rose-50/20'
                            : 'border-slate-200 focus:border-teal-500 focus:ring-teal-500/20'
                        }`}
                      />
                    </div>
                    {touched.address && validationErrors.address && (
                      <p className="text-[11px] font-semibold text-rose-500 mt-1 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" />
                        {validationErrors.address}
                      </p>
                    )}
                  </div>

                  {/* Phone Number */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Phone Number <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                        <Phone className="w-4 h-4" />
                      </div>
                      <input
                        type="tel"
                        value={phoneNumber}
                        onChange={(e) => {
                          setPhoneNumber(e.target.value);
                          setTouched((prev) => ({
                            ...prev,
                            phoneNumber: true,
                          }));
                        }}
                        onBlur={() =>
                          setTouched((prev) => ({
                            ...prev,
                            phoneNumber: true,
                          }))
                        }
                        placeholder="e.g. 01012345678"
                        className={`w-full pl-10 pr-4 py-2.5 bg-slate-50 border rounded-xl text-xs sm:text-sm text-slate-900 placeholder-slate-400 transition-all focus:bg-white focus:outline-none focus:ring-2 ${
                          touched.phoneNumber && validationErrors.phoneNumber
                            ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/20 bg-rose-50/20'
                            : 'border-slate-200 focus:border-teal-500 focus:ring-teal-500/20'
                        }`}
                      />
                    </div>
                    {touched.phoneNumber && validationErrors.phoneNumber && (
                      <p className="text-[11px] font-semibold text-rose-500 mt-1 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" />
                        {validationErrors.phoneNumber}
                      </p>
                    )}
                  </div>

                  {/* Consultation Price */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Consultation Price (EGP){' '}
                      <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                        <DollarSign className="w-4 h-4" />
                      </div>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        value={price}
                        onChange={(e) => {
                          setPrice(e.target.value);
                          setTouched((prev) => ({ ...prev, price: true }));
                        }}
                        onBlur={() =>
                          setTouched((prev) => ({ ...prev, price: true }))
                        }
                        placeholder="e.g. 250"
                        className={`w-full pl-10 pr-4 py-2.5 bg-slate-50 border rounded-xl text-xs sm:text-sm text-slate-900 placeholder-slate-400 transition-all focus:bg-white focus:outline-none focus:ring-2 ${
                          touched.price && validationErrors.price
                            ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/20 bg-rose-50/20'
                            : 'border-slate-200 focus:border-teal-500 focus:ring-teal-500/20'
                        }`}
                      />
                    </div>
                    {touched.price && validationErrors.price && (
                      <p className="text-[11px] font-semibold text-rose-500 mt-1 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" />
                        {validationErrors.price}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Section 2: Dynamic Schedules List */}
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-700 uppercase tracking-wider">
                      <Calendar className="w-3.5 h-3.5 text-teal-600" />
                      <span>Weekly Clinic Schedules</span>
                      <span className="text-rose-500">*</span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Define the days and consultation time windows for this branch.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleAddSchedule}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold text-teal-700 bg-teal-50 hover:bg-teal-100 border border-teal-200 transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ Add Schedule Day</span>
                  </button>
                </div>

                {/* Schedules Rows */}
                <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                  {schedules.map((sched, index) => {
                    const rowTimeError =
                      validationErrors[`schedule_${sched.id}_time`];
                    const rowStartError =
                      touched[`schedule_${sched.id}_start`] &&
                      validationErrors[`schedule_${sched.id}_start`];
                    const rowEndError =
                      touched[`schedule_${sched.id}_end`] &&
                      validationErrors[`schedule_${sched.id}_end`];

                    return (
                      <motion.div
                        key={sched.id}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, height: 0 }}
                        className={`p-3 rounded-2xl border transition-all ${
                          rowTimeError
                            ? 'bg-rose-50/30 border-rose-200'
                            : 'bg-slate-50/80 border-slate-200/80'
                        }`}
                      >
                        <div className="grid grid-cols-12 gap-2.5 items-center">
                          {/* Day Of Week Dropdown */}
                          <div className="col-span-12 sm:col-span-4">
                            <label className="block text-[11px] font-bold text-slate-600 mb-1">
                              Day of Week
                            </label>
                            <select
                              value={sched.dayOfWeek}
                              onChange={(e) =>
                                handleUpdateSchedule(
                                  sched.id,
                                  'dayOfWeek',
                                  parseInt(e.target.value, 10)
                                )
                              }
                              className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 cursor-pointer"
                            >
                              {DAYS_OF_WEEK.map((d) => (
                                <option key={d.value} value={d.value}>
                                  {d.label}
                                </option>
                              ))}
                            </select>
                          </div>

                          {/* Start Time */}
                          <div className="col-span-5 sm:col-span-3">
                            <label className="block text-[11px] font-bold text-slate-600 mb-1">
                              Start Time
                            </label>
                            <input
                              type="time"
                              value={sched.startTime}
                              onChange={(e) => {
                                handleUpdateSchedule(
                                  sched.id,
                                  'startTime',
                                  e.target.value
                                );
                                setTouched((prev) => ({
                                  ...prev,
                                  [`schedule_${sched.id}_start`]: true,
                                }));
                              }}
                              className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
                            />
                          </div>

                          {/* End Time */}
                          <div className="col-span-5 sm:col-span-3">
                            <label className="block text-[11px] font-bold text-slate-600 mb-1">
                              End Time
                            </label>
                            <input
                              type="time"
                              value={sched.endTime}
                              onChange={(e) => {
                                handleUpdateSchedule(
                                  sched.id,
                                  'endTime',
                                  e.target.value
                                );
                                setTouched((prev) => ({
                                  ...prev,
                                  [`schedule_${sched.id}_end`]: true,
                                }));
                              }}
                              className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
                            />
                          </div>

                          {/* Delete row button */}
                          <div className="col-span-2 sm:col-span-2 flex items-center justify-end sm:pt-4">
                            <button
                              type="button"
                              disabled={schedules.length <= 1}
                              onClick={() => handleRemoveSchedule(sched.id)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                              title={
                                schedules.length <= 1
                                  ? 'Minimum 1 schedule required'
                                  : 'Remove this schedule'
                              }
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        {/* Error notice for this schedule row */}
                        {(rowTimeError || rowStartError || rowEndError) && (
                          <div className="mt-1.5 text-[11px] font-semibold text-rose-500 flex items-center gap-1">
                            <AlertCircle className="w-3 h-3 shrink-0" />
                            <span>
                              {rowTimeError || rowStartError || rowEndError}
                            </span>
                          </div>
                        )}
                      </motion.div>
                    );
                  })}
                </div>
              </div>

              {/* Modal Footer Controls */}
              <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">

                <button
                  type="button"
                  onClick={onClose}
                  disabled={isSubmitting}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={isSubmitting || !isFormValid}
                  className="px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-teal-600 to-cyan-600 hover:from-teal-700 hover:to-cyan-700 shadow-md shadow-teal-600/20 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                >
                  {isSubmitting ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Saving Clinic...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Save & Create Clinic</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* 409 Schedule Conflict Custom Tailwind CSS Alert Modal */}
      <ScheduleConflictModal
        isOpen={isConflictModalOpen}
        message={conflictErrorDetail}
        onClose={() => setIsConflictModalOpen(false)}
      />
    </AnimatePresence>
  );
};
