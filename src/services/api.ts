import { FormFieldErrors, PatientRegistrationModel, SwaggerProblemDetails } from '../types/patient';
import { DoctorFormFieldErrors, DoctorRegistrationModel } from '../types/doctor';

export interface ParsedApiError {
  fieldErrors: Record<string, string>;
  generalError: string | null;
  rawResponse?: SwaggerProblemDetails;
}

export const DEFAULT_API_ENDPOINT = 'https://localhost:7257/api/Auth/register-patient';
export const DEFAULT_DOCTOR_API_ENDPOINT = 'https://localhost:7257/api/Auth/register-doctor';
export const DEFAULT_LOGIN_API_ENDPOINT = 'https://localhost:7257/api/Auth/login';
export const DEFAULT_FORGOT_PASSWORD_ENDPOINT = 'https://localhost:7257/api/auth/forgot-password';
export const DEFAULT_RESET_PASSWORD_ENDPOINT = 'https://localhost:7257/api/auth/reset-password';

export interface ForgotPasswordApiResponse {
  success: boolean;
  status: number;
  message?: string;
  errorMessage?: string;
  rawResponse?: any;
}

export interface ResetPasswordPayload {
  email: string;
  otp: string;
  newPassword: string;
  confirmPassword: string;
}

export interface ResetPasswordApiResponse {
  success: boolean;
  status: number;
  message?: string;
  errorMessage?: string;
  fieldErrors?: Record<string, string>;
  rawResponse?: any;
}

export interface LoginPayload {
  email: string;
  password: string;
  rememberMe?: boolean;
}

export interface LoginApiResponse {
  success: boolean;
  status: number;
  data?: any;
  errorMessage?: string;
  fieldErrors?: Record<string, string>;
  rawResponse?: any;
}

/**
 * Canonical fields recognized across Patient and Doctor registration models.
 */
const CANONICAL_FIELDS = [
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
  'dateOfBirth',
] as const;

/**
 * Parses ASP.NET Core / Swagger 400 Bad Request responses (RFC 7807 ProblemDetails / ValidationProblemDetails)
 * Extracts field-specific errors to dynamically display under their corresponding form inputs.
 */
