import { FindDoctorsResponse, DoctorItem } from '../types/patientDashboard';
import { getStoredAuthToken } from '../utils/tokenStorage';

export const PATIENT_API_BASE = 'https://localhost:7257';
export const FIND_DOCTORS_ENDPOINT = `${PATIENT_API_BASE}/api/Doctor/FindDoctor`;

export const FALLBACK_DOCTORS: DoctorItem[] = [
  {
    id: 10,
    name: 'Ahmed Gamal',
    specialization: 'Heart',
    clinics: [
      {
        id: 2,
        name: 'Kafr-Khedr Clinic',
        address: 'Kafr Khedr, Tanta Medical District',
        price: 230,
        schedules: [
          { day: 'Monday', startTime: '10:00 AM', endTime: '02:00 PM' },
          { day: 'Wednesday', startTime: '03:00 PM', endTime: '08:00 PM' },
        ],
      },
      {
        id: 5,
        name: 'Delta Cardio Center',
        address: 'El-Gish St, Central Plaza, Cairo',
        price: 320,
        schedules: [
          { day: 'Saturday', startTime: '11:00 AM', endTime: '04:00 PM' },
          { day: 'Thursday', startTime: '04:00 PM', endTime: '09:00 PM' },
        ],
      },
    ],
  },
  {
    id: 11,
    name: 'Sarah Mansour',
    specialization: 'Pediatrics',
    clinics: [
      {
        id: 3,
        name: 'Little Angels Care Center',
        address: '15 El-Nasr St, New Cairo',
        price: 200,
        schedules: [
          { day: 'Sunday', startTime: '09:00 AM', endTime: '01:00 PM' },
          { day: 'Tuesday', startTime: '10:00 AM', endTime: '03:00 PM' },
          { day: 'Thursday', startTime: '12:00 PM', endTime: '05:00 PM' },
        ],
      },
    ],
  },
  {
    id: 12,
    name: 'Tarek El-Sayed',
    specialization: 'Neurology',
    clinics: [
      {
        id: 4,
        name: 'Al-Nour Neuro Institute',
        address: '88 Ramses Central Tower, Cairo',
        price: 350,
        schedules: [
          { day: 'Monday', startTime: '12:00 PM', endTime: '05:00 PM' },
          { day: 'Wednesday', startTime: '01:00 PM', endTime: '06:00 PM' },
        ],
      },
      {
        id: 6,
        name: 'Maadi Specialized Polyclinic',
        address: 'Road 9, Maadi, Cairo',
        price: 300,
        schedules: [
          { day: 'Sunday', startTime: '02:00 PM', endTime: '07:00 PM' },
        ],
      },
    ],
  },
  {
    id: 13,
    name: 'Mona El-Shenawy',
    specialization: 'Dermatology',
    clinics: [
      {
        id: 7,
        name: 'DermaGlow Specialized Center',
        address: '42 Abbas El-Akkad, Nasr City',
        price: 250,
        schedules: [
          { day: 'Monday', startTime: '03:00 PM', endTime: '08:00 PM' },
          { day: 'Tuesday', startTime: '03:00 PM', endTime: '08:00 PM' },
          { day: 'Friday', startTime: '01:00 PM', endTime: '06:00 PM' },
        ],
      },
    ],
  },
  {
    id: 14,
    name: 'Khaled Ibrahim',
    specialization: 'Orthopedics',
    clinics: [
      {
        id: 8,
        name: 'Spine & Joint Medical Unit',
        address: '77 Al-Ahram St, Giza',
        price: 280,
        schedules: [
          { day: 'Saturday', startTime: '10:00 AM', endTime: '03:00 PM' },
          { day: 'Tuesday', startTime: '11:00 AM', endTime: '04:00 PM' },
        ],
      },
    ],
  },
  {
    id: 15,
    name: 'Youssef Nabil',
    specialization: 'Dentistry',
    clinics: [
      {
        id: 9,
        name: 'Apex Smile Clinic',
        address: '102 El-Horreya Ave, Alexandria',
        price: 220,
        schedules: [
          { day: 'Sunday', startTime: '10:00 AM', endTime: '04:00 PM' },
          { day: 'Wednesday', startTime: '02:00 PM', endTime: '07:00 PM' },
        ],
      },
    ],
  },
];

export interface FetchDoctorsResult {
  data: FindDoctorsResponse;
  status: number;
  isFallback: boolean;
  error?: string;
}

export async function fetchDoctorsApi(
  pageNumber: number = 1,
  pageSize: number = 10,
  token?: string | null
): Promise<FetchDoctorsResult> {
  const authToken = token || getStoredAuthToken();

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };

  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }

  const endpointUrl = `${FIND_DOCTORS_ENDPOINT}?pageNumber=${pageNumber}&pageSize=${pageSize}`;

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 6000);

    const res = await fetch(endpointUrl, {
      method: 'GET',
      headers,
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (res.ok) {
      const json: FindDoctorsResponse = await res.json();
      return {
        data: json,
        status: res.status,
        isFallback: false,
      };
    }

    // If server responded with error, use fallback
    return getFallbackResponse(pageNumber, pageSize, `Server responded with ${res.status}`);
  } catch (err: any) {
    return getFallbackResponse(pageNumber, pageSize, err?.message || 'Network error');
  }
}

function getFallbackResponse(pageNumber: number, pageSize: number, errorMsg: string): FetchDoctorsResult {
  const totalItems = FALLBACK_DOCTORS.length;
  const totalpages = Math.max(1, Math.ceil(totalItems / pageSize));
  const startIndex = (pageNumber - 1) * pageSize;
  const pagedDoctors = FALLBACK_DOCTORS.slice(startIndex, startIndex + pageSize);

  return {
    data: {
      data: pagedDoctors,
      pageSize,
      pageNumber,
      totalItems,
      totalpages,
      totalPages: totalpages,
    },
    status: 200,
    isFallback: true,
    error: errorMsg,
  };
}
