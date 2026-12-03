import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertTriangle, X, CalendarClock, ArrowRight, ShieldAlert } from 'lucide-react';

interface ActiveAppointmentAlertModalProps {
  isOpen?: boolean;
  clinicName?: string;
  onClose?: () => void;
  onNavigateMyAppointments?: () => void;
}

export const ActiveAppointmentAlertModal: React.FC<ActiveAppointmentAlertModalProps> = ({
  isOpen: controlledIsOpen,
  clinicName: controlledClinicName,
  onClose: controlledOnClose,
  onNavigateMyAppointments: controlledOnNavigate,
}) => {
  // Support both controlled props and global event listener
  const [internalIsOpen, setInternalIsOpen] = useState(false);
  const [internalClinicName, setInternalClinicName] = useState<string | undefined>();
  const [internalOnNavigate, setInternalOnNavigate] = useState<(() => void) | undefined>();

  useEffect(() => {
    const handleEvent = (e: Event) => {
      const customEvent = e as CustomEvent<{
        clinicName?: string;
        onNavigate?: () => void;
      }>;
      setInternalClinicName(customEvent.detail?.clinicName);
      setInternalOnNavigate(() => customEvent.detail?.onNavigate);
      setInternalIsOpen(true);
    };

    window.addEventListener('show-active-appointment-warning', handleEvent);
    return () => {
      window.removeEventListener('show-active-appointment-warning', handleEvent);
    };
  }, []);

  const isVisible = controlledIsOpen !== undefined ? controlledIsOpen : internalIsOpen;
  const activeClinic = controlledClinicName !== undefined ? controlledClinicName : internalClinicName;

  const handleClose = () => {
    if (controlledOnClose) {
      controlledOnClose();
    }
    setInternalIsOpen(false);
  };

  const handleNavigate = () => {
    handleClose();
    if (controlledOnNavigate) {
      controlledOnNavigate();
    } else if (internalOnNavigate) {
      internalOnNavigate();
    }
  };

  return (
    <AnimatePresence>
      {isVisible && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
          {/* Backdrop Overlay */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={handleClose}
            className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm cursor-pointer"
            aria-hidden="true"
          />

          {/* Modal Card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ type: 'spring', damping: 25, stiffness: 350 }}
            className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl border border-amber-200/80 overflow-hidden z-10"
            role="dialog"
            aria-modal="true"
            aria-labelledby="active-booking-modal-title"
          >
            {/* Top Amber Gradient Stripe */}
            <div className="h-2 w-full bg-gradient-to-r from-amber-400 via-orange-400 to-rose-400" />

            {/* Close Button Top Right */}
            <button
              type="button"
              onClick={handleClose}
              className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
              aria-label="Close dialog"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Content Body */}
            <div className="p-6 sm:p-8 flex flex-col items-center text-center">
              {/* Amber Warning Icon with Circular Soft Glow */}
              <div className="relative mb-4">
                <div className="w-16 h-16 rounded-3xl bg-amber-50 border-2 border-amber-200/90 flex items-center justify-center text-amber-600 shadow-inner">
                  <AlertTriangle className="w-8 h-8 text-amber-500 drop-shadow-xs" />
                </div>
                <span className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-amber-500 text-white flex items-center justify-center border-2 border-white shadow-xs">
                  <CalendarClock className="w-3.5 h-3.5" />
                </span>
              </div>

              {/* Title */}
              <h3
                id="active-booking-modal-title"
                className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight"
              >
                Hold on!
              </h3>

              {/* Exact Requested Message */}
              <p className="text-sm text-slate-600 font-medium leading-relaxed mt-2.5 max-w-sm">
                Hold on! You already have an active appointment at this clinic. Please complete or cancel it first.
              </p>

              {/* Clinic Detail Badge */}
              {activeClinic && (
                <div className="mt-3.5 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200/80 inline-flex items-center gap-1.5 text-xs font-semibold text-amber-900">
                  <ShieldAlert className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span>Clinic: {activeClinic}</span>
                </div>
              )}

              {/* Action Buttons */}
              <div className="mt-6 w-full flex flex-col sm:flex-row items-center gap-2.5">
                {(controlledOnNavigate || internalOnNavigate) && (
                  <button
                    type="button"
                    onClick={handleNavigate}
                    className="w-full sm:flex-1 py-3 px-4 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs active:scale-[0.98]"
                  >
                    <span>View Appointments</span>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleClose}
                  className="w-full sm:flex-1 py-3 px-5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-amber-500 via-amber-600 to-orange-600 hover:from-amber-600 hover:to-orange-700 shadow-md shadow-amber-500/25 transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98]"
                >
                  <span>I Understand</span>
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
