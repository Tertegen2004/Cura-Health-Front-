import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Mail, Lock, Eye, EyeOff, X, AlertCircle, CheckCircle2, Shield, User, Stethoscope } from 'lucide-react';
import { StoredPatientRecord } from '../types/patient';
import { loginApi } from '../services/api';
import { extractRoleFromJwt, extractUserDetailsFromJwt, createMockDotNetJwt, MICROSOFT_ROLE_CLAIM } from '../utils/jwtUtils';
import { clearStoredAuthTokens } from '../utils/tokenStorage';

interface SignInModalProps {
  onClose: () => void;
  onSwitchToRegister: () => void;
  registeredPatients: StoredPatientRecord[];
  initialSuccessMessage?: string | null;
  onOpenForgotPassword?: (currentEmail?: string) => void;
  onSuccessLogin?: (role: 'Patient' | 'Doctor' | 'Admin', email: string, specificId?: string | number | null) => void;
}

export const SignInModal: React.FC<SignInModalProps> = ({
  onClose,
  onSwitchToRegister,
  registeredPatients,
  initialSuccessMessage = null,
  onOpenForgotPassword,
  onSuccessLogin,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(initialSuccessMessage);
  const [detectedRole, setDetectedRole] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Close on Escape key press
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const handleRoleRedirect = (role: string, userEmail: string, specificId?: string | number | null) => {
    let normalizedRole: 'Patient' | 'Doctor' | 'Admin' = 'Patient';
    if (role.toLowerCase() === 'admin') {
      normalizedRole = 'Admin';
    } else if (role.toLowerCase() === 'doctor') {
      normalizedRole = 'Doctor';
    } else {
      normalizedRole = 'Patient';
    }

    // Instant seamless redirection without alert, delay or banner
    if (onSuccessLogin) {
      onSuccessLogin(normalizedRole, userEmail, specificId);
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('auth-login'));
    }
    onClose();
  };

  const handleQuickTestToken = (role: 'Patient' | 'Doctor' | 'Admin') => {
    clearStoredAuthTokens();
    const testEmail = `${role.toLowerCase()}@curahealth.com`;
    const mockToken = createMockDotNetJwt(role, testEmail);

    const firstName = role === 'Doctor' ? 'Ahmed' : role === 'Admin' ? 'System' : 'Omar';
    const lastName = role === 'Doctor' ? 'Gamal' : role === 'Admin' ? 'Admin' : 'Hassan';

    // Save token and user details
    const targetStorage = rememberMe ? localStorage : sessionStorage;
    targetStorage.setItem('token', mockToken);
    targetStorage.setItem('accessToken', mockToken);
    const authData = { token: mockToken, email: testEmail, role, firstName, lastName };
    targetStorage.setItem('auth_tokens', JSON.stringify(authData));
    targetStorage.setItem('auth_user', JSON.stringify(authData));
    targetStorage.setItem('firstName', firstName);
    targetStorage.setItem('lastName', lastName);

    setEmail(testEmail);
    setPassword('TestPassword@2026');

    // Decode and redirect with full user details
    const userDetails = extractUserDetailsFromJwt(mockToken);
    handleRoleRedirect(userDetails?.role || role, testEmail, userDetails?.id);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setDetectedRole(null);

    // Validate inputs client-side
    const errors: Record<string, string> = {};
    if (!email.trim()) {
      errors.email = 'Please enter your email address.';
    }
    if (!password) {
      errors.password = 'Please enter your password.';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);

    try {
      const response = await loginApi({ email, password, rememberMe });

      // 1. Success response (200 OK)
      if (response.success) {
        // Clear any old tokens or ghost notification cache before saving fresh credentials
        clearStoredAuthTokens();

        // Storage Logic: If rememberMe is true, store tokens in localStorage. If false, store them in sessionStorage.
        const targetStorage = rememberMe ? localStorage : sessionStorage;
        const alternativeStorage = rememberMe ? sessionStorage : localStorage;

        let roleFound: string | null = null;
        let specificId: string | number | null = null;

        if (response.data) {
          const data = response.data;
          const token = data.token || data.accessToken || data.jwt || data.bearerToken;
          const refreshToken = data.refreshToken;
          const firstName = data.firstName || data.FirstName || '';
          const lastName = data.lastName || data.LastName || '';

          if (token) {
            targetStorage.setItem('token', token);
            targetStorage.setItem('accessToken', token);
            alternativeStorage.removeItem('token');
            alternativeStorage.removeItem('accessToken');

            // Extract role, patientId, doctorId from JWT token (do not decode JWT for name)
            const userDetails = extractUserDetailsFromJwt(token);
            if (userDetails) {
              roleFound = userDetails.role;
              specificId = userDetails.id;
            }
          }
          if (refreshToken) {
            targetStorage.setItem('refreshToken', refreshToken);
            alternativeStorage.removeItem('refreshToken');
          }

          // 2. Explicitly save firstName and lastName from the response into local storage (inside auth_user object)
          try {
            const authUserData = {
              ...(typeof data === 'object' && data !== null ? data : {}),
              firstName,
              lastName,
              email: data.email || email,
              role: roleFound || data.role,
            };
            const rawTokens = JSON.stringify(authUserData);
            targetStorage.setItem('auth_tokens', rawTokens);
            targetStorage.setItem('auth_user', rawTokens);
            if (firstName) targetStorage.setItem('firstName', firstName);
            if (lastName) targetStorage.setItem('lastName', lastName);
            alternativeStorage.removeItem('auth_tokens');
            alternativeStorage.removeItem('auth_user');
            alternativeStorage.removeItem('firstName');
            alternativeStorage.removeItem('lastName');
          } catch {
            // ignore
          }

          // Fallback if role is directly on response data
          if (!roleFound && data.role) {
            roleFound = data.role;
          }
          if (!specificId) {
            specificId = data.patientId || data.doctorId || data.id || null;
          }
        }

        // Determine fallback role based on email if backend token didn't contain claims
        if (!roleFound) {
          if (email.toLowerCase().includes('admin')) {
            roleFound = 'Admin';
          } else if (email.toLowerCase().includes('doctor') || email.toLowerCase().includes('dr.')) {
            roleFound = 'Doctor';
          } else {
            roleFound = 'Patient';
          }
        }

        handleRoleRedirect(roleFound, email, specificId);
        return;
      }

      // 2. 401 Unauthorized Credentials Error
      if (response.status === 401) {
        setErrorMessage(response.errorMessage || 'Email or Password is Wrong');
        return;
      }

      // 3. 400 Bad Request with field errors
      if (response.status === 400 && response.fieldErrors) {
        setFieldErrors(response.fieldErrors);
        if (response.errorMessage) {
          setErrorMessage(response.errorMessage);
        }
        return;
      }

      // 4. Server unreachable / Offline mode fallback
      if (response.status === 0) {
        const matched = registeredPatients.find(
          (p) => p.email.toLowerCase() === email.toLowerCase() && p.password === password
        );
        if (matched) {
          const mockJwt = createMockDotNetJwt('Patient', matched.email);
          const targetStorage = rememberMe ? localStorage : sessionStorage;
          targetStorage.setItem('token', mockJwt);
          const authData = {
            token: mockJwt,
            email: matched.email,
            role: 'Patient',
            firstName: matched.firstName,
            lastName: matched.lastName,
          };
          targetStorage.setItem('auth_user', JSON.stringify(authData));
          targetStorage.setItem('auth_tokens', JSON.stringify(authData));
          targetStorage.setItem('firstName', matched.firstName);
          targetStorage.setItem('lastName', matched.lastName);
          handleRoleRedirect('Patient', matched.email);
          return;
        }

        // Demo test accounts when server is offline
        if (email.toLowerCase().includes('doctor')) {
          const mockJwt = createMockDotNetJwt('Doctor', email);
          const targetStorage = rememberMe ? localStorage : sessionStorage;
          targetStorage.setItem('token', mockJwt);
          const authData = {
            token: mockJwt,
            email,
            role: 'Doctor',
            firstName: 'Ahmed',
            lastName: 'Gamal',
          };
          targetStorage.setItem('auth_user', JSON.stringify(authData));
          targetStorage.setItem('auth_tokens', JSON.stringify(authData));
          targetStorage.setItem('firstName', 'Ahmed');
          targetStorage.setItem('lastName', 'Gamal');
          handleRoleRedirect('Doctor', email);
          return;
        }

        if (email.toLowerCase().includes('admin')) {
          const mockJwt = createMockDotNetJwt('Admin', email);
          const targetStorage = rememberMe ? localStorage : sessionStorage;
          targetStorage.setItem('token', mockJwt);
          const authData = {
            token: mockJwt,
            email,
            role: 'Admin',
            firstName: 'System',
            lastName: 'Admin',
          };
          targetStorage.setItem('auth_user', JSON.stringify(authData));
          targetStorage.setItem('auth_tokens', JSON.stringify(authData));
          targetStorage.setItem('firstName', 'System');
          targetStorage.setItem('lastName', 'Admin');
          handleRoleRedirect('Admin', email);
          return;
        }
      }

      // General fallback error
      setErrorMessage(response.errorMessage || 'Unable to sign in. Please verify your credentials.');
    } catch (err: any) {
      setErrorMessage(err?.message || 'An unexpected error occurred. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.22 }}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.88, y: 22 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.92, y: 14 }}
        transition={{
          type: 'spring',
          damping: 25,
          stiffness: 350,
          mass: 0.8,
        }}
        className="bg-white rounded-3xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-100 p-8 relative"
      >
        <motion.button
          whileHover={{ rotate: 90, scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
          transition={{ type: 'spring', stiffness: 400, damping: 17 }}
          onClick={onClose}
          className="absolute top-6 right-6 p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
          aria-label="Close"
        >
          <X className="w-5 h-5" />
        </motion.button>

        {/* Squircle Clinic Logo Badge (Animated Pop) */}
        <motion.div
          initial={{ scale: 0.6, rotate: -10, opacity: 0 }}
          animate={{ scale: 1, rotate: 0, opacity: 1 }}
          transition={{ delay: 0.08, type: 'spring', stiffness: 380, damping: 20 }}
          className="flex justify-center mb-4"
        >
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-blue-500 via-blue-600 to-cyan-400 p-0.5 shadow-lg shadow-blue-500/25 flex items-center justify-center">
            <div className="w-full h-full bg-white rounded-[14px] flex items-center justify-center">
              <svg className="w-9 h-9" viewBox="0 0 36 36" fill="none">
                <circle cx="18" cy="18" r="10" stroke="#3B82F6" strokeWidth="4" />
                <path
                  d="M18 8V28M8 18H28"
                  stroke="#2563EB"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
                <circle cx="23" cy="13" r="3.5" fill="#00D2FF" />
              </svg>
            </div>
          </div>
        </motion.div>

        {/* Heading & Subtitle exactly matching reference: "Hello ! Welcome back" */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.12, duration: 0.3 }}
          className="text-center mb-5"
        >
          <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Hello ! Welcome back
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Access your clinic appointments and medical records
          </p>
        </motion.div>

        {/* General Error Banner (401 Unauthorized: "Email or Password is Wrong") */}
        <AnimatePresence>
          {errorMessage && (
            <motion.div
              initial={{ opacity: 0, y: -10, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.96 }}
              transition={{ duration: 0.2 }}
              className="mb-4 p-3.5 bg-rose-50 border border-rose-200/90 rounded-2xl flex items-start gap-3 text-rose-700 shadow-xs"
            >
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-500 mt-0.5" />
              <div className="flex-1 text-xs">
                <span className="font-semibold block text-rose-800">Authentication Failed</span>
                <span className="text-rose-600 mt-0.5 block font-medium leading-relaxed">
                  {errorMessage}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setErrorMessage(null)}
                className="text-rose-400 hover:text-rose-600 p-1 rounded-lg hover:bg-rose-100 transition-colors cursor-pointer"
                aria-label="Dismiss error"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Success Banner */}
        <AnimatePresence>
          {successMessage && (
            <motion.div
              initial={{ opacity: 0, y: -10, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.96 }}
              transition={{ duration: 0.2 }}
              className="mb-4 p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center gap-2.5 text-emerald-700 shadow-xs"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              <span className="text-xs font-semibold">{successMessage}</span>
            </motion.div>
          )}
        </AnimatePresence>

        <motion.form
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.16, duration: 0.3 }}
          onSubmit={handleLogin}
          className="space-y-4"
        >
          {/* Email */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Email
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
                  if (fieldErrors.email) {
                    setFieldErrors((prev) => ({ ...prev, email: '' }));
                  }
                  if (errorMessage) setErrorMessage(null);
                }}
                placeholder="Enter your email address"
                className={`w-full pl-10 pr-3.5 py-2.5 bg-slate-50/70 border rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-3 transition-all ${
                  fieldErrors.email || errorMessage
                    ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-100'
                    : 'border-slate-200 focus:border-blue-500 focus:ring-blue-100'
                }`}
              />
            </div>
            {fieldErrors.email && (
              <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium animate-in fade-in">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{fieldErrors.email}</span>
              </p>
            )}
          </div>

          {/* Password */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Password
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-blue-500">
                <Lock className="w-4 h-4" />
              </div>
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (fieldErrors.password) {
                    setFieldErrors((prev) => ({ ...prev, password: '' }));
                  }
                  if (errorMessage) setErrorMessage(null);
                }}
                placeholder="••••••••••••"
                className={`w-full pl-10 pr-10 py-2.5 bg-slate-50/70 border rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-3 transition-all ${
                  fieldErrors.password || errorMessage
                    ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-100'
                    : 'border-slate-200 focus:border-blue-500 focus:ring-blue-100'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {fieldErrors.password && (
              <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium animate-in fade-in">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{fieldErrors.password}</span>
              </p>
            )}
          </div>

          {/* Remember me (Animated Toggle Switch) & Reset Password! */}
          <div className="flex items-center justify-between text-xs pt-1 select-none">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                role="switch"
                aria-checked={rememberMe}
                onClick={() => setRememberMe((prev) => !prev)}
                className={`relative inline-flex h-5.5 w-10 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors duration-300 ease-in-out focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 ${
                  rememberMe
                    ? 'bg-gradient-to-r from-teal-500 to-blue-600 shadow-md shadow-teal-500/25 ring-2 ring-teal-500/20'
                    : 'bg-slate-200 hover:bg-slate-300'
                }`}
              >
                <motion.span
                  animate={{
                    x: rememberMe ? 18 : 1,
                  }}
                  transition={{
                    type: 'spring',
                    stiffness: 500,
                    damping: 30,
                  }}
                  className={`pointer-events-none flex items-center justify-center h-4.5 w-4.5 rounded-full bg-white shadow-md transition-shadow ${
                    rememberMe ? 'shadow-blue-600/30 ring-1 ring-teal-500/20' : 'shadow-slate-400/20'
                  }`}
                >
                  {rememberMe && (
                    <motion.span
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      className="w-1.5 h-1.5 rounded-full bg-teal-500"
                    />
                  )}
                </motion.span>
              </button>
              <button
                type="button"
                onClick={() => setRememberMe((prev) => !prev)}
                className={`cursor-pointer font-medium transition-colors text-xs text-left ${
                  rememberMe ? 'text-slate-800 font-semibold' : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                Remember me
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                if (onOpenForgotPassword) {
                  onOpenForgotPassword(email);
                } else {
                  alert('Password reset verification link sent to your registered email.');
                }
              }}
              className="text-blue-600 font-semibold hover:underline cursor-pointer"
            >
              Reset Password!
            </button>
          </div>

          {/* Login Button */}
          <motion.button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-[#4E77F7] to-[#3662F3] hover:from-[#3D66ED] hover:to-[#2653EB] text-white font-semibold text-sm tracking-wide shadow-lg shadow-blue-500/30 transition-all hover:shadow-blue-500/40 disabled:opacity-70 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
          >
            {isSubmitting ? (
              <>
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                <span>Signing In...</span>
              </>
            ) : (
              <span>Login</span>
            )}
          </motion.button>

        </motion.form>
      </motion.div>
    </motion.div>
  );
};