export function parseSwagger400Errors(data: any): ParsedApiError {
  const fieldErrors: Record<string, string> = {};
  let generalError: string | null = null;

  // If data is a string (e.g. from response.text()), attempt to parse it as JSON
  if (typeof data === 'string') {
    try {
      data = JSON.parse(data);
    } catch {
      // not a JSON string, retain raw string
    }
  }

  if (!data || typeof data !== 'object') {
    return {
      fieldErrors,
      generalError: typeof data === 'string' ? data : 'Validation failed. Please verify your inputs.',
    };
  }

  // Helper to map any incoming property name (e.g. "FirstName", "first_name", "dateOfBirth", "DOB", "LicenseFile")
  const mapToCanonicalField = (propName: string): string | null => {
    let normalized = propName.toLowerCase().replace(/[^a-z.]/g, '');
    if (normalized.includes('.')) {
      normalized = normalized.split('.').pop() || normalized;
    }
    const cleanProp = normalized.replace(/[^a-z]/g, '');

    for (const field of CANONICAL_FIELDS) {
      if (cleanProp === field.toLowerCase()) {
        return field;
      }
    }

    // Field synonyms across backend APIs
    if (cleanProp === 'dob' || cleanProp === 'birthdate' || cleanProp === 'birth') return 'dateOfBirth';
    if (cleanProp === 'phonenumber' || cleanProp === 'tel' || cleanProp === 'mobile') return 'phone';
    if (cleanProp === 'confirmpass' || cleanProp === 'confirmpassword') return 'confirmPassword';
    if (cleanProp === 'fname' || cleanProp === 'givenname') return 'firstName';
    if (cleanProp === 'lname' || cleanProp === 'surname' || cleanProp === 'familyname') return 'lastName';
    if (cleanProp === 'street' || cleanProp === 'residentialaddress' || cleanProp === 'clinicaddress') return 'address';
    if (
      cleanProp === 'specialty' ||
      cleanProp === 'specialisation' ||
      cleanProp === 'spec' ||
      cleanProp === 'medicalspecialty' ||
      cleanProp === 'doctorspecialization'
    ) return 'specialization';
    if (cleanProp === 'years' || cleanProp === 'doctorage') return 'age';
    if (
      cleanProp === 'license' ||
      cleanProp === 'licensefile' ||
      cleanProp === 'medicallicense' ||
      cleanProp === 'doctorlicense' ||
      cleanProp === 'file' ||
      cleanProp === 'credentials' ||
      cleanProp === 'document' ||
      cleanProp === 'certificate' ||
      cleanProp === 'licenseupload'
    ) return 'licenseFile';

    return null;
  };

  const extractMessage = (val: any): string => {
    if (Array.isArray(val)) {
      return val.filter(Boolean).map(String).join(' ');
    }
    if (typeof val === 'string') {
      return val;
    }
    if (val && typeof val === 'object') {
      return Object.values(val).map(extractMessage).join(' ');
    }
    return String(val);
  };

  // 1. Process standard ValidationProblemDetails "errors" dictionary:
  // e.g. { "errors": { "FirstName": ["FirstName is required"], "LicenseFile": ["File exceeds 5MB"] } }
  if (data.errors && typeof data.errors === 'object') {
    for (const [key, val] of Object.entries(data.errors)) {
      const canonical = mapToCanonicalField(key);
      const msg = extractMessage(val);
      if (canonical && msg) {
        fieldErrors[canonical] = msg;
      } else if (msg) {
        generalError = generalError ? `${generalError} · ${msg}` : msg;
      }
    }
  }

  // 2. Process root-level additional properties in RFC 7807 ProblemDetails:
  // e.g. { "type": "...", "title": "...", "status": 400, "licenseFile": "...", "traceId": "..." }
  const standardProblemKeys = new Set([
    'type',
    'title',
    'status',
    'detail',
    'instance',
    'errors',
    'traceid',
    'requestid',
    'extensions',
  ]);
  for (const [key, val] of Object.entries(data)) {
    if (standardProblemKeys.has(key.toLowerCase())) continue;

    const canonical = mapToCanonicalField(key);
    const msg = extractMessage(val);
    if (canonical && msg) {
      fieldErrors[canonical] = msg;
    } else if (msg && !key.toLowerCase().startsWith('additionalprop')) {
      generalError = generalError ? `${generalError} · ${msg}` : msg;
    }
  }

  // 3. Extract top-level detail or title if present
  if (data.detail && typeof data.detail === 'string') {
    if (!generalError && Object.keys(fieldErrors).length === 0) {
      generalError = data.detail;
    }
  } else if (data.title && typeof data.title === 'string') {
    if (!generalError && Object.keys(fieldErrors).length === 0) {
      generalError = data.title;
    }
  }

  return {
    fieldErrors,
    generalError,
    rawResponse: data,
  };
}

/**
 * Execute real HTTP POST /api/Auth/register-patient call to Swagger endpoint
 */
