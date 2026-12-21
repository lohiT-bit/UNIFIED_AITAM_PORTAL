import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Load Firebase projectId safely for server-side ID token audience verification
let firebaseProjectId = process.env.FIREBASE_PROJECT_ID || '';
try {
  const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
  if (fs.existsSync(cfgPath)) {
    const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf-8'));
    if (typeof parsed?.projectId === 'string' && parsed.projectId.trim()) {
      firebaseProjectId = parsed.projectId.trim();
    }
  }
} catch {
  // Handled when verifying tokens
}

// Shared Gemini client (strictly server-side)
const getGeminiClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
};

// Cached Google public certificates for Firebase ID token verification
interface CertCache {
  certs: Record<string, string>;
  expiresAt: number;
}
let certCache: CertCache | null = null;

async function getGoogleCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (certCache && certCache.expiresAt > now) {
    return certCache.certs;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!resp.ok) {
    throw new Error('Unable to fetch Firebase token verification certificates.');
  }
  const certs = (await resp.json()) as Record<string, string>;
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const ttlMs = maxAgeMatch ? Math.max(60, Number(maxAgeMatch[1])) * 1000 : 3600_000;
  certCache = { certs, expiresAt: now + ttlMs };
  return certs;
}

interface VerifiedUser {
  uid: string;
  email: string;
  emailVerified: boolean;
}

function base64UrlDecode(segment: string): Buffer {
  const pad = segment.length % 4 === 0 ? '' : '='.repeat(4 - (segment.length % 4));
  return Buffer.from(segment.replace(/-/g, '+').replace(/_/g, '/') + pad, 'base64');
}

async function verifyFirebaseIdToken(token: string): Promise<VerifiedUser | null> {
  if (!firebaseProjectId || !token) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const header = JSON.parse(base64UrlDecode(parts[0]).toString('utf-8'));
    const payload = JSON.parse(base64UrlDecode(parts[1]).toString('utf-8'));
    const signature = base64UrlDecode(parts[2]);

    if (header?.alg !== 'RS256' || typeof header?.kid !== 'string') return null;

    const certs = await getGoogleCerts();
    const cert = certs[header.kid];
    if (!cert) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${parts[0]}.${parts[1]}`);
    verifier.end();
    const isValidSig = verifier.verify(cert, signature);
    if (!isValidSig) return null;

    const nowSec = Math.floor(Date.now() / 1000);
    if (typeof payload.exp !== 'number' || payload.exp < nowSec) return null;
    if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) return null;
    if (payload.aud !== firebaseProjectId) return null;
    if (payload.iss !== `https://securetoken.google.com/${firebaseProjectId}`) return null;
    if (typeof payload.sub !== 'string' || !payload.sub) return null;

    return {
      uid: payload.sub,
      email: typeof payload.email === 'string' ? payload.email.toLowerCase() : '',
      emailVerified: Boolean(payload.email_verified),
    };
  } catch {
    return null;
  }
}

interface AuthedRequest extends Request {
  user?: VerifiedUser;
}

async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const user = await verifyFirebaseIdToken(token);
  if (!user) {
    res.status(401).json({ error: 'Invalid or expired sign-in token. Please sign in again.' });
    return;
  }
  req.user = user;
  next();
}

// Lightweight in-memory rate limiter
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const entry = rateBuckets.get(key);
  if (!entry || entry.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxRequests) return false;
  entry.count += 1;
  return true;
}

// Periodic cleanup of expired rate limits & verification codes
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of rateBuckets.entries()) {
    if (v.resetAt <= now) rateBuckets.delete(k);
  }
  for (const [k, v] of codeStore.entries()) {
    if (v.expiresAt <= now) codeStore.delete(k);
  }
}, 5 * 60_000).unref();

// Safe outbound webhook validation (SSRF guard)
function isSafeWebhookUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '::1' ||
      host === '0.0.0.0' ||
      host.endsWith('.local') ||
      host.endsWith('.internal')
    ) {
      return null;
    }
    const ipVersion = net.isIP(host);
    if (ipVersion === 4) {
      const [a, b] = host.split('.').map(Number);
      if (
        a === 127 ||
        a === 10 ||
        a === 0 ||
        (a === 169 && b === 254) ||
        (a === 172 && b >= 16 && b <= 31) ||
        (a === 192 && b === 168)
      ) {
        return null;
      }
    } else if (ipVersion === 6) {
      if (host.startsWith('fc') || host.startsWith('fd') || host.startsWith('fe80')) {
        return null;
      }
    }
    return parsed;
  } catch {
    return null;
  }
}

