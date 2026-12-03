import React, { useState, useRef, useEffect } from 'react';
import {
  User,
  Mail,
  Phone,
  MapPin,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  Stethoscope,
  UploadCloud,
  FileCheck,
  FileText,
  X,
  Hash,
  CheckCircle2,
  Clock,
  ArrowRight,
} from 'lucide-react';
import {
  DoctorFormFieldErrors,
  DoctorRegistrationModel,
} from '../types/doctor';
import {
  evaluatePasswordCriteria,
} from '../utils/validation';
import {
  formatFileSize,
  validateDoctorField,
  validateDoctorRegistration,
  ALLOWED_LICENSE_EXTENSIONS,
} from '../utils/doctorValidation';
import {
  DEFAULT_DOCTOR_API_ENDPOINT,
  registerDoctorApi,
} from '../services/api';

interface DoctorRegistrationFormProps {
  onSubmitSuccess?: (data: DoctorRegistrationModel, apiMessage?: string) => void;
  onOpenSignIn: () => void;
}

const COMMON_SPECIALIZATIONS = [
  'General Practice / Family Medicine',
  'Cardiology',
  'Dermatology',
  'Pediatrics',
  'Neurology',
  'Orthopedic Surgery',
  'Internal Medicine',
  'General Surgery',
  'Psychiatry',
  'Radiology',
  'Obstetrics & Gynecology',
  'Ophthalmology',
  'Other Specialization',
];

const INITIAL_DOCTOR_FORM: DoctorRegistrationModel = {
  firstName: '',
  lastName: '',
  specialization: '',
  email: '',
  age: '',
  address: '',
  phone: '',
  password: '',
  confirmPassword: '',
  licenseFile: null,
};

