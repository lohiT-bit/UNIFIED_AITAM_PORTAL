import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Database,
  FileText,
  Mail,
  Send,
  Sparkles,
  Upload,
  Users,
} from 'lucide-react';
import {
  DEPARTMENT_CODES,
  type CircularCategory,
  type CircularScope,
  type EventRecord,
  type ExtractedCircular,
  type FacultyRecord,
  type NoticeRecord,
  type StudentRecord,
} from '../../types/portal';
import { extractCircularWithAI } from '../../services/geminiService';
import { dispatchCampusEmails, getServerHealth } from '../../services/emailService';
import {
  adminUpdateFacultyDesignation,
  publishApprovedCircular,
  queryEligibleStudentsForCircular,
  seedDatabaseByAdmin,
} from '../../services/firestoreService';
import { formatCountdownLabel, formatShortDate, isEventArchived } from '../../utils/dates';

interface AdminConsoleViewProps {
  adminUid: string;
  adminName: string;
  isSeeded: boolean;
  students: StudentRecord[];
  faculty: FacultyRecord[];
  events: EventRecord[];
  notices: NoticeRecord[];
  onRefreshAll: () => Promise<void>;
}

const SAMPLE_CIRCULAR_TEXT = `ADITYA INSTITUTE OF TECHNOLOGY AND MANAGEMENT (AITAM), TEKKALI
DEPARTMENT OF COMPUTER SCIENCE & ENGINEERING
Circular Ref: AITAM/CSE/2026/118

Subject: National-Level Agentic Web Workshop & Mini-Hackathon

All 3rd Year and 4th Year CSE, IT, and CSM students are invited to participate in a two-day practical workshop on building reliable AI-assisted web systems.
Event Date: 2026-12-29
Registration Deadline: 2026-12-26
Venue: Block D Cloud Computing Lab & Main Auditorium

Faculty Coordinator: Prof. Madhavi Latha K. (+91 94401 33289)
Student Coordinator: Ananya Reddy (+91 99123 44510)`;

