import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  User,
  Mail,
  Phone,
  Calendar,
  MapPin,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { FormFieldErrors, PatientRegistrationModel } from '../types/patient';
import {
  calculateAge,
  evaluatePasswordCriteria,
  validateField,
  validatePatientRegistration,
} from '../utils/validation';
import {
  DEFAULT_API_ENDPOINT,
  registerPatientApi,
  parseSwagger400Errors,
} from '../services/api';

interface PatientRegistrationFormProps {
  onSubmitSuccess: (data: PatientRegistrationModel) => void;
  onOpenSignIn: () => void;
}

const INITIAL_FORM: PatientRegistrationModel = {
  firstName: '',
  lastName: '',
  email: '',
  password: '',
  confirmPassword: '',
  dateOfBirth: '',
  address: '',
  phone: '',
};

export const PatientRegistrationForm: React.FC<PatientRegistrationFormProps> = ({
  onSubmitSuccess,
  onOpenSignIn,
}) => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState<PatientRegistrationModel>(INITIAL_FORM);
  const [errors, setErrors] = useState<FormFieldErrors>({});
  const [touched, setTouched] = useState<Partial<Record<keyof PatientRegistrationModel, boolean>>>({});
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // API Integration states
  const [apiEndpoint] = useState<string>(DEFAULT_API_ENDPOINT);
  const [apiGeneralError, setApiGeneralError] = useState<string | null>(null);
  const [apiNetworkError, setApiNetworkError] = useState<string | null>(null);
  const [successToast, setSuccessToast] = useState<string | null>(null);
  const redirectTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current !== null) {
        window.clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  // Maximum allowed date for date of birth picker (yesterday)
  const maxDateForPicker = (() => {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    return yesterday.toISOString().split('T')[0];
  })();

  const passwordCriteria = evaluatePasswordCriteria(formData.password);
  const calculatedAge = calculateAge(formData.dateOfBirth);
  const isPasswordsMatching =
    formData.confirmPassword.length > 0 && formData.confirmPassword === formData.password;

  const handleInputChange = (field: keyof PatientRegistrationModel, value: string) => {
    const updated = { ...formData, [field]: value };
    setFormData(updated);

    // Clear server error for this field as soon as user types
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }

    if (apiGeneralError) setApiGeneralError(null);
    if (apiNetworkError) setApiNetworkError(null);

    // Live validation if touched
    if (touched[field]) {
      const error = validateField(field, value, updated);
      setErrors((prev) => ({
        ...prev,
        [field]: error || undefined,
      }));
    }

    // Also re-validate confirmPassword when password changes
    if (field === 'password' && touched.confirmPassword) {
      const confirmErr = validateField('confirmPassword', formData.confirmPassword, updated);
      setErrors((prev) => ({
        ...prev,
        confirmPassword: confirmErr || undefined,
      }));
    }
  };

  const handleBlur = (field: keyof PatientRegistrationModel) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    const error = validateField(field, formData[field], formData);
    if (error) {
      setErrors((prev) => ({
        ...prev,
        [field]: error,
      }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setApiGeneralError(null);
    setApiNetworkError(null);
    setIsSubmitting(true);

    // Mark all as touched
    const allTouched: Partial<Record<keyof PatientRegistrationModel, boolean>> = {
      firstName: true,
      lastName: true,
      email: true,
      password: true,
      confirmPassword: true,
      dateOfBirth: true,
      address: true,
      phone: true,
    };
    setTouched(allTouched);

    // 1. Client-side validation check
    const clientValidationErrors = validatePatientRegistration(formData);
    if (Object.keys(clientValidationErrors).length > 0) {
      setErrors(clientValidationErrors);
      setIsSubmitting(false);
      const firstErrorKey = Object.keys(clientValidationErrors)[0];
      const element = document.getElementById(`field-${firstErrorKey}`);
      if (element) element.focus();
      return;
    }

    // 2. Format dateOfBirth to standard ISO format as required by the Swagger model:
    // e.g. "2026-10-08T13:03:34.418Z"
    let isoDateOfBirth = formData.dateOfBirth;
    try {
      const parsedDate = new Date(formData.dateOfBirth);
      if (!isNaN(parsedDate.getTime())) {
        isoDateOfBirth = parsedDate.toISOString();
      }
    } catch {
      // fallback
    }

    const payload: PatientRegistrationModel = {
      ...formData,
      dateOfBirth: isoDateOfBirth,
    };

    // 3. Connect to API: POST /api/Auth/register-patient
    const apiResult = await registerPatientApi(payload, apiEndpoint);
    setIsSubmitting(false);

    if (apiResult.success) {
      // 1. Reset all form input fields and validation states back to initial empty values
      setFormData({ ...INITIAL_FORM });
      setErrors({});
      setTouched({});
      setShowPassword(false);
      setShowConfirmPassword(false);
      setApiGeneralError(null);
      setApiNetworkError(null);

      // 2. Display brief success message/toast
      setSuccessToast('Account created successfully! Redirecting to login...');

      // Notify parent to save record in state
      onSubmitSuccess(payload);

      // 3. Programmatically navigate to /login after a brief moment so user sees confirmation
      redirectTimerRef.current = window.setTimeout(() => {
        navigate('/login', {
          replace: true,
          state: { registrationSuccess: 'Account created successfully! Please sign in.' },
        });
      }, 1200);
    } else if (apiResult.status === 400 && apiResult.error) {
      // HTTP 400 Bad Request -> Keep form inputs intact and map validation errors under fields
      const { fieldErrors, generalError } = apiResult.error;

      setErrors((prev) => ({
        ...prev,
        ...fieldErrors,
      }));

      if (generalError) {
        setApiGeneralError(generalError);
      }

      // Focus first field that has an error
      const firstField = Object.keys(fieldErrors)[0];
      if (firstField) {
        document.getElementById(`field-${firstField}`)?.focus();
      }
    } else if (apiResult.networkError) {
      // Network failure -> Keep form inputs intact so user can retry
      setApiNetworkError(apiResult.networkError);
    } else if (apiResult.error?.generalError) {
      setApiGeneralError(apiResult.error.generalError);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {/* Registration Success Toast Banner */}
      {successToast && (
        <div
          role="status"
          aria-live="polite"
          className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-center gap-2.5 shadow-sm animate-in fade-in"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span className="font-semibold">{successToast}</span>
        </div>
      )}

      {/* 400 Bad Request Title / Detail Banner */}
      {apiGeneralError && (
        <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-start gap-2.5 animate-in fade-in">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold block">400 Bad Request Validation Error</span>
            <span>{apiGeneralError}</span>
          </div>
        </div>
      )}

      {/* Network / CORS Notice Banner */}
      {apiNetworkError && (
        <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-start gap-2.5 animate-in fade-in">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <span className="font-semibold block">API Endpoint Unreachable</span>
            <p className="text-[11px] text-amber-800 leading-relaxed">
              Could not connect to <code className="bg-amber-100/80 px-1 py-0.5 rounded font-mono">{apiEndpoint}</code>.
              Make sure your ASP.NET Core server is running and configured with CORS.
            </p>
          </div>
        </div>
      )}

      {/* Row 1: First Name & Last Name */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* First Name */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="field-firstName"
                  className="block text-xs font-semibold text-slate-700"
                >
                  First Name <span className="text-rose-500">*</span>
                </label>
                <span className="text-[11px] text-slate-400 tabular-nums">
                  {formData.firstName.length}/50
                </span>
              </div>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-blue-500">
                  <User className="w-4 h-4" />
                </div>
                <input
                  id="field-firstName"
                  type="text"
                  maxLength={60}
                  value={formData.firstName}
                  onChange={(e) => handleInputChange('firstName', e.target.value)}
                  onBlur={() => handleBlur('firstName')}
                  placeholder="Enter first name"
                  className={`w-full pl-10 pr-3.5 py-2.5 bg-slate-50/70 border rounded-xl text-sm text-slate-900 placeholder-slate-400 transition-all focus:bg-white focus:outline-none focus:ring-3 ${
                    errors.firstName
                      ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-100'
                      : touched.firstName && formData.firstName
                      ? 'border-emerald-400 focus:border-blue-500 focus:ring-blue-100'
                      : 'border-slate-200 focus:border-blue-500 focus:ring-blue-100'
                  }`}
                />
              </div>
              {/* Dynamic Error Under First Name */}
              {errors.firstName && (
                <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium animate-in fade-in">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{errors.firstName}</span>
                </p>
              )}
            </div>

            {/* Last Name */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="field-lastName"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Last Name <span className="text-rose-500">*</span>
                </label>
                <span className="text-[11px] text-slate-400 tabular-nums">
                  {formData.lastName.length}/50
                </span>
              </div>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-blue-500">
                  <User className="w-4 h-4" />
                </div>
                <input
                  id="field-lastName"
                  type="text"
                  maxLength={60}
                  value={formData.lastName}
                  onChange={(e) => handleInputChange('lastName', e.target.value)}
                  onBlur={() => handleBlur('lastName')}
                  placeholder="Enter last name"
                  className={`w-full pl-10 pr-3.5 py-2.5 bg-slate-50/70 border rounded-xl text-sm text-slate-900 placeholder-slate-400 transition-all focus:bg-white focus:outline-none focus:ring-3 ${
                    errors.lastName
                      ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-100'
                      : touched.lastName && formData.lastName
                      ? 'border-emerald-400 focus:border-blue-500 focus:ring-blue-100'
                      : 'border-slate-200 focus:border-blue-500 focus:ring-blue-100'
                  }`}
                />
              </div>
              {/* Dynamic Error Under Last Name */}
              {errors.lastName && (
                <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium animate-in fade-in">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{errors.lastName}</span>
                </p>
              )}
            </div>
          </div>

          {/* Row 2: Email & Phone Number */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Email */}
            <div>
              <label
                htmlFor="field-email"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Email Address <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-blue-500">
                  <Mail className="w-4 h-4" />
                </div>
                <input
                  id="field-email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => handleInputChange('email', e.target.value)}
                  onBlur={() => handleBlur('email')}
                  placeholder="name@example.com"
                  className={`w-full pl-10 pr-3.5 py-2.5 bg-slate-50/70 border rounded-xl text-sm text-slate-900 placeholder-slate-400 transition-all focus:bg-white focus:outline-none focus:ring-3 ${
                    errors.email
                      ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-100'
                      : touched.email && formData.email
                      ? 'border-emerald-400 focus:border-blue-500 focus:ring-blue-100'
                      : 'border-slate-200 focus:border-blue-500 focus:ring-blue-100'
                  }`}
                />
              </div>
              {/* Dynamic Error Under Email */}
              {errors.email && (
                <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium animate-in fade-in">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{errors.email}</span>
                </p>
              )}
            </div>

            {/* Phone (Exactly 11 digits) */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="field-phone"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Phone Number <span className="text-rose-500">*</span>
                </label>
                <span
                  className={`text-[11px] tabular-nums font-mono ${
                    formData.phone.length === 11
                      ? 'text-emerald-600 font-semibold'
                      : 'text-slate-400'
                  }`}
                >
                  {formData.phone.length}/11 digits
                </span>
              </div>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-blue-500">
                  <Phone className="w-4 h-4" />
                </div>
                <input
                  id="field-phone"
                  type="tel"
                  maxLength={11}
                  value={formData.phone}
                  onChange={(e) => {
                    const numericOnly = e.target.value.replace(/\D/g, '');
                    handleInputChange('phone', numericOnly);
                  }}
                  onBlur={() => handleBlur('phone')}
                  placeholder="01234567890 (11 digits)"
                  className={`w-full pl-10 pr-3.5 py-2.5 bg-slate-50/70 border rounded-xl text-sm font-mono tracking-wide text-slate-900 placeholder-slate-400 transition-all focus:bg-white focus:outline-none focus:ring-3 ${
                    errors.phone
                      ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-100'
                      : touched.phone && formData.phone.length === 11
                      ? 'border-emerald-400 focus:border-blue-500 focus:ring-blue-100'
                      : 'border-slate-200 focus:border-blue-500 focus:ring-blue-100'
                  }`}
                />
              </div>
              {/* Dynamic Error Under Phone */}
              {errors.phone && (
                <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium animate-in fade-in">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{errors.phone}</span>
                </p>
              )}
            </div>
          </div>

          {/* Row 3: Date of Birth & Residential Address */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Date of Birth */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="field-dateOfBirth"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Date of Birth <span className="text-rose-500">*</span>
                </label>
                {calculatedAge !== null && (
                  <span className="text-[11px] text-blue-600 font-medium">
                    Age: {calculatedAge} yrs
                  </span>
                )}
              </div>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-blue-500">
                  <Calendar className="w-4 h-4" />
                </div>
                <input
                  id="field-dateOfBirth"
                  type="date"
                  max={maxDateForPicker}
                  value={formData.dateOfBirth.split('T')[0]}
                  onChange={(e) => handleInputChange('dateOfBirth', e.target.value)}
                  onBlur={() => handleBlur('dateOfBirth')}
                  className={`w-full pl-10 pr-3.5 py-2.5 bg-slate-50/70 border rounded-xl text-sm text-slate-900 placeholder-slate-400 transition-all focus:bg-white focus:outline-none focus:ring-3 ${
                    errors.dateOfBirth
                      ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-100'
                      : touched.dateOfBirth && formData.dateOfBirth
                      ? 'border-emerald-400 focus:border-blue-500 focus:ring-blue-100'
                      : 'border-slate-200 focus:border-blue-500 focus:ring-blue-100'
                  }`}
                />
              </div>
              {/* Dynamic Error Under Date of Birth */}
              {errors.dateOfBirth && (
                <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium animate-in fade-in">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{errors.dateOfBirth}</span>
                </p>
              )}
            </div>

            {/* Address */}
            <div>
              <label
                htmlFor="field-address"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Residential Address <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-blue-500">
                  <MapPin className="w-4 h-4" />
                </div>
                <input
                  id="field-address"
                  type="text"
                  value={formData.address}
                  onChange={(e) => handleInputChange('address', e.target.value)}
                  onBlur={() => handleBlur('address')}
                  placeholder="Street, City, Postal Code"
                  className={`w-full pl-10 pr-3.5 py-2.5 bg-slate-50/70 border rounded-xl text-sm text-slate-900 placeholder-slate-400 transition-all focus:bg-white focus:outline-none focus:ring-3 ${
                    errors.address
                      ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-100'
                      : touched.address && formData.address
                      ? 'border-emerald-400 focus:border-blue-500 focus:ring-blue-100'
                      : 'border-slate-200 focus:border-blue-500 focus:ring-blue-100'
                  }`}
                />
              </div>
              {/* Dynamic Error Under Address */}
              {errors.address && (
                <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium animate-in fade-in">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{errors.address}</span>
                </p>
              )}
            </div>
          </div>

          {/* Row 4: Password & Confirm Password */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Password */}
            <div>
              <label
                htmlFor="field-password"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Password <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-blue-500">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  id="field-password"
                  type={showPassword ? 'text' : 'password'}
                  value={formData.password}
                  onChange={(e) => handleInputChange('password', e.target.value)}
                  onBlur={() => handleBlur('password')}
                  placeholder="••••••••••••"
                  className={`w-full pl-10 pr-10 py-2.5 bg-slate-50/70 border rounded-xl text-sm text-slate-900 placeholder-slate-400 transition-all focus:bg-white focus:outline-none focus:ring-3 ${
                    errors.password
                      ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-100'
                      : touched.password && formData.password
                      ? 'border-emerald-400 focus:border-blue-500 focus:ring-blue-100'
                      : 'border-slate-200 focus:border-blue-500 focus:ring-blue-100'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {/* Dynamic Error Under Password */}
              {errors.password && (
                <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium animate-in fade-in">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{errors.password}</span>
                </p>
              )}
            </div>

            {/* Confirm Password */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="field-confirmPassword"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Confirm Password <span className="text-rose-500">*</span>
                </label>
                {formData.confirmPassword && (
                  <span
                    className={`text-[11px] font-medium flex items-center gap-1 ${
                      isPasswordsMatching ? 'text-emerald-600' : 'text-rose-500'
                    }`}
                  >
                    {isPasswordsMatching ? '✓ Matches' : '✗ No match'}
                  </span>
                )}
              </div>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-blue-500">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  id="field-confirmPassword"
                  type={showConfirmPassword ? 'text' : 'password'}
                  value={formData.confirmPassword}
                  onChange={(e) => handleInputChange('confirmPassword', e.target.value)}
                  onBlur={() => handleBlur('confirmPassword')}
                  placeholder="••••••••••••"
                  className={`w-full pl-10 pr-10 py-2.5 bg-slate-50/70 border rounded-xl text-sm text-slate-900 placeholder-slate-400 transition-all focus:bg-white focus:outline-none focus:ring-3 ${
                    errors.confirmPassword
                      ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-100'
                      : touched.confirmPassword && formData.confirmPassword
                      ? 'border-emerald-400 focus:border-blue-500 focus:ring-blue-100'
                      : 'border-slate-200 focus:border-blue-500 focus:ring-blue-100'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 transition-colors"
                >
                  {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {/* Dynamic Error Under Confirm Password */}
              {errors.confirmPassword && (
                <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium animate-in fade-in">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{errors.confirmPassword}</span>
                </p>
              )}
            </div>
          </div>

          {/* Interactive Live Password Criteria Checklist */}
          <div className="p-3 bg-slate-50/80 rounded-xl border border-slate-200/80 text-xs">
            <span className="text-[11px] font-semibold text-slate-500 block mb-2 uppercase tracking-wider">
              Password Requirements
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-y-1.5 gap-x-2 text-[11px]">
              <div
                className={`flex items-center gap-1.5 ${
                  passwordCriteria.minLength ? 'text-emerald-700 font-medium' : 'text-slate-500'
                }`}
              >
                <span
                  className={`w-3.5 h-3.5 rounded-full flex items-center justify-center text-[9px] ${
                    passwordCriteria.minLength
                      ? 'bg-emerald-100 text-emerald-700 font-bold'
                      : 'bg-slate-200 text-slate-400'
                  }`}
                >
                  {passwordCriteria.minLength ? '✓' : '•'}
                </span>
                <span>8+ Characters</span>
              </div>

              <div
                className={`flex items-center gap-1.5 ${
                  passwordCriteria.hasUppercase ? 'text-emerald-700 font-medium' : 'text-slate-500'
                }`}
              >
                <span
                  className={`w-3.5 h-3.5 rounded-full flex items-center justify-center text-[9px] ${
                    passwordCriteria.hasUppercase
                      ? 'bg-emerald-100 text-emerald-700 font-bold'
                      : 'bg-slate-200 text-slate-400'
                  }`}
                >
                  {passwordCriteria.hasUppercase ? '✓' : '•'}
                </span>
                <span>Uppercase (A-Z)</span>
              </div>

              <div
                className={`flex items-center gap-1.5 ${
                  passwordCriteria.hasLowercase ? 'text-emerald-700 font-medium' : 'text-slate-500'
                }`}
              >
                <span
                  className={`w-3.5 h-3.5 rounded-full flex items-center justify-center text-[9px] ${
                    passwordCriteria.hasLowercase
                      ? 'bg-emerald-100 text-emerald-700 font-bold'
                      : 'bg-slate-200 text-slate-400'
                  }`}
                >
                  {passwordCriteria.hasLowercase ? '✓' : '•'}
                </span>
                <span>Lowercase (a-z)</span>
              </div>

              <div
                className={`flex items-center gap-1.5 ${
                  passwordCriteria.hasDigit ? 'text-emerald-700 font-medium' : 'text-slate-500'
                }`}
              >
                <span
                  className={`w-3.5 h-3.5 rounded-full flex items-center justify-center text-[9px] ${
                    passwordCriteria.hasDigit
                      ? 'bg-emerald-100 text-emerald-700 font-bold'
                      : 'bg-slate-200 text-slate-400'
                  }`}
                >
                  {passwordCriteria.hasDigit ? '✓' : '•'}
                </span>
                <span>One Number (0-9)</span>
              </div>

              <div
                className={`flex items-center gap-1.5 col-span-2 sm:col-span-2 ${
                  passwordCriteria.hasSpecialChar ? 'text-emerald-700 font-medium' : 'text-slate-500'
                }`}
              >
                <span
                  className={`w-3.5 h-3.5 rounded-full flex items-center justify-center text-[9px] ${
                    passwordCriteria.hasSpecialChar
                      ? 'bg-emerald-100 text-emerald-700 font-bold'
                      : 'bg-slate-200 text-slate-400'
                  }`}
                >
                  {passwordCriteria.hasSpecialChar ? '✓' : '•'}
                </span>
                <span>Special Char (@$!%*?&)</span>
              </div>
            </div>
          </div>

          {/* Primary Action Button */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-[#4E77F7] to-[#3662F3] hover:from-[#3D66ED] hover:to-[#2653EB] text-white font-semibold text-sm tracking-wide shadow-lg shadow-blue-500/30 transition-all hover:shadow-blue-500/40 active:scale-[0.99] disabled:opacity-70 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                  <span>Connecting to API...</span>
                </>
              ) : (
                <span>Register Patient</span>
              )}
            </button>
          </div>

          {/* Footer Navigation */}
          <div className="text-center pt-3 text-xs text-slate-500">
            <span>Already have an account? </span>
            <button
              type="button"
              onClick={onOpenSignIn}
              className="font-semibold text-blue-600 hover:text-blue-700 hover:underline cursor-pointer"
            >
              Sign In
            </button>
          </div>
        </form>
  );
};