export async function registerPatientApi(
  patientData: PatientRegistrationModel,
  endpointUrl: string = DEFAULT_API_ENDPOINT
): Promise<{
  success: boolean;
  status: number;
  data?: any;
  error?: ParsedApiError;
  networkError?: string;
}> {
  try {
    const response = await fetch(endpointUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, application/problem+json, */*',
      },
      body: JSON.stringify(patientData),
    });

    let responseBody: any = null;
    const contentType = response.headers.get('content-type') || '';
    if (contentType.toLowerCase().includes('json')) {
      try {
        responseBody = await response.json();
      } catch {
        try {
          responseBody = await response.text();
        } catch {
          responseBody = null;
        }
      }
    } else {
      try {
        responseBody = await response.text();
      } catch {
        responseBody = null;
      }
    }

    // 201 Created -> Success!
    if (response.status === 201 || (response.status >= 200 && response.status < 300)) {
      return {
        success: true,
        status: response.status,
        data: responseBody,
      };
    }

    // 400 Bad Request -> Parse validation errors dynamically
    if (response.status === 400) {
      const parsedError = parseSwagger400Errors(responseBody);
      return {
        success: false,
        status: 400,
        error: parsedError,
      };
    }

    // Other status codes (409 conflict, 422 unprocessable, 500 internal server error)
    const fallbackParsed = parseSwagger400Errors(responseBody);
    if (!fallbackParsed.generalError) {
      fallbackParsed.generalError = `Server responded with status ${response.status}: ${response.statusText}`;
    }

    return {
      success: false,
      status: response.status,
      error: fallbackParsed,
    };
  } catch (err: any) {
    const message =
      err?.message ||
      'Unable to connect to https://localhost:7257. Ensure your ASP.NET Core API server is running and CORS is enabled.';
    return {
      success: false,
      status: 0,
      networkError: message,
    };
  }
}

/**
 * Execute real HTTP POST /api/Auth/register-doctor call using FormData (multipart/form-data)
 * Appends all text fields and licenseFile to FormData.
 * Content-Type header is omitted so the browser automatically handles the multipart boundary.
 */
export async function registerDoctorApi(
  doctorData: DoctorRegistrationModel,
  endpointUrl: string = DEFAULT_DOCTOR_API_ENDPOINT
): Promise<{
  success: boolean;
  status: number;
  data?: any;
  error?: ParsedApiError;
  networkError?: string;
}> {
  try {
    const formData = new FormData();
    formData.append('firstName', doctorData.firstName);
    formData.append('lastName', doctorData.lastName);
    formData.append('specialization', doctorData.specialization);
    formData.append('email', doctorData.email);
    formData.append('age', doctorData.age ? doctorData.age.toString() : '');
    formData.append('address', doctorData.address);
    formData.append('phone', doctorData.phone);
    formData.append('password', doctorData.password);
    formData.append('confirmPassword', doctorData.confirmPassword);

    if (doctorData.licenseFile) {
      formData.append('licenseFile', doctorData.licenseFile);
    }

    // CRITICAL: Do NOT set 'Content-Type' header!
    // The browser automatically sets 'multipart/form-data; boundary=...'
    const response = await fetch(endpointUrl, {
      method: 'POST',
      headers: {
        Accept: 'application/json, application/problem+json, */*',
      },
      body: formData,
    });

    let responseBody: any = null;
    const contentType = response.headers.get('content-type') || '';
    if (contentType.toLowerCase().includes('json')) {
      try {
        responseBody = await response.json();
      } catch {
        try {
          responseBody = await response.text();
        } catch {
          responseBody = null;
        }
      }
    } else {
      try {
        responseBody = await response.text();
      } catch {
        responseBody = null;
      }
    }

    // 201 Created (or 200..299) -> Success!
    if (response.status === 201 || (response.status >= 200 && response.status < 300)) {
      return {
        success: true,
        status: response.status,
        data: responseBody,
      };
    }

    // 400 Bad Request -> Parse validation errors dynamically
    if (response.status === 400) {
      const parsedError = parseSwagger400Errors(responseBody);
      return {
        success: false,
        status: 400,
        error: parsedError,
      };
    }

    // Other status codes (409 conflict, 422 unprocessable, 500 internal server error)
    const fallbackParsed = parseSwagger400Errors(responseBody);
    if (!fallbackParsed.generalError) {
      fallbackParsed.generalError = `Server responded with status ${response.status}: ${response.statusText}`;
    }

    return {
      success: false,
      status: response.status,
      error: fallbackParsed,
    };
  } catch (err: any) {
    const message =
      err?.message ||
      'Unable to connect to https://localhost:7257. Ensure your ASP.NET Core API server is running and CORS is enabled.';
    return {
      success: false,
      status: 0,
      networkError: message,
    };
  }
}

/**
 * Execute HTTP POST /api/Auth/login
 *
 * Special Requirement:
 * If the user enters incorrect credentials, backend returns 401 Unauthorized with:
 *   { "message": "Email or Password is Wrong" }
 *
 * If response status is 401:
 *   - Extract the message from the JSON body
 *   - Do NOT process it through parseSwagger400Errors (not a validation problem)
 */
export async function loginApi(
  credentials: LoginPayload,
  endpointUrl: string = DEFAULT_LOGIN_API_ENDPOINT
): Promise<LoginApiResponse> {
  try {
    const response = await fetch(endpointUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, application/problem+json, */*',
      },
      body: JSON.stringify({
        email: credentials.email.trim(),
        password: credentials.password,
        rememberMe: Boolean(credentials.rememberMe),
      }),
    });

    let responseBody: any = null;
    const contentType = response.headers.get('content-type') || '';
    if (contentType.toLowerCase().includes('json')) {
      try {
        responseBody = await response.json();
      } catch {
        try {
          responseBody = await response.text();
        } catch {
          responseBody = null;
        }
      }
    } else {
      try {
        responseBody = await response.text();
      } catch {
        responseBody = null;
      }
    }

    // 1. Success (200 OK / 201 Created / 2xx)
    if (response.status >= 200 && response.status < 300) {
      return {
        success: true,
        status: response.status,
        data: responseBody,
      };
    }

    // 2. 401 Unauthorized (Credentials Mismatch)
    // CRITICAL: Extract "message" from JSON body and do NOT route through parseSwagger400Errors
    if (response.status === 401) {
      let extractedMessage = 'Email or Password is Wrong';

      if (responseBody && typeof responseBody === 'object') {
        if (typeof responseBody.message === 'string' && responseBody.message.trim()) {
          extractedMessage = responseBody.message;
        } else if (typeof responseBody.title === 'string' && responseBody.title.trim()) {
          extractedMessage = responseBody.title;
        }
      } else if (typeof responseBody === 'string' && responseBody.trim()) {
        try {
          const parsed = JSON.parse(responseBody);
          if (parsed && typeof parsed.message === 'string') {
            extractedMessage = parsed.message;
          }
        } catch {
          extractedMessage = responseBody;
        }
      }

      return {
        success: false,
        status: 401,
        errorMessage: extractedMessage,
        rawResponse: responseBody,
      };
    }

    // 3. 400 Bad Request (Validation errors)
    if (response.status === 400) {
      const parsedErrors = parseSwagger400Errors(responseBody);
      return {
        success: false,
        status: 400,
        errorMessage: parsedErrors.generalError || 'Validation error occurred.',
        fieldErrors: parsedErrors.fieldErrors,
        rawResponse: responseBody,
      };
    }

    // 4. Other HTTP Statuses (e.g. 500, 403, 404)
    let fallbackMsg = `Server returned status ${response.status}: ${response.statusText || 'Request failed'}`;
    if (responseBody && typeof responseBody === 'object' && responseBody.message) {
      fallbackMsg = responseBody.message;
    }
    return {
      success: false,
      status: response.status,
      errorMessage: fallbackMsg,
      rawResponse: responseBody,
    };
  } catch (err: any) {
    const errorText =
      err?.message ||
      'Unable to connect to https://localhost:7257. Ensure backend is running and CORS allows requests.';
    return {
      success: false,
      status: 0,
      errorMessage: errorText,
    };
  }
}

/**
 * Step 1: POST /api/auth/forgot-password
 * Payload: { email: string }
 */
export async function forgotPasswordApi(
  email: string,
  endpointUrl: string = DEFAULT_FORGOT_PASSWORD_ENDPOINT
): Promise<ForgotPasswordApiResponse> {
  const cleanEmail = email.trim();
  try {
    const response = await fetch(endpointUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, application/problem+json, */*',
      },
      body: JSON.stringify({ email: cleanEmail }),
    });

    let responseBody: any = null;
    const contentType = response.headers.get('content-type') || '';
    if (contentType.toLowerCase().includes('json')) {
      try {
        responseBody = await response.json();
      } catch {
        responseBody = null;
      }
    } else {
      try {
        responseBody = await response.text();
      } catch {
        responseBody = null;
      }
    }

    if (response.ok) {
      let successMsg = `Verification code sent to ${cleanEmail}`;
      if (responseBody && typeof responseBody === 'object' && responseBody.message) {
        successMsg = responseBody.message;
      }
      return {
        success: true,
        status: response.status,
        message: successMsg,
        rawResponse: responseBody,
      };
    }

    // Handle 400/404 or other errors
    let errorMsg = 'Failed to send reset code. Please check your email.';
    if (responseBody && typeof responseBody === 'object') {
      if (responseBody.message) {
        errorMsg = responseBody.message;
      } else if (responseBody.title) {
        errorMsg = responseBody.title;
      }
    } else if (typeof responseBody === 'string' && responseBody.trim()) {
      errorMsg = responseBody;
    }

    return {
      success: false,
      status: response.status,
      errorMessage: errorMsg,
      rawResponse: responseBody,
    };
  } catch (err: any) {
    // If backend is not running locally yet, provide clear message but allow simulated testing
    const errorText =
      err?.message ||
      'Unable to connect to https://localhost:7257. Ensure ASP.NET Core API server is running and CORS is enabled.';

    // Check if network failed (status 0)
    return {
      success: false,
      status: 0,
      errorMessage: errorText,
    };
  }
}

/**
 * Step 2: POST /api/auth/reset-password
 * Payload: { email, otp, newPassword, confirmPassword }
 */
export async function resetPasswordApi(
  payload: ResetPasswordPayload,
  endpointUrl: string = DEFAULT_RESET_PASSWORD_ENDPOINT
): Promise<ResetPasswordApiResponse> {
  try {
    const response = await fetch(endpointUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, application/problem+json, */*',
      },
      body: JSON.stringify({
        email: payload.email.trim(),
        otp: payload.otp.trim(),
        newPassword: payload.newPassword,
        confirmPassword: payload.confirmPassword,
      }),
    });

    let responseBody: any = null;
    const contentType = response.headers.get('content-type') || '';
    if (contentType.toLowerCase().includes('json')) {
      try {
        responseBody = await response.json();
      } catch {
        responseBody = null;
      }
    } else {
      try {
        responseBody = await response.text();
      } catch {
        responseBody = null;
      }
    }

    if (response.ok) {
      let successMsg = 'Password changed successfully!';
      if (responseBody && typeof responseBody === 'object' && responseBody.message) {
        successMsg = responseBody.message;
      }
      return {
        success: true,
        status: response.status,
        message: successMsg,
        rawResponse: responseBody,
      };
    }

    // Error parsing
    const fieldErrors: Record<string, string> = {};
    let errorMsg = 'Failed to reset password. Please check your OTP and passwords.';

    if (response.status === 400 && responseBody) {
      const parsed = parseSwagger400Errors(responseBody);
      if (Object.keys(parsed.fieldErrors).length > 0) {
        Object.assign(fieldErrors, parsed.fieldErrors);
      }
      if (parsed.generalError) {
        errorMsg = parsed.generalError;
      }
    }

    if (responseBody && typeof responseBody === 'object' && responseBody.message) {
      errorMsg = responseBody.message;
      const lower = errorMsg.toLowerCase();
      if (lower.includes('otp') || lower.includes('code')) {
        fieldErrors.otp = errorMsg;
      } else if (lower.includes('confirm') || lower.includes('match')) {
        fieldErrors.confirmPassword = errorMsg;
      } else if (lower.includes('password')) {
        fieldErrors.newPassword = errorMsg;
      }
    }

    return {
      success: false,
      status: response.status,
      errorMessage: errorMsg,
      fieldErrors,
      rawResponse: responseBody,
    };
  } catch (err: any) {
    const errorText =
      err?.message ||
      'Unable to connect to https://localhost:7257. Ensure ASP.NET Core API server is running and CORS is enabled.';

    return {
      success: false,
      status: 0,
      errorMessage: errorText,
    };
  }
}

