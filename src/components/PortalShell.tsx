import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Clock,
  GraduationCap,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { CAMPUS_MEDIA } from '../data/campusSeedData';
import type {
  DepartmentRecord,
  EventRecord,
  FacilityRecord,
  FacultyRecord,
  LostFoundItem,
  NoticeRecord,
  PortalModule,
  ProcedureRecord,
  StudentRecord,
  SyllabusItem,
  TimetableSlot,
  UserProfile,
  UserRole,
} from '../types/portal';
import {
  formatCountdownLabel,
  formatShortDate,
  isEventArchived,
} from '../utils/dates';
import { ResilientImage } from './ResilientImage';
import { DepartmentsModule } from './modules/DepartmentsModule';
import { FacilitiesModule } from './modules/FacilitiesModule';
import { EventsModule } from './modules/EventsModule';
import { ProceduresModule } from './modules/ProceduresModule';
import { CampusServicesModule } from './modules/CampusServicesModule';
import { AcademicsModule } from './modules/AcademicsModule';
import { FacultyProfileView } from './roleViews/FacultyProfileView';
import { ParentChildDetailView } from './roleViews/ParentChildDetailView';
import { AdminConsoleView } from './roleViews/AdminConsoleView';
import { VoiceChatbotWidget } from './VoiceChatbotWidget';

interface PortalShellProps {
  role: UserRole;
  userProfile: UserProfile | null;
  currentUid: string | null;
  activeModule: PortalModule;
  onSelectModule: (m: PortalModule) => void;
  onSwitchRoleOrExit: () => void;
  onSignOut: () => void;
  departments: DepartmentRecord[];
  facilities: FacilityRecord[];
  events: EventRecord[];
  notices: NoticeRecord[];
  procedures: ProcedureRecord[];
  faculty: FacultyRecord[];
  students: StudentRecord[];
  timetables: TimetableSlot[];
  lostFoundItems: LostFoundItem[];
  isSeeded: boolean;
  loadingData: boolean;
  onRefreshAll: () => Promise<void>;
  onCreateLostFound: (input: {
    itemName: string;
    description: string;
    foundLocation: string;
    contactInfo: string;
    imageUrl?: string;
  }) => Promise<void>;
  onMarkClaimed: (itemId: string) => Promise<void>;
  onSaveFacultyProfile: (
    facultyId: string,
    updates: { contactNumber: string; photoUrl: string }
  ) => Promise<void>;
  onSaveSyllabus: (facultyId: string, updated: SyllabusItem[]) => Promise<void>;
  onToggleEventArchive: (eventId: string, archived: boolean) => Promise<void>;
}

const ROLE_DISPLAY: Record<UserRole, string> = {
  student: 'Student Portal',
  faculty: 'Faculty Portal',
  parent: 'Parent Portal',
  visitor: 'Visitor Guide',
  admin: 'Admin Console',
};

