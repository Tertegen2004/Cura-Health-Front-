import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Send,
  MessageSquare,
  ShieldCheck,
  Stethoscope,
  LogOut,
  User,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { signalRService } from '../../services/signalRService';
import {
  AppointmentDto,
  getConsolidatedAppointments,
  appointmentsService,
} from '../../services/appointmentsService';

export interface PatientChatMessage {
  sender: 'doctor' | 'patient' | 'system';
  text: string;
  time?: string;
}

interface PatientChatModalProps {
  isOpen: boolean;
  doctorId: string;
  appointmentId: number | null;
  doctorName?: string;
  appointment?: AppointmentDto | null;
  consultation?: {
    doctorName?: string;
    doctorId?: string;
    appointmentId?: number | null;
  } | null;
  onClose: () => void;
}

export const PatientChatModal: React.FC<PatientChatModalProps> = ({
  isOpen,
  doctorId,
  appointmentId,
  doctorName: propDoctorName,
  appointment,
  consultation,
  onClose,
}) => {
  // Look up appointment from local/API appointments if not explicitly passed
  const [lookedUpDoctorName, setLookedUpDoctorName] = useState<string>(() => {
    if (!appointmentId) return '';
    const match = getConsolidatedAppointments().find(
      (apt) =>
        Number(apt.id) === Number(appointmentId) ||
        Number((apt as any).appointmentId) === Number(appointmentId)
    );
    return match?.doctorName || '';
  });

  useEffect(() => {
    if (!appointmentId) return;
    const localMatch = getConsolidatedAppointments().find(
      (apt) =>
        Number(apt.id) === Number(appointmentId) ||
        Number((apt as any).appointmentId) === Number(appointmentId)
    );
    if (localMatch?.doctorName) {
      setLookedUpDoctorName(localMatch.doctorName);
    }

    const sub = appointmentsService.getMyAppointments(1, 100).subscribe({
      next: (res) => {
        if (res && Array.isArray(res.data)) {
          const apiMatch = res.data.find(
            (apt) =>
              Number(apt.id) === Number(appointmentId) ||
              Number((apt as any).appointmentId) === Number(appointmentId)
          );
          if (apiMatch?.doctorName) {
            setLookedUpDoctorName(apiMatch.doctorName);
          }
        }
      },
      error: () => {},
    });

    return () => sub.unsubscribe();
  }, [appointmentId]);

  // Extract the actual doctor's name from consultation/appointment data or props, stripping any duplicate "Dr." prefix
  const rawDoctorName =
    appointment?.doctorName ||
    consultation?.doctorName ||
    propDoctorName ||
    lookedUpDoctorName ||
    '';
  const doctorName = rawDoctorName
    .replace(/^dr\.?\s+/i, '')
    .replace(/^doctor$/i, '')
    .trim();

  // Functional state initialization prevents chat history wiping on doctor replies or re-renders
  const [messages, setMessages] = useState<PatientChatMessage[]>(() => [
    {
      sender: 'system',
      text: `Connected to consultation room with Dr. ${doctorName || 'Doctor'}.`,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);

  // Keep the initial connection system message in sync when doctorName finishes loading/updating
  useEffect(() => {
    setMessages((prevMessages) =>
      prevMessages.map((msg, index) =>
        index === 0 && msg.sender === 'system' && msg.text.startsWith('Connected to consultation room with')
          ? {
              ...msg,
              text: `Connected to consultation room with Dr. ${doctorName || 'Doctor'}.`,
            }
          : msg
      )
    );
  }, [doctorName]);

  const [inputText, setInputText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // Flags and stable refs to prevent re-initialization loops and ensure PatientJoined fires ONLY ONCE
  const hasJoinedRef = useRef<boolean>(false);
  const doctorIdRef = useRef(doctorId);
  const appointmentIdRef = useRef(appointmentId);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    doctorIdRef.current = doctorId;
    appointmentIdRef.current = appointmentId;
    onCloseRef.current = onClose;
  }, [doctorId, appointmentId, onClose]);

  // Auto-scroll to bottom of chat
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  // Rule 1: Fix the "PatientJoined" loop:
  // Invoke signalRService.invoke('PatientJoined', ...) ONLY ONCE when chat component mounts.
  useEffect(() => {
    if (hasJoinedRef.current) return;
    hasJoinedRef.current = true;

    const docId = String(doctorIdRef.current || doctorId || 'doctor-1');
    const apptId =
      typeof appointmentIdRef.current === 'number'
        ? appointmentIdRef.current
        : typeof appointmentId === 'number'
        ? appointmentId
        : parseInt(String(appointmentIdRef.current || appointmentId || 0), 10) || 0;

    console.log(
      `[PatientChatModal] Invoking PatientJoined ONLY ONCE on mount for doctor: ${docId}, appointment: ${apptId}`
    );
    signalRService.invoke('PatientJoined', docId, apptId).catch((err: any) => {
      console.warn('[PatientChatModal] PatientJoined invoke notice:', err?.message || err);
    });

    return () => {
      hasJoinedRef.current = false;
    };
  }, []); // Stable empty dependency array ensures it fires strictly once on mount

  // Rule 2 & 3: SignalR event listeners:
  // - Strict functional update pattern setMessages(prevMessages => [...prevMessages, newMessage])
  // - Strict cleanup using signalRService.off to prevent duplicate listeners
  useEffect(() => {
    // Handle incoming messages from doctor using functional update pattern
    const handleReceiveMsg = (senderId: string, messageText: string) => {
      console.log(`[PatientChatModal] Received message from ${senderId}:`, messageText);
      const currentTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setMessages((prevMessages) => [
        ...prevMessages,
        {
          sender: 'doctor',
          text: messageText,
          time: currentTime,
        },
      ]);
    };

    // Handle consultation ended
    const handleConsultationEnded = (payload: any) => {
      console.log('[PatientChatModal] ConsultationEnded event received:', payload);
      const currentTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setMessages((prevMessages) => [
        ...prevMessages,
        {
          sender: 'system',
          text: 'The doctor has concluded this consultation session.',
          time: currentTime,
        },
      ]);
    };

    // Handle ReceiveEndConsultation event to immediately force close active chat
    const handleReceiveEndConsultation = (status: any) => {
      console.log('[PatientChatModal] ReceiveEndConsultation event received:', status);
      if (onCloseRef.current) {
        onCloseRef.current();
      }
    };

    signalRService.on('ReceiveMessage', handleReceiveMsg);
    signalRService.on('ConsultationEnded', handleConsultationEnded);
    signalRService.on('ReceiveEndConsultation', handleReceiveEndConsultation);

    // Strict cleanup using signalRService.off to prevent duplicate listeners
    return () => {
      signalRService.off('ReceiveMessage', handleReceiveMsg);
      signalRService.off('ConsultationEnded', handleConsultationEnded);
      signalRService.off('ReceiveEndConsultation', handleReceiveEndConsultation);
    };
  }, []); // Stable empty dependency array

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed || isSending) return;

    const currentTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    // Functional update pattern: setMessages(prevMessages => [...prevMessages, newMessage])
    setMessages((prevMessages) => [
      ...prevMessages,
      {
        sender: 'patient',
        text: trimmed,
        time: currentTime,
      },
    ]);
    setInputText('');

    setIsSending(true);
    try {
      await signalRService.invoke('SendMessage', doctorId, trimmed);
    } catch (err: any) {
      console.warn('[PatientChatModal] SendMessage offline/pending:', err?.message);
    } finally {
      setIsSending(false);
    }
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        {/* Fixed Overlay */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm"
        />

        {/* Centered Chat Window */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          transition={{ duration: 0.2 }}
          className="relative z-50 bg-white rounded-2xl shadow-2xl w-full max-w-lg h-[600px] flex flex-col overflow-hidden border border-slate-100"
        >
          {/* Header */}
          <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between shrink-0 shadow-xs border-b border-slate-800">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-blue-600/20 text-blue-400 border border-blue-500/30 flex items-center justify-center shrink-0">
                <Stethoscope className="w-5 h-5 text-blue-400" />
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-sm tracking-tight text-white truncate">
                    Consultation Room
                  </h3>
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    Connected
                  </span>
                </div>

                <p className="text-xs text-slate-400 truncate mt-0.5">
                  Doctor: <span className="text-slate-200 font-medium">Dr. {doctorName || 'Doctor'}</span>
                  {appointmentId ? ` • Appointment #${appointmentId}` : ''}
                </p>
              </div>
            </div>

            {/* Leave Button */}
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-xl text-xs font-bold text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 border border-slate-700/80 transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Leave</span>
            </button>
          </div>

          {/* Body: Scrollable chat area */}
          <div className="flex-1 p-4 overflow-y-auto space-y-3 bg-slate-50/70">
            <div className="flex justify-center mb-2">
              <span className="text-[10px] text-slate-500 bg-white border border-slate-200 px-3 py-1 rounded-full shadow-2xs inline-flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-blue-600" />
                Live Patient-Doctor Consultation Channel
              </span>
            </div>

            {messages.map((msg, idx) => {
              if (msg.sender === 'system') {
                return (
                  <div key={idx} className="flex justify-center my-2">
                    <span className="text-[11px] text-slate-500 bg-white border border-slate-200 px-3 py-1 rounded-full shadow-2xs font-medium">
                      {msg.text}
                    </span>
                  </div>
                );
              }

              const isPatient = msg.sender === 'patient';

              return (
                <div
                  key={idx}
                  className={`flex flex-col ${isPatient ? 'items-end' : 'items-start'}`}
                >
                  <div className="flex items-center gap-1.5 mb-1 px-1">
                    <span className="text-[10px] font-semibold text-slate-500">
                      {isPatient ? 'You (Patient)' : `Dr. ${doctorName || 'Doctor'}`}
                    </span>
                    {msg.time && (
                      <span className="text-[9px] text-slate-400">{msg.time}</span>
                    )}
                  </div>

                  {/* Patient messages aligned right (blue bubbles: bg-blue-600 text-white), Doctor messages aligned left (gray bubbles: bg-gray-100 text-gray-800) */}
                  <div
                    className={`max-w-[80%] px-4 py-2.5 rounded-2xl text-xs leading-relaxed shadow-xs ${
                      isPatient
                        ? 'bg-blue-600 text-white rounded-tr-xs'
                        : 'bg-gray-100 text-gray-800 rounded-tl-xs border border-gray-200/60'
                    }`}
                  >
                    {msg.text}
                  </div>
                </div>
              );
            })}

            <div ref={messagesEndRef} />
          </div>

          {/* Footer: Input field and Send button */}
          <form
            onSubmit={handleSend}
            className="p-3 bg-white border-t border-slate-200 flex items-center gap-2 shrink-0"
          >
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Type your message to the doctor..."
              className="flex-1 px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-blue-500 focus:bg-white transition-all"
            />
            <button
              type="submit"
              disabled={!inputText.trim() || isSending}
              className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all shadow-sm hover:shadow flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send</span>
            </button>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