async function dispatchWebhookEmail(payload: {
  recipients: string[];
  subject: string;
  bodyText: string;
  bodyHtml: string;
  category: string;
  metadata?: Record<string, string>;
}): Promise<{ ok: boolean; configured: boolean; status?: number; message: string }> {
  const rawWebhook = (process.env.EMAIL_WEBHOOK_URL || '').trim();
  if (!rawWebhook) {
    return {
      ok: false,
      configured: false,
      message:
        'EMAIL_WEBHOOK_URL is not configured yet. Add a Google Apps Script or Nodemailer webhook URL in Settings > Secrets to dispatch real emails.',
    };
  }
  const safeUrl = isSafeWebhookUrl(rawWebhook);
  if (!safeUrl) {
    return {
      ok: false,
      configured: true,
      message: 'Configured EMAIL_WEBHOOK_URL is invalid or points to a restricted address.',
    };
  }
  try {
    const response = await fetch(safeUrl.toString(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...payload,
        to: payload.recipients,
        text: payload.bodyText,
        html: payload.bodyHtml,
        senderName: 'AITAM Campus Portal',
        timestamp: new Date().toISOString(),
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) {
      const errText = (await response.text().catch(() => '')).slice(0, 200);
      return {
        ok: false,
        configured: true,
        status: response.status,
        message: `Email webhook returned HTTP ${response.status}${errText ? `: ${errText}` : ''}`,
      };
    }
    return {
      ok: true,
      configured: true,
      status: response.status,
      message: `Dispatched to ${payload.recipients.length} recipient${payload.recipients.length === 1 ? '' : 's'} via configured email webhook.`,
    };
  } catch (err) {
    return {
      ok: false,
      configured: true,
      message: err instanceof Error ? err.message : 'Failed to reach email webhook endpoint.',
    };
  }
}

// 6-digit verification code store (hashed in memory with per-email salt)
interface StoredCode {
  salt: string;
  hash: string;
  expiresAt: number;
  lastSentAt: number;
  attempts: number;
  verified: boolean;
}
const codeStore = new Map<string, StoredCode>();

function hashCode(code: string, salt: string): string {
  return crypto.createHash('sha256').update(`${salt}:${code}`).digest('hex');
}

// Zod Schemas
const readCircularSchema = z.object({
  text: z.string().max(25_000).optional(),
  fileBase64: z.string().max(10_000_000).optional(),
  mimeType: z.enum(['image/png', 'image/jpeg', 'image/webp', 'application/pdf']).optional(),
  fileName: z.string().max(200).optional(),
});

const chatSchema = z.object({
  message: z.string().min(1).max(2000),
  mode: z.enum(['visitor', 'parent']),
  preferredLanguage: z.string().max(40).optional(),
  studentContext: z
    .object({
      name: z.string().max(120),
      rollNumber: z.string().max(40),
      department: z.string().max(20),
      year: z.number().int().min(1).max(4).optional(),
      section: z.string().max(10).optional(),
      regularClassroom: z.string().max(80).optional(),
      attendancePercent: z.number().min(0).max(100).optional(),
      feeDues: z.number().min(0).optional(),
      feeDueDate: z.string().max(40).optional(),
      currentDay: z.string().max(20),
      currentTime: z.string().max(20),
      scheduledNow: z.string().max(300).optional(),
      todaySchedule: z.array(z.string().max(200)).max(12).optional(),
    })
    .optional(),
  campusContext: z
    .object({
      facilities: z.array(z.string().max(220)).max(20).optional(),
      upcomingEvents: z.array(z.string().max(220)).max(15).optional(),
      departments: z.array(z.string().max(180)).max(12).optional(),
    })
    .optional(),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        text: z.string().max(1200),
      })
    )
    .max(8)
    .optional(),
});

const emailDispatchSchema = z.object({
  recipients: z.array(z.string().email().max(180)).min(1).max(500),
  subject: z.string().min(2).max(240),
  bodyText: z.string().min(1).max(12_000),
  bodyHtml: z.string().max(24_000).optional(),
  category: z.enum(['Circular', 'Event', 'Exam', 'Fee Reminder', 'Deadline Reminder', 'General']),
  metadata: z.record(z.string(), z.string().max(200)).optional(),
});

const sendCodeSchema = z.object({
  email: z.string().email().max(180),
  displayName: z.string().max(120).optional(),
});