export const DoctorRegistrationForm: React.FC<DoctorRegistrationFormProps> = ({
  onSubmitSuccess,
  onOpenSignIn,
}) => {
  const [formData, setFormData] = useState<DoctorRegistrationModel>(INITIAL_DOCTOR_FORM);
  const [errors, setErrors] = useState<DoctorFormFieldErrors>({});
  const [touched, setTouched] = useState<Partial<Record<keyof DoctorRegistrationModel, boolean>>>({});
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  // API Integration states
  const [apiEndpoint] = useState<string>(DEFAULT_DOCTOR_API_ENDPOINT);
  const [apiGeneralError, setApiGeneralError] = useState<string | null>(null);
  const [apiNetworkError, setApiNetworkError] = useState<string | null>(null);
  const [showSuccessModal, setShowSuccessModal] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const passwordCriteria = evaluatePasswordCriteria(formData.password);
  const isPasswordsMatching =
    formData.confirmPassword.length > 0 && formData.confirmPassword === formData.password;

  const handleInputChange = (field: keyof DoctorRegistrationModel, value: any) => {
    const updated = { ...formData, [field]: value };
    setFormData(updated);

    // Clear field-specific server/client error as user modifies input
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }

    if (apiGeneralError) setApiGeneralError(null);
    if (apiNetworkError) setApiNetworkError(null);

    if (touched[field]) {
      const error = validateDoctorField(field, value, updated);
      setErrors((prev) => ({
        ...prev,
        [field]: error || undefined,
      }));
    }

    if (field === 'password' && touched.confirmPassword) {
      const confirmErr = validateDoctorField('confirmPassword', formData.confirmPassword, updated);
      setErrors((prev) => ({
        ...prev,
        confirmPassword: confirmErr || undefined,
      }));
    }
  };

  const handleBlur = (field: keyof DoctorRegistrationModel) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    const error = validateDoctorField(field, formData[field], formData);
    if (error) {
      setErrors((prev) => ({
        ...prev,
        [field]: error,
      }));
    }
  };

  const handleFileSelect = (file: File | null) => {
    handleInputChange('licenseFile', file);
    setTouched((prev) => ({ ...prev, licenseFile: true }));

    if (errors.licenseFile) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next.licenseFile;
        return next;
      });
    }
    if (apiGeneralError) setApiGeneralError(null);
    if (apiNetworkError) setApiNetworkError(null);

    if (file) {
      const error = validateDoctorField('licenseFile', file, { ...formData, licenseFile: file });
      setErrors((prev) => ({
        ...prev,
        licenseFile: error || undefined,
      }));
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingFile(true);
  };

  const handleDragLeave = () => {
    setIsDraggingFile(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingFile(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelect(e.dataTransfer.files[0]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setApiGeneralError(null);
    setApiNetworkError(null);
    setIsSubmitting(true);

    const allTouched: Partial<Record<keyof DoctorRegistrationModel, boolean>> = {
      firstName: true,
      lastName: true,
      specialization: true,
      email: true,
      age: true,
      address: true,
      phone: true,
      password: true,
      confirmPassword: true,
      licenseFile: true,
    };
    setTouched(allTouched);

    // 1. Client-side validation check
    const validationErrors = validateDoctorRegistration(formData);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setIsSubmitting(false);
      const firstErrorKey = Object.keys(validationErrors)[0];
      const element = document.getElementById(`doctor-${firstErrorKey}`);
      if (element) {
        element.focus();
      }
      return;
    }

    // 2. Submit to API using FormData (multipart/form-data)
    // POST https://localhost:7257/api/Auth/register-doctor
    const apiResult = await registerDoctorApi(formData, apiEndpoint);
    setIsSubmitting(false);

    if (apiResult.success) {
      const serverMessage =
        (apiResult.data && typeof apiResult.data === 'object' && apiResult.data.message) ||
        'Register Succeeded, Waiting for approval';

      const submittedDoctorData = { ...formData };

      // 1. Reset the registration form completely
      setFormData(INITIAL_DOCTOR_FORM);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      setErrors({});
      setTouched({});
      setApiGeneralError(null);
      setApiNetworkError(null);

      // 2. Open success modal popup overlay (persists until doctor clicks OK or Close - no setTimeout)
      setShowSuccessModal(true);

      // Trigger callback if provided
      onSubmitSuccess?.(submittedDoctorData, serverMessage);
    } else if (apiResult.status === 400 && apiResult.error) {
      // HTTP 400 Bad Request -> Dynamically map each validation error under its specific input field
      const { fieldErrors, generalError } = apiResult.error;

      setErrors((prev) => ({
        ...prev,
        ...fieldErrors,
      }));

      if (generalError) {
        setApiGeneralError(generalError);
      }

      // Focus first input field that received an error
      const firstField = Object.keys(fieldErrors)[0];
      if (firstField) {
        const element = document.getElementById(`doctor-${firstField}`);
        if (element) {
          element.focus();
        } else if (firstField === 'licenseFile') {
          fileInputRef.current?.parentElement?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }
    } else if (apiResult.networkError) {
      // Network failure / CORS restriction
      setApiNetworkError(apiResult.networkError);
    } else if (apiResult.error?.generalError) {
      setApiGeneralError(apiResult.error.generalError);
    }
  };

  const handleModalClose = () => {
    setShowSuccessModal(false);
  };

  const handleModalOk = () => {
    setShowSuccessModal(false);
    onOpenSignIn();
  };

  return (
    <>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">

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
              Make sure your ASP.NET Core API server is running and configured with CORS.
            </p>
          </div>
        </div>
      )}
      {/* Row 1: First Name & Last Name (Max 100 chars) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* First Name */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor="doctor-firstName"
              className="block text-xs font-semibold text-slate-700"
            >
              First Name <span className="text-rose-500">*</span>
            </label>
            <span className="text-[11px] text-slate-400 tabular-nums">
              {formData.firstName.length}/100
            </span>
          </div>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-blue-500">
              <User className="w-4 h-4" />
            </div>
            <input
              id="doctor-firstName"
              type="text"
              maxLength={100}
              value={formData.firstName}
              onChange={(e) => handleInputChange('firstName', e.target.value)}
              onBlur={() => handleBlur('firstName')}
              placeholder="e.g. Alexander"
              className={`w-full pl-10 pr-3.5 py-2.5 bg-slate-50/70 border rounded-xl text-sm text-slate-900 placeholder-slate-400 transition-all focus:bg-white focus:outline-none focus:ring-3 ${
                errors.firstName
                  ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-100'
                  : touched.firstName && formData.firstName
                  ? 'border-emerald-400 focus:border-blue-500 focus:ring-blue-100'
                  : 'border-slate-200 focus:border-blue-500 focus:ring-blue-100'
              }`}
            />
          </div>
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
              htmlFor="doctor-lastName"
              className="block text-xs font-semibold text-slate-700"
            >
              Last Name <span className="text-rose-500">*</span>
            </label>
            <span className="text-[11px] text-slate-400 tabular-nums">
              {formData.lastName.length}/100
            </span>
          </div>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-blue-500">
              <User className="w-4 h-4" />
            </div>
            <input
              id="doctor-lastName"
              type="text"
              maxLength={100}
              value={formData.lastName}
              onChange={(e) => handleInputChange('lastName', e.target.value)}
              onBlur={() => handleBlur('lastName')}
              placeholder="e.g. Fleming"
              className={`w-full pl-10 pr-3.5 py-2.5 bg-slate-50/70 border rounded-xl text-sm text-slate-900 placeholder-slate-400 transition-all focus:bg-white focus:outline-none focus:ring-3 ${
                errors.lastName
                  ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-100'
                  : touched.lastName && formData.lastName
                  ? 'border-emerald-400 focus:border-blue-500 focus:ring-blue-100'
                  : 'border-slate-200 focus:border-blue-500 focus:ring-blue-100'
              }`}
            />
          </div>
          {errors.lastName && (
            <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium animate-in fade-in">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{errors.lastName}</span>
            </p>
          )}
        </div>
      </div>

      {/* Row 2: Specialization & Email */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Specialization */}
        <div>
          <label
            htmlFor="doctor-specialization"
            className="block text-xs font-semibold text-slate-700 mb-1.5"
          >
            Specialization <span className="text-rose-500">*</span>
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-blue-500">
              <Stethoscope className="w-4 h-4" />
            </div>
            <input
              id="doctor-specialization"
              type="text"
              list="specialization-options"
              value={formData.specialization}
              onChange={(e) => handleInputChange('specialization', e.target.value)}
              onBlur={() => handleBlur('specialization')}
              placeholder="Select or enter specialty..."
              className={`w-full pl-10 pr-3.5 py-2.5 bg-slate-50/70 border rounded-xl text-sm text-slate-900 placeholder-slate-400 transition-all focus:bg-white focus:outline-none focus:ring-3 ${
                errors.specialization
                  ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-100'
                  : touched.specialization && formData.specialization
                  ? 'border-emerald-400 focus:border-blue-500 focus:ring-blue-100'
                  : 'border-slate-200 focus:border-blue-500 focus:ring-blue-100'
              }`}
            />
            <datalist id="specialization-options">
              {COMMON_SPECIALIZATIONS.map((spec) => (
                <option key={spec} value={spec} />
              ))}
            </datalist>
          </div>
          {errors.specialization && (
            <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium animate-in fade-in">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{errors.specialization}</span>
            </p>
          )}
        </div>

        {/* Email */}
        <div>
          <label
            htmlFor="doctor-email"
            className="block text-xs font-semibold text-slate-700 mb-1.5"
          >
            Doctor Email Address <span className="text-rose-500">*</span>
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-blue-500">
              <Mail className="w-4 h-4" />
            </div>
            <input
              id="doctor-email"
              type="email"
              value={formData.email}
              onChange={(e) => handleInputChange('email', e.target.value)}
              onBlur={() => handleBlur('email')}
              placeholder="dr.name@hospital.org"
              className={`w-full pl-10 pr-3.5 py-2.5 bg-slate-50/70 border rounded-xl text-sm text-slate-900 placeholder-slate-400 transition-all focus:bg-white focus:outline-none focus:ring-3 ${
                errors.email
                  ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-100'
                  : touched.email && formData.email
                  ? 'border-emerald-400 focus:border-blue-500 focus:ring-blue-100'
                  : 'border-slate-200 focus:border-blue-500 focus:ring-blue-100'
              }`}
            />
          </div>
          {errors.email && (
            <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium animate-in fade-in">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{errors.email}</span>
            </p>
          )}
        </div>
      </div>

      {/* Row 3: Age & Phone */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Age (Number) */}
        <div>
          <label
            htmlFor="doctor-age"
            className="block text-xs font-semibold text-slate-700 mb-1.5"
          >
            Age (Years) <span className="text-rose-500">*</span>
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-blue-500">
              <Hash className="w-4 h-4" />
            </div>
            <input
              id="doctor-age"
              type="number"
              min={21}
              max={100}
              value={formData.age}
              onChange={(e) => handleInputChange('age', e.target.value)}
              onBlur={() => handleBlur('age')}
              placeholder="e.g. 38"
              className={`w-full pl-10 pr-3.5 py-2.5 bg-slate-50/70 border rounded-xl text-sm font-mono text-slate-900 placeholder-slate-400 transition-all focus:bg-white focus:outline-none focus:ring-3 ${
                errors.age
                  ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-100'
                  : touched.age && formData.age
                  ? 'border-emerald-400 focus:border-blue-500 focus:ring-blue-100'
                  : 'border-slate-200 focus:border-blue-500 focus:ring-blue-100'
              }`}
            />
          </div>
          {errors.age && (
            <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium animate-in fade-in">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{errors.age}</span>
            </p>
          )}
        </div>

        {/* Phone (Exactly 11 digits) */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor="doctor-phone"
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
              id="doctor-phone"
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
          {errors.phone && (
            <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium animate-in fade-in">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{errors.phone}</span>
            </p>
          )}
        </div>
      </div>

      {/* Row 4: Clinic / Residential Address */}
      <div>
        <label
          htmlFor="doctor-address"
          className="block text-xs font-semibold text-slate-700 mb-1.5"
        >
          Clinic or Residential Address <span className="text-rose-500">*</span>
        </label>
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-blue-500">
            <MapPin className="w-4 h-4" />
          </div>
          <input
            id="doctor-address"
            type="text"
            value={formData.address}
            onChange={(e) => handleInputChange('address', e.target.value)}
            onBlur={() => handleBlur('address')}
            placeholder="Hospital / Clinic address, Suite, City"
            className={`w-full pl-10 pr-3.5 py-2.5 bg-slate-50/70 border rounded-xl text-sm text-slate-900 placeholder-slate-400 transition-all focus:bg-white focus:outline-none focus:ring-3 ${
              errors.address
                ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-100'
                : touched.address && formData.address
                ? 'border-emerald-400 focus:border-blue-500 focus:ring-blue-100'
                : 'border-slate-200 focus:border-blue-500 focus:ring-blue-100'
            }`}
          />
        </div>
        {errors.address && (
          <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium animate-in fade-in">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{errors.address}</span>
          </p>
        )}
      </div>

      {/* Row 5: Password & Confirm Password */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Password */}
        <div>
          <label
            htmlFor="doctor-password"
            className="block text-xs font-semibold text-slate-700 mb-1.5"
          >
            Password <span className="text-rose-500">*</span>
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-blue-500">
              <Lock className="w-4 h-4" />
            </div>
            <input
              id="doctor-password"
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
              htmlFor="doctor-confirmPassword"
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
              id="doctor-confirmPassword"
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
          {errors.confirmPassword && (
            <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium animate-in fade-in">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{errors.confirmPassword}</span>
            </p>
          )}
        </div>
      </div>

      {/* Interactive Password Criteria Checklist */}
      <div className="p-3 bg-slate-50/80 rounded-xl border border-slate-200/80 text-xs">
        <span className="text-[11px] font-semibold text-slate-500 block mb-2 uppercase tracking-wider">
          Doctor Password Standards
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

      {/* Row 6: Medical License File Upload (.jpg, .jpeg, .png, .pdf, max 5MB) */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label className="block text-xs font-semibold text-slate-700">
            Medical License / Credentials <span className="text-rose-500">*</span>
          </label>
          <span className="text-[11px] text-slate-400">
            .jpg, .jpeg, .png, .pdf (Max 5MB)
          </span>
        </div>

        {/* Hidden File Input */}
        <input
          id="doctor-licenseFile"
          ref={fileInputRef}
          type="file"
          accept=".jpg,.jpeg,.png,.pdf"
          onChange={(e) => {
            const file = e.target.files && e.target.files[0] ? e.target.files[0] : null;
            handleFileSelect(file);
          }}
          className="hidden"
        />

        {/* Custom Upload Dropzone */}
        {!formData.licenseFile ? (
          <div
            onClick={() => fileInputRef.current?.click()}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`w-full p-5 border-2 border-dashed rounded-2xl flex flex-col items-center justify-center text-center cursor-pointer transition-all ${
              errors.licenseFile
                ? 'border-rose-300 bg-rose-50/40'
                : isDraggingFile
                ? 'border-blue-500 bg-blue-50/80 scale-[1.01]'
                : 'border-slate-300 hover:border-blue-400 bg-slate-50/60 hover:bg-slate-50'
            }`}
          >
            <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center mb-2 shadow-2xs">
              <UploadCloud className="w-5 h-5" />
            </div>
            <p className="text-xs font-semibold text-slate-800">
              Click to upload medical license or drag & drop
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Formats: JPG, PNG, or PDF up to 5MB
            </p>
          </div>
        ) : (
          <div className="p-3.5 bg-blue-50/70 border border-blue-200/80 rounded-2xl flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                {formData.licenseFile.name.toLowerCase().endsWith('.pdf') ? (
                  <FileText className="w-5 h-5" />
                ) : (
                  <FileCheck className="w-5 h-5" />
                )}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900 truncate">
                  {formData.licenseFile.name}
                </p>
                <p className="text-[11px] text-blue-700 font-mono">
                  {formatFileSize(formData.licenseFile.size)} · Valid credentials
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-2.5 py-1 text-xs font-semibold text-blue-700 bg-white border border-blue-200 rounded-lg hover:bg-blue-50 transition-colors cursor-pointer"
              >
                Change
              </button>
              <button
                type="button"
                onClick={() => handleFileSelect(null)}
                className="p-1 text-slate-400 hover:text-rose-600 hover:bg-white rounded-lg transition-colors cursor-pointer"
                title="Remove file"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {errors.licenseFile && (
          <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium animate-in fade-in">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{errors.licenseFile}</span>
          </p>
        )}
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
              <span>Registering Doctor...</span>
            </>
          ) : (
            <span>Register as Doctor</span>
          )}
        </button>
      </div>

      {/* Footer Navigation */}
      <div className="text-center pt-3 text-xs text-slate-500">
        <span>Already have an accredited account? </span>
        <button
          type="button"
          onClick={onOpenSignIn}
          className="font-semibold text-blue-600 hover:text-blue-700 hover:underline cursor-pointer"
        >
          Sign In
        </button>
      </div>
      </form>

      {/* Success Modal Overlay (Popup) - Stays open indefinitely until OK or Close is clicked (No setTimeout) */}
      {showSuccessModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="doctor-success-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150"
        >
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-100 p-6 sm:p-8 relative animate-in zoom-in-95 duration-150">
            {/* Close 'X' Button */}
            <button
              type="button"
              onClick={handleModalClose}
              className="absolute top-5 right-5 p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Header Badge & Title */}
            <div className="flex flex-col items-center text-center">
              <div className="w-16 h-16 rounded-3xl bg-emerald-50 border-2 border-emerald-200/80 flex items-center justify-center text-emerald-600 mb-3.5 shadow-md shadow-emerald-500/15">
                <CheckCircle2 className="w-9 h-9" />
              </div>

              <h3
                id="doctor-success-modal-title"
                className="text-xl font-extrabold text-slate-900 tracking-tight"
              >
                Register Succeeded
              </h3>

              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200/80 mt-2">
                <Clock className="w-3.5 h-3.5 text-amber-600" />
                <span>Waiting for approval</span>
              </div>

              {/* Exact Required Success Message */}
              <div className="mt-4 p-4 rounded-2xl bg-emerald-50/80 border border-emerald-200/80 text-left">
                <p className="text-sm font-semibold text-emerald-950 leading-relaxed">
                  Register Succeeded, Waiting for approval. Your medical credentials have been submitted for review. Login is disabled until an administrator approves your license.
                </p>
              </div>
            </div>

            {/* Action Controls: OK and Close */}
            <div className="mt-6 flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={handleModalOk}
                className="flex-1 py-3 px-5 rounded-xl bg-gradient-to-r from-[#4E77F7] to-[#3662F3] hover:from-[#3D66ED] hover:to-[#2653EB] text-white font-semibold text-sm shadow-md shadow-blue-500/20 hover:shadow-blue-500/30 transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]"
              >
                <span>OK</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleModalClose}
                className="py-3 px-5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