export function AdminConsoleView({
  adminUid,
  adminName,
  isSeeded,
  students,
  faculty,
  events,
  notices,
  onRefreshAll,
}: AdminConsoleViewProps) {
  const [tab, setTab] = useState<'circular' | 'deadlines' | 'faculty' | 'database'>('circular');
  const [health, setHealth] = useState<{
    emailWebhookConfigured: boolean;
    geminiConfigured: boolean;
  } | null>(null);

  // AI Circular Reader state machine
  const [circularText, setCircularText] = useState('');
  const [uploadedFile, setUploadedFile] = useState<{
    name: string;
    mimeType: 'image/png' | 'image/jpeg' | 'image/webp' | 'application/pdf';
    base64: string;
  } | null>(null);
  const [stage, setStage] = useState<'idle' | 'extracting' | 'review' | 'publishing' | 'published'>('idle');
  const [draft, setDraft] = useState<ExtractedCircular | null>(null);
  const [eligibleStudents, setEligibleStudents] = useState<StudentRecord[]>([]);
  const [circularError, setCircularError] = useState('');
  const [publishResult, setPublishResult] = useState<{
    noticeId: string;
    eventId?: string;
    emailOutcome: { ok: boolean; configured: boolean; message: string };
  } | null>(null);

  // Deadline reminder dispatch state
  const [reminderFeedback, setReminderFeedback] = useState<Record<string, { ok: boolean; text: string }>>({});
  const [sendingReminderId, setSendingReminderId] = useState<string | null>(null);

  // Faculty designation editor
  const [designationEdits, setDesignationEdits] = useState<Record<string, string>>({});
  const [savingFacId, setSavingFacId] = useState<string | null>(null);
  const [facFeedback, setFacFeedback] = useState('');

  // Seed DB state
  const [seeding, setSeeding] = useState(false);
  const [seedOutcome, setSeedOutcome] = useState('');

  useEffect(() => {
    getServerHealth()
      .then((h) =>
        setHealth({
          emailWebhookConfigured: h.emailWebhookConfigured,
          geminiConfigured: h.geminiConfigured,
        })
      )
      .catch(() => {});
  }, []);

  // Re-query eligible students whenever Admin edits scope in Review stage
  useEffect(() => {
    if (stage !== 'review' || !draft) return;
    let active = true;
    queryEligibleStudentsForCircular(draft.scope, draft.eligibleDepartments)
      .then((list) => {
        if (active) setEligibleStudents(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [stage, draft?.scope, draft?.eligibleDepartments.join(',')]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const allowed: Array<'image/png' | 'image/jpeg' | 'image/webp' | 'application/pdf'> = [
      'image/png',
      'image/jpeg',
      'image/webp',
      'application/pdf',
    ];
    if (!allowed.includes(file.type as typeof allowed[number])) {
      setCircularError('Please upload a PNG, JPG, WEBP image or a PDF circular.');
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      setCircularError('File size must be under 6 MB.');
      return;
    }
    setCircularError('');
    const reader = new FileReader();
    reader.onload = () => {
      setUploadedFile({
        name: file.name,
        mimeType: file.type as typeof allowed[number],
        base64: String(reader.result),
      });
    };
    reader.readAsDataURL(file);
  };

  const handleExtractCircular = async () => {
    setCircularError('');
    setPublishResult(null);
    if (!circularText.trim() && !uploadedFile) {
      setCircularError('Upload a circular image/PDF or paste circular text first.');
      return;
    }
    setStage('extracting');
    try {
      const extracted = await extractCircularWithAI({
        text: circularText.trim() || undefined,
        fileBase64: uploadedFile?.base64,
        mimeType: uploadedFile?.mimeType,
        fileName: uploadedFile?.name,
      });
      setDraft(extracted);
      setStage('review');
    } catch (err) {
      setCircularError(err instanceof Error ? err.message : 'AI extraction failed.');
      setStage('idle');
    }
  };

  const handleApproveAndPublish = async () => {
    if (!draft) return;
    setCircularError('');
    setStage('publishing');
    try {
      const saved = await publishApprovedCircular(draft, adminUid, adminName);
      const recipients = eligibleStudents.map((s) => s.email).filter(Boolean);

      let emailOutcome: { ok: boolean; configured: boolean; message: string };
      if (recipients.length === 0) {
        emailOutcome = {
          ok: false,
          configured: Boolean(health?.emailWebhookConfigured),
          message:
            'Update published to Firestore. No matching student email addresses were found in Firestore to email.',
        };
      } else {
        const subject = `[AITAM · ${draft.scope}] ${draft.title}`;
        const bodyText = `${draft.title}\n\nCategory: ${draft.category}\nScope: ${draft.scope}\nEvent Date: ${draft.eventDate || 'TBA'}\nDeadline: ${draft.deadlineDate || '—'}\nEligibility: ${draft.eligibility.join(', ') || 'All'}\n\n${draft.description}\n\nCoordinators: ${draft.coordinators.map((c) => `${c.name}${c.phone ? ` (${c.phone})` : ''}`).join(', ') || 'See department office'}`;
        emailOutcome = await dispatchCampusEmails({
          recipients,
          subject,
          bodyText,
          category: draft.category === 'Fee' ? 'Fee Reminder' : draft.category === 'Exam' ? 'Exam' : draft.category === 'Event' ? 'Event' : 'Circular',
          metadata: {
            scope: draft.scope,
            noticeId: saved.noticeId,
          },
        });
      }

      setPublishResult({ ...saved, emailOutcome });
      setStage('published');
      await onRefreshAll();
    } catch (err) {
      setCircularError(err instanceof Error ? err.message : 'Failed to publish circular.');
      setStage('review');
    }
  };

  const feeStudents = useMemo(
    () => students.filter((s) => s.feeDues > 0),
    [students]
  );

  const upcomingNoticesAndEvents = useMemo(() => {
    const items: Array<{ id: string; title: string; date: string; scope: string; kind: string }> = [];
    notices.forEach((n) => {
      if (n.deadlineDate || n.eventDate) {
        items.push({
          id: `notice-${n.id}`,
          title: n.title,
          date: n.deadlineDate || n.eventDate || '',
          scope: n.scope,
          kind: n.category,
        });
      }
    });
    events.forEach((e) => {
      if (!isEventArchived(e) && (e.deadlineDate || e.eventDate)) {
        items.push({
          id: `event-${e.id}`,
          title: e.title,
          date: e.deadlineDate || e.eventDate,
          scope: e.scope,
          kind: e.category,
        });
      }
    });
    return items.sort((a, b) => a.date.localeCompare(b.date));
  }, [notices, events]);

  const handleSendDeadlineReminder = async (
    key: string,
    recipients: string[],
    subject: string,
    bodyText: string,
    category: 'Exam' | 'Event' | 'Fee Reminder' | 'Deadline Reminder'
  ) => {
    if (recipients.length === 0) {
      setReminderFeedback((p) => ({
        ...p,
        [key]: { ok: false, text: 'No matching email addresses in Firestore.' },
      }));
      return;
    }
    setSendingReminderId(key);
    try {
      const res = await dispatchCampusEmails({
        recipients,
        subject,
        bodyText,
        category,
      });
      setReminderFeedback((p) => ({
        ...p,
        [key]: { ok: res.ok, text: res.message },
      }));
    } catch (err) {
      setReminderFeedback((p) => ({
        ...p,
        [key]: { ok: false, text: err instanceof Error ? err.message : 'Dispatch error.' },
      }));
    } finally {
      setSendingReminderId(null);
    }
  };

  const handleSaveDesignation = async (member: FacultyRecord) => {
    const nextVal = (designationEdits[member.id] ?? member.designation).trim();
    if (!nextVal) return;
    setSavingFacId(member.id);
    setFacFeedback('');
    try {
      await adminUpdateFacultyDesignation(member.id, nextVal);
      setFacFeedback(`Updated ${member.name}'s designation to "${nextVal}".`);
      await onRefreshAll();
    } finally {
      setSavingFacId(null);
    }
  };

  const handleSeedDatabase = async () => {
    setSeeding(true);
    setSeedOutcome('');
    try {
      const result = await seedDatabaseByAdmin();
      const summary = Object.entries(result.counts)
        .map(([k, v]) => `${v} ${k}`)
        .join(', ');
      setSeedOutcome(`Seeded Firestore successfully: ${summary}.`);
      await onRefreshAll();
    } catch (err) {
      setSeedOutcome(err instanceof Error ? err.message : 'Seeding failed.');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E2E6EC]">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-[#C27803] mb-1.5">
            Administration Console
          </p>
          <h2 className="font-serif text-3xl font-semibold text-[#0B1F3A]">
            AITAM Admin Control Panel
          </h2>
        </div>
        <div className="text-xs text-[#475569] space-y-0.5 md:text-right">
          <div>
            AI Extractor:{' '}
            <strong className={health?.geminiConfigured ? 'text-green-700' : 'text-[#B45309]'}>
              {health?.geminiConfigured ? 'Ready' : 'Pending GEMINI_API_KEY'}
            </strong>
          </div>
          <div>
            Email Webhook:{' '}
            <strong className={health?.emailWebhookConfigured ? 'text-green-700' : 'text-[#B45309]'}>
              {health?.emailWebhookConfigured ? 'Configured' : 'Set EMAIL_WEBHOOK_URL in Secrets'}
            </strong>
          </div>
        </div>
      </div>

      {/* Admin Tabs */}
      <div className="flex flex-wrap gap-1 p-1 bg-[#F6F7F9] border border-[#E2E6EC] rounded-lg w-fit">
        {[
          { id: 'circular', label: 'AI Circular Reader' },
          { id: 'deadlines', label: 'Deadline Reminders' },
          { id: 'faculty', label: 'Faculty Designations' },
          { id: 'database', label: 'Seed Campus Data' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as typeof tab)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === t.id
                ? 'bg-[#0B1F3A] text-white'
                : 'text-[#475569] hover:text-[#0B1F3A]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: AI Circular Reader (Human-in-the-Loop) */}
      {tab === 'circular' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Input Column */}
          <div className="lg:col-span-5 bg-white border border-[#E2E6EC] rounded-lg p-6 space-y-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-serif text-xl font-semibold text-[#0B1F3A]">
                  Upload or Paste Circular
                </h3>
                <p className="text-xs text-[#64748B] mt-1">
                  Gemini extracts structured JSON for human review. Nothing publishes automatically.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCircularText(SAMPLE_CIRCULAR_TEXT);
                  setUploadedFile(null);
                  setCircularError('');
                }}
                className="text-xs font-medium text-[#C27803] hover:text-[#0B1F3A] whitespace-nowrap cursor-pointer"
              >
                Load sample
              </button>
            </div>

            {circularError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-800">
                {circularError}
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1.5">
                Upload Image or PDF Circular
              </label>
              <label className="flex flex-col items-center justify-center p-5 border border-dashed border-[#CBD5E1] rounded-md bg-[#F6F7F9] hover:border-[#0B1F3A] transition-colors cursor-pointer text-center">
                <Upload className="w-5 h-5 text-[#0B1F3A] mb-1.5" />
                <span className="text-xs font-medium text-[#0B1F3A]">
                  {uploadedFile ? uploadedFile.name : 'Choose JPG, PNG, WEBP, or PDF'}
                </span>
                <span className="text-[11px] text-[#64748B] mt-0.5">Maximum 6 MB</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,application/pdf"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1.5">
                Or Paste Circular Text
              </label>
              <textarea
                rows={7}
                value={circularText}
                onChange={(e) => setCircularText(e.target.value)}
                placeholder="Paste official circular notice text here..."
                className="w-full px-3 py-2 text-xs leading-relaxed border border-[#CBD5E1] rounded-md focus:border-[#0B1F3A] focus:outline-none"
              />
            </div>

            <button
              type="button"
              disabled={stage === 'extracting' || stage === 'publishing'}
              onClick={handleExtractCircular}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#0B1F3A] rounded-md hover:bg-[#132E54] transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <Sparkles className="w-4 h-4 text-[#FCD34D]" />
              {stage === 'extracting' ? 'Extracting structured details...' : 'Analyze Circular with AI'}
            </button>
          </div>

          {/* Human-in-the-Loop Editable Preview Column */}
          <div className="lg:col-span-7 bg-white border border-[#E2E6EC] rounded-lg p-6">
            {stage === 'idle' && (
              <div className="py-14 text-center space-y-2">
                <FileText className="w-8 h-8 text-[#94A3B8] mx-auto" strokeWidth={1.5} />
                <h3 className="font-serif text-lg font-semibold text-[#0B1F3A]">
                  Awaiting circular review
                </h3>
                <p className="text-xs text-[#64748B] max-w-sm mx-auto leading-relaxed">
                  Analyze a circular on the left to generate an editable preview card and inspect the exact list of eligible student emails before publishing.
                </p>
              </div>
            )}

            {stage === 'extracting' && (
              <div className="py-16 text-center text-sm text-[#475569]">
                Extracting scope, dates, eligibility, and coordinator details...
              </div>
            )}

            {(stage === 'review' || stage === 'publishing') && draft && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#E2E6EC]">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#C27803]">
                      Human-in-the-Loop Review
                    </p>
                    <h3 className="font-serif text-xl font-semibold text-[#0B1F3A]">
                      Edit &amp; Approve Before Publishing
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setDraft(null);
                      setStage('idle');
                    }}
                    className="text-xs text-[#64748B] hover:text-[#0B1F3A] cursor-pointer"
                  >
                    Discard
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1">Scope</label>
                    <select
                      value={draft.scope}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          scope: e.target.value as CircularScope,
                          eligibleDepartments:
                            e.target.value === 'College-Wide' ? ['ALL'] : [e.target.value],
                        })
                      }
                      className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md bg-white focus:border-[#0B1F3A] focus:outline-none"
                    >
                      <option value="College-Wide">College-Wide</option>
                      {DEPARTMENT_CODES.map((c) => (
                        <option key={c} value={c}>
                          {c} Department Only
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1">Category</label>
                    <select
                      value={draft.category}
                      onChange={(e) =>
                        setDraft({ ...draft, category: e.target.value as CircularCategory })
                      }
                      className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md bg-white focus:border-[#0B1F3A] focus:outline-none"
                    >
                      <option value="Event">Event</option>
                      <option value="Exam">Exam</option>
                      <option value="Fee">Fee</option>
                      <option value="General Notice">General Notice</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Title</label>
                  <input
                    type="text"
                    value={draft.title}
                    onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:border-[#0B1F3A] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Description</label>
                  <textarea
                    rows={3}
                    value={draft.description}
                    onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:border-[#0B1F3A] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1">
                      Event Date (YYYY-MM-DD)
                    </label>
                    <input
                      type="date"
                      value={draft.eventDate}
                      onChange={(e) => setDraft({ ...draft, eventDate: e.target.value })}
                      className="w-full px-3 py-2 text-sm font-mono border border-[#CBD5E1] rounded-md focus:border-[#0B1F3A] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1">
                      Deadline Date (YYYY-MM-DD)
                    </label>
                    <input
                      type="date"
                      value={draft.deadlineDate}
                      onChange={(e) => setDraft({ ...draft, deadlineDate: e.target.value })}
                      className="w-full px-3 py-2 text-sm font-mono border border-[#CBD5E1] rounded-md focus:border-[#0B1F3A] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Live Notice / Event Slide Preview */}
                <div className="p-4 bg-[#F6F7F9] border border-[#E2E6EC] rounded-lg">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-[#64748B] mb-2">
                    Generated Preview Card ({draft.scope})
                  </p>
                  <div className="bg-white border border-[#E2E6EC] rounded-md p-4">
                    <div className="flex items-center gap-2 text-xs text-[#64748B] mb-1">
                      <span className="font-semibold text-[#C27803]">{draft.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{draft.scope}</span>
                    </div>
                    <h4 className="font-serif text-lg font-semibold text-[#0B1F3A] mb-1">
                      {draft.title}
                    </h4>
                    <p className="text-xs text-[#475569] leading-relaxed mb-2">
                      {draft.description}
                    </p>
                    <div className="text-[11px] font-mono text-[#64748B] tabular-nums">
                      Event: {formatShortDate(draft.eventDate)} · Deadline: {formatShortDate(draft.deadlineDate)}
                    </div>
                  </div>
                </div>

                {/* Eligible Student Emails Preview */}
                <div className="p-4 border border-[#E2E6EC] rounded-lg space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#0B1F3A] inline-flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5" />
                      Eligible Student Recipients ({eligibleStudents.length})
                    </span>
                    <span className="text-[#64748B]">Queried live from Firestore</span>
                  </div>
                  {eligibleStudents.length === 0 ? (
                    <p className="text-xs text-[#64748B]">
                      No students found in Firestore matching {draft.scope}. Use &ldquo;Seed Campus Data&rdquo; to populate sample students.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs font-mono text-[#334155]">
                      {eligibleStudents.map((s) => (
                        <span key={s.id}>{s.email}</span>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  disabled={stage === 'publishing'}
                  onClick={handleApproveAndPublish}
                  className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#0B1F3A] rounded-md hover:bg-[#132E54] transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#FCD34D]" />
                  {stage === 'publishing'
                    ? 'Publishing to Firestore & Dispatching Emails...'
                    : 'Approve & Publish'}
                </button>
              </div>
            )}

            {stage === 'published' && publishResult && (
              <div className="py-6 space-y-4">
                <div className="flex items-center gap-2 text-green-700 font-semibold text-sm">
                  <CheckCircle2 className="w-5 h-5" />
                  Published live to Firestore ({publishResult.eventId ? 'Events & Notices' : 'Notices'})
                </div>
                <div
                  className={`p-4 rounded-md border text-xs leading-relaxed ${
                    publishResult.emailOutcome.ok
                      ? 'bg-green-50 border-green-200 text-green-800'
                      : 'bg-amber-50 border-amber-200 text-[#92400E]'
                  }`}
                >
                  <p className="font-semibold mb-1">Email Webhook Dispatch Response:</p>
                  <p>{publishResult.emailOutcome.message}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDraft(null);
                    setStage('idle');
                    setCircularText('');
                    setUploadedFile(null);
                    setPublishResult(null);
                  }}
                  className="px-4 py-2 text-xs font-semibold bg-[#0B1F3A] text-white rounded-md hover:bg-[#132E54] cursor-pointer"
                >
                  Process Another Circular
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Deadline Checker & Reminder Dispatch */}
      {tab === 'deadlines' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-[#E2E6EC] rounded-lg p-6 space-y-4">
            <h3 className="font-serif text-xl font-semibold text-[#0B1F3A]">
              Exam &amp; Event Deadlines (Students)
            </h3>
            <ul className="divide-y divide-[#E2E6EC]">
              {upcomingNoticesAndEvents.map((item) => {
                const cd = formatCountdownLabel(item.date);
                const matchingEmails = students
                  .filter((s) => item.scope === 'College-Wide' || s.department === item.scope)
                  .map((s) => s.email);
                const fb = reminderFeedback[item.id];
                return (
                  <li key={item.id} className="py-4 first:pt-0 last:pb-0 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs text-[#64748B]">
                          {item.kind} · {item.scope} · {formatShortDate(item.date)}
                        </p>
                        <p className="text-sm font-medium text-[#0B1F3A]">{item.title}</p>
                      </div>
                      {cd && (
                        <span className="text-xs font-mono font-semibold text-[#B45309] whitespace-nowrap tabular-nums">
                          {cd.label}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-[#64748B] tabular-nums">
                        {matchingEmails.length} student email(s)
                      </span>
                      <button
                        disabled={sendingReminderId === item.id}
                        onClick={() =>
                          handleSendDeadlineReminder(
                            item.id,
                            matchingEmails,
                            `[Reminder] ${item.title}`,
                            `Dear Student,\n\nReminder for upcoming ${item.kind}: ${item.title}.\nDate / Deadline: ${formatShortDate(item.date)}.\nScope: ${item.scope}.\n\n— AITAM Campus Portal`,
                            item.kind === 'Exam' ? 'Exam' : 'Deadline Reminder'
                          )
                        }
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B1F3A] hover:text-[#C27803] cursor-pointer disabled:opacity-50"
                      >
                        <Send className="w-3.5 h-3.5" />
                        {sendingReminderId === item.id ? 'Sending...' : 'Send Reminder Emails'}
                      </button>
                    </div>
                    {fb && (
                      <p className={`text-[11px] ${fb.ok ? 'text-green-700' : 'text-[#B45309]'}`}>
                        {fb.text}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="bg-white border border-[#E2E6EC] rounded-lg p-6 space-y-4">
            <h3 className="font-serif text-xl font-semibold text-[#0B1F3A]">
              Fee Due Reminders (Parents)
            </h3>
            {feeStudents.length === 0 ? (
              <p className="text-sm text-[#64748B]">No pending student fee balances recorded.</p>
            ) : (
              <ul className="divide-y divide-[#E2E6EC]">
                {feeStudents.map((s) => {
                  const key = `fee-${s.id}`;
                  const fb = reminderFeedback[key];
                  return (
                    <li key={s.id} className="py-4 first:pt-0 last:pb-0 space-y-2">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-sm font-medium text-[#0B1F3A]">
                            {s.name} ({s.rollNumber})
                          </p>
                          <p className="text-xs text-[#64748B] font-mono">
                            Parent: {s.parentEmail}
                          </p>
                        </div>
                        <div className="text-right font-mono tabular-nums">
                          <div className="text-sm font-semibold text-[#B45309]">
                            ₹{s.feeDues.toLocaleString('en-IN')}
                          </div>
                          {s.feeDueDate && (
                            <div className="text-[11px] text-[#64748B]">
                              Due {formatShortDate(s.feeDueDate)}
                            </div>
                          )}
                        </div>
                      </div>
                      <button
                        disabled={sendingReminderId === key}
                        onClick={() =>
                          handleSendDeadlineReminder(
                            key,
                            [s.parentEmail],
                            `[AITAM Fee Reminder] Pending dues for ${s.name} (${s.rollNumber})`,
                            `Dear ${s.parentName},\n\nThis is a reminder that ₹${s.feeDues.toLocaleString('en-IN')} is pending for ${s.name} (${s.rollNumber}, ${s.department})${s.feeDueDate ? `, due by ${formatShortDate(s.feeDueDate)}` : ''}.\n\nPlease clear the dues via the AITAM Accounts Counter or portal payment guide.\n\n— AITAM Accounts Office`,
                            'Fee Reminder'
                          )
                        }
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B1F3A] hover:text-[#C27803] cursor-pointer disabled:opacity-50"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        {sendingReminderId === key ? 'Sending...' : 'Email Parent Reminder'}
                      </button>
                      {fb && (
                        <p className={`text-[11px] ${fb.ok ? 'text-green-700' : 'text-[#B45309]'}`}>
                          {fb.text}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: Faculty Designations (Admin-only control) */}
      {tab === 'faculty' && (
        <div className="bg-white border border-[#E2E6EC] rounded-lg p-6 space-y-4">
          <div>
            <h3 className="font-serif text-xl font-semibold text-[#0B1F3A]">
              Manage Faculty Designations
            </h3>
            <p className="text-xs text-[#64748B] mt-0.5">
              Designations are locked on Faculty self-profiles and enforced strictly at the Firestore security-rule level.
            </p>
          </div>
          {facFeedback && (
            <p className="p-3 bg-green-50 border border-green-200 rounded text-xs text-green-800">
              {facFeedback}
            </p>
          )}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#E2E6EC] text-xs text-[#64748B]">
                  <th className="py-2.5 pr-4 font-medium">Faculty Member</th>
                  <th className="py-2.5 pr-4 font-medium">Department</th>
                  <th className="py-2.5 pr-4 font-medium">Designation</th>
                  <th className="py-2.5 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {faculty.map((member) => (
                  <tr key={member.id}>
                    <td className="py-3 pr-4">
                      <div className="font-medium text-[#0B1F3A]">{member.name}</div>
                      <div className="text-xs text-[#64748B] font-mono">{member.email}</div>
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs">{member.department}</td>
                    <td className="py-3 pr-4">
                      <input
                        type="text"
                        value={designationEdits[member.id] ?? member.designation}
                        onChange={(e) =>
                          setDesignationEdits((p) => ({ ...p, [member.id]: e.target.value }))
                        }
                        className="w-full max-w-xs px-2.5 py-1.5 text-xs border border-[#CBD5E1] rounded-md focus:border-[#0B1F3A] focus:outline-none"
                      />
                    </td>
                    <td className="py-3 text-right">
                      <button
                        disabled={savingFacId === member.id}
                        onClick={() => handleSaveDesignation(member)}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0B1F3A] rounded hover:bg-[#132E54] cursor-pointer disabled:opacity-50"
                      >
                        {savingFacId === member.id ? 'Saving...' : 'Update'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: Seed Campus Data */}
      {tab === 'database' && (
        <div className="bg-white border border-[#E2E6EC] rounded-lg p-6 sm:p-8 max-w-2xl space-y-5">
          <div className="flex items-start gap-3">
            <Database className="w-6 h-6 text-[#0B1F3A] mt-0.5 shrink-0" />
            <div>
              <h3 className="font-serif text-xl font-semibold text-[#0B1F3A]">
                Seed AITAM Firestore Database
              </h3>
              <p className="text-sm text-[#475569] mt-1 leading-relaxed">
                Populates Cloud Firestore with all 8 departments (CSE, IT, ECE, EEE, MECH, CSM, CSD, CSC), 12 college facilities, active and archived events, notices, administrative procedures, sample students, faculty, timetables, and Lost &amp; Found items.
              </p>
            </div>
          </div>

          <div className="p-4 bg-[#F6F7F9] border border-[#E2E6EC] rounded-md text-xs text-[#334155] flex items-center justify-between">
            <span>Current Firestore Seed Status</span>
            <strong className={isSeeded ? 'text-green-700' : 'text-[#B45309]'}>
              {isSeeded ? 'Seeded in Firestore' : 'Not yet seeded'}
            </strong>
          </div>

          {seedOutcome && (
            <p className="p-3 bg-green-50 border border-green-200 rounded-md text-xs text-green-800 leading-relaxed">
              {seedOutcome}
            </p>
          )}

          <button
            type="button"
            disabled={seeding}
            onClick={handleSeedDatabase}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-[#0B1F3A] rounded-md hover:bg-[#132E54] cursor-pointer disabled:opacity-60"
          >
            {seeding ? 'Seeding Firestore...' : isSeeded ? 'Re-Seed Sample Campus Data' : 'Seed Sample Campus Data'}
          </button>
        </div>
      )}
    </div>
  );
}
