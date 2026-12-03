import React, { useState, useEffect } from 'react';
import {
  X,
  FileText,
  Download,
  Pill,
  Calendar,
  User,
  Building2,
  Stethoscope,
  CheckCircle2,
  Clock,
  Loader2,
  FileCheck,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  PrescriptionDto,
  getPrescriptionApi,
  downloadPrescriptionFile,
} from '../../services/prescriptionApi';

interface ViewPrescriptionModalProps {
  isOpen: boolean;
  onClose: () => void;
  appointmentId: number | string;
  patientName?: string;
  doctorName?: string;
  clinicName?: string;
  appointmentDate?: string;
  authToken?: string | null;
  initialPrescription?: PrescriptionDto | null;
}

export const ViewPrescriptionModal: React.FC<ViewPrescriptionModalProps> = ({
  isOpen,
  onClose,
  appointmentId,
  patientName = 'Patient',
  doctorName = 'Doctor',
  clinicName = 'CuraHealth Medical Center',
  appointmentDate,
  authToken,
  initialPrescription,
}) => {
  const [prescription, setPrescription] = useState<PrescriptionDto | null>(
    initialPrescription || null
  );
  const [isLoading, setIsLoading] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    if (initialPrescription) {
      setPrescription(initialPrescription);
    }

    const loadData = async () => {
      if (!initialPrescription) {
        setIsLoading(true);
      }
      setErrorMessage(null);
      try {
        const data = await getPrescriptionApi(appointmentId, authToken);
        if (data) {
          setPrescription(data);
        } else if (!initialPrescription) {
          setErrorMessage('No prescription details found for this appointment.');
        }
      } catch (err: any) {
        if (!initialPrescription) {
          setErrorMessage(err?.message || 'Failed to load prescription.');
        }
      } finally {
        setIsLoading(false);
      }
    };

    loadData();
  }, [isOpen, appointmentId, authToken, initialPrescription]);

  if (!isOpen) return null;

  const handleDownload = async () => {
    setIsDownloading(true);
    try {
      await downloadPrescriptionFile(appointmentId, authToken, prescription);
    } catch (err) {
      console.warn('Failed to download PDF:', err);
    } finally {
      setIsDownloading(false);
    }
  };

  const formattedDate = appointmentDate
    ? new Date(appointmentDate).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : prescription?.createdAt
    ? new Date(prescription.createdAt).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto bg-slate-900/60 backdrop-blur-xs">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 12 }}
          className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden my-8"
        >
          {/* Header */}
          <div className="px-6 py-5 bg-gradient-to-r from-sky-700 via-sky-600 to-blue-600 text-white flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/15 backdrop-blur-md flex items-center justify-center border border-white/20 text-white shrink-0 shadow-inner">
                <FileCheck className="w-5 h-5 text-white" />
              </div>
              <div>
                <h2 className="text-base font-bold tracking-tight text-white flex items-center gap-2">
                  <span>Medical Prescription</span>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-white/20 text-white font-mono">
                    RX-{appointmentId}
                  </span>
                </h2>
                <p className="text-xs text-sky-100 flex items-center gap-2">
                  <span>{prescription?.clinicName || clinicName}</span>
                  <span>•</span>
                  <span>{formattedDate}</span>
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-sky-100 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Modal Content */}
          <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
            {isLoading ? (
              <div className="py-12 flex flex-col items-center justify-center space-y-3">
                <Loader2 className="w-8 h-8 text-sky-600 animate-spin" />
                <p className="text-xs text-slate-500 font-medium">
                  Loading prescription details...
                </p>
              </div>
            ) : errorMessage && !prescription ? (
              <div className="p-6 rounded-2xl bg-rose-50 border border-rose-200 text-center space-y-2">
                <p className="text-sm font-semibold text-rose-800">{errorMessage}</p>
                <p className="text-xs text-rose-600">
                  Please verify that the doctor has completed writing the prescription for this appointment.
                </p>
              </div>
            ) : (
              <>
                {/* Meta details banner */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-2xl bg-slate-50 border border-slate-100 text-xs text-slate-600">
                  <div className="space-y-1">
                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                      Attending Physician
                    </span>
                    <div className="flex items-center gap-1.5 font-bold text-slate-800">
                      <Stethoscope className="w-4 h-4 text-sky-600 shrink-0" />
                      <span>{prescription?.doctorName || doctorName}</span>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                      Patient Name
                    </span>
                    <div className="flex items-center gap-1.5 font-bold text-slate-800">
                      <User className="w-4 h-4 text-sky-600 shrink-0" />
                      <span>{prescription?.patientName || patientName}</span>
                    </div>
                  </div>
                </div>

                {/* Diagnosis Section */}
                <div className="space-y-1.5">
                  <span className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    Clinical Diagnosis
                  </span>
                  <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200/80 text-xs font-medium text-emerald-950 leading-relaxed">
                    {prescription?.diagnosis || 'Standard Health Evaluation'}
                  </div>
                </div>

                {/* Doctor Notes Section */}
                {prescription?.doctorNotes && (
                  <div className="space-y-1.5">
                    <span className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-slate-500" />
                      Physician's Instructions & Notes
                    </span>
                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                      {prescription.doctorNotes}
                    </div>
                  </div>
                )}

                {/* Medication Items List */}
                <div className="space-y-3">
                  <span className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                    <Pill className="w-4 h-4 text-sky-600" />
                    Prescribed Medications ({prescription?.items?.length || 0})
                  </span>

                  <div className="space-y-2.5">
                    {prescription?.items && prescription.items.length > 0 ? (
                      prescription.items.map((item, idx) => (
                        <div
                          key={idx}
                          className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs hover:border-sky-300 transition-colors space-y-2"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-2">
                              <span className="w-6 h-6 rounded-lg bg-sky-100 text-sky-700 font-bold text-xs flex items-center justify-center shrink-0">
                                {idx + 1}
                              </span>
                              <h4 className="text-xs sm:text-sm font-bold text-slate-900">
                                {item.medicationName}
                              </h4>
                            </div>
                            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold bg-sky-50 text-sky-700 border border-sky-200/80 shrink-0">
                              {item.dosage}
                            </span>
                          </div>

                          {item.instructions && (
                            <div className="pl-8 text-xs text-slate-600 flex items-start gap-1.5">
                              <span className="text-slate-400 font-medium shrink-0">Usage:</span>
                              <span className="font-medium text-slate-700">{item.instructions}</span>
                            </div>
                          )}
                        </div>
                      ))
                    ) : (
                      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-500">
                        No specific medication items listed in this prescription.
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Footer Actions */}
          <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleDownload}
              disabled={isDownloading || isLoading || (!prescription && !initialPrescription)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-sky-600 to-blue-600 hover:from-sky-700 hover:to-blue-700 shadow-sm transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.98]"
            >
              {isDownloading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Preparing PDF...</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" />
                  <span>Download PDF</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
