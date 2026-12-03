import { FormFieldErrors, PasswordCriteria, PatientRegistrationModel } from '../types/patient';

export const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])/;
export const PHONE_REGEX = /^[0-9]{11}$/;
export const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

export function evaluatePasswordCriteria(password: string): PasswordCriteria {
  return {
    minLength: password.length >= 8,
    hasLowercase: /[a-z]/.test(password),
    hasUppercase: /[A-Z]/.test(password),
    hasDigit: /\d/.test(password),
    hasSpecialChar: /[@$!%*?&]/.test(password),
  };
}

export function validateField(
  fieldName: keyof PatientRegistrationModel,
  value: string,
  allValues: PatientRegistrationModel
): string | null {
  switch (fieldName) {
    case 'firstName': {
      const trimmed = value.trim();
      if (!trimmed) {
        return 'First name is required.';
      }
      if (value.length > 50) {
        return 'First name must not exceed 50 characters.';
      }
      return null;
    }

    case 'lastName': {
      const trimmed = value.trim();
      if (!trimmed) {
        return 'Last name is required.';
      }
      if (value.length > 50) {
        return 'Last name must not exceed 50 characters.';
      }
      return null;
    }

    case 'email': {
      const trimmed = value.trim();
      if (!trimmed) {
        return 'Email is required.';
      }
      if (!EMAIL_REGEX.test(trimmed)) {
        return 'Please enter a valid email address.';
      }
      return null;
    }

    case 'password': {
      if (!value) {
        return 'Password is required.';
      }
      if (value.length < 8) {
        return 'Password must be at least 8 characters long.';
      }
      if (!PASSWORD_REGEX.test(value)) {
        return 'Password must include at least one uppercase letter, one lowercase letter, one number, and one special character (@$!%*?&).';
      }
      return null;
    }

    case 'confirmPassword': {
      if (!value) {
        return 'Please confirm your password.';
      }
      if (value !== allValues.password) {
        return 'Confirm password must perfectly match the password field.';
      }
      return null;
    }

    case 'dateOfBirth': {
      if (!value) {
        return 'Date of birth is required.';
      }
      const dob = new Date(value);
      if (isNaN(dob.getTime())) {
        return 'Please enter a valid date of birth.';
      }
      // Must be a valid date in the past (less than today's date)
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const compareDate = new Date(dob);
      compareDate.setHours(0, 0, 0, 0);

      if (compareDate >= today) {
        return 'Date of birth must be a valid date in the past (prior to today).';
      }
      return null;
    }

    case 'phone': {
      const trimmed = value.trim();
      if (!trimmed) {
        return 'Phone number is required.';
      }
      if (!PHONE_REGEX.test(trimmed)) {
        return 'Phone must be exactly 11 digits (numbers only, e.g. 01234567890).';
      }
      return null;
    }

    case 'address': {
      const trimmed = value.trim();
      if (!trimmed) {
        return 'Residential address is required.';
      }
      return null;
    }

    default:
      return null;
  }
}

export function validatePatientRegistration(data: PatientRegistrationModel): FormFieldErrors {
  const errors: FormFieldErrors = {};

  const fields: (keyof PatientRegistrationModel)[] = [
    'firstName',
    'lastName',
    'email',
    'phone',
    'dateOfBirth',
    'address',
    'password',
    'confirmPassword',
  ];

  for (const field of fields) {
    const error = validateField(field, data[field] || '', data);
    if (error) {
      errors[field] = error;
    }
  }

  return errors;
}

export function calculateAge(dobString: string): number | null {
  if (!dobString) return null;
  const birthDate = new Date(dobString);
  if (isNaN(birthDate.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const m = today.getMonth() - birthDate.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return age >= 0 ? age : null;
}
