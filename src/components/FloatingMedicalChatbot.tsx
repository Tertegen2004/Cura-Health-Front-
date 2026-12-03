import React, { useState, useRef, useEffect } from 'react';
import {
  MessageCircle,
  X,
  Send,
  Bot,
  User,
  Sparkles,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { getStoredAuthToken } from '../utils/tokenStorage';

export interface ChatbotMessage {
  sender: 'ai' | 'patient';
  text: string;
  timestamp?: string;
  isError?: boolean;
}

export const CHATBOT_API_ENDPOINTS = [
  '/api/Chatbot/ask',
  'https://localhost:7257/api/Chatbot/ask',
];

const INITIAL_WELCOME_MESSAGE: ChatbotMessage = {
  sender: 'ai',
  text: 'Hello! I am the CuraHealth AI Assistant. How can I help you with your medical questions, symptoms, or appointments today?',
  timestamp: 'Just now',
};

export const FloatingMedicalChatbot: React.FC = () => {
  // 3. State Management
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [messages, setMessages] = useState<ChatbotMessage[]>([
    INITIAL_WELCOME_MESSAGE,
  ]);
  const [inputQuestion, setInputQuestion] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Auto-scroll to the latest message whenever messages or loading state changes
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isLoading, isOpen]);

  // Focus input field when chat window opens
  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => {
        inputRef.current?.focus();
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  // Allow external triggers (such as "Try AI Assistant" on LandingPage) to open the chatbot
  useEffect(() => {
    const handleOpenChatbot = () => {
      setIsOpen(true);
    };
    window.addEventListener('open-medical-chatbot', handleOpenChatbot);
    return () => {
      window.removeEventListener('open-medical-chatbot', handleOpenChatbot);
    };
  }, []);

  const getCurrentTime = () => {
    return new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  /**
   * 4. API Integration:
   * POST /api/Chatbot/ask
   * Request Body: { "question": "string" }
   * Response Body: { "answer": "string" }
   */
  const handleSendQuestion = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    const trimmedQuestion = inputQuestion.trim();
    if (!trimmedQuestion || isLoading) return;

    // 1. Append the patient's message to the state
    const patientMsg: ChatbotMessage = {
      sender: 'patient',
      text: trimmedQuestion,
      timestamp: getCurrentTime(),
    };

    setMessages((prev) => [...prev, patientMsg]);
    setInputQuestion('');
    // 2. Set loading to true
    setIsLoading(true);

    try {
      const token = getStoredAuthToken();
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      let aiAnswer: string | null = null;
      let lastError: string | null = null;

      // Try relative endpoint `/api/Chatbot/ask` and backend base URL `https://localhost:7257/api/Chatbot/ask`
      for (const endpoint of CHATBOT_API_ENDPOINTS) {
        try {
          const response = await fetch(endpoint, {
            method: 'POST',
            headers,
            body: JSON.stringify({ question: trimmedQuestion }),
          });

          if (response.ok) {
            const data = await response.json();
            const parsedAnswer =
              data?.answer ??
              data?.Answer ??
              data?.data?.answer ??
              (typeof data === 'string' ? data : null);

            if (parsedAnswer) {
              aiAnswer = String(parsedAnswer);
              break;
            }
          } else {
            lastError = `Server responded with status ${response.status}`;
          }
        } catch (fetchErr: any) {
          lastError = fetchErr?.message || 'Network connection error';
        }
      }

      // 3. Append the returned `answer` to the messages state (or handle errors gracefully)
      if (aiAnswer) {
        setMessages((prev) => [
          ...prev,
          {
            sender: 'ai',
            text: aiAnswer!,
            timestamp: getCurrentTime(),
          },
        ]);
      } else {
        console.warn('[FloatingMedicalChatbot] API unreachable or returned empty:', lastError);
        setMessages((prev) => [
          ...prev,
          {
            sender: 'ai',
            text: 'I apologize, but I am having trouble connecting to the CuraHealth AI server right now. Please ensure the backend service is running and try again shortly.',
            timestamp: getCurrentTime(),
            isError: true,
          },
        ]);
      }
    } catch (err: any) {
      console.error('[FloatingMedicalChatbot] Unexpected error:', err);
      setMessages((prev) => [
        ...prev,
        {
          sender: 'ai',
          text: 'Sorry, something went wrong while processing your question. Please try again in a moment.',
          timestamp: getCurrentTime(),
          isError: true,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end">
      {/* 2. Chat Window Card positioned above the floating button */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="mb-4 w-[calc(100vw-2rem)] sm:w-96 h-[520px] max-h-[calc(100vh-8rem)] bg-white rounded-3xl shadow-2xl border border-slate-200/90 flex flex-col overflow-hidden"
          >
            {/* Header with title "CuraHealth AI Assistant" and close button */}
            <div className="px-5 py-4 bg-gradient-to-r from-sky-600 via-blue-600 to-indigo-600 text-white flex items-center justify-between shrink-0 shadow-sm">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0 shadow-inner">
                  <Bot className="w-5 h-5 text-white" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h3 className="text-sm font-extrabold tracking-tight text-white truncate">
                      CuraHealth AI Assistant
                    </h3>
                    <Sparkles className="w-3.5 h-3.5 text-sky-200 shrink-0" />
                  </div>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    <span className="text-[11px] font-medium text-sky-100">
                      Online • Medical Support AI
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-2 rounded-xl text-white/80 hover:text-white hover:bg-white/15 transition-colors cursor-pointer"
                aria-label="Close AI Assistant"
                title="Close chat"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Message List Area */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/60">
              {messages.map((msg, idx) => {
                const isPatient = msg.sender === 'patient';
                return (
                  <div
                    key={idx}
                    className={`flex items-end gap-2.5 ${
                      isPatient ? 'justify-end' : 'justify-start'
                    }`}
                  >
                    {/* AI Avatar on Left */}
                    {!isPatient && (
                      <div className="w-7 h-7 rounded-xl bg-sky-100 border border-sky-200 text-sky-700 flex items-center justify-center shrink-0 mb-1">
                        <Bot className="w-4 h-4" />
                      </div>
                    )}

                    {/* Message Bubble: Patient (right, primary color) vs AI (left, gray background) */}
                    <div
                      className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-xs sm:text-sm leading-relaxed shadow-2xs ${
                        isPatient
                          ? 'bg-sky-600 text-white rounded-br-xs font-medium'
                          : msg.isError
                          ? 'bg-rose-50 text-rose-800 border border-rose-200 rounded-bl-xs'
                          : 'bg-gray-100 text-slate-800 border border-gray-200/80 rounded-bl-xs'
                      }`}
                    >
                      {msg.isError && (
                        <div className="flex items-center gap-1 text-[11px] font-bold text-rose-600 mb-1">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>Connection Notice</span>
                        </div>
                      )}
                      <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                      {msg.timestamp && (
                        <span
                          className={`block text-[10px] mt-1 ${
                            isPatient
                              ? 'text-sky-100 text-right'
                              : 'text-slate-400 text-left'
                          }`}
                        >
                          {msg.timestamp}
                        </span>
                      )}
                    </div>

                    {/* Patient Avatar on Right */}
                    {isPatient && (
                      <div className="w-7 h-7 rounded-xl bg-sky-600 text-white flex items-center justify-center shrink-0 mb-1">
                        <User className="w-3.5 h-3.5" />
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Typing Indicator when waiting for API */}
              {isLoading && (
                <div className="flex items-end gap-2.5 justify-start">
                  <div className="w-7 h-7 rounded-xl bg-sky-100 border border-sky-200 text-sky-700 flex items-center justify-center shrink-0 mb-1">
                    <Bot className="w-4 h-4" />
                  </div>
                  <div className="bg-gray-100 border border-gray-200/80 rounded-2xl rounded-bl-xs px-4 py-3 shadow-2xs flex items-center gap-2">
                    <div className="flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-sky-600 animate-bounce [animation-delay:-0.3s]" />
                      <span className="w-2 h-2 rounded-full bg-sky-600 animate-bounce [animation-delay:-0.15s]" />
                      <span className="w-2 h-2 rounded-full bg-sky-600 animate-bounce" />
                    </div>
                    <span className="text-[11px] font-medium text-slate-500 ml-1">
                      AI is thinking...
                    </span>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Input Field at the Bottom with "Send" Button */}
            <form
              onSubmit={handleSendQuestion}
              className="p-3 bg-white border-t border-slate-200/80 flex items-center gap-2 shrink-0"
            >
              <input
                ref={inputRef}
                type="text"
                value={inputQuestion}
                onChange={(e) => setInputQuestion(e.target.value)}
                placeholder="Ask a medical question..."
                disabled={isLoading}
                className="flex-1 px-4 py-2.5 rounded-2xl text-xs sm:text-sm bg-slate-100/90 hover:bg-slate-100 focus:bg-white text-slate-900 placeholder:text-slate-400 border border-slate-200/80 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20 transition-all disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={!inputQuestion.trim() || isLoading}
                className="px-4 py-2.5 rounded-2xl bg-sky-600 hover:bg-sky-700 active:scale-[0.98] text-white text-xs sm:text-sm font-bold shadow-sm shadow-sky-600/20 flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
                aria-label="Send message"
              >
                {isLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    <span>Send</span>
                    <Send className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 1. Floating Circular Button in the Bottom-Right Corner */}
      <motion.button
        type="button"
        whileHover={{ scale: 1.06 }}
        whileTap={{ scale: 0.94 }}
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-14 h-14 rounded-full bg-gradient-to-tr from-sky-600 via-blue-600 to-indigo-600 hover:from-sky-700 hover:via-blue-700 hover:to-indigo-700 text-white shadow-xl shadow-sky-600/30 border border-white/20 flex items-center justify-center cursor-pointer focus:outline-none focus:ring-4 focus:ring-sky-500/30 transition-all relative"
        aria-label={isOpen ? 'Close CuraHealth AI Assistant' : 'Open CuraHealth AI Assistant'}
        title="CuraHealth AI Assistant"
      >
        <AnimatePresence mode="wait" initial={false}>
          {isOpen ? (
            <motion.span
              key="close-icon"
              initial={{ rotate: -90, opacity: 0 }}
              animate={{ rotate: 0, opacity: 1 }}
              exit={{ rotate: 90, opacity: 0 }}
              transition={{ duration: 0.15 }}
            >
              <X className="w-6 h-6" />
            </motion.span>
          ) : (
            <motion.span
              key="chat-icon"
              initial={{ rotate: 90, opacity: 0 }}
              animate={{ rotate: 0, opacity: 1 }}
              exit={{ rotate: -90, opacity: 0 }}
              transition={{ duration: 0.15 }}
            >
              <MessageCircle className="w-6 h-6" />
            </motion.span>
          )}
        </AnimatePresence>

        {/* Online indicator dot when closed */}
        {!isOpen && (
          <span className="absolute top-0.5 right-0.5 w-3.5 h-3.5 rounded-full bg-emerald-400 border-2 border-white shadow-xs" />
        )}
      </motion.button>
    </div>
  );
};

export default FloatingMedicalChatbot;
