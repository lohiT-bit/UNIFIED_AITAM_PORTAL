import { auth } from './firebaseConfig';

export interface EmailDispatchPayload {
  recipients: string[];
  subject: string;
  bodyText: string;
  bodyHtml?: string;
  category: 'Circular' | 'Event' | 'Exam' | 'Fee Reminder' | 'Deadline Reminder' | 'General';
  metadata?: Record<string, string>;
}

export interface EmailDispatchResult {
  ok: boolean;
  configured: boolean;
  status?: number;
  message: string;
}

export async function dispatchCampusEmails(
  payload: EmailDispatchPayload
): Promise<EmailDispatchResult> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in to dispatch emails.');
  }
  const token = await user.getIdToken();
  const response = await fetch('/api/email/dispatch', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await response.json().catch(() => ({}));
  return {
    ok: Boolean(response.ok && data?.ok),
    configured: Boolean(data?.configured),
    status: data?.status || response.status,
    message: data?.message || data?.error || `Dispatch returned HTTP ${response.status}.`,
  };
}

export async function requestEmailVerificationCode(
  email: string,
  displayName?: string
): Promise<{ sent: boolean; configured: boolean; message: string }> {
  const response = await fetch('/api/auth/send-code', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, displayName }),
  });
  const data = await response.json().catch(() => ({}));
  return {
    sent: Boolean(response.ok && data?.sent),
    configured: Boolean(data?.configured),
    message: data?.message || data?.error || `Could not send code (HTTP ${response.status}).`,
  };
}

export async function verifyEmailCode(
  email: string,
  code: string
): Promise<{ verified: boolean; message: string }> {
  const response = await fetch('/api/auth/verify-code', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, code }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data?.error || 'Verification failed.');
  }
  return {
    verified: Boolean(data?.verified),
    message: data?.message || 'Email verified.',
  };
}

export async function getServerHealth(): Promise<{
  ok: boolean;
  emailWebhookConfigured: boolean;
  geminiConfigured: boolean;
}> {
  const response = await fetch('/api/health');
  if (!response.ok) {
    return { ok: false, emailWebhookConfigured: false, geminiConfigured: false };
  }
  return response.json();
}
