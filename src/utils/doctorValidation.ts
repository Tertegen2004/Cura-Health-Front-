import { DoctorFormFieldErrors, DoctorRegistrationModel } from '../types/doctor';
import { EMAIL_REGEX, PASSWORD_REGEX, PHONE_REGEX } from './validation';

export const ALLOWED_LICENSE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.pdf'];
export const ALLOWED_LICENSE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'application/pdf',
];
export const MAX_LICENSE_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB

export function validateDoctorField(
  fieldName: keyof DoctorRegistrationModel,
  value: any,
  allValues: DoctorRegistrationModel
): string | null {
  switch (fieldName) {
    case 'firstName': {
      const str = typeof value === 'string' ? value.trim() : '';
      if (!str) {
        return 'First name is required.';
      }
      if (str.length > 100) {
        return 'First name must not exceed 100 characters.';
      }
      return null;
    }

    case 'lastName': {
      const str = typeof value === 'string' ? value.trim() : '';
      if (!str) {
        return 'Last name is required.';
      }
      if (str.length > 100) {
        return 'Last name must not exceed 100 characters.';
      }
      return null;
    }

    case 'specialization': {
      const str = typeof value === 'string' ? value.trim() : '';
      if (!str) {
        return 'Medical specialization is required.';
      }
      return null;
    }

    case 'email': {
      const str = typeof value === 'string' ? value.trim() : '';
      if (!str) {
        return 'Email address is required.';
      }
      if (!EMAIL_REGEX.test(str)) {
        return 'Please enter a valid email address.';
      }
      return null;
    }

    case 'age': {
      const str = typeof value === 'string' ? value.trim() : String(value || '');
      if (!str) {
        return 'Age is required.';
      }
      const num = Number(str);
      if (isNaN(num) || !Number.isInteger(num)) {
        return 'Age must be a valid whole number.';
      }
      if (num < 21) {
        return 'Physician age must be at least 21 years old.';
      }
      if (num > 100) {
        return 'Please enter a realistic age.';
      }
      return null;
    }

    case 'address': {
      const str = typeof value === 'string' ? value.trim() : '';
      if (!str) {
        return 'Clinic or residential address is required.';
      }
      return null;
    }

    case 'phone': {
      const str = typeof value === 'string' ? value.trim() : '';
      if (!str) {
        return 'Phone number is required.';
      }
      if (!PHONE_REGEX.test(str)) {
        return 'Phone number must be exactly 11 digits (e.g. 01234567890).';
      }
      return null;
    }

    case 'password': {
      const str = typeof value === 'string' ? value : '';
      if (!str) {
        return 'Password is required.';
      }
      if (str.length < 8) {
        return 'Password must be at least 8 characters long.';
      }
      if (!PASSWORD_REGEX.test(str)) {
        return 'Password must contain at least 1 uppercase letter, 1 lowercase letter, 1 number, and 1 special character (@$!%*?&).';
      }
      return null;
    }

    case 'confirmPassword': {
      const str = typeof value === 'string' ? value : '';
      if (!str) {
        return 'Please confirm your password.';
      }
      if (str !== allValues.password) {
        return 'Confirm password must match the password field.';
      }
      return null;
    }

    case 'licenseFile': {
      const file = value as File | null;
      if (!file) {
        return 'Medical license or credentials document is required.';
      }

      // Check file extension
      const fileNameLower = file.name.toLowerCase();
      const hasValidExt = ALLOWED_LICENSE_EXTENSIONS.some((ext) =>
        fileNameLower.endsWith(ext)
      );

      if (!hasValidExt) {
        return 'Only .jpg, .jpeg, .png, and .pdf files are accepted.';
      }

      // Check file size (max 5MB)
      if (file.size > MAX_LICENSE_FILE_SIZE_BYTES) {
        const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
        return `File size (${sizeMb}MB) exceeds the maximum allowed limit of 5MB.`;
      }

      return null;
    }

    default:
      return null;
  }
}

export function validateDoctorRegistration(
  data: DoctorRegistrationModel
): DoctorFormFieldErrors {
  const errors: DoctorFormFieldErrors = {};
  const fields: (keyof DoctorRegistrationModel)[] = [
    'firstName',
    'lastName',
    'specialization',
    'email',
    'age',
    'address',
    'phone',
    'password',
    'confirmPassword',
    'licenseFile',
  ];

  for (const field of fields) {
    const error = validateDoctorField(field, data[field], data);
    if (error) {
      errors[field] = error;
    }
  }

  return errors;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
