import { PendingDoctor } from '../types/admin';

export const INITIAL_PENDING_DOCTORS: PendingDoctor[] = [
  {
    id: 'doc-001',
    firstName: 'Alexander',
    lastName: 'Fleming',
    specialization: 'Internal Medicine',
    email: 'dr.fleming@saintmarys.org',
    age: 42,
    phone: '01234567891',
    address: '77 Medical Arts Pavilion, Suite 400, Chicago, IL',
    licenseFileUrl: 'DoctorLicenses/dr_alexander_fleming_license.pdf',
    licenseFileName: 'dr_alexander_fleming_license.pdf',
    submissionDate: '2026-10-09T08:15:20.000Z',
    status: 'pending',
  },
  {
    id: 'doc-002',
    firstName: 'Elena',
    lastName: 'Rostova',
    specialization: 'Cardiology',
    email: 'elena.rostova@cardiohealth.com',
    age: 38,
    phone: '01122334455',
    address: '120 Heart Institute Blvd, Minneapolis, MN',
    licenseFileUrl: 'DoctorLicenses/dr_elena_rostova_board_cert.pdf',
    licenseFileName: 'dr_elena_rostova_board_cert.pdf',
    submissionDate: '2026-10-08T14:40:10.000Z',
    status: 'pending',
  },
  {
    id: 'doc-003',
    firstName: 'Marcus',
    lastName: 'Vance',
    specialization: 'Orthopedic Surgery',
    email: 'marcus.vance@orthoclinic.net',
    age: 49,
    phone: '01988776655',
    address: '500 Spine & Joint Way, Dallas, TX',
    licenseFileUrl: 'DoctorLicenses/marcus_vance_medical_license.pdf',
    licenseFileName: 'marcus_vance_medical_license.pdf',
    submissionDate: '2026-10-08T11:22:45.000Z',
    status: 'pending',
  },
  {
    id: 'doc-004',
    firstName: 'Amina',
    lastName: 'Al-Mansoor',
    specialization: 'Pediatrics',
    email: 'amina.mansoor@childrensmed.org',
    age: 35,
    phone: '01555667788',
    address: '88 Childrens Care Circle, Seattle, WA',
    licenseFileUrl: 'DoctorLicenses/amina_mansoor_pediatric_cert.pdf',
    licenseFileName: 'amina_mansoor_pediatric_cert.pdf',
    submissionDate: '2026-10-07T16:05:00.000Z',
    status: 'pending',
  },
  {
    id: 'doc-005',
    firstName: 'Liam',
    lastName: 'O\'Connor',
    specialization: 'Dermatology',
    email: 'liam.oconnor@dermcare.io',
    age: 39,
    phone: '01777889900',
    address: '310 Skin Specialists Tower, Boston, MA',
    licenseFileUrl: 'DoctorLicenses/liam_oconnor_license.pdf',
    licenseFileName: 'liam_oconnor_license.pdf',
    submissionDate: '2026-10-06T09:30:12.000Z',
    status: 'approved',
    reviewedAt: '2026-10-07T10:00:00.000Z',
  },
];

/**
 * Prepends the backend host https://localhost:7257/ to relative paths.
 */
export function buildFullLicenseUrl(relativeOrFullUrl: string): string {
  if (!relativeOrFullUrl) return '';
  if (relativeOrFullUrl.startsWith('http://') || relativeOrFullUrl.startsWith('https://')) {
    return relativeOrFullUrl;
  }
  const cleanPath = relativeOrFullUrl.replace(/^\/+/, '');
  return `https://localhost:7257/${cleanPath}`;
}
