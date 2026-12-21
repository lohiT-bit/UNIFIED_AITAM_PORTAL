import { ArrowLeft, BookOpen, Calendar, Clock, GraduationCap, MapPin } from 'lucide-react';
import type { StudentRecord, TimetableSlot } from '../../types/portal';
import {
  formatCountdownLabel,
  formatShortDate,
  getCurrentScheduleSnapshot,
} from '../../utils/dates';
import { ResilientImage } from '../ResilientImage';

interface ParentChildDetailViewProps {
  student: StudentRecord;
  timetables: TimetableSlot[];
  onBack: () => void;
}

export function ParentChildDetailView({
  student,
  timetables,
  onBack,
}: ParentChildDetailViewProps) {
  const snapshot = getCurrentScheduleSnapshot(timetables, student.name);
  const feeCountdown = formatCountdownLabel(student.feeDueDate);

  return (
    <div className="space-y-8">
      <button
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B1F3A] hover:text-[#C27803] cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Parent Overview
      </button>

      {/* Child Header Card */}
      <section className="bg-white border border-[#E2E6EC] rounded-lg p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="flex items-center gap-5">
          <div className="w-20 h-20 rounded-lg overflow-hidden bg-[#0B1F3A] shrink-0">
            {student.photoUrl ? (
              <ResilientImage
                src={student.photoUrl}
                alt={student.name}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-white">
                <GraduationCap className="w-9 h-9" strokeWidth={1.5} />
              </div>
            )}
          </div>
          <div>
            <p className="text-xs font-mono text-[#64748B] tabular-nums mb-1">
              {student.rollNumber} · Year {student.year} · Section {student.section}
            </p>
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0B1F3A]">
              {student.name}
            </h2>
            <p className="text-sm text-[#475569] mt-0.5 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#C27803]" />
              Regular Classroom: {student.regularClassroom}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-6 pt-4 sm:pt-0 border-t sm:border-t-0 border-[#E2E6EC] text-right">
          <div>
            <p className="text-xs text-[#64748B]">Attendance</p>
            <p
              className={`text-xl font-mono font-semibold tabular-nums ${
                student.attendancePercent >= 75 ? 'text-[#0B1F3A]' : 'text-red-700'
              }`}
            >
              {student.attendancePercent.toFixed(1)}%
            </p>
          </div>
          <div>
            <p className="text-xs text-[#64748B]">CGPA</p>
            <p className="text-xl font-mono font-semibold text-[#0B1F3A] tabular-nums">
              {student.cgpa.toFixed(2)}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#64748B]">Fee Dues</p>
            <p
              className={`text-xl font-mono font-semibold tabular-nums ${
                student.feeDues > 0 ? 'text-[#B45309]' : 'text-green-700'
              }`}
            >
              ₹{student.feeDues.toLocaleString('en-IN')}
            </p>
          </div>
        </div>
      </section>

      {/* Current Scheduled Class Lookup (transparent, no GPS claim) */}
      <section className="bg-[#F6F7F9] border border-[#E2E6EC] rounded-lg p-6">
        <div className="flex items-start gap-3">
          <Clock className="w-5 h-5 text-[#0B1F3A] mt-0.5 shrink-0" />
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.12em] text-[#C27803] mb-1">
              Scheduled Class Lookup · {snapshot.currentDay} {snapshot.currentTime}
            </p>
            <p className="text-sm text-[#0F172A] leading-relaxed">{snapshot.scheduledNow}</p>
            <p className="text-[11px] text-[#64748B] mt-1.5">
              Based strictly on the official semester timetable, not live GPS tracking.
            </p>
          </div>
        </div>
      </section>

      {/* Fee Due Banner */}
      {student.feeDues > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#92400E] uppercase tracking-wider">
              Pending Fee Balance
            </p>
            <p className="text-sm text-[#78350F] mt-1">
              ₹{student.feeDues.toLocaleString('en-IN')} pending
              {student.feeDueDate ? ` · Due ${formatShortDate(student.feeDueDate)}` : ''}
            </p>
          </div>
          {feeCountdown && (
            <span className="font-mono text-xs font-semibold text-[#92400E] tabular-nums">
              {feeCountdown.label}
            </span>
          )}
        </div>
      )}

      {/* Marks & Today's Schedule */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-[#E2E6EC] rounded-lg p-6">
          <h3 className="font-serif text-xl font-semibold text-[#0B1F3A] mb-4 flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-[#0B1F3A]" />
            Semester Marks
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#E2E6EC] text-xs text-[#64748B]">
                  <th className="py-2 pr-3 font-medium">Subject</th>
                  <th className="py-2 pr-3 font-medium text-right">Int.</th>
                  <th className="py-2 pr-3 font-medium text-right">Ext.</th>
                  <th className="py-2 pr-3 font-medium text-right">Total</th>
                  <th className="py-2 font-medium text-right">Grade</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {student.marks.map((m) => (
                  <tr key={m.code}>
                    <td className="py-2.5 pr-3">
                      <div className="font-medium text-[#0F172A]">{m.subject}</div>
                      <div className="text-[11px] font-mono text-[#64748B]">{m.code}</div>
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono tabular-nums">{m.internal}</td>
                    <td className="py-2.5 pr-3 text-right font-mono tabular-nums">{m.external}</td>
                    <td className="py-2.5 pr-3 text-right font-mono font-semibold text-[#0B1F3A] tabular-nums">
                      {m.total}
                    </td>
                    <td className="py-2.5 text-right font-mono font-semibold text-[#0B1F3A]">
                      {m.grade}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E2E6EC] rounded-lg p-6">
          <h3 className="font-serif text-xl font-semibold text-[#0B1F3A] mb-4 flex items-center gap-2">
            <Calendar className="w-5 h-5 text-[#0B1F3A]" />
            Today&apos;s Schedule ({snapshot.currentDay})
          </h3>
          {snapshot.todaySchedule.length === 0 ? (
            <p className="text-sm text-[#64748B]">No regular classes scheduled today.</p>
          ) : (
            <ul className="space-y-2.5 text-xs text-[#334155]">
              {snapshot.todaySchedule.map((entry, idx) => (
                <li
                  key={idx}
                  className="p-3 bg-[#F6F7F9] border border-[#E2E6EC] rounded-md font-mono leading-relaxed tabular-nums"
                >
                  {entry}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