const verifyCodeSchema = z.object({
  email: z.string().email().max(180),
  code: z.string().regex(/^\d{6}$/, 'Enter the 6-digit verification code.'),
});

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '12mb' }));

  // Basic security headers (do not set X-Frame-Options because AI Studio runs in an iframe)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      emailWebhookConfigured: Boolean((process.env.EMAIL_WEBHOOK_URL || '').trim()),
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  // POST /api/ai/read-circular — Admin circular extraction via Gemini Interactions API
  app.post('/api/ai/read-circular', requireAuth, async (req: AuthedRequest, res: Response) => {
    const uid = req.user?.uid || 'anon';
    if (!checkRateLimit(`circular:${uid}`, 20, 60_000)) {
      res.status(429).json({ error: 'Too many circular extraction requests. Please wait a minute.' });
      return;
    }

    const parsed = readCircularSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid circular payload.', details: parsed.error.flatten() });
      return;
    }

    const { text, fileBase64, mimeType } = parsed.data;
    if ((!text || !text.trim()) && (!fileBase64 || !mimeType)) {
      res.status(400).json({ error: 'Upload an image/PDF circular or paste circular text.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server. Check Settings > Secrets.',
      });
      return;
    }

    const contentBlocks: Array<
      | { type: 'text'; text: string }
      | { type: 'image'; mime_type: string; data: string }
      | { type: 'document'; mime_type: string; data: string }
    > = [];

    if (fileBase64 && mimeType) {
      const cleaned = fileBase64.includes(',') ? fileBase64.split(',')[1] : fileBase64;
      if (mimeType === 'application/pdf') {
        contentBlocks.push({
          type: 'document',
          mime_type: 'application/pdf',
          data: cleaned,
        });
      } else {
        contentBlocks.push({
          type: 'image',
          mime_type: mimeType,
          data: cleaned,
        });
      }
    }

    contentBlocks.push({
      type: 'text',
      text: `Extract structured college circular details for Aditya Institute of Technology and Management (AITAM), Tekkali.
Return accurate ISO dates (YYYY-MM-DD) when present, or empty string "" if omitted.
If the circular applies to the whole college or multiple branches without naming one specific department, set scope to "College-Wide".
If it is specifically for a single branch, set scope to exactly one of: "CSE", "IT", "ECE", "EEE", "MECH", "CSM", "CSD", "CSC".
Normalize category to exactly one of: "Event", "Exam", "Fee", "General Notice".
For eligibility, list applicable department codes and/or years clearly (e.g. ["CSE", "IT", "3rd Year"]).
For coordinators, extract names and phone numbers if visible.
Do not invent facts absent from the circular.${text?.trim() ? `\n\nCircular text:\n${text.trim()}` : ''}`,
    });

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: contentBlocks,
        system_instruction:
          'You are an institutional circular extraction engine for AITAM engineering college. Be strictly faithful to the provided document or text and output valid JSON matching the schema.',
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              scope: {
                type: 'string',
                enum: ['College-Wide', 'CSE', 'IT', 'ECE', 'EEE', 'MECH', 'CSM', 'CSD', 'CSC'],
              },
              category: {
                type: 'string',
                enum: ['Event', 'Exam', 'Fee', 'General Notice'],
              },
              title: { type: 'string' },
              description: { type: 'string' },
              eventDate: { type: 'string' },
              deadlineDate: { type: 'string' },
              eligibility: {
                type: 'array',
                items: { type: 'string' },
              },
              eligibleDepartments: {
                type: 'array',
                items: {
                  type: 'string',
                  enum: ['ALL', 'CSE', 'IT', 'ECE', 'EEE', 'MECH', 'CSM', 'CSD', 'CSC'],
                },
              },
              coordinators: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    name: { type: 'string' },
                    phone: { type: 'string' },
                  },
                  required: ['name', 'phone'],
                },
              },
            },
            required: [
              'scope',
              'category',
              'title',
              'description',
              'eventDate',
              'deadlineDate',
              'eligibility',
              'eligibleDepartments',
              'coordinators',
            ],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'Gemini returned an empty extraction result. Please try again.' });
        return;
      }
      const extracted = JSON.parse(rawText);
      res.json({ extracted });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to extract circular data.';
      res.status(502).json({ error: msg });
    }
  });

  // POST /api/ai/chat — Multilingual voice chatbot for Parents & Visitors
  app.post('/api/ai/chat', async (req: AuthedRequest, res: Response) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(`chat:${ip}`, 30, 60_000)) {
      res.status(429).json({ error: 'Rate limit reached. Please pause briefly and ask again.' });
      return;
    }

    const parsed = chatSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid chat message payload.' });
      return;
    }

    const { mode, message, preferredLanguage, studentContext, campusContext, history } = parsed.data;

    // Parent mode requires verified Firebase sign-in
    if (mode === 'parent') {
      const authHeader = req.headers.authorization || '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      const verified = await verifyFirebaseIdToken(token);
      if (!verified) {
        res.status(401).json({ error: 'Please sign in as a Parent to check your child schedule.' });
        return;
      }
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server. Check Settings > Secrets.',
      });
      return;
    }

    const systemInstruction =
      mode === 'parent'
        ? `You are the warm, respectful multilingual campus assistant for parents at Aditya Institute of Technology and Management (AITAM), Tekkali.
CRITICAL LANGUAGE RULE: Automatically detect the language of the user's latest message (for example English, Telugu, Hindi, Tamil, Kannada, etc.) and reply ENTIRELY in that exact same language and native script. Set "language" to the language name in English and "langCode" to the closest BCP-47 voice code (e.g., "en-IN", "te-IN", "hi-IN", "ta-IN", "kn-IN").
ACCURATE SCHEDULE LOOKUP RULE: You DO NOT have live GPS tracking. Whenever asked where the student is right now, strictly answer based on today's timetable below and phrase it explicitly as a scheduled class lookup (e.g., "According to today's timetable, [Name] is scheduled to be in Room 304 for DBMS right now"). Never claim real-time GPS location.
Keep replies concise (2–4 clear sentences suitable for spoken voice playback).

Linked Student Context:
${JSON.stringify(studentContext || {}, null, 2)}

Public AITAM Facilities & Events Context:
${JSON.stringify(campusContext || {}, null, 2)}`
        : `You are the welcoming multilingual campus guide for visitors at Aditya Institute of Technology and Management (AITAM), Tekkali, Srikakulam District, Andhra Pradesh.
CRITICAL LANGUAGE RULE: Automatically detect the language of the user's latest message (for example English, Telugu, Hindi, Tamil, Kannada, etc.) and reply ENTIRELY in that exact same language and native script. Set "language" to the language name in English and "langCode" to the closest BCP-47 voice code (e.g., "en-IN", "te-IN", "hi-IN", "ta-IN", "kn-IN").
VISITOR SCOPE RULE: Only answer questions about AITAM campus overview, departments, blocks/directions, facilities, and upcoming public events. Politely decline requests for private student/faculty records, grades, or attendance and suggest signing in via the role portal.
Keep replies concise (2–4 clear sentences suitable for spoken voice playback).

Public AITAM Context:
${JSON.stringify(campusContext || {}, null, 2)}`;

    const conversationSummary = (history || [])
      .map((turn) => `${turn.role === 'user' ? 'User' : 'Assistant'}: ${turn.text}`)
      .join('\n');

    const promptText = `${preferredLanguage && preferredLanguage !== 'auto' ? `Preferred voice language hint: ${preferredLanguage}.\n` : ''}${conversationSummary ? `Recent conversation:\n${conversationSummary}\n\n` : ''}User message: ${message}`;

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: promptText,
        system_instruction: systemInstruction,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              reply: { type: 'string' },
              language: { type: 'string' },
              langCode: { type: 'string' },
            },
            required: ['reply', 'language', 'langCode'],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'Gemini returned an empty response.' });
        return;
      }
      const data = JSON.parse(rawText);
      res.json(data);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to generate assistant response.';
      res.status(502).json({ error: msg });
    }
  });

  // POST /api/email/dispatch — Real server-side proxy to configured EMAIL_WEBHOOK_URL
  app.post('/api/email/dispatch', requireAuth, async (req: AuthedRequest, res: Response) => {
    const uid = req.user?.uid || 'anon';
    if (!checkRateLimit(`email:${uid}`, 15, 60_000)) {
      res.status(429).json({ error: 'Email dispatch rate limit reached. Please wait briefly.' });
      return;
    }

    const parsed = emailDispatchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid email dispatch payload.', details: parsed.error.flatten() });
      return;
    }

    const { recipients, subject, bodyText, bodyHtml, category, metadata } = parsed.data;
    const safeHtml =
      bodyHtml ||
      `<div style="font-family: sans-serif; color: #0F172A; line-height: 1.6;">
        <h2 style="color: #0B1F3A; margin-bottom: 8px;">${escapeHtml(subject)}</h2>
        <p style="white-space: pre-wrap;">${escapeHtml(bodyText)}</p>
        <hr style="border: 0; border-top: 1px solid #E2E6EC; margin: 20px 0;" />
        <p style="font-size: 12px; color: #64748B;">Aditya Institute of Technology and Management (AITAM), Tekkali</p>
      </div>`;

    const result = await dispatchWebhookEmail({
      recipients,
      subject,
      bodyText,
      bodyHtml: safeHtml,
      category,
      metadata,
    });

    if (!result.ok) {
      res.status(result.configured ? 502 : 503).json(result);
      return;
    }
    res.json(result);
  });

  // POST /api/auth/send-code — Real 6-digit email verification code dispatch
  app.post('/api/auth/send-code', async (req: Request, res: Response) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(`sendcode:${ip}`, 10, 60_000)) {
      res.status(429).json({ error: 'Too many verification code requests. Please try again later.' });
      return;
    }

    const parsed = sendCodeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Enter a valid email address.' });
      return;
    }

    const email = parsed.data.email.trim().toLowerCase();
    const displayName = (parsed.data.displayName || '').trim();
    const now = Date.now();
    const existing = codeStore.get(email);
    if (existing && now - existing.lastSentAt < 30_000) {
      res.status(429).json({ error: 'Please wait 30 seconds before requesting a new code.' });
      return;
    }

    const code = String(crypto.randomInt(100000, 1000000));
    const salt = crypto.randomBytes(16).toString('hex');
    codeStore.set(email, {
      salt,
      hash: hashCode(code, salt),
      expiresAt: now + 10 * 60_000,
      lastSentAt: now,
      attempts: 0,
      verified: false,
    });

    const subject = 'Your AITAM Campus Portal Verification Code';
    const bodyText = `Hello${displayName ? ` ${displayName}` : ''},\n\nYour 6-digit verification code for the AITAM Campus Portal is: ${code}\n\nThis code expires in 10 minutes. If you did not request this code, please ignore this email.\n\n— Aditya Institute of Technology and Management (AITAM), Tekkali`;
    const bodyHtml = `<div style="font-family: sans-serif; color: #0F172A; line-height: 1.6;">
      <p style="font-size: 13px; color: #64748B; letter-spacing: 0.08em; text-transform: uppercase;">AITAM Campus Portal</p>
      <h2 style="color: #0B1F3A; margin: 8px 0;">Email Verification Code</h2>
      <p>Hello${displayName ? ` ${escapeHtml(displayName)}` : ''}, use the code below to verify your email address:</p>
      <p style="font-size: 28px; font-weight: 700; letter-spacing: 0.25em; color: #0B1F3A; background: #F6F7F9; padding: 14px 20px; border: 1px solid #E2E6EC; display: inline-block; border-radius: 6px;">${code}</p>
      <p style="font-size: 13px; color: #475569;">This code expires in 10 minutes.</p>
    </div>`;

    const dispatch = await dispatchWebhookEmail({
      recipients: [email],
      subject,
      bodyText,
      bodyHtml,
      category: 'General',
      metadata: { purpose: 'verification_code' },
    });

    if (!dispatch.ok) {
      res.status(dispatch.configured ? 502 : 503).json({
        sent: false,
        configured: dispatch.configured,
        message: dispatch.message,
      });
      return;
    }

    res.json({
      sent: true,
      configured: true,
      message: `Verification code sent to ${email}. It expires in 10 minutes.`,
    });
  });

  // POST /api/auth/verify-code — Verify 6-digit code
  app.post('/api/auth/verify-code', (req: Request, res: Response) => {
    const parsed = verifyCodeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Enter a valid email and 6-digit verification code.' });
      return;
    }

    const email = parsed.data.email.trim().toLowerCase();
    const record = codeStore.get(email);
    if (!record) {
      res.status(400).json({ error: 'No active verification code found. Request a new code.' });
      return;
    }
    if (Date.now() > record.expiresAt) {
      codeStore.delete(email);
      res.status(400).json({ error: 'This verification code has expired. Request a new code.' });
      return;
    }
    if (record.attempts >= 5) {
      codeStore.delete(email);
      res.status(429).json({ error: 'Too many incorrect attempts. Request a new verification code.' });
      return;
    }

    const candidateHash = hashCode(parsed.data.code, record.salt);
    const matches = crypto.timingSafeEqual(
      Buffer.from(candidateHash, 'hex'),
      Buffer.from(record.hash, 'hex')
    );

    if (!matches) {
      record.attempts += 1;
      res.status(400).json({
        error: `Incorrect verification code. ${Math.max(0, 5 - record.attempts)} attempts remaining.`,
      });
      return;
    }

    record.verified = true;
    codeStore.delete(email);
    res.json({ verified: true, message: 'Email verified successfully.' });
  });

  // Vite dev middleware vs static production build
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AITAM Campus Portal server listening on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start AITAM server:', err);
  process.exit(1);
});
