import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Calendar, AlertTriangle, X, Clock, ArrowRight } from 'lucide-react';

interface ScheduleConflictModalProps {
  isOpen: boolean;
  message: string;
  onClose: () => void;
}

export const ScheduleConflictModal: React.FC<ScheduleConflictModalProps> = ({
  isOpen,
  message,
  onClose,
}) => {
  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
          {/* Blurred / Dark Backdrop Overlay */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-950/70 backdrop-blur-md"
            aria-hidden="true"
          />

          {/* Modal Container */}
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ type: 'spring', damping: 26, stiffness: 340 }}
            className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-amber-300/60 dark:border-amber-500/30 overflow-hidden z-10"
            role="dialog"
            aria-modal="true"
            aria-labelledby="conflict-modal-title"
          >
            {/* Top Warning Gradient Bar */}
            <div className="h-2 w-full bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500" />

            {/* Close Button Top Right */}
            <button
              type="button"
              onClick={onClose}
              className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors"
              aria-label="Close dialog"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Modal Content */}
            <div className="p-6 sm:p-8 flex flex-col items-center text-center">
              {/* Warning/Alert Icon with soft glowing background */}
              <div className="relative mb-4">
                <div className="w-20 h-20 rounded-3xl bg-amber-500/10 dark:bg-amber-500/20 border-2 border-amber-300 dark:border-amber-500/40 flex items-center justify-center text-amber-600 dark:text-amber-400 shadow-inner">
                  <div className="relative">
                    <Calendar className="w-9 h-9" />
                    <div className="absolute -bottom-1 -right-1 bg-amber-500 text-white rounded-full p-1 shadow-md">
                      <AlertTriangle className="w-3.5 h-3.5" />
                    </div>
                  </div>
                </div>
                {/* Subtle pulse ambient ring */}
                <span className="absolute -top-1 -right-1 flex h-4 w-4">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-60"></span>
                  <span className="relative inline-flex rounded-full h-4 w-4 bg-amber-500"></span>
                </span>
              </div>

              {/* Status Badge */}
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800/80 mb-2">
                <Clock className="w-3 h-3" />
                Conflict Error • 409
              </span>

              {/* Title */}
              <h3
                id="conflict-modal-title"
                className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight"
              >
                Schedule Conflict
              </h3>

              {/* Body: Displays exact message from err.error.detail */}
              <div className="mt-4 w-full bg-amber-50/90 dark:bg-amber-950/30 border border-amber-200/90 dark:border-amber-900/60 rounded-2xl p-4 text-left shadow-sm">
                <p className="text-sm sm:text-base text-amber-950 dark:text-amber-200 font-medium leading-relaxed">
                  {message ||
                    'Time overlap detected! You already have a clinic operating during one or more of these time slots.'}
                </p>
                <div className="mt-2.5 pt-2.5 border-t border-amber-200/60 dark:border-amber-900/40 flex items-center gap-2 text-xs text-amber-800/80 dark:text-amber-400/90">
                  <ArrowRight className="w-3.5 h-3.5 flex-shrink-0" />
                  <span>
                    Please modify the day or adjust the hours in your schedule list to resolve the overlap.
                  </span>
                </div>
              </div>

              {/* Action Button: Elegant "Got it" button, completely static size on hover */}
              <div className="mt-6 w-full">
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full py-3.5 px-6 rounded-xl font-semibold text-white bg-gradient-to-r from-amber-600 via-orange-600 to-amber-700 hover:from-amber-700 hover:via-orange-700 hover:to-amber-800 active:bg-amber-800 shadow-lg shadow-amber-600/25 transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 dark:focus:ring-offset-slate-900"
                >
                  Got it, I'll update the schedule
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