export function PortalShell({
  role,
  userProfile,
  currentUid,
  activeModule,
  onSelectModule,
  onSwitchRoleOrExit,
  onSignOut,
  departments,
  facilities,
  events,
  notices,
  procedures,
  faculty,
  students,
  timetables,
  lostFoundItems,
  isSeeded,
  loadingData,
  onRefreshAll,
  onCreateLostFound,
  onMarkClaimed,
  onSaveFacultyProfile,
  onSaveSyllabus,
  onToggleEventArchive,
}: PortalShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: Array<{ id: PortalModule; label: string }> = useMemo(() => {
    if (role === 'visitor') {
      return [
        { id: 'overview', label: 'Campus' },
        { id: 'facilities', label: 'Facilities' },
        { id: 'events', label: 'Events' },
        { id: 'departments', label: 'Departments' },
      ];
    }
    if (role === 'parent') {
      return [
        { id: 'overview', label: 'Overview' },
        { id: 'departments', label: 'Departments' },
        { id: 'academics', label: 'Academics' },
        { id: 'facilities', label: 'Facilities' },
        { id: 'procedures', label: 'Procedures' },
      ];
    }
    if (role === 'faculty') {
      return [
        { id: 'overview', label: 'Overview' },
        { id: 'departments', label: 'Departments' },
        { id: 'academics', label: 'Academics' },
        { id: 'procedures', label: 'Procedures' },
        { id: 'services', label: 'Services' },
        { id: 'facultyProfile', label: 'My Profile' },
      ];
    }
    if (role === 'admin') {
      return [
        { id: 'admin', label: 'Admin' },
        { id: 'departments', label: 'Departments' },
        { id: 'academics', label: 'Academics' },
        { id: 'facilities', label: 'Facilities' },
        { id: 'events', label: 'Events' },
        { id: 'services', label: 'Services' },
      ];
    }
    // student
    return [
      { id: 'overview', label: 'Dashboard' },
      { id: 'departments', label: 'Departments' },
      { id: 'academics', label: 'Academics' },
      { id: 'facilities', label: 'Facilities' },
      { id: 'events', label: 'Events' },
      { id: 'services', label: 'Services' },
    ];
  }, [role]);

  const linkedStudent = useMemo(() => {
    if (students.length === 0) return null;
    if (role === 'student') {
      return (
        students.find((s) => s.email === userProfile?.email) ||
        students.find((s) => s.rollNumber === userProfile?.rollNumber) ||
        students[0]
      );
    }
    if (role === 'parent') {
      return (
        students.find((s) => s.parentEmail === userProfile?.email) ||
        students.find((s) => s.rollNumber === userProfile?.linkedStudentRoll) ||
        students[0]
      );
    }
    return students[0];
  }, [students, role, userProfile]);

  const currentFaculty = useMemo(() => {
    if (faculty.length === 0) return null;
    return (
      faculty.find((f) => f.email === userProfile?.email || f.uid === currentUid) ||
      faculty[0]
    );
  }, [faculty, userProfile, currentUid]);

  const activeEvents = useMemo(
    () => events.filter((e) => !isEventArchived(e)).slice(0, 4),
    [events]
  );

  const upcomingDeadlines = useMemo(() => {
    const items: Array<{ id: string; title: string; date: string; category: string }> = [];
    notices.forEach((n) => {
      if (n.deadlineDate || n.eventDate) {
        items.push({
          id: n.id,
          title: n.title,
          date: n.deadlineDate || n.eventDate || '',
          category: n.category,
        });
      }
    });
    if (linkedStudent?.feeDues && linkedStudent.feeDues > 0 && linkedStudent.feeDueDate) {
      items.push({
        id: 'fee-due',
        title: `Fee Dues: ₹${linkedStudent.feeDues.toLocaleString('en-IN')}`,
        date: linkedStudent.feeDueDate,
        category: 'Fee',
      });
    }
    return items.sort((a, b) => a.date.localeCompare(b.date)).slice(0, 4);
  }, [notices, linkedStudent]);

  const handleNavClick = (id: PortalModule) => {
    onSelectModule(id);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-[#0F172A] flex flex-col">
      {/* Clean 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-white border-b border-[#E2E6EC]">
        <div className="max-w-[1280px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <button
            onClick={onSwitchRoleOrExit}
            className="font-serif text-xl font-bold tracking-tight text-[#0B1F3A] whitespace-nowrap shrink-0 cursor-pointer"
          >
            AITAM
          </button>

          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-[#475569]">
            {navItems.slice(0, 5).map((item) => {
              const active = activeModule === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleNavClick(item.id)}
                  className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'border-[#C27803] text-[#0B1F3A] font-semibold'
                      : 'border-transparent hover:text-[#0B1F3A]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={role === 'visitor' ? onSwitchRoleOrExit : onSignOut}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0B1F3A] rounded-md hover:bg-[#132E54] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {role === 'visitor' ? (
                'Switch Role'
              ) : (
                <>
                  <LogOut className="w-3.5 h-3.5" />
                  Logout
                </>
              )}
            </button>
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Toggle navigation menu"
              className="lg:hidden p-2 text-[#0B1F3A] cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Secondary slim nav bar only when a role has 6 tabs (desktop) */}
        {navItems.length > 5 && (
          <div className="hidden lg:block border-t border-[#F1F5F9] bg-white">
            <div className="max-w-[1280px] mx-auto px-6 h-10 flex items-center justify-between text-xs text-[#64748B]">
              <span>
                {ROLE_DISPLAY[role]}
                {userProfile?.displayName ? ` · ${userProfile.displayName}` : ''}
              </span>
              <div className="flex items-center gap-5">
                {navItems.slice(5).map((item) => (
                  <button
                    key={item.id}
                    onClick={() => handleNavClick(item.id)}
                    className={`font-medium cursor-pointer ${
                      activeModule === item.id
                        ? 'text-[#0B1F3A] font-semibold'
                        : 'hover:text-[#0B1F3A]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
                {role === 'student' && (
                  <button
                    onClick={() => handleNavClick('procedures')}
                    className={`font-medium cursor-pointer ${
                      activeModule === 'procedures'
                        ? 'text-[#0B1F3A] font-semibold'
                        : 'hover:text-[#0B1F3A]'
                    }`}
                  >
                    Procedures
                  </button>
                )}
                {role === 'admin' && (
                  <button
                    onClick={() => handleNavClick('procedures')}
                    className={`font-medium cursor-pointer ${
                      activeModule === 'procedures'
                        ? 'text-[#0B1F3A] font-semibold'
                        : 'hover:text-[#0B1F3A]'
                    }`}
                  >
                    Procedures
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-[#E2E6EC] bg-white px-6 py-4 space-y-2">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => handleNavClick(item.id)}
                className={`block w-full text-left py-2 text-sm font-medium ${
                  activeModule === item.id ? 'text-[#C27803]' : 'text-[#334155]'
                }`}
              >
                {item.label}
              </button>
            ))}
            {role !== 'visitor' && (
              <button
                onClick={() => handleNavClick('procedures')}
                className="block w-full text-left py-2 text-sm font-medium text-[#334155]"
              >
                Procedures
              </button>
            )}
            <button
              onClick={role === 'visitor' ? onSwitchRoleOrExit : onSignOut}
              className="mt-2 w-full py-2 text-xs font-semibold text-white bg-[#0B1F3A] rounded-md cursor-pointer"
            >
              {role === 'visitor' ? 'Switch Role' : 'Logout'}
            </button>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1280px] w-full mx-auto px-6 py-10">
        {loadingData ? (
          <div className="space-y-4">
            <div className="h-8 w-64 bg-[#E2E6EC] rounded animate-pulse" />
            <div className="h-44 w-full bg-white border border-[#E2E6EC] rounded-lg animate-pulse" />
          </div>
        ) : (
          <>
            {/* OVERVIEW / ROLE DASHBOARDS */}
            {activeModule === 'overview' && (
              <div className="space-y-10">
                {/* Visitor Overview */}
                {role === 'visitor' && (
                  <>
                    <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                      <div className="lg:col-span-7 bg-[#0B1F3A] text-white rounded-lg p-8 flex flex-col justify-between">
                        <div>
                          <p className="text-xs font-medium uppercase tracking-[0.16em] text-[#FCD34D] mb-2">
                            Visitor Campus Guide · No Login Required
                          </p>
                          <h1 className="font-serif text-3xl sm:text-4xl font-semibold leading-tight mb-4">
                            Welcome to AITAM, Tekkali
                          </h1>
                          <p className="text-sm text-slate-200 leading-relaxed max-w-xl">
                            Explore campus blocks A–F, our 12 student and residential facilities, all 8 engineering departments, and upcoming public events. Use the Campus Voice Guide in the bottom corner in English, Telugu, Hindi, or Tamil.
                          </p>
                        </div>
                        <div className="mt-8 flex flex-wrap gap-3">
                          <button
                            onClick={() => handleNavClick('facilities')}
                            className="px-4 py-2 text-xs font-semibold bg-[#FCD34D] text-[#0B1F3A] rounded-md hover:bg-[#FBBF24] cursor-pointer"
                          >
                            Browse 12 Facilities
                          </button>
                          <button
                            onClick={() => handleNavClick('events')}
                            className="px-4 py-2 text-xs font-semibold border border-white/30 text-white rounded-md hover:bg-white/10 cursor-pointer"
                          >
                            Public Events
                          </button>
                        </div>
                      </div>
                      <div className="lg:col-span-5 rounded-lg overflow-hidden bg-[#0B1F3A] min-h-[240px]">
                        <ResilientImage
                          src={CAMPUS_MEDIA.hero}
                          alt="AITAM Campus Courtyard"
                          className="w-full h-full object-cover"
                          fallbackTitle="AITAM Tekkali"
                        />
                      </div>
                    </section>

                    <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                      {activeEvents.map((evt) => (
                        <article
                          key={evt.id}
                          className="bg-white border border-[#E2E6EC] rounded-lg p-5 flex flex-col justify-between"
                        >
                          <div>
                            <p className="text-xs text-[#C27803] font-semibold mb-1">
                              {evt.category}
                            </p>
                            <h3 className="font-serif text-base font-semibold text-[#0B1F3A] mb-2 leading-snug">
                              {evt.title}
                            </h3>
                            <p className="text-xs font-mono text-[#64748B] tabular-nums">
                              {formatShortDate(evt.eventDate)}
                            </p>
                          </div>
                          <button
                            onClick={() => handleNavClick('events')}
                            className="mt-4 text-xs font-semibold text-[#0B1F3A] hover:text-[#C27803] text-left cursor-pointer"
                          >
                            Details →
                          </button>
                        </article>
                      ))}
                    </section>
                  </>
                )}

                {/* Parent Overview with clickable Child Profile Card */}
                {role === 'parent' && (
                  <div className="space-y-8">
                    <div className="pb-6 border-b border-[#E2E6EC]">
                      <p className="text-xs font-medium uppercase tracking-[0.16em] text-[#C27803] mb-1.5">
                        Parent Portal
                      </p>
                      <h1 className="font-serif text-3xl font-semibold text-[#0B1F3A]">
                        Welcome, {userProfile?.displayName || 'Parent'}
                      </h1>
                    </div>

                    {linkedStudent ? (
                      <button
                        onClick={() => handleNavClick('childDetail')}
                        className="group w-full text-left bg-white border border-[#E2E6EC] hover:border-[#0B1F3A] rounded-lg p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-5">
                          <div className="w-20 h-20 rounded-lg bg-[#0B1F3A] text-white flex items-center justify-center shrink-0 overflow-hidden">
                            {linkedStudent.photoUrl ? (
                              <ResilientImage
                                src={linkedStudent.photoUrl}
                                alt={linkedStudent.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <GraduationCap className="w-9 h-9" strokeWidth={1.5} />
                            )}
                          </div>
                          <div>
                            <p className="text-xs font-mono text-[#64748B] tabular-nums">
                              Linked Student · {linkedStudent.rollNumber}
                            </p>
                            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0B1F3A] mt-0.5">
                              {linkedStudent.name}
                            </h2>
                            <p className="text-sm text-[#475569] mt-1">
                              {linkedStudent.department} · Year {linkedStudent.year} ({linkedStudent.section}) · {linkedStudent.regularClassroom}
                            </p>
                          </div>
                        </div>

                        <div className="inline-flex items-center gap-2 text-sm font-semibold text-[#0B1F3A] group-hover:text-[#C27803] shrink-0">
                          Open Student Detail Page
                          <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                        </div>
                      </button>
                    ) : (
                      <div className="bg-white border border-[#E2E6EC] rounded-lg p-6 text-sm text-[#475569]">
                        No linked student record matched your email yet. Ask Admin to seed sample student records or verify your linked roll number.
                      </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="bg-white border border-[#E2E6EC] rounded-lg p-6">
                        <h3 className="font-serif text-xl font-semibold text-[#0B1F3A] mb-4">
                          Upcoming Deadlines &amp; Dues
                        </h3>
                        <ul className="divide-y divide-[#F1F5F9]">
                          {upcomingDeadlines.map((d) => {
                            const cd = formatCountdownLabel(d.date);
                            return (
                              <li key={d.id} className="py-3 flex items-center justify-between gap-3">
                                <div>
                                  <p className="text-xs text-[#C27803] font-semibold">{d.category}</p>
                                  <p className="text-sm text-[#0F172A]">{d.title}</p>
                                </div>
                                {cd && (
                                  <span className="text-xs font-mono font-semibold text-[#B45309] tabular-nums whitespace-nowrap">
                                    {cd.label}
                                  </span>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                      <div className="bg-[#0B1F3A] text-white rounded-lg p-6 flex flex-col justify-between">
                        <div>
                          <p className="text-xs uppercase tracking-[0.14em] text-[#FCD34D] mb-2">
                            Multilingual Assistance
                          </p>
                          <h3 className="font-serif text-xl font-semibold mb-2">
                            Ask where your child is scheduled right now
                          </h3>
                          <p className="text-sm text-slate-200 leading-relaxed">
                            Tap the Parent Voice Guide button in the bottom-right corner and speak in Telugu, Hindi, Tamil, or English. It checks today&apos;s official timetable accurately.
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Student Overview Dashboard */}
                {role === 'student' && (
                  <div className="space-y-8">
                    <div className="pb-6 border-b border-[#E2E6EC] flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                      <div>
                        <p className="text-xs font-medium uppercase tracking-[0.16em] text-[#C27803] mb-1.5">
                          Student Dashboard
                        </p>
                        <h1 className="font-serif text-3xl font-semibold text-[#0B1F3A]">
                          {linkedStudent?.name || userProfile?.displayName || 'Student'}
                        </h1>
                      </div>
                      {linkedStudent && (
                        <p className="text-xs font-mono text-[#64748B] tabular-nums">
                          {linkedStudent.rollNumber} · {linkedStudent.department} · {linkedStudent.regularClassroom}
                        </p>
                      )}
                    </div>

                    {linkedStudent && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="bg-white border border-[#E2E6EC] rounded-lg p-5">
                          <p className="text-xs text-[#64748B] mb-1">Attendance</p>
                          <p className="text-3xl font-mono font-semibold text-[#0B1F3A] tabular-nums">
                            {linkedStudent.attendancePercent.toFixed(1)}%
                          </p>
                          <p className="text-xs text-[#475569] mt-1">
                            {linkedStudent.attendancePercent >= 75 ? 'Exam eligible' : 'Below 75% minimum'}
                          </p>
                        </div>
                        <div className="bg-white border border-[#E2E6EC] rounded-lg p-5">
                          <p className="text-xs text-[#64748B] mb-1">CGPA</p>
                          <p className="text-3xl font-mono font-semibold text-[#0B1F3A] tabular-nums">
                            {linkedStudent.cgpa.toFixed(2)}
                          </p>
                          <p className="text-xs text-[#475569] mt-1">
                            {linkedStudent.marks.length} graded subjects
                          </p>
                        </div>
                        <div className="bg-white border border-[#E2E6EC] rounded-lg p-5">
                          <p className="text-xs text-[#64748B] mb-1">Fee Balance</p>
                          <p
                            className={`text-3xl font-mono font-semibold tabular-nums ${
                              linkedStudent.feeDues > 0 ? 'text-[#B45309]' : 'text-green-700'
                            }`}
                          >
                            ₹{linkedStudent.feeDues.toLocaleString('en-IN')}
                          </p>
                          <p className="text-xs text-[#475569] mt-1">
                            {linkedStudent.feeDueDate
                              ? `Due ${formatShortDate(linkedStudent.feeDueDate)}`
                              : 'All dues cleared'}
                          </p>
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                      <div className="lg:col-span-7 bg-white border border-[#E2E6EC] rounded-lg p-6">
                        <div className="flex items-center justify-between mb-4">
                          <h3 className="font-serif text-xl font-semibold text-[#0B1F3A] flex items-center gap-2">
                            <Clock className="w-5 h-5 text-[#C27803]" />
                            Upcoming Deadlines
                          </h3>
                          <button
                            onClick={() => handleNavClick('academics')}
                            className="text-xs font-semibold text-[#0B1F3A] hover:text-[#C27803] cursor-pointer"
                          >
                            Full schedule →
                          </button>
                        </div>
                        <ul className="divide-y divide-[#F1F5F9]">
                          {upcomingDeadlines.map((d) => {
                            const cd = formatCountdownLabel(d.date);
                            return (
                              <li key={d.id} className="py-3.5 flex items-center justify-between gap-3">
                                <div>
                                  <p className="text-xs font-semibold text-[#C27803]">{d.category}</p>
                                  <p className="text-sm font-medium text-[#0F172A]">{d.title}</p>
                                </div>
                                {cd && (
                                  <span className="text-xs font-mono font-semibold text-[#B45309] tabular-nums whitespace-nowrap">
                                    {cd.label}
                                  </span>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      </div>

                      <div className="lg:col-span-5 bg-white border border-[#E2E6EC] rounded-lg p-6">
                        <div className="flex items-center justify-between mb-4">
                          <h3 className="font-serif text-xl font-semibold text-[#0B1F3A] flex items-center gap-2">
                            <Calendar className="w-5 h-5 text-[#0B1F3A]" />
                            Active Events
                          </h3>
                          <button
                            onClick={() => handleNavClick('events')}
                            className="text-xs font-semibold text-[#0B1F3A] hover:text-[#C27803] cursor-pointer"
                          >
                            All events →
                          </button>
                        </div>
                        <ul className="divide-y divide-[#F1F5F9]">
                          {activeEvents.slice(0, 3).map((evt) => (
                            <li key={evt.id} className="py-3">
                              <p className="text-sm font-medium text-[#0B1F3A]">{evt.title}</p>
                              <p className="text-xs font-mono text-[#64748B] tabular-nums mt-0.5">
                                {formatShortDate(evt.eventDate)} · {evt.scope}
                              </p>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                )}

                {/* Faculty Overview */}
                {role === 'faculty' && (
                  <div className="space-y-8">
                    <div className="pb-6 border-b border-[#E2E6EC]">
                      <p className="text-xs font-medium uppercase tracking-[0.16em] text-[#C27803] mb-1.5">
                        Faculty Portal
                      </p>
                      <h1 className="font-serif text-3xl font-semibold text-[#0B1F3A]">
                        {currentFaculty?.name || userProfile?.displayName || 'Faculty Member'}
                      </h1>
                      {currentFaculty && (
                        <p className="text-sm text-[#475569] mt-1">
                          {currentFaculty.designation} · {currentFaculty.department} · {currentFaculty.cabinLocation}
                        </p>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                      <button
                        onClick={() => handleNavClick('academics')}
                        className="text-left bg-white border border-[#E2E6EC] hover:border-[#0B1F3A] rounded-lg p-6 cursor-pointer"
                      >
                        <h3 className="font-serif text-xl font-semibold text-[#0B1F3A] mb-2">
                          Syllabus Tracker
                        </h3>
                        <p className="text-xs text-[#475569] leading-relaxed">
                          Update completed unit counts and monitor upcoming examination dates.
                        </p>
                      </button>
                      <button
                        onClick={() => handleNavClick('facultyProfile')}
                        className="text-left bg-white border border-[#E2E6EC] hover:border-[#0B1F3A] rounded-lg p-6 cursor-pointer"
                      >
                        <h3 className="font-serif text-xl font-semibold text-[#0B1F3A] mb-2">
                          My Profile
                        </h3>
                        <p className="text-xs text-[#475569] leading-relaxed">
                          Edit contact number and profile photo. Designation is locked to Admin.
                        </p>
                      </button>
                      <button
                        onClick={() => handleNavClick('services')}
                        className="text-left bg-white border border-[#E2E6EC] hover:border-[#0B1F3A] rounded-lg p-6 cursor-pointer"
                      >
                        <h3 className="font-serif text-xl font-semibold text-[#0B1F3A] mb-2">
                          Lost &amp; Found
                        </h3>
                        <p className="text-xs text-[#475569] leading-relaxed">
                          Report items found in classrooms or laboratories and manage handovers.
                        </p>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeModule === 'departments' && (
              <DepartmentsModule
                departments={departments}
                faculty={faculty}
                notices={notices}
                role={role}
                initialDept={userProfile?.department}
              />
            )}

            {activeModule === 'facilities' && <FacilitiesModule facilities={facilities} />}

            {activeModule === 'events' && (
              <EventsModule
                events={events}
                role={role}
                onToggleArchive={role === 'admin' ? onToggleEventArchive : undefined}
              />
            )}

            {activeModule === 'procedures' && role !== 'visitor' && (
              <ProceduresModule procedures={procedures} />
            )}

            {activeModule === 'academics' && role !== 'visitor' && (
              <AcademicsModule
                role={role}
                student={linkedStudent}
                facultyMember={currentFaculty}
                timetables={timetables}
                events={events}
                notices={notices}
                onSaveSyllabus={onSaveSyllabus}
              />
            )}

            {activeModule === 'services' && role !== 'visitor' && (
              <CampusServicesModule
                role={role}
                currentUid={currentUid}
                currentUserName={userProfile?.displayName || 'AITAM User'}
                lostFoundItems={lostFoundItems}
                onCreateLostFound={onCreateLostFound}
                onMarkClaimed={onMarkClaimed}
              />
            )}

            {activeModule === 'facultyProfile' && role === 'faculty' && (
              <FacultyProfileView
                facultyMember={currentFaculty}
                onSaveProfile={onSaveFacultyProfile}
              />
            )}

            {activeModule === 'childDetail' && role === 'parent' && linkedStudent && (
              <ParentChildDetailView
                student={linkedStudent}
                timetables={timetables}
                onBack={() => handleNavClick('overview')}
              />
            )}

            {activeModule === 'admin' && role === 'admin' && (
              <AdminConsoleView
                adminUid={currentUid || ''}
                adminName={userProfile?.displayName || 'Administrator'}
                isSeeded={isSeeded}
                students={students}
                faculty={faculty}
                events={events}
                notices={notices}
                onRefreshAll={onRefreshAll}
              />
            )}
          </>
        )}
      </main>

      <footer className="bg-white border-t border-[#E2E6EC] mt-12">
        <div className="max-w-[1280px] mx-auto px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#64748B]">
          <span>Aditya Institute of Technology and Management (AITAM), Tekkali</span>
          <span>{ROLE_DISPLAY[role]}</span>
        </div>
      </footer>

      {/* Multilingual Voice Chatbot strictly for Parents & Visitors */}
      {(role === 'parent' || role === 'visitor') && (
        <VoiceChatbotWidget
          mode={role}
          student={role === 'parent' ? linkedStudent : undefined}
          timetables={role === 'parent' ? timetables : []}
          facilities={facilities}
          departments={departments}
          events={events}
        />
      )}
    </div>
  );
}
