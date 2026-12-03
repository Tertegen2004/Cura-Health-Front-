import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  Send,
  Stethoscope,
  Clock,
  Sparkles,
  ShieldCheck,
  User,
  Radio,
  Wifi,
  WifiOff,
  UserCheck,
  FolderOpen,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { DoctorTodayAppointmentDto } from '../../types/doctorAppointment';
import { extractIntegerPatientId } from '../../services/medicalRecordsService';
import { PatientMedicalHistoryDrawer } from './PatientMedicalHistoryDrawer';

export interface ChatMessage {
  sender: 'doctor' | 'patient' | 'system';
  text: string;
  time: string;
}

interface DoctorConsultationChatModalProps {
  isOpen: boolean;
  activeChat: DoctorTodayAppointmentDto | null;
  isPatientOnline: boolean;
  messages: ChatMessage[];
  onSendMessage: (text: string) => Promise<void> | void;
  onClose: () => void;
  onOpenEndConsultationModal?: () => void;
}

export const DoctorConsultationChatModal: React.FC<DoctorConsultationChatModalProps> = ({
  isOpen,
  activeChat,
  isPatientOnline,
  messages,
  onSendMessage,
  onClose,
  onOpenEndConsultationModal,
}) => {
  const [inputText, setInputText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isHistoryDrawerOpen, setIsHistoryDrawerOpen] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // Auto-scroll to bottom of messages container
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  if (!isOpen || !activeChat) return null;

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed || isSending || !isPatientOnline) return;

    setIsSending(true);
    try {
      await onSendMessage(trimmed);
      setInputText('');
    } catch (err) {
      console.warn('Failed to send message:', err);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        {/* Fixed Overlay with backdrop blur */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm"
        />

        {/* Modern Chat Window */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          transition={{ duration: 0.2 }}
          className="relative z-50 bg-white rounded-2xl shadow-2xl w-full max-w-lg h-[600px] flex flex-col overflow-hidden border border-slate-100"
        >
          {/* Header */}
          <div className="px-5 py-3.5 bg-gradient-to-r from-teal-800 via-teal-900 to-slate-900 text-white flex items-center justify-between gap-3 shrink-0 shadow-xs">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center font-bold text-sm text-teal-200 border border-white/10 shrink-0">
                {activeChat.patientName
                  ? activeChat.patientName.slice(0, 2).toUpperCase()
                  : 'PT'}
              </div>

              <div className="min-w-0 flex-1">
                <h3 className="font-bold text-sm truncate text-white">
                  {activeChat.patientName}
                </h3>

                {/* Dynamic Status Indicator */}
                <div className="flex items-center gap-1.5 mt-0.5">
                  {isPatientOnline ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-300">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                      Online
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-300">
                      <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                      Waiting for patient...
                    </span>
                  )}
                  <span className="text-white/40 text-[10px]">•</span>
                  <span className="text-[10px] text-teal-200/80 truncate">
                    {activeChat.timeSlot}
                  </span>
                </div>
              </div>
            </div>

            {/* End Consultation, Patient Records & Close Buttons */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setIsHistoryDrawerOpen(true)}
                className="px-2.5 py-1.5 rounded-xl text-xs font-bold text-teal-100 bg-white/10 hover:bg-white/20 border border-white/10 transition-colors cursor-pointer flex items-center gap-1"
                title="View Patient Medical Records"
              >
                <FolderOpen className="w-3.5 h-3.5 text-teal-200" />
                <span className="hidden sm:inline">Records</span>
              </button>

              <button
                type="button"
                onClick={onOpenEndConsultationModal || onClose}
                className="px-3 py-1.5 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 active:bg-rose-800 border border-rose-500/30 transition-all cursor-pointer shadow-xs"
              >
                End Consultation
              </button>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-xl text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                title="Close chat window without ending consultation"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Patient Offline / Waiting Status Banner (automatically hidden once patient joins) */}
          {!isPatientOnline && (
            <div className="px-4 py-2 bg-amber-50/90 border-b border-amber-200/80 flex items-center gap-2 text-xs text-amber-800 shrink-0">
              <Radio className="w-3.5 h-3.5 text-amber-600 animate-pulse shrink-0" />
              <span>Invitation sent. Waiting for patient to join...</span>
            </div>
          )}

          {/* Body: Scrollable Area for Chat Bubbles */}
          <div className="flex-1 p-4 overflow-y-auto space-y-3 bg-slate-50/60">
            {(() => {
              const visibleMessages = isPatientOnline
                ? messages.filter(
                    (m) =>
                      !(
                        m.sender === 'system' &&
                        m.text.toLowerCase().includes('waiting for patient to join')
                      )
                  )
                : messages;

              if (visibleMessages.length === 0) {
                return (
                  <div className="h-4/5 flex flex-col items-center justify-center text-center p-6 text-slate-400">
                    <div className="w-12 h-12 rounded-2xl bg-teal-50 border border-teal-100 flex items-center justify-center mb-3 text-teal-600">
                      <Stethoscope className="w-6 h-6" />
                    </div>
                    <p className="text-xs font-bold text-slate-700">Consultation Room Opened</p>
                    <p className="text-[11px] text-slate-400 max-w-xs mt-1">
                      Once {activeChat.patientName} joins, you can exchange clinical guidance in real time.
                    </p>
                  </div>
                );
              }

              return visibleMessages.map((msg, index) => {
                if (msg.sender === 'system') {
                  return (
                    <div key={index} className="flex justify-center my-2">
                      <span className="text-[11px] text-slate-600 bg-white border border-slate-200 px-3.5 py-1 rounded-full shadow-2xs font-medium inline-flex items-center gap-1.5">
                        <Sparkles className="w-3 h-3 text-teal-600" />
                        <span>{msg.text}</span>
                        <span className="text-[9px] text-slate-400 ml-1">{msg.time}</span>
                      </span>
                    </div>
                  );
                }

                const isDoctor = msg.sender === 'doctor';

                return (
                  <div
                    key={index}
                    className={`flex flex-col ${isDoctor ? 'items-end' : 'items-start'}`}
                  >
                    <div className="flex items-center gap-1.5 mb-1 px-1">
                      <span className="text-[10px] font-semibold text-slate-500">
                        {isDoctor ? 'You (Doctor)' : activeChat.patientName}
                      </span>
                      <span className="text-[9px] text-slate-400">{msg.time}</span>
                    </div>

                    <div
                      className={`max-w-[80%] px-4 py-2.5 rounded-2xl text-xs leading-relaxed shadow-xs ${
                        isDoctor
                          ? 'bg-teal-600 text-white rounded-tr-xs'
                          : 'bg-white border border-slate-200 text-slate-800 rounded-tl-xs'
                      }`}
                    >
                      {msg.text}
                    </div>
                  </div>
                );
              });
            })()}

            <div ref={messagesEndRef} />
          </div>

          {/* Footer: Input field and Send button (disabled if !isPatientOnline) */}
          <form
            onSubmit={handleSend}
            className="p-3 bg-white border-t border-slate-200/80 flex items-center gap-2 shrink-0"
          >
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              disabled={!isPatientOnline}
              placeholder={
                isPatientOnline
                  ? 'Type your consultation message...'
                  : 'Waiting for patient to join before messaging...'
              }
              className="flex-1 px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-teal-500 focus:bg-white transition-all disabled:opacity-60 disabled:cursor-not-allowed"
            />
            <button
              type="submit"
              disabled={!isPatientOnline || !inputText.trim() || isSending}
              className="px-4 py-2.5 bg-teal-600 hover:bg-teal-700 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-xl text-xs font-bold transition-all shadow-sm hover:shadow flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send</span>
            </button>
          </form>
        </motion.div>
      </div>

      {/* Patient Medical History Drawer */}
      <PatientMedicalHistoryDrawer
        isOpen={isHistoryDrawerOpen}
        onClose={() => setIsHistoryDrawerOpen(false)}
        patientId={activeChat.patientId ?? extractIntegerPatientId(activeChat) ?? undefined}
        patientName={activeChat.patientName}
        appointmentId={activeChat.appointmentId}
      />
    </AnimatePresence>
  );
};
