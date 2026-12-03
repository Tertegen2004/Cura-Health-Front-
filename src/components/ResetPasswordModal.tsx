import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Mail,
  Lock,
  KeyRound,
  Eye,
  EyeOff,
  X,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  Sparkles,
  ShieldCheck,
  Send,
  RefreshCw,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import {
  forgotPasswordApi,
  resetPasswordApi,
  DEFAULT_FORGOT_PASSWORD_ENDPOINT,
  DEFAULT_RESET_PASSWORD_ENDPOINT,
} from '../services/api';

export interface ResetPasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccessProceedToLogin?: () => void;
  initialEmail?: string;
  forgotPasswordEndpoint?: string;
  resetPasswordEndpoint?: string;
}

export const ResetPasswordModal: React.FC<ResetPasswordModalProps> = ({
  isOpen,
  onClose,
  onSuccessProceedToLogin,
  initialEmail = '',
  forgotPasswordEndpoint = DEFAULT_FORGOT_PASSWORD_ENDPOINT,
  resetPasswordEndpoint = DEFAULT_RESET_PASSWORD_ENDPOINT,
}) => {
  // Step state: 1 = Forgot Password, 2 = Verify OTP & Reset, 3 = Success Celebration
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [slideDirection, setSlideDirection] = useState<'forward' | 'backward'>('forward');

  // Step 1: Email state
  const [email, setEmail] = useState(initialEmail);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [isSendingCode, setIsSendingCode] = useState(false);
  const [showMailSuccessMicro, setShowMailSuccessMicro] = useState(false);
  const [step1ApiError, setStep1ApiError] = useState<string | null>(null);

  // Step 2: OTP state (6 separate digits)
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const otpInputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Step 2: Password state
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [step2Error, setStep2Error] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Shake trigger animations for validation errors
  const [shakeOtp, setShakeOtp] = useState(false);
  const [shakePassword, setShakePassword] = useState(false);

  // Auto redirect countdown in Step 3
  const [countdown, setCountdown] = useState(3);

  // Sync initialEmail if provided
  useEffect(() => {
    if (initialEmail && !email) {
      setEmail(initialEmail);
    }
  }, [initialEmail]);

  // Autofocus first OTP digit when entering Step 2
  useEffect(() => {
    if (step === 2) {
      setTimeout(() => {
        otpInputRefs.current[0]?.focus();
      }, 350);
    }
  }, [step]);

  // Trigger celebration confetti and countdown when reaching step 3
  useEffect(() => {
    if (step === 3) {
      // Fire vibrant confetti bursts
      try {
        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.6 },
          colors: ['#3B82F6', '#10B981', '#6366F1', '#EC4899', '#F59E0B'],
        });
        setTimeout(() => {
          confetti({
            particleCount: 50,
            angle: 60,
            spread: 55,
            origin: { x: 0 },
            colors: ['#3B82F6', '#10B981', '#38BDF8'],
          });
          confetti({
            particleCount: 50,
            angle: 120,
            spread: 55,
            origin: { x: 1 },
            colors: ['#6366F1', '#EC4899', '#F59E0B'],
          });
        }, 250);
      } catch {
        // Confetti gracefully skipped if canvas unsupported
      }

      // 3-second redirect countdown
      setCountdown(3);
      const timer = setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) {
            clearInterval(timer);
            handleCompleteAndRedirect();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

      return () => clearInterval(timer);
    }
  }, [step]);

  const handleCompleteAndRedirect = () => {
    onClose();
    if (onSuccessProceedToLogin) {
      onSuccessProceedToLogin();
    }
  };

  // Email validation helper
  const validateEmailFormat = (val: string): boolean => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(val.trim());
  };

  // Step 1: Submit email to POST /api/auth/forgot-password
  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStep1ApiError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setEmailError('Please enter your email address.');
      return;
    }
    if (!validateEmailFormat(trimmedEmail)) {
      setEmailError('Please enter a valid email address (e.g., user@example.com).');
      return;
    }

    setEmailError(null);
    setIsSendingCode(true);

    try {
      const response = await forgotPasswordApi(trimmedEmail, forgotPasswordEndpoint);

      if (response.success) {
        // Show brief success micro-animation (flying mail / checkmark)
        setShowMailSuccessMicro(true);
        setTimeout(() => {
          setShowMailSuccessMicro(false);
          setSlideDirection('forward');
          setStep(2);
        }, 900);
        return;
      }

      // Handle offline preview fallback: if server is unreachable (status 0), inform user but allow testing
      if (response.status === 0) {
        setStep1ApiError(
          'Could not reach https://localhost:7257. (Tip: You can use "Preview Mode" below to test the OTP step).'
        );
        return;
      }

      setStep1ApiError(response.errorMessage || 'Failed to send reset code. Please try again.');
    } catch (err: any) {
      setStep1ApiError(err?.message || 'An unexpected error occurred. Please try again.');
    } finally {
      setIsSendingCode(false);
    }
  };

  // Preview bypass for frontend demo testing
  const handleBypassForTesting = () => {
    setSlideDirection('forward');
    setStep(2);
    setOtpDigits(['1', '2', '3', '4', '5', '6']);
  };

  // OTP Digits input handler
  const handleOtpChange = (index: number, value: string) => {
    // Keep only numbers or alphanumeric characters
    const cleanValue = value.replace(/[^0-9a-zA-Z]/g, '');

    if (cleanValue.length === 0) {
      const updated = [...otpDigits];
      updated[index] = '';
      setOtpDigits(updated);
      return;
    }

    // Single character entry
    if (cleanValue.length === 1) {
      const updated = [...otpDigits];
      updated[index] = cleanValue.toUpperCase();
      setOtpDigits(updated);
      setFieldErrors((prev) => ({ ...prev, otp: '' }));
      if (step2Error) setStep2Error(null);

      // Auto-advance to next input
      if (index < 5) {
        otpInputRefs.current[index + 1]?.focus();
      }
      return;
    }

    // Multi-character entry (e.g., pasted code)
    handleOtpPaste(cleanValue);
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpPaste = (pastedText: string) => {
    const clean = pastedText.replace(/[^0-9a-zA-Z]/g, '').slice(0, 6);
    if (!clean) return;

    const updated = [...otpDigits];
    for (let i = 0; i < 6; i++) {
      updated[i] = clean[i] ? clean[i].toUpperCase() : '';
    }
    setOtpDigits(updated);
    setFieldErrors((prev) => ({ ...prev, otp: '' }));
    if (step2Error) setStep2Error(null);

    // Focus the next empty box or the last box
    const nextIndex = Math.min(clean.length, 5);
    otpInputRefs.current[nextIndex]?.focus();
  };

  const combinedOtp = otpDigits.join('');

  // Step 2: Submit Reset Password to POST /api/auth/reset-password
  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStep2Error(null);
    const errors: Record<string, string> = {};

    if (combinedOtp.length !== 6) {
      errors.otp = 'Please enter all 6 digits of the verification code.';
      setShakeOtp(true);
      setTimeout(() => setShakeOtp(false), 500);
    }

    if (!newPassword) {
      errors.newPassword = 'New password is required.';
      setShakePassword(true);
      setTimeout(() => setShakePassword(false), 500);
    } else if (newPassword.length < 8) {
      errors.newPassword = 'Password must be at least 8 characters long.';
      setShakePassword(true);
      setTimeout(() => setShakePassword(false), 500);
    }

    if (!confirmPassword) {
      errors.confirmPassword = 'Confirmation password is required.';
      setShakePassword(true);
      setTimeout(() => setShakePassword(false), 500);
    } else if (newPassword !== confirmPassword) {
      errors.confirmPassword = 'Passwords do not match.';
      setShakePassword(true);
      setTimeout(() => setShakePassword(false), 500);
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setIsResetting(true);

    try {
      const response = await resetPasswordApi(
        {
          email: email.trim(),
          otp: combinedOtp,
          newPassword,
          confirmPassword,
        },
        resetPasswordEndpoint
      );

      if (response.success) {
        setStep(3);
        return;
      }

      // Handle server offline fallback with test bypass for interactive verification
      if (response.status === 0) {
        setStep2Error(
          'Could not reach https://localhost:7257. (Backend server is offline). If you want to preview the completed success state, click "Simulate Success" below.'
        );
        return;
      }

      // Handle validation errors or invalid OTP
      if (response.fieldErrors && Object.keys(response.fieldErrors).length > 0) {
        setFieldErrors(response.fieldErrors);
        if (response.fieldErrors.otp) {
          setShakeOtp(true);
          setTimeout(() => setShakeOtp(false), 500);
        }
        if (response.fieldErrors.newPassword || response.fieldErrors.confirmPassword) {
          setShakePassword(true);
          setTimeout(() => setShakePassword(false), 500);
        }
      }

      setStep2Error(response.errorMessage || 'Invalid verification code or password criteria not met.');
      if (response.errorMessage?.toLowerCase().includes('otp') || response.errorMessage?.toLowerCase().includes('code')) {
        setShakeOtp(true);
        setTimeout(() => setShakeOtp(false), 500);
      }
    } catch (err: any) {
      setStep2Error(err?.message || 'An error occurred while resetting your password.');
    } finally {
      setIsResetting(false);
    }
  };

  // Password validation helpers for UI feedback
  const isLengthValid = newPassword.length >= 8;
  const isMatchValid = newPassword && confirmPassword && newPassword === confirmPassword;
  const isFormValid = combinedOtp.length === 6 && isLengthValid && isMatchValid;

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/65 backdrop-blur-md overflow-y-auto">
      {/* Outer Card with scale and fade animation */}
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.94, y: 16 }}
        transition={{ type: 'spring', damping: 26, stiffness: 320 }}
        className="bg-white rounded-[28px] shadow-2xl max-w-lg w-full overflow-hidden border border-slate-100 p-6 sm:p-8 relative my-8"
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer z-20"
          aria-label="Close modal"
        >
          <X className="w-5 h-5" />
        </button>

        <AnimatePresence mode="wait" custom={slideDirection}>
          {/* ================= STEP 1: FORGOT PASSWORD ================= */}
          {step === 1 && (
            <motion.div
              key="step1"
              initial={{ opacity: 0, x: slideDirection === 'forward' ? 30 : -30 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -30 }}
              transition={{ duration: 0.28, ease: 'easeInOut' }}
              className="flex flex-col"
            >
              {/* Animated Lock Illustration */}
              <div className="flex justify-center mb-5">
                <div className="relative">
                  {/* Glowing background ripple */}
                  <motion.div
                    animate={{
                      scale: [1, 1.15, 1],
                      opacity: [0.35, 0.7, 0.35],
                    }}
                    transition={{
                      duration: 3,
                      repeat: Infinity,
                      ease: 'easeInOut',
                    }}
                    className="absolute -inset-3 bg-gradient-to-tr from-blue-400 to-indigo-400 rounded-3xl blur-xl"
                  />

                  {/* Main Lock Icon Card */}
                  <div className="relative w-20 h-20 rounded-2xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-cyan-500 p-0.5 shadow-xl shadow-blue-500/25 flex items-center justify-center">
                    <div className="w-full h-full bg-white rounded-[14px] flex items-center justify-center relative overflow-hidden">
                      {/* Background decorative gradient glow */}
                      <div className="absolute inset-0 bg-gradient-to-br from-blue-50/70 to-indigo-50/70" />

                      <motion.div
                        animate={{
                          y: [0, -3, 0],
                        }}
                        transition={{
                          duration: 2.2,
                          repeat: Infinity,
                          ease: 'easeInOut',
                        }}
                        className="relative z-10 flex flex-col items-center justify-center"
                      >
                        <div className="w-10 h-10 rounded-xl bg-blue-100/90 text-blue-600 flex items-center justify-center shadow-inner">
                          <Lock className="w-5 h-5" />
                        </div>
                      </motion.div>
                    </div>
                  </div>

                  {/* Sparkle badge */}
                  <div className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-gradient-to-r from-amber-400 to-orange-400 flex items-center justify-center text-white shadow-md">
                    <Sparkles className="w-3.5 h-3.5" />
                  </div>
                </div>
              </div>

              {/* Title & Instructions */}
              <div className="text-center mb-6">
                <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
                  Forgot Password?
                </h2>
                <p className="text-xs text-slate-500 mt-1.5 max-w-sm mx-auto leading-relaxed">
                  Enter your registered clinic email address and we'll send a 6-digit verification code to reset your password.
                </p>
              </div>

              {/* Error Banner */}
              {step1ApiError && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mb-4 p-3.5 bg-rose-50 border border-rose-200 rounded-2xl flex items-start gap-3 text-rose-700 text-xs shadow-xs"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-500 mt-0.5" />
                  <div className="flex-1">
                    <span className="font-semibold block text-rose-800">Unable to Send Code</span>
                    <span className="text-rose-600 mt-0.5 block leading-relaxed">{step1ApiError}</span>
                    {step1ApiError.includes('localhost:7257') && (
                      <button
                        type="button"
                        onClick={handleBypassForTesting}
                        className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-[11px] font-semibold cursor-pointer transition-colors shadow-xs"
                      >
                        <span>Preview Step 2 (Demo OTP: 123456)</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </motion.div>
              )}

              {/* Form */}
              <form onSubmit={handleForgotSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Email Address
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-blue-500">
                      <Mail className="w-4 h-4" />
                    </div>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (emailError) setEmailError(null);
                        if (step1ApiError) setStep1ApiError(null);
                      }}
                      placeholder="e.g. doctor@clinic.com or patient@mail.com"
                      className={`w-full pl-10 pr-4 py-3 bg-slate-50/80 border rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-3 transition-all ${
                        emailError
                          ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-100'
                          : 'border-slate-200 focus:border-blue-500 focus:ring-blue-100'
                      }`}
                    />
                  </div>
                  {emailError && (
                    <motion.p
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="mt-1.5 text-xs text-rose-600 flex items-center gap-1 font-medium"
                    >
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{emailError}</span>
                    </motion.p>
                  )}
                </div>

                {/* Pulsing Glowing "Send Code" Button */}
                <div className="pt-2">
                  <motion.button
                    type="submit"
                    disabled={isSendingCode}
                    animate={{
                      boxShadow: [
                        '0 10px 25px -5px rgba(59, 130, 246, 0.35)',
                        '0 15px 35px -5px rgba(99, 102, 241, 0.45)',
                        '0 10px 25px -5px rgba(59, 130, 246, 0.35)',
                      ],
                    }}
                    transition={{
                      boxShadow: {
                        duration: 2.5,
                        repeat: Infinity,
                        ease: 'easeInOut',
                      },
                    }}
                    className="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-600 hover:from-blue-700 hover:via-indigo-700 hover:to-blue-700 text-white font-semibold text-sm tracking-wide transition-all disabled:opacity-75 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer relative overflow-hidden"
                  >
                    {/* Glowing highlight ripple on hover */}
                    <div className="absolute inset-0 bg-white/10 opacity-0 hover:opacity-100 transition-opacity pointer-events-none" />

                    {isSendingCode ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        <span>Sending Code...</span>
                      </>
                    ) : showMailSuccessMicro ? (
                      <motion.div
                        initial={{ scale: 0.8, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        className="flex items-center gap-2 text-emerald-100 font-bold"
                      >
                        <CheckCircle2 className="w-5 h-5 text-emerald-300 animate-bounce" />
                        <span>Code Sent! Moving to Step 2...</span>
                      </motion.div>
                    ) : (
                      <>
                        <Send className="w-4 h-4 text-blue-200" />
                        <span>Send Code</span>
                        <ArrowRight className="w-4 h-4 text-white/80" />
                      </>
                    )}
                  </motion.button>
                </div>

                {/* Back to Login link */}
                <div className="text-center pt-3">
                  <button
                    type="button"
                    onClick={onClose}
                    className="text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Return to Login</span>
                  </button>
                </div>
              </form>
            </motion.div>
          )}

          {/* ================= STEP 2: VERIFY OTP & RESET ================= */}
          {step === 2 && (
            <motion.div
              key="step2"
              initial={{ opacity: 0, x: slideDirection === 'forward' ? 40 : -40 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -40 }}
              transition={{ duration: 0.28, ease: 'easeInOut' }}
              className="flex flex-col"
            >
              {/* Header Icon */}
              <div className="flex justify-center mb-3">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-indigo-500 to-blue-500 p-0.5 shadow-md shadow-indigo-500/20 flex items-center justify-center">
                  <div className="w-full h-full bg-white rounded-[14px] flex items-center justify-center">
                    <KeyRound className="w-7 h-7 text-indigo-600" />
                  </div>
                </div>
              </div>

              <div className="text-center mb-4">
                <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
                  Verify & Reset Password
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Enter the 6-digit code and create a new secure password.
                </p>
              </div>

              {/* Animated Alert: "OTP sent to [user's email]" */}
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                className="mb-4 p-3 bg-blue-50/90 border border-blue-200/80 rounded-2xl flex items-center justify-between gap-2 text-blue-800 text-xs shadow-xs"
              >
                <div className="flex items-center gap-2 overflow-hidden">
                  <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
                  <span className="truncate">
                    OTP sent to <strong className="font-bold text-blue-900">{email}</strong>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSlideDirection('backward');
                    setStep(1);
                  }}
                  className="text-[11px] font-semibold text-blue-600 hover:text-blue-800 underline shrink-0 cursor-pointer"
                  title="Change email address"
                >
                  Change
                </button>
              </motion.div>

              {/* General Step 2 Error Banner */}
              {step2Error && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mb-4 p-3.5 bg-rose-50 border border-rose-200 rounded-2xl flex items-start gap-2.5 text-rose-700 text-xs shadow-xs"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-500 mt-0.5" />
                  <div className="flex-1">
                    <span className="font-semibold block text-rose-800">Verification Error</span>
                    <span className="text-rose-600 mt-0.5 block leading-relaxed">{step2Error}</span>
                    {step2Error.includes('Backend server is offline') && (
                      <button
                        type="button"
                        onClick={() => setStep(3)}
                        className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-semibold cursor-pointer transition-colors shadow-xs"
                      >
                        <span>Simulate Success Celebration</span>
                        <Sparkles className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </motion.div>
              )}

              <form onSubmit={handleResetSubmit} className="space-y-4">
                {/* 6-Digit OTP Code with Shake animation */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-slate-700">
                      6-Digit Verification Code
                    </label>
                    <span className="text-[11px] text-slate-400 font-mono">
                      {combinedOtp.length}/6
                    </span>
                  </div>

                  <motion.div
                    animate={
                      shakeOtp
                        ? {
                            x: [-12, 12, -9, 9, -5, 5, 0],
                            transition: { duration: 0.45 },
                          }
                        : {}
                    }
                    className="grid grid-cols-6 gap-2 sm:gap-2.5"
                  >
                    {otpDigits.map((digit, index) => (
                      <input
                        key={index}
                        ref={(el) => {
                          otpInputRefs.current[index] = el;
                        }}
                        type="text"
                        inputMode="numeric"
                        maxLength={1}
                        value={digit}
                        onChange={(e) => handleOtpChange(index, e.target.value)}
                        onKeyDown={(e) => handleOtpKeyDown(index, e)}
                        onPaste={(e) => {
                          e.preventDefault();
                          const pasteData = e.clipboardData.getData('text');
                          handleOtpPaste(pasteData);
                        }}
                        placeholder="•"
                        className={`w-full h-12 text-center text-lg font-bold rounded-xl border bg-slate-50/70 focus:bg-white focus:outline-none transition-all shadow-xs ${
                          fieldErrors.otp || (step2Error && step2Error.toLowerCase().includes('otp'))
                            ? 'border-rose-400 text-rose-700 focus:border-rose-500 focus:ring-2 focus:ring-rose-100'
                            : digit
                            ? 'border-blue-500 bg-blue-50/40 text-blue-700 ring-1 ring-blue-500'
                            : 'border-slate-200 text-slate-800 focus:border-blue-500 focus:ring-2 focus:ring-blue-100'
                        }`}
                      />
                    ))}
                  </motion.div>

                  {fieldErrors.otp && (
                    <motion.p
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="mt-1.5 text-xs text-rose-600 flex items-center gap-1 font-medium"
                    >
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{fieldErrors.otp}</span>
                    </motion.p>
                  )}
                </div>

                {/* Password Fields with Shake animation */}
                <motion.div
                  animate={
                    shakePassword
                      ? {
                          x: [-12, 12, -9, 9, -5, 5, 0],
                          transition: { duration: 0.45 },
                        }
                      : {}
                  }
                  className="space-y-3.5 pt-1"
                >
                  {/* New Password */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      New Password
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-blue-500">
                        <Lock className="w-4 h-4" />
                      </div>
                      <input
                        type={showNewPassword ? 'text' : 'password'}
                        value={newPassword}
                        onChange={(e) => {
                          setNewPassword(e.target.value);
                          if (fieldErrors.newPassword) {
                            setFieldErrors((prev) => ({ ...prev, newPassword: '' }));
                          }
                          if (step2Error) setStep2Error(null);
                        }}
                        placeholder="At least 8 characters"
                        className={`w-full pl-10 pr-10 py-2.5 bg-slate-50/70 border rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-3 transition-all ${
                          fieldErrors.newPassword
                            ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-100'
                            : 'border-slate-200 focus:border-blue-500 focus:ring-blue-100'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword(!showNewPassword)}
                        className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                        tabIndex={-1}
                      >
                        {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {fieldErrors.newPassword && (
                      <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>{fieldErrors.newPassword}</span>
                      </p>
                    )}
                  </div>

                  {/* Confirm Password */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Confirm New Password
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-blue-500">
                        <ShieldCheck className="w-4 h-4" />
                      </div>
                      <input
                        type={showConfirmPassword ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={(e) => {
                          setConfirmPassword(e.target.value);
                          if (fieldErrors.confirmPassword) {
                            setFieldErrors((prev) => ({ ...prev, confirmPassword: '' }));
                          }
                          if (step2Error) setStep2Error(null);
                        }}
                        placeholder="Re-enter password"
                        className={`w-full pl-10 pr-10 py-2.5 bg-slate-50/70 border rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-3 transition-all ${
                          fieldErrors.confirmPassword
                            ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-100'
                            : confirmPassword && newPassword === confirmPassword
                            ? 'border-emerald-400 focus:border-emerald-500 focus:ring-emerald-100'
                            : 'border-slate-200 focus:border-blue-500 focus:ring-blue-100'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                        tabIndex={-1}
                      >
                        {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>

                    {fieldErrors.confirmPassword && (
                      <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>{fieldErrors.confirmPassword}</span>
                      </p>
                    )}
                  </div>

                  {/* Validation helper status checklist */}
                  <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100 space-y-1 text-[11px]">
                    <div className="flex items-center gap-1.5">
                      <div
                        className={`w-3.5 h-3.5 rounded-full flex items-center justify-center text-[9px] font-bold ${
                          isLengthValid
                            ? 'bg-emerald-500 text-white'
                            : 'bg-slate-200 text-slate-500'
                        }`}
                      >
                        ✓
                      </div>
                      <span className={isLengthValid ? 'text-emerald-700 font-medium' : 'text-slate-500'}>
                        At least 8 characters
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <div
                        className={`w-3.5 h-3.5 rounded-full flex items-center justify-center text-[9px] font-bold ${
                          isMatchValid
                            ? 'bg-emerald-500 text-white'
                            : 'bg-slate-200 text-slate-500'
                        }`}
                      >
                        ✓
                      </div>
                      <span className={isMatchValid ? 'text-emerald-700 font-medium' : 'text-slate-500'}>
                        Passwords match exactly
                      </span>
                    </div>
                  </div>
                </motion.div>

                {/* Submit "Change Password" Button */}
                <div className="pt-2">
                  <motion.button
                    type="submit"
                    disabled={isResetting || !isFormValid}
                    whileHover={isFormValid ? { scale: 1.015 } : {}}
                    whileTap={isFormValid ? { scale: 0.985 } : {}}
                    className={`w-full py-3.5 px-6 rounded-xl font-semibold text-sm tracking-wide shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer ${
                      isFormValid
                        ? 'bg-gradient-to-r from-indigo-600 via-blue-600 to-indigo-600 hover:from-indigo-700 hover:to-blue-700 text-white shadow-indigo-500/30 hover:shadow-indigo-500/40'
                        : 'bg-slate-200 text-slate-400 cursor-not-allowed shadow-none'
                    }`}
                  >
                    {isResetting ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        <span>Updating Password...</span>
                      </>
                    ) : (
                      <>
                        <KeyRound className="w-4 h-4" />
                        <span>Change Password</span>
                      </>
                    )}
                  </motion.button>
                </div>

                {/* Back / Resend */}
                <div className="flex items-center justify-between pt-2 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setSlideDirection('backward');
                      setStep(1);
                    }}
                    className="text-slate-500 hover:text-slate-800 font-medium inline-flex items-center gap-1 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back to Email</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      forgotPasswordApi(email, forgotPasswordEndpoint);
                    }}
                    className="text-blue-600 hover:text-blue-800 font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Resend Code</span>
                  </button>
                </div>
              </form>
            </motion.div>
          )}

          {/* ================= STEP 3: CELEBRATION SUCCESS SCREEN ================= */}
          {step === 3 && (
            <motion.div
              key="step3"
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.35, type: 'spring', damping: 20 }}
              className="text-center py-4 flex flex-col items-center"
            >
              {/* Celebrated Checkmark Badge with animated rings */}
              <div className="relative mb-6">
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: [0, 1.25, 1] }}
                  transition={{ duration: 0.5, times: [0, 0.7, 1] }}
                  className="w-20 h-20 rounded-full bg-gradient-to-tr from-emerald-500 to-teal-400 text-white flex items-center justify-center shadow-xl shadow-emerald-500/30"
                >
                  <CheckCircle2 className="w-10 h-10" />
                </motion.div>

                {/* Glowing halo */}
                <motion.div
                  animate={{
                    scale: [1, 1.4, 1],
                    opacity: [0.4, 0, 0.4],
                  }}
                  transition={{ duration: 2, repeat: Infinity }}
                  className="absolute inset-0 rounded-full bg-emerald-400/40 -z-10"
                />

                <div className="absolute -top-1 -right-1 w-7 h-7 rounded-full bg-amber-400 text-white flex items-center justify-center shadow-md">
                  <Sparkles className="w-3.5 h-3.5" />
                </div>
              </div>

              {/* Success Copy */}
              <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
                Password Changed Successfully!
              </h2>
              <p className="text-xs text-slate-500 mt-2 max-w-sm leading-relaxed">
                Your account password has been updated. You can now use your new credentials to sign in.
              </p>

              {/* Auto Redirect Countdown */}
              <div className="mt-6 w-full max-w-xs p-3.5 bg-emerald-50 border border-emerald-200/80 rounded-2xl flex items-center justify-center gap-2 text-emerald-800 text-xs font-semibold shadow-xs">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                <span>Redirecting to login in {countdown}s...</span>
              </div>

              {/* Action Button */}
              <div className="mt-6 w-full max-w-xs">
                <button
                  type="button"
                  onClick={handleCompleteAndRedirect}
                  className="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-semibold text-sm shadow-lg shadow-blue-500/30 transition-all cursor-pointer flex items-center justify-center gap-2 active:scale-98"
                >
                  <span>Sign In Now</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
};
