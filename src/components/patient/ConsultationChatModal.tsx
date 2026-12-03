import React, { useState } from 'react';
import {
  X,
  Send,
  MessageSquare,
  Radio,
  WifiOff,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useSignalR } from '../../hooks/useSignalR';
import { getStoredAuthToken } from '../../utils/tokenStorage';

interface ConsultationChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultReceiverId?: string;
  doctorName?: string;
  appointment?: { doctorName?: string } | null;
  consultation?: { doctorName?: string } | null;
}

export const ConsultationChatModal: React.FC<ConsultationChatModalProps> = ({
  isOpen,
  onClose,
  defaultReceiverId = 'doctor-1',
  doctorName: propDoctorName,
  appointment,
  consultation,
}) => {
  const rawDoctorName =
    appointment?.doctorName || consultation?.doctorName || propDoctorName || '';
  const doctorName = rawDoctorName
    .replace(/^dr\.?\s+/i, '')
    .replace(/^doctor$/i, '')
    .trim();

  const token = getStoredAuthToken() || 'demo-patient-jwt-token';
  const {
    status,
    isConnected,
    messages,
    sendMessage,
    connect,
  } = useSignalR({
    token,
    autoConnect: true,
  });

  const [receiverId, setReceiverId] = useState(defaultReceiverId);
  const [inputText, setInputText] = useState('');
  const [isSending, setIsSending] = useState(false);

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed || isSending) return;

    setIsSending(true);
    try {
      await sendMessage(receiverId, trimmed);
      setInputText('');
    } catch (err) {
      console.warn('Failed to send SignalR message:', err);
    } finally {
      setIsSending(false);
    }
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm"
        />

        {/* Modal Card */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          transition={{ duration: 0.2 }}
          className="relative bg-white w-full max-w-lg rounded-2xl shadow-2xl border border-slate-100 flex flex-col h-[580px] max-h-[90vh] overflow-hidden z-10"
        >
          {/* Header */}
          <div className="px-5 py-4 bg-gradient-to-r from-sky-700 via-sky-800 to-indigo-900 text-white flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center backdrop-blur-xs border border-white/20">
                <MessageSquare className="w-5 h-5 text-sky-200" />
              </div>
              <div>
                <h3 className="font-bold text-sm tracking-tight flex items-center gap-2">
                  <span>Live Consultation Chat</span>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                      isConnected
                        ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/30'
                        : 'bg-amber-500/20 text-amber-200 border border-amber-400/30'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        isConnected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                      }`}
                    />
                    {status}
                  </span>
                </h3>
                <p className="text-xs text-sky-200/80 font-medium truncate max-w-xs">
                  Doctor: Dr. {doctorName || 'Doctor'} • <span className="font-mono text-[11px]">/consultationHub</span>
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl hover:bg-white/10 text-white/80 hover:text-white transition-colors cursor-pointer"
              aria-label="Close consultation modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Subheader: Target Receiver */}
          <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200/80 flex items-center justify-between text-xs text-slate-600 shrink-0">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-700">Recipient ID:</span>
              <input
                type="text"
                value={receiverId}
                onChange={(e) => setReceiverId(e.target.value)}
                placeholder="Doctor or User ID"
                className="px-2 py-1 bg-white border border-slate-200 rounded-lg text-xs font-mono text-slate-800 focus:outline-none focus:border-sky-500"
              />
            </div>
            <span className="text-[11px] text-slate-400 truncate max-w-[140px]">
              Dr. {doctorName || 'Doctor'}
            </span>
          </div>

          {/* Connection Notice / Reconnect button if disconnected */}
          {!isConnected && (
            <div className="px-4 py-2 bg-amber-50 border-b border-amber-200 text-amber-800 text-xs flex items-center justify-between shrink-0">
              <span className="flex items-center gap-1.5">
                <WifiOff className="w-3.5 h-3.5 text-amber-600" />
                <span>Backend hub at localhost:7257 ({status})</span>
              </span>
              <button
                type="button"
                onClick={() => connect()}
                className="font-bold underline hover:text-amber-900 cursor-pointer"
              >
                Reconnect
              </button>
            </div>
          )}

          {/* Messages Area */}
          <div className="flex-1 p-4 overflow-y-auto space-y-3 bg-slate-50/50">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-400">
                <div className="w-12 h-12 rounded-2xl bg-sky-50 flex items-center justify-center mb-3">
                  <Radio className="w-6 h-6 text-sky-500" />
                </div>
                <p className="text-xs font-semibold text-slate-600">
                  Connected to consultation room with Dr. {doctorName || 'Doctor'}.
                </p>
                <p className="text-[11px] text-slate-400 max-w-xs mt-1">
                  Type a message below to communicate in real-time with Dr. {doctorName || 'Doctor'}.
                </p>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.isSelf ? 'items-end' : 'items-start'}`}
                >
                  <div className="flex items-center gap-1.5 mb-1 px-1">
                    <span className="text-[10px] font-semibold text-slate-500">
                      {msg.isSelf ? 'You' : `Dr. ${doctorName || 'Doctor'}`}
                    </span>
                    <span className="text-[9px] text-slate-400">{msg.timestamp}</span>
                  </div>
                  <div
                    className={`max-w-[80%] px-3.5 py-2 rounded-2xl text-xs leading-relaxed shadow-xs ${
                      msg.isSelf
                        ? 'bg-sky-600 text-white rounded-br-xs'
                        : 'bg-white border border-slate-200 text-slate-800 rounded-bl-xs'
                    }`}
                  >
                    {msg.message}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={handleSend}
            className="p-3 bg-white border-t border-slate-200/80 flex items-center gap-2 shrink-0"
          >
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={
                isConnected
                  ? 'Type your consultation message...'
                  : 'Hub offline (will send when connected)...'
              }
              className="flex-1 px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-sky-500 focus:bg-white transition-all"
            />
            <button
              type="submit"
              disabled={!inputText.trim() || isSending}
              className="px-4 py-2.5 bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all shadow-sm hover:shadow flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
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
