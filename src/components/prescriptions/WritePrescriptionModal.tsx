import React, { useState } from 'react';
import {
  X,
  FilePlus,
  Plus,
  Trash2,
  Pill,
  Stethoscope,
  AlertCircle,
  CheckCircle2,
  Loader2,
  FileText,
  FolderOpen,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  PrescriptionItem,
  PrescriptionCreateDto,
  createPrescriptionApi,
  PrescriptionDto,
} from '../../services/prescriptionApi';
import { extractIntegerPatientId } from '../../services/medicalRecordsService';
import { PatientMedicalHistoryDrawer } from '../doctor/PatientMedicalHistoryDrawer';

interface WritePrescriptionModalProps {
  isOpen: boolean;
  onClose: () => void;
  appointmentId: number | string;
  patientId?: number | string;
  patientName?: string;
  doctorName?: string;
  clinicName?: string;
  appointmentDate?: string;
  authToken?: string | null;
  onSuccess: (prescription: PrescriptionDto) => void;
}

export const WritePrescriptionModal: React.FC<WritePrescriptionModalProps> = ({
  isOpen,
  onClose,
  appointmentId,
  patientId,
  patientName = 'Patient',
  doctorName = 'Doctor',
  clinicName = 'CuraHealth Clinic',
  appointmentDate,
  authToken,
  onSuccess,
}) => {
  const [diagnosis, setDiagnosis] = useState('');
  const [doctorNotes, setDoctorNotes] = useState('');
  const [items, setItems] = useState<PrescriptionItem[]>([
    { medicationName: '', dosage: '', instructions: '' },
  ]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isHistoryDrawerOpen, setIsHistoryDrawerOpen] = useState(false);

  if (!isOpen) return null;

  const handleAddItem = () => {
    setItems((prev) => [...prev, { medicationName: '', dosage: '', instructions: '' }]);
  };

  const handleRemoveItem = (index: number) => {
    if (items.length <= 1) {
      setItems([{ medicationName: '', dosage: '', instructions: '' }]);
      return;
    }
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleItemChange = (index: number, field: keyof PrescriptionItem, value: string) => {
    setItems((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    // Validation
    if (!diagnosis.trim()) {
      setErrorMessage('Please provide a medical diagnosis for the patient.');
      return;
    }

    const validItems = items.filter(
      (item) => item.medicationName.trim() !== '' || item.dosage.trim() !== ''
    );

    if (validItems.length === 0) {
      setErrorMessage('Please add at least one medication with a valid medication name.');
      return;
    }

    for (let i = 0; i < validItems.length; i++) {
      const item = validItems[i];
      if (!item.medicationName.trim()) {
        setErrorMessage(`Medication #${i + 1} requires a medication name.`);
        return;
      }
      if (!item.dosage.trim()) {
        setErrorMessage(`Please provide the dosage for "${item.medicationName}".`);
        return;
      }
    }

    setIsSubmitting(true);

    try {
      const payload: PrescriptionCreateDto = {
        diagnosis: diagnosis.trim(),
        doctorNotes: doctorNotes.trim(),
        items: validItems.map((item) => ({
          medicationName: item.medicationName.trim(),
          dosage: item.dosage.trim(),
          instructions: item.instructions.trim() || 'Use as directed',
        })),
      };

      const result = await createPrescriptionApi(
        appointmentId,
        payload,
        {
          doctorName,
          patientName,
          clinicName,
        },
        authToken
      );

      onSuccess(result);
      onClose();
    } catch (err: any) {
      console.error('Failed to create prescription:', err);
      setErrorMessage(err?.message || 'Failed to save prescription. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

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
          <div className="px-6 py-5 bg-gradient-to-r from-teal-700 via-teal-600 to-emerald-600 text-white flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/15 backdrop-blur-md flex items-center justify-center border border-white/20 text-white shrink-0">
                <FilePlus className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold tracking-tight text-white flex items-center gap-2">
                  <span>Write Prescription</span>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-white/20 text-white font-mono">
                    #{appointmentId}
                  </span>
                </h2>
                <p className="text-xs text-teal-100">
                  Patient: <span className="font-semibold text-white">{patientName}</span> • {clinicName}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsHistoryDrawerOpen(true)}
                className="px-3 py-1.5 rounded-xl bg-white/20 hover:bg-white/30 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer border border-white/25 shadow-2xs"
                title="View Patient Medical Records"
              >
                <FolderOpen className="w-3.5 h-3.5 text-teal-200" />
                <span className="hidden sm:inline">Patient Records</span>
                <span className="sm:hidden">Records</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="p-1.5 rounded-xl text-teal-100 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Form Body */}
          <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
            {/* Error Banner */}
            {errorMessage && (
              <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-500 mt-0.5" />
                <span className="flex-1">{errorMessage}</span>
              </div>
            )}

            {/* Distinct Optional Tool: View Medical History before writing prescription */}
            <div className="p-3.5 rounded-2xl bg-teal-50/70 border border-teal-200/80 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-teal-600 text-white flex items-center justify-center shrink-0 shadow-2xs">
                  <FolderOpen className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-teal-950 truncate">
                    Patient Medical History & Diagnostic Scans
                  </p>
                  <p className="text-[11px] text-teal-700 truncate">
                    Review past lab results and x-rays to make a better diagnosis
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsHistoryDrawerOpen(true)}
                className="px-3.5 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-xs shrink-0 flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs active:scale-[0.98]"
              >
                <FolderOpen className="w-3.5 h-3.5" />
                <span>View Medical History</span>
              </button>
            </div>

            {/* Diagnosis Field */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider">
                Diagnosis <span className="text-rose-500">*</span>
              </label>
              <textarea
                rows={2}
                value={diagnosis}
                onChange={(e) => setDiagnosis(e.target.value)}
                placeholder="e.g., Acute Upper Respiratory Tract Infection with mild fever..."
                disabled={isSubmitting}
                className="w-full px-4 py-2.5 rounded-2xl border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 transition-all resize-none"
                required
              />
            </div>

            {/* Doctor Clinical Notes */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider">
                Doctor Notes & Clinical Advice
              </label>
              <textarea
                rows={2}
                value={doctorNotes}
                onChange={(e) => setDoctorNotes(e.target.value)}
                placeholder="e.g., Patient advised 5 days of bed rest, adequate hydration, follow up in 1 week if symptoms persist."
                disabled={isSubmitting}
                className="w-full px-4 py-2.5 rounded-2xl border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 transition-all resize-none"
              />
            </div>

            {/* Dynamic Medication Items */}
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Pill className="w-4 h-4 text-teal-600" />
                  <label className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                    Medications & Dosages ({items.length})
                  </label>
                </div>
                <button
                  type="button"
                  onClick={handleAddItem}
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold text-teal-700 bg-teal-50 hover:bg-teal-100 border border-teal-200/80 transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Medication</span>
                </button>
              </div>

              <div className="space-y-3">
                {items.map((item, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200/80 space-y-3 relative group"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-teal-800 uppercase tracking-wider flex items-center gap-1.5">
                        <span className="w-5 h-5 rounded-full bg-teal-600 text-white flex items-center justify-center text-[10px]">
                          {idx + 1}
                        </span>
                        Medication #{idx + 1}
                      </span>
                      {items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(idx)}
                          disabled={isSubmitting}
                          className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                          title="Remove this medication"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Medication Name <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={item.medicationName}
                          onChange={(e) => handleItemChange(idx, 'medicationName', e.target.value)}
                          placeholder="e.g., Amoxicillin 500mg"
                          disabled={isSubmitting}
                          className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-500 bg-white"
                          required
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Dosage <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={item.dosage}
                          onChange={(e) => handleItemChange(idx, 'dosage', e.target.value)}
                          placeholder="e.g., 1 tablet 3 times daily"
                          disabled={isSubmitting}
                          className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-500 bg-white"
                          required
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Instructions / Duration
                      </label>
                      <input
                        type="text"
                        value={item.instructions}
                        onChange={(e) => handleItemChange(idx, 'instructions', e.target.value)}
                        placeholder="e.g., Take after meals for 7 days. Complete full course."
                        disabled={isSubmitting}
                        className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-500 bg-white"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Footer Actions */}
            <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 shadow-md shadow-teal-600/20 active:scale-[0.98] transition-all flex items-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Saving Prescription...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Save & Issue Prescription</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </motion.div>
      </div>

      {/* Patient Medical History Side Drawer (preserves current prescription draft state) */}
      <PatientMedicalHistoryDrawer
        isOpen={isHistoryDrawerOpen}
        onClose={() => setIsHistoryDrawerOpen(false)}
        patientId={patientId ?? extractIntegerPatientId(patientId) ?? undefined}
        patientName={patientName}
        appointmentId={appointmentId}
        authToken={authToken}
      />
    </AnimatePresence>
  );
};
