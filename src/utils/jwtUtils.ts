/**
 * JWT Utility functions for decoding .NET identity tokens and extracting claims.
 * Specifically handles the Microsoft Identity role claim:
 * 'http://schemas.microsoft.com/ws/2008/06/identity/claims/role'
 */

export const MICROSOFT_ROLE_CLAIM = 'http://schemas.microsoft.com/ws/2008/06/identity/claims/role';
export const STANDARD_ROLE_CLAIM = 'role';

export interface DecodedJwtPayload {
  [key: string]: any;
  sub?: string;
  email?: string;
  exp?: number;
  nbf?: number;
  iat?: number;
  iss?: string;
  aud?: string;
  'http://schemas.microsoft.com/ws/2008/06/identity/claims/role'?: string | string[];
  role?: string | string[];
  patientId?: string | number;
  doctorId?: string | number;
}

export interface AuthUserDetails {
  role: 'Patient' | 'Doctor' | 'Admin' | string;
  id: string | number | null;
  patientId: string | number | null;
  doctorId: string | number | null;
  email?: string | null;
}

/**
 * Safely decodes a base64url-encoded string supporting UTF-8 payloads.
 */
export function base64UrlDecode(str: string): string {
  let output = str.replace(/-/g, '+').replace(/_/g, '/');
  switch (output.length % 4) {
    case 0:
      break;
    case 2:
      output += '==';
      break;
    case 3:
      output += '=';
      break;
    default:
      throw new Error('Illegal base64url string!');
  }

  try {
    const binary = atob(output);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  } catch {
    return atob(output);
  }
}

/**
 * Parses the payload from a JWT token without requiring external dependencies.
 */
export function decodeJwt<T = DecodedJwtPayload>(token: string): T | null {
  if (!token || typeof token !== 'string') return null;

  try {
    const parts = token.trim().split('.');
    if (parts.length !== 3) {
      return null;
    }

    const payloadJson = base64UrlDecode(parts[1]);
    return JSON.parse(payloadJson) as T;
  } catch (err) {
    console.error('Failed to decode JWT token:', err);
    return null;
  }
}

/**
 * Extracts the user role from a JWT token.
 * Inspects:
 * 1. Microsoft claim: 'http://schemas.microsoft.com/ws/2008/06/identity/claims/role'
 * 2. Fallback claim: 'role'
 * Supports both string roles and array of roles (taking primary/highest privilege).
 */
export function extractRoleFromJwt(token: string): string | null {
  const payload = decodeJwt(token);
  if (!payload) return null;

  const rawRole = payload[MICROSOFT_ROLE_CLAIM] || payload[STANDARD_ROLE_CLAIM];

  if (!rawRole) return null;

  if (Array.isArray(rawRole)) {
    // If multiple roles, prioritize Admin > Doctor > Patient
    if (rawRole.includes('Admin')) return 'Admin';
    if (rawRole.includes('Doctor')) return 'Doctor';
    if (rawRole.includes('Patient')) return 'Patient';
    return rawRole[0] || null;
  }

  if (typeof rawRole === 'string') {
    return rawRole.trim();
  }

  return null;
}

/**
 * Extracts full user details including role, patientId, and doctorId from the JWT token.
 */
export function extractUserDetailsFromJwt(token: string): AuthUserDetails | null {
  const payload = decodeJwt(token);
  if (!payload) return null;

  const role = extractRoleFromJwt(token) || 'Unknown';
  const patientId = payload.patientId !== undefined && payload.patientId !== null ? payload.patientId : null;
  const doctorId = payload.doctorId !== undefined && payload.doctorId !== null ? payload.doctorId : null;
  
  // Specific ID based on role
  let specificId: string | number | null = null;
  if (role === 'Patient' && patientId !== null) {
    specificId = patientId;
  } else if (role === 'Doctor' && doctorId !== null) {
    specificId = doctorId;
  } else {
    specificId = payload.sub || payload['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier'] || null;
  }

  return {
    role,
    id: specificId,
    patientId,
    doctorId,
    email: payload.email || payload.sub || null,
  };
}

/**
 * Helper to generate a demo/test .NET-compatible JWT for testing role redirects
 */
export function createMockDotNetJwt(
  role: 'Patient' | 'Doctor' | 'Admin',
  email: string = `${role.toLowerCase()}@clinic.com`
): string {
  const header = {
    alg: 'HS256',
    typ: 'JWT',
  };

  const now = Math.floor(Date.now() / 1000);
  const payload: DecodedJwtPayload = {
    'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier': `usr-${role.toLowerCase()}-123`,
    'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress': email,
    'http://schemas.microsoft.com/ws/2008/06/identity/claims/role': role,
    sub: email,
    jti: Math.random().toString(36).substring(2),
    iat: now,
    exp: now + 3600 * 24, // 24 hours
    iss: 'https://localhost:7257',
    aud: 'https://localhost:7257',
  };

  if (role === 'Patient') {
    payload.patientId = 'PAT-2026-8941';
  } else if (role === 'Doctor') {
    payload.doctorId = 'DOC-2026-3104';
  }

  const encode = (obj: any) =>
    btoa(unescape(encodeURIComponent(JSON.stringify(obj))))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');

  const headerB64 = encode(header);
  const payloadB64 = encode(payload);
  const dummySignature = 'MOCK_SIGNATURE_FOR_DEMO_TESTING_PURPOSES_ONLY_XYZ123';

  return `${headerB64}.${payloadB64}.${dummySignature}`;
}
