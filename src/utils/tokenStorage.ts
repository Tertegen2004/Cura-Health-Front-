/**
 * Utility functions to manage authentication tokens across localStorage and sessionStorage.
 * In accordance with the Remember Me logic:
 * - If rememberMe was true: tokens were persisted in localStorage.
 * - If rememberMe was false: tokens were persisted in sessionStorage.
 */

export function getStoredAuthToken(): string | null {
  // Check localStorage first
  try {
    const localToken =
      localStorage.getItem('token') ||
      localStorage.getItem('accessToken') ||
      localStorage.getItem('jwt');
    if (localToken && localToken.trim() !== '') {
      return localToken;
    }

    const localAuthTokens = localStorage.getItem('auth_tokens');
    if (localAuthTokens) {
      try {
        const parsed = JSON.parse(localAuthTokens);
        const token = parsed?.token || parsed?.accessToken || parsed?.jwt;
        if (token) return token;
      } catch {
        // raw string fallback
        if (typeof localAuthTokens === 'string' && localAuthTokens.length > 10) {
          return localAuthTokens;
        }
      }
    }
  } catch {
    // ignore
  }

  // Check sessionStorage next
  try {
    const sessionToken =
      sessionStorage.getItem('token') ||
      sessionStorage.getItem('accessToken') ||
      sessionStorage.getItem('jwt');
    if (sessionToken && sessionToken.trim() !== '') {
      return sessionToken;
    }

    const sessionAuthTokens = sessionStorage.getItem('auth_tokens');
    if (sessionAuthTokens) {
      try {
        const parsed = JSON.parse(sessionAuthTokens);
        const token = parsed?.token || parsed?.accessToken || parsed?.jwt;
        if (token) return token;
      } catch {
        if (typeof sessionAuthTokens === 'string' && sessionAuthTokens.length > 10) {
          return sessionAuthTokens;
        }
      }
    }
  } catch {
    // ignore
  }

  return null;
}

export function getStoredUserEmail(): string | null {
  try {
    const rawLocal = localStorage.getItem('auth_tokens') || localStorage.getItem('auth_user');
    if (rawLocal) {
      const parsed = JSON.parse(rawLocal);
      if (parsed?.email) return parsed.email;
    }
  } catch {
    // ignore
  }

  try {
    const rawSession = sessionStorage.getItem('auth_tokens') || sessionStorage.getItem('auth_user');
    if (rawSession) {
      const parsed = JSON.parse(rawSession);
      if (parsed?.email) return parsed.email;
    }
  } catch {
    // ignore
  }

  return null;
}

export function getStoredUserName(fallback: string = 'User'): string {
  // 1. Read firstName and lastName from auth_user or auth_tokens stored JSON objects
  try {
    const rawUser =
      localStorage.getItem('auth_user') ||
      sessionStorage.getItem('auth_user') ||
      localStorage.getItem('auth_tokens') ||
      sessionStorage.getItem('auth_tokens') ||
      localStorage.getItem('user') ||
      sessionStorage.getItem('user');

    if (rawUser) {
      try {
        const parsed = JSON.parse(rawUser);
        const firstName = parsed?.firstName || parsed?.FirstName;
        const lastName = parsed?.lastName || parsed?.LastName;

        if (firstName || lastName) {
          const fullName = `${firstName || ''} ${lastName || ''}`.trim();
          if (fullName && fullName.toLowerCase() !== 'patient') {
            return fullName;
          }
        }

        const candidate = parsed?.fullName || parsed?.name || parsed?.displayName;
        if (candidate && typeof candidate === 'string' && candidate.trim() && candidate.trim().toLowerCase() !== 'patient') {
          return candidate.trim();
        }
      } catch {
        // ignore JSON parse error
      }
    }
  } catch {
    // ignore
  }

  // 2. Read direct firstName / lastName keys in localStorage or sessionStorage
  try {
    const directFirstName = localStorage.getItem('firstName') || sessionStorage.getItem('firstName');
    const directLastName = localStorage.getItem('lastName') || sessionStorage.getItem('lastName');

    if (directFirstName || directLastName) {
      const combined = `${directFirstName || ''} ${directLastName || ''}`.trim();
      if (combined && combined.toLowerCase() !== 'patient') {
        return combined;
      }
    }

    const directName =
      localStorage.getItem('fullName') ||
      localStorage.getItem('name') ||
      localStorage.getItem('userName') ||
      sessionStorage.getItem('fullName') ||
      sessionStorage.getItem('name') ||
      sessionStorage.getItem('userName');

    if (directName && directName.trim() && directName.trim().toLowerCase() !== 'patient') {
      return directName.trim();
    }
  } catch {
    // ignore
  }

  // 3. Fallback to user email prefix if names were not stored (e.g. "ahmed.gamal" -> "Ahmed Gamal")
  try {
    const email = getStoredUserEmail();
    if (email && email.includes('@')) {
      const prefix = email.split('@')[0];
      if (prefix && prefix.toLowerCase() !== 'patient') {
        const formatted = prefix
          .split(/[._-]/)
          .filter(Boolean)
          .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
          .join(' ');
        if (formatted) return formatted;
      }
    }
  } catch {
    // ignore
  }

  return fallback;
}

