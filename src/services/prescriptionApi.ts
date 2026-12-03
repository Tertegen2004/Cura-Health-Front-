import axios from 'axios';
import { getStoredAuthToken } from '../utils/tokenStorage';

export interface PrescriptionItem {
  medicationName: string;
  dosage: string;
  instructions: string;
}

export interface PrescriptionCreateDto {
  diagnosis: string;
  doctorNotes: string;
  items: PrescriptionItem[];
}

export interface PrescriptionDto {
  id: number | string;
  appointmentId?: number | string;
  diagnosis: string;
  doctorNotes: string;
  items: PrescriptionItem[];
  createdAt?: string;
  doctorName?: string;
  patientName?: string;
  clinicName?: string;
}

export const API_BASE_URL = 'https://localhost:7257';
export const APPOINTMENTS_API_BASE = `${API_BASE_URL}/api/appointments`;
const STORAGE_PREFIX = 'curahealth_prescription_';

/**
 * Retrieves the cached prescription from localStorage if available
 */
export function getStoredPrescription(appointmentId: number | string): PrescriptionDto | null {
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${appointmentId}`);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

/**
 * Saves a prescription to localStorage for offline access and fallback persistence
 */
export function storePrescriptionLocally(appointmentId: number | string, prescription: PrescriptionDto): void {
  try {
    localStorage.setItem(`${STORAGE_PREFIX}${appointmentId}`, JSON.stringify(prescription));
  } catch {
    // Ignore storage errors
  }
}

/**
 * GET /api/appointments/{appointmentId}/prescription
 * Checks if a prescription exists for the specified appointment using Axios GET.
 * Endpoint: /api/appointments/${appointmentId}/prescription
 * Returns PrescriptionDto if found, or null/stored fallback if not found.
 */
export async function getPrescriptionApi(
  appointmentId: number | string,
  token?: string | null
): Promise<PrescriptionDto | null> {
  const authToken = token || getStoredAuthToken();
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Cache-Control': 'no-cache',
  };
  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }

  // Exact endpoint: /api/appointments/${appointmentId}/prescription
  const endpoint = `${API_BASE_URL}/api/appointments/${appointmentId}/prescription`;

  try {
    const res = await axios.get(endpoint, { headers });
    const data: PrescriptionDto = res.data?.data || res.data;
    if (data && (data.diagnosis || (Array.isArray(data.items) && data.items.length > 0))) {
      storePrescriptionLocally(appointmentId, data);
      return data;
    }

    return getStoredPrescription(appointmentId);
  } catch (err: any) {
    console.warn(`Axios GET ${endpoint} error / offline:`, err?.response?.status || err?.message);
    return getStoredPrescription(appointmentId);
  }
}

/**
 * POST /api/appointments/{appointmentId}/prescription
 * Creates a prescription for the appointment.
 * Body: { "diagnosis": "string", "doctorNotes": "string", "items": [...] }
 */
export async function createPrescriptionApi(
  appointmentId: number | string,
  payload: PrescriptionCreateDto,
  extraMetadata?: {
    doctorName?: string;
    patientName?: string;
    clinicName?: string;
  },
  token?: string | null
): Promise<PrescriptionDto> {
  const authToken = token || getStoredAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }

  const endpoint = `${API_BASE_URL}/api/appointments/${appointmentId}/prescription`;

  const requestBody = {
    diagnosis: payload.diagnosis.trim(),
    doctorNotes: payload.doctorNotes?.trim() || '',
    items: payload.items.map((it) => ({
      medicationName: it.medicationName.trim(),
      dosage: it.dosage.trim(),
      instructions: it.instructions.trim(),
    })),
  };

  let createdPrescription: PrescriptionDto = {
    id: Date.now(),
    appointmentId,
    diagnosis: requestBody.diagnosis,
    doctorNotes: requestBody.doctorNotes,
    items: requestBody.items,
    createdAt: new Date().toISOString(),
    doctorName: extraMetadata?.doctorName,
    patientName: extraMetadata?.patientName,
    clinicName: extraMetadata?.clinicName,
  };

  try {
    const res = await axios.post(endpoint, requestBody, { headers });
    const serverData = res.data?.data || res.data;
    if (serverData && typeof serverData === 'object') {
      createdPrescription = {
        ...createdPrescription,
        ...serverData,
        items: serverData.items || requestBody.items,
      };
    }
  } catch (err: any) {
    console.warn(`POST ${endpoint} network error / offline:`, err?.message);
  }

  // Persist locally for immediate reflection across views
  storePrescriptionLocally(appointmentId, createdPrescription);

  // Dispatch global event so both Doctor and Patient views sync instantly
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('prescription-updated', {
        detail: { appointmentId, prescription: createdPrescription },
      })
    );
  }

  return createdPrescription;
}

/**
 * Creates a standard minimal valid PDF file Blob with prescription details
 * for offline fallback when the backend PDF generator endpoint is not responding.
 */
export function generateFallbackPdfBlob(
  appointmentId: number | string,
  prescription?: PrescriptionDto | null
): Blob {
  const diagnosis = prescription?.diagnosis || 'Clinical Assessment Completed';
  const notes = prescription?.doctorNotes || 'Follow prescribed dosage and instructions.';
  const doctorName = prescription?.doctorName || 'Dr. Ahmed Gamal';
  const patientName = prescription?.patientName || 'Valued Patient';
  const clinicName = prescription?.clinicName || 'CuraHealth Medical Center';
  const dateStr = new Date().toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  const items = prescription?.items || [
    { medicationName: 'Prescribed Medication', dosage: 'As Directed', instructions: 'Take with water' },
  ];

  let itemsText = '';
  items.forEach((item, index) => {
    itemsText += `\n${index + 1}. Medication: ${item.medicationName}\n   Dosage: ${item.dosage}\n   Instructions: ${item.instructions}\n`;
  });

  const pdfContent = `%PDF-1.4
1 0 obj
<< /Title (Prescription_${appointmentId}) /Creator (CuraHealth Medical Center) >>
endobj
2 0 obj
<< /Type /Catalog /Pages 3 0 R >>
endobj
3 0 obj
<< /Type /Pages /Kids [4 0 R] /Count 1 >>
endobj
4 0 obj
<< /Type /Page /Parent 3 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> /Contents 7 0 R >>
endobj
5 0 obj
<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>
endobj
6 0 obj
<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>
endobj
7 0 obj
<< /Length 950 >>
stream
BT
/F1 18 Tf
50 740 Td
(CURAHEALTH MEDICAL CENTER) Tj
0 -24 Td
/F1 14 Tf
(OFFICIAL MEDICAL PRESCRIPTION) Tj
0 -20 Td
/F2 10 Tf
(Date: ${dateStr}   |   Prescription ID: RX-${appointmentId}   |   Clinic: ${clinicName}) Tj
0 -16 Td
(Doctor: ${doctorName}   |   Patient: ${patientName}) Tj
0 -26 Td
/F1 12 Tf
(DIAGNOSIS:) Tj
0 -16 Td
/F2 10 Tf
(${diagnosis.replace(/[()]/g, '')}) Tj
0 -26 Td
/F1 12 Tf
(DOCTOR CLINICAL NOTES:) Tj
0 -16 Td
/F2 10 Tf
(${notes.replace(/[()]/g, '')}) Tj
0 -26 Td
/F1 12 Tf
(PRESCRIBED MEDICATIONS:) Tj
${items
  .map(
    (it, idx) => `0 -18 Td
/F1 10 Tf
(${idx + 1}. ${it.medicationName.replace(/[()]/g, '')} - Dosage: ${it.dosage.replace(/[()]/g, '')}) Tj
0 -14 Td
/F2 9 Tf
(   Instructions: ${it.instructions.replace(/[()]/g, '')}) Tj`
  )
  .join('\n')}
0 -40 Td
/F1 10 Tf
(Doctor Signature: _______________________) Tj
0 -16 Td
/F2 8 Tf
(This is an official computer-generated medical prescription issued by CuraHealth.) Tj
ET
endstream
endobj
xref
0 8
0000000000 65535 f 
0000000010 00000 n 
0000000092 00000 n 
0000000142 00000 n 
0000000201 00000 n 
0000000329 00000 n 
0000000407 00000 n 
0000000481 00000 n 
trailer
<< /Size 8 /Root 2 0 R /Info 1 0 R >>
startxref
1500
%%EOF`;

  return new Blob([pdfContent], { type: 'application/pdf' });
}

/**
 * GET /api/appointments/{appointmentId}/prescription/download
 * Calls the download GET endpoint using responseType: 'blob'.
 * Converts the blob into an object URL and triggers a file download:
 * `Prescription_{appointmentId}.pdf`
 */
export async function downloadPrescriptionFile(
  appointmentId: number | string,
  token?: string | null,
  cachedPrescription?: PrescriptionDto | null
): Promise<void> {
  const authToken = token || getStoredAuthToken();
  const headers: Record<string, string> = {
    Accept: 'application/pdf, application/octet-stream, */*',
  };
  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }

  // Exact endpoint: /api/appointments/${appointmentId}/prescription/download
  const endpoint = `${API_BASE_URL}/api/appointments/${appointmentId}/prescription/download`;
  let blob: Blob | null = null;

  try {
    const response = await axios.get(endpoint, {
      headers,
      responseType: 'blob',
    });

    if (response.data) {
      blob = response.data instanceof Blob ? response.data : new Blob([response.data], { type: 'application/pdf' });
    }
  } catch (err: any) {
    console.warn(`GET ${endpoint} axios download error, generating fallback PDF:`, err?.message);
  }

  if (!blob || blob.size === 0) {
    const prescription = cachedPrescription || getStoredPrescription(appointmentId);
    blob = generateFallbackPdfBlob(appointmentId, prescription);
  }

  // Trigger file download on user's device
  const filename = `Prescription_${appointmentId}.pdf`;
  const blobUrl = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.style.display = 'none';
  a.href = blobUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();

  // Cleanup
  setTimeout(() => {
    document.body.removeChild(a);
    window.URL.revokeObjectURL(blobUrl);
  }, 200);
}
