import { auth } from './firebaseConfig';
import type { ExtractedCircular } from '../types/portal';

async function getBearerHeader(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) return {};
  const token = await user.getIdToken();
  return { Authorization: `Bearer ${token}` };
}

export async function extractCircularWithAI(params: {
  text?: string;
  fileBase64?: string;
  mimeType?: 'image/png' | 'image/jpeg' | 'image/webp' | 'application/pdf';
  fileName?: string;
}): Promise<ExtractedCircular> {
  const headers = {
    'Content-Type': 'application/json',
    ...(await getBearerHeader()),
  };
  const response = await fetch('/api/ai/read-circular', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data?.error || `Circular extraction failed (HTTP ${response.status}).`);
  }
  return data.extracted as ExtractedCircular;
}

export interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface CampusChatRequest {
  message: string;
  mode: 'visitor' | 'parent';
  preferredLanguage?: string;
  studentContext?: {
    name: string;
    rollNumber: string;
    department: string;
    year?: number;
    section?: string;
    regularClassroom?: string;
    attendancePercent?: number;
    feeDues?: number;
    feeDueDate?: string;
    currentDay: string;
    currentTime: string;
    scheduledNow?: string;
    todaySchedule?: string[];
  };
  campusContext?: {
    facilities?: string[];
    upcomingEvents?: string[];
    departments?: string[];
  };
  history?: ChatTurn[];
}

export interface CampusChatResponse {
  reply: string;
  language: string;
  langCode: string;
}

export async function sendCampusChat(payload: CampusChatRequest): Promise<CampusChatResponse> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(payload.mode === 'parent' ? await getBearerHeader() : {}),
  };
  const response = await fetch('/api/ai/chat', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data?.error || `Voice assistant request failed (HTTP ${response.status}).`);
  }
  return data as CampusChatResponse;
}