export function getStoredDoctorId(): string | null {
  try {
    // 1. Direct stored keys
    const directDoctorId =
      localStorage.getItem('doctorId') ||
      localStorage.getItem('userId') ||
      sessionStorage.getItem('doctorId') ||
      sessionStorage.getItem('userId');
    if (directDoctorId && directDoctorId.trim() !== '') {
      return directDoctorId;
    }

    // 2. Check auth_user or auth_tokens stored objects
    const rawUser =
      localStorage.getItem('auth_user') ||
      sessionStorage.getItem('auth_user') ||
      localStorage.getItem('auth_tokens') ||
      sessionStorage.getItem('auth_tokens');
    if (rawUser) {
      try {
        const parsed = JSON.parse(rawUser);
        const id =
          parsed?.doctorId ||
          parsed?.userId ||
          parsed?.id ||
          parsed?.appUserId ||
          parsed?.doctorAppUserId;
        if (id) return String(id);
      } catch {
        // ignore
      }
    }

    // 3. Decode JWT token payload claims (nameid, sub, doctorId, etc.)
    const token = getStoredAuthToken();
    if (token && token.includes('.')) {
      try {
        const parts = token.split('.');
        if (parts.length >= 2) {
          const payloadBase64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
          const jsonPayload = decodeURIComponent(
            atob(payloadBase64)
              .split('')
              .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
              .join('')
          );
          const decoded = JSON.parse(jsonPayload);
          const id =
            decoded?.doctorId ||
            decoded?.userId ||
            decoded?.nameid ||
            decoded?.sub ||
            decoded?.uid ||
            decoded?.['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier'];
          if (id) return String(id);
        }
      } catch {
        // ignore decoding errors
      }
    }
  } catch {
    // ignore
  }

  return null;
}

export function clearStoredAuthTokens(): void {
  const specificKeys = [
    'token',
    'accessToken',
    'jwt',
    'refreshToken',
    'auth_tokens',
    'auth_user',
    'firstName',
    'lastName',
    'doctorId',
    'userId',
    'notifications',
    'unread_notifications',
    'curahealth_notifications',
    'patient_notifications',
    'curahealth_notification_cache',
  ];

  try {
    specificKeys.forEach((key) => localStorage.removeItem(key));
    // Purge any dynamically created notification/query cache keys
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k && (k.toLowerCase().includes('notif') || k.toLowerCase().includes('query') || k.toLowerCase().includes('cache'))) {
        localStorage.removeItem(k);
      }
    }
  } catch {
    // ignore
  }

  try {
    specificKeys.forEach((key) => sessionStorage.removeItem(key));
    for (let i = sessionStorage.length - 1; i >= 0; i--) {
      const k = sessionStorage.key(i);
      if (k && (k.toLowerCase().includes('notif') || k.toLowerCase().includes('query') || k.toLowerCase().includes('cache'))) {
        sessionStorage.removeItem(k);
      }
    }
  } catch {
    // ignore
  }
}

export function getStoredPatientId(): string {
  try {
    const directPatientId =
      localStorage.getItem('patientId') ||
      localStorage.getItem('patientRecordId') ||
      sessionStorage.getItem('patientId') ||
      localStorage.getItem('userId') ||
      sessionStorage.getItem('userId');
    if (directPatientId && directPatientId.trim() !== '') {
      return directPatientId;
    }

    const rawUser =
      localStorage.getItem('auth_user') ||
      sessionStorage.getItem('auth_user') ||
      localStorage.getItem('auth_tokens') ||
      sessionStorage.getItem('auth_tokens');
    if (rawUser) {
      try {
        const parsed = JSON.parse(rawUser);
        const id =
          parsed?.patientId ||
          parsed?.patientRecordId ||
          parsed?.id ||
          parsed?.userId ||
          parsed?.appUserId;
        if (id) return String(id);
      } catch {
        // ignore
      }
    }

    const token = getStoredAuthToken();
    if (token && token.includes('.')) {
      try {
        const parts = token.split('.');
        if (parts.length >= 2) {
          const payloadBase64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
          const jsonPayload = decodeURIComponent(
            atob(payloadBase64)
              .split('')
              .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
              .join('')
          );
          const decoded = JSON.parse(jsonPayload);
          const id =
            decoded?.patientId ||
            decoded?.patientRecordId ||
            decoded?.userId ||
            decoded?.nameid ||
            decoded?.sub ||
            decoded?.['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier'];
          if (id) return String(id);
        }
      } catch {
        // ignore
      }
    }
  } catch {
    // ignore
  }

  return '1'; // Default patientId fallback
}

/**
 * Logout function:
 * 1. Clears all auth tokens & user info from localStorage and sessionStorage.
 * 2. Purges any cached notifications from localStorage and sessionStorage.
 * 3. Dispatches global 'auth-logout' event so any mounted components reset their notification state to empty.
 */
export function logout(): void {
  clearStoredAuthTokens();
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('auth-logout'));
  }
}

