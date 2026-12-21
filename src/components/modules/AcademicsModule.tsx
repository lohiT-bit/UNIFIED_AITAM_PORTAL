import { useMemo, useState } from 'react';
import { AlertTriangle, Calendar, CheckCircle2, Clock } from 'lucide-react';
import type {
  EventRecord,
  FacultyRecord,
  NoticeRecord,
  StudentRecord,
  SyllabusItem,
  TimetableSlot,
  UserRole,
} from '../../types/portal';
import {
  formatCountdownLabel,
  formatShortDate,
  isEventArchived,
} from '../../utils/dates';

interface AcademicsModuleProps {
  role: UserRole;
  student?: StudentRecord | null;
  facultyMember?: FacultyRecord | null;
  timetables: TimetableSlot[];
  events: EventRecord[];
  notices: NoticeRecord[];
  onSaveSyllabus?: (facultyId: string, updated: SyllabusItem[]) => Promise<void>;
}

const DAYS: TimetableSlot['day'][] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

export function AcademicsModule({
  role,
  student,
  facultyMember,
  timetables,
  events,
  notices,
  onSaveSyllabus,
}: AcademicsModuleProps) {
  const [tab, setTab] = useState<'timetable' | 'exams' | 'results' | 'attendance' | 'syllabus'>(
    role === 'faculty' ? 'syllabus' : 'timetable'
  );
  const [selectedDay, setSelectedDay] = useState<TimetableSlot['day']>(() => {
    const js = new Date().getDay();
    return js >= 1 && js <= 6 ? DAYS[js - 1] : 'Monday';
  });
  const [syllabusDraft, setSyllabusDraft] = useState<SyllabusItem[]>(
    facultyMember?.syllabusTracker || []
  );
  const [savingSyllabus, setSavingSyllabus] = useState(false);
  const [syllabusSaved, setSyllabusSaved] = useState('');

  const daySlots = useMemo(
    () =>
      timetables
        .filter((s) => s.day === selectedDay)
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [timetables, selectedDay]
  );

  // Upcoming deadlines from notices + active events + student fee due
  const deadlines = useMemo(() => {
    const list: Array<{ id: string; title: string; type: string; date: string; scope: string }> = [];
    notices.forEach((n) => {
      if (n.deadlineDate || n.eventDate) {
        list.push({
          id: `n-${n.id}`,
          title: n.title,
          type: n.category,
          date: n.deadlineDate || n.eventDate || '',
          scope: n.scope,
        });
      }
    });
    events.forEach((e) => {
      if (!isEventArchived(e) && (e.deadlineDate || e.eventDate)) {
        list.push({
          id: `e-${e.id}`,
          title: e.title,
          type: e.category,
          date: e.deadlineDate || e.eventDate,
          scope: e.scope,
        });
      }
    });
    if (student?.feeDues && student.feeDues > 0 && student.feeDueDate) {
      list.push({
        id: 'student-fee',
        title: `Pending Tuition / Transport Dues (₹${student.feeDues.toLocaleString('en-IN')})`,
        type: 'Fee',
        date: student.feeDueDate,
        scope: student.rollNumber,
      });
    }
    return list.sort((a, b) => a.date.localeCompare(b.date));
  }, [notices, events, student]);

  const handleAdjustUnit = (idx: number, delta: number) => {
    setSyllabusDraft((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item;
        const next = Math.max(0, Math.min(item.totalUnits, item.completedUnits + delta));
        return { ...item, completedUnits: next };
      })
    );
    setSyllabusSaved('');
  };

  const handlePersistSyllabus = async () => {
    if (!facultyMember || !onSaveSyllabus) return;
    setSavingSyllabus(true);
    setSyllabusSaved('');
    try {
      await onSaveSyllabus(facultyMember.id, syllabusDraft);
      setSyllabusSaved('Syllabus completion saved to Firestore.');
    } finally {
      setSavingSyllabus(false);
    }
  };

  const tabs: Array<{ id: typeof tab; label: string; show: boolean }> = [
    { id: 'timetable', label: 'Class Timetable', show: true },
    { id: 'exams', label: 'Exams & Deadlines', show: true },
    { id: 'results', label: 'Semester Results', show: role === 'student' || role === 'parent' || role === 'admin' },
    { id: 'attendance', label: 'Attendance', show: role === 'student' || role === 'parent' || role === 'admin' },
    { id: 'syllabus', label: 'Syllabus Tracker', show: role === 'faculty' || role === 'admin' },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E2E6EC]">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-[#C27803] mb-1.5">
            Academic Records
          </p>
          <h2 className="font-serif text-3xl font-semibold text-[#0B1F3A]">
            Academic Activities
          </h2>
        </div>
        <p className="text-sm text-[#475569] max-w-md">
          Timetables, upcoming exam and event deadline countdowns, semester marks, attendance, and faculty syllabus progress.
        </p>
      </div>

      {/* Tab Navigation */}
      <div className="flex flex-wrap gap-1 p-1 bg-[#F6F7F9] border border-[#E2E6EC] rounded-lg self-start w-fit">
        {tabs
          .filter((t) => t.show)
          .map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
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

      {/* Timetable Tab */}
      {tab === 'timetable' && (
        <div className="bg-white border border-[#E2E6EC] rounded-lg p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-serif text-xl font-semibold text-[#0B1F3A]">
                Weekly Class Timetable
              </h3>
              <p className="text-xs text-[#64748B] mt-0.5">
                CSE · 3rd Year · Section A · Regular Classroom: Room 304, Block D
              </p>
            </div>
            <div className="flex flex-wrap gap-1">
              {DAYS.map((day) => (
                <button
                  key={day}
                  onClick={() => setSelectedDay(day)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded border transition-colors cursor-pointer whitespace-nowrap ${
                    selectedDay === day
                      ? 'bg-[#0B1F3A] text-white border-[#0B1F3A]'
                      : 'bg-white text-[#475569] border-[#E2E6EC] hover:border-[#0B1F3A]'
                  }`}
                >
                  {day.slice(0, 3)}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#E2E6EC] text-xs text-[#64748B]">
                  <th className="py-2.5 pr-4 font-medium">Period</th>
                  <th className="py-2.5 pr-4 font-medium">Time</th>
                  <th className="py-2.5 pr-4 font-medium">Subject</th>
                  <th className="py-2.5 pr-4 font-medium">Room</th>
                  <th className="py-2.5 font-medium">Faculty</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {daySlots.map((slot) => (
                  <tr key={slot.id} className="hover:bg-[#F6F7F9]/60">
                    <td className="py-3 pr-4 font-mono text-xs text-[#64748B] tabular-nums">
                      P{slot.period}
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs text-[#0B1F3A] whitespace-nowrap tabular-nums">
                      {slot.startTime} – {slot.endTime}
                    </td>
                    <td className="py-3 pr-4 font-medium text-[#0F172A]">{slot.subject}</td>
                    <td className="py-3 pr-4 font-mono text-xs text-[#334155] whitespace-nowrap">
                      {slot.room}
                    </td>
                    <td className="py-3 text-xs text-[#475569]">{slot.facultyName}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Exams & Deadlines Tab */}
      {tab === 'exams' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-[#E2E6EC] rounded-lg p-6">
            <h3 className="font-serif text-xl font-semibold text-[#0B1F3A] mb-4 flex items-center gap-2">
              <Calendar className="w-5 h-5 text-[#C27803]" />
              Upcoming Deadlines &amp; Reminders
            </h3>
            {deadlines.length === 0 ? (
              <p className="text-sm text-[#64748B]">No upcoming deadlines listed right now.</p>
            ) : (
              <ul className="divide-y divide-[#E2E6EC]">
                {deadlines.map((item) => {
                  const countdown = formatCountdownLabel(item.date);
                  return (
                    <li
                      key={item.id}
                      className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div>
                        <div className="flex items-center gap-2 text-xs text-[#64748B] mb-0.5">
                          <span className="font-semibold text-[#C27803]">{item.type}</span>
                          <span aria-hidden="true">·</span>
                          <span>{item.scope}</span>
                        </div>
                        <p className="text-sm font-medium text-[#0B1F3A]">{item.title}</p>
                        <p className="text-xs font-mono text-[#64748B] tabular-nums mt-0.5">
                          {formatShortDate(item.date)}
                        </p>
                      </div>
                      {countdown && (
                        <span
                          className={`text-xs font-mono font-semibold whitespace-nowrap tabular-nums inline-flex items-center gap-1 ${
                            countdown.tone === 'urgent'
                              ? 'text-red-700'
                              : countdown.tone === 'soon'
                              ? 'text-[#B45309]'
                              : 'text-[#475569]'
                          }`}
                        >
                          <Clock className="w-3.5 h-3.5" />
                          {countdown.label}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="lg:col-span-5 bg-[#F6F7F9] border border-[#E2E6EC] rounded-lg p-6">
            <h3 className="font-serif text-xl font-semibold text-[#0B1F3A] mb-4">
              Examination Schedule
            </h3>
            {student?.examAlerts?.length ? (
              <ul className="space-y-3">
                {student.examAlerts.map((exam) => (
                  <li
                    key={exam.subject}
                    className="bg-white border border-[#E2E6EC] rounded-md p-4"
                  >
                    <p className="text-sm font-semibold text-[#0B1F3A]">{exam.subject}</p>
                    <p className="text-xs font-mono text-[#475569] mt-1 tabular-nums">
                      {formatShortDate(exam.date)} · {exam.time} · Room {exam.room}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-[#475569] leading-relaxed">
                Mid-Term II examinations run in two sessions (9:30 AM and 1:30 PM). Seating charts are published outside Blocks A–F two days prior.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Results Tab */}
      {tab === 'results' && (
        <div className="bg-white border border-[#E2E6EC] rounded-lg p-6 space-y-5">
          {!student ? (
            <p className="text-sm text-[#475569]">
              No linked student academic record found for this account yet. Admin can seed sample student records from the Admin Console.
            </p>
          ) : (
            <>
              <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-[#E2E6EC]">
                <div>
                  <h3 className="font-serif text-xl font-semibold text-[#0B1F3A]">
                    Semester Results — {student.name}
                  </h3>
                  <p className="text-xs font-mono text-[#64748B] mt-0.5 tabular-nums">
                    {student.rollNumber} · {student.department} · Year {student.year} ({student.section})
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-[#64748B]">Cumulative GPA</p>
                  <p className="text-2xl font-mono font-semibold text-[#0B1F3A] tabular-nums">
                    {student.cgpa.toFixed(2)}
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#E2E6EC] text-xs text-[#64748B]">
                      <th className="py-2.5 pr-4 font-medium">Code</th>
                      <th className="py-2.5 pr-4 font-medium">Subject</th>
                      <th className="py-2.5 pr-4 font-medium text-right">Internal</th>
                      <th className="py-2.5 pr-4 font-medium text-right">External</th>
                      <th className="py-2.5 pr-4 font-medium text-right">Total</th>
                      <th className="py-2.5 pr-4 font-medium text-right">Grade</th>
                      <th className="py-2.5 font-medium text-right">Credits</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {student.marks.map((m) => (
                      <tr key={m.code}>
                        <td className="py-3 pr-4 font-mono text-xs text-[#64748B]">{m.code}</td>
                        <td className="py-3 pr-4 font-medium text-[#0F172A]">{m.subject}</td>
                        <td className="py-3 pr-4 text-right font-mono tabular-nums">{m.internal}</td>
                        <td className="py-3 pr-4 text-right font-mono tabular-nums">{m.external}</td>
                        <td className="py-3 pr-4 text-right font-mono font-semibold text-[#0B1F3A] tabular-nums">
                          {m.total}
                        </td>
                        <td className="py-3 pr-4 text-right font-mono font-semibold text-[#0B1F3A]">
                          {m.grade}
                        </td>
                        <td className="py-3 text-right font-mono tabular-nums text-[#475569]">
                          {m.credits}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {/* Attendance Tab */}
      {tab === 'attendance' && (
        <div className="bg-white border border-[#E2E6EC] rounded-lg p-6">
          {!student ? (
            <p className="text-sm text-[#475569]">
              Sign in with a student-linked email address or ask Admin to seed sample attendance records.
            </p>
          ) : (
            <div className="max-w-xl space-y-5">
              <div>
                <h3 className="font-serif text-xl font-semibold text-[#0B1F3A]">
                  Attendance Record — {student.name}
                </h3>
                <p className="text-xs font-mono text-[#64748B] mt-0.5 tabular-nums">
                  {student.rollNumber} · Regular Classroom: {student.regularClassroom}
                </p>
              </div>

              <div className="p-5 bg-[#F6F7F9] border border-[#E2E6EC] rounded-lg flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs text-[#64748B] mb-1">Overall Attendance Percentage</p>
                  <p className="text-4xl font-mono font-semibold text-[#0B1F3A] tabular-nums">
                    {student.attendancePercent.toFixed(1)}%
                  </p>
                </div>
                <div className="text-right">
                  {student.attendancePercent >= 75 ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-green-700">
                      <CheckCircle2 className="w-4 h-4" /> Eligible for Exams
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700">
                      <AlertTriangle className="w-4 h-4" /> Below 75% Threshold
                    </span>
                  )}
                  <p className="text-xs text-[#64748B] mt-1">Minimum required: 75.0%</p>
                </div>
              </div>

              <div className="w-full h-2.5 bg-[#E2E6EC] rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    student.attendancePercent >= 75 ? 'bg-[#0B1F3A]' : 'bg-red-600'
                  }`}
                  style={{ width: `${Math.min(100, Math.max(0, student.attendancePercent))}%` }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Faculty Syllabus Completion Tracker */}
      {tab === 'syllabus' && (
        <div className="bg-white border border-[#E2E6EC] rounded-lg p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="font-serif text-xl font-semibold text-[#0B1F3A]">
                Syllabus Completion Tracker
              </h3>
              <p className="text-xs text-[#64748B] mt-0.5">
                {facultyMember
                  ? `${facultyMember.name} · ${facultyMember.department}`
                  : 'Update unit completion across your assigned courses'}
              </p>
            </div>
            {facultyMember && onSaveSyllabus && (
              <button
                disabled={savingSyllabus}
                onClick={handlePersistSyllabus}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#0B1F3A] rounded-md hover:bg-[#132E54] cursor-pointer disabled:opacity-50"
              >
                {savingSyllabus ? 'Saving...' : 'Save Progress'}
              </button>
            )}
          </div>

          {syllabusSaved && (
            <p className="text-xs font-medium text-green-700">{syllabusSaved}</p>
          )}

          {syllabusDraft.length === 0 ? (
            <p className="text-sm text-[#64748B]">
              No syllabus courses assigned to this profile yet. Seed faculty data in the Admin Console to test tracking.
            </p>
          ) : (
            <div className="divide-y divide-[#E2E6EC]">
              {syllabusDraft.map((item, idx) => {
                const pct = Math.round((item.completedUnits / Math.max(1, item.totalUnits)) * 100);
                return (
                  <div
                    key={item.code}
                    className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex-1 space-y-1.5">
                      <div className="flex items-center gap-2 text-xs text-[#64748B]">
                        <span className="font-mono font-semibold text-[#0B1F3A]">{item.code}</span>
                        <span aria-hidden="true">·</span>
                        <span>Sem {item.semester}</span>
                      </div>
                      <p className="text-sm font-medium text-[#0F172A]">{item.subject}</p>
                      <div className="max-w-sm flex items-center gap-3">
                        <div className="flex-1 h-2 bg-[#E2E6EC] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#0B1F3A]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="text-xs font-mono text-[#334155] tabular-nums w-10 text-right">
                          {pct}%
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleAdjustUnit(idx, -1)}
                        className="w-8 h-8 border border-[#CBD5E1] rounded text-sm font-semibold text-[#0B1F3A] hover:bg-[#F6F7F9] cursor-pointer"
                      >
                        −
                      </button>
                      <span className="font-mono text-xs tabular-nums min-w-[72px] text-center text-[#0F172A]">
                        {item.completedUnits} / {item.totalUnits} units
                      </span>
                      <button
                        type="button"
                        onClick={() => handleAdjustUnit(idx, 1)}
                        className="w-8 h-8 border border-[#CBD5E1] rounded text-sm font-semibold text-[#0B1F3A] hover:bg-[#F6F7F9] cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
