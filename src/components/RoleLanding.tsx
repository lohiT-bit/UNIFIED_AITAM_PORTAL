import {
  ArrowRight,
  BookOpen,
  Compass,
  GraduationCap,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { CAMPUS_MEDIA } from '../data/campusSeedData';
import type { PortalModule, UserRole } from '../types/portal';
import { ResilientImage } from './ResilientImage';

interface RoleLandingProps {
  onSelectRole: (role: UserRole) => void;
  onExploreModule: (module: PortalModule) => void;
}

const ROLE_CARDS: Array<{
  role: UserRole;
  title: string;
  subtitle: string;
  access: string;
  cta: string;
  Icon: typeof GraduationCap;
}> = [
  {
    role: 'student',
    title: 'Student',
    subtitle: 'Personal timetable, attendance, semester marks, exam countdowns, and Lost & Found.',
    access: 'Sign in required · 6 core modules',
    cta: 'Student sign in',
    Icon: GraduationCap,
  },
  {
    role: 'faculty',
    title: 'Faculty',
    subtitle: 'Department records, exam dates, syllabus completion tracker, and editable profile.',
    access: 'Sign in required · Designation admin-locked',
    cta: 'Faculty sign in',
    Icon: BookOpen,
  },
  {
    role: 'parent',
    title: 'Parent',
    subtitle: "Linked child's regular classroom, timetable, marks, fee dues, and voice assistant.",
    access: 'Email or Google sign in · Schedule lookup',
    cta: 'Parent sign in',
    Icon: Users,
  },
  {
    role: 'visitor',
    title: 'Visitor',
    subtitle: 'Basic campus overview, 12 facilities, public events, and multilingual voice guide.',
    access: 'No login required',
    cta: 'Enter directly',
    Icon: Compass,
  },
  {
    role: 'admin',
    title: 'Admin',
    subtitle: 'AI Circular Reader with review, faculty designations, email dispatch, and seeding.',
    access: 'Verified administrator access',
    cta: 'Admin console',
    Icon: ShieldCheck,
  },
];

export function RoleLanding({ onSelectRole, onExploreModule }: RoleLandingProps) {
  return (
    <div className="min-h-screen bg-white text-[#0F172A] flex flex-col">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-[#E2E6EC]">
        <div className="max-w-[1280px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-serif text-xl font-bold tracking-tight text-[#0B1F3A] whitespace-nowrap shrink-0"
          >
            AITAM
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#475569]">
            <button
              onClick={() => onExploreModule('facilities')}
              className="hover:text-[#0B1F3A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Facilities
            </button>
            <button
              onClick={() => onExploreModule('events')}
              className="hover:text-[#0B1F3A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Events
            </button>
            <button
              onClick={() => onExploreModule('departments')}
              className="hover:text-[#0B1F3A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Departments
            </button>
            <button
              onClick={() => onExploreModule('procedures')}
              className="hover:text-[#0B1F3A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Procedures
            </button>
          </nav>

          <button
            onClick={() => onSelectRole('visitor')}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#0B1F3A] rounded-md hover:bg-[#132E54] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Explore Campus
          </button>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Institutional Hero */}
        <section className="relative w-full h-[380px] lg:h-[430px] overflow-hidden bg-[#0B1F3A]">
          <ResilientImage
            src={CAMPUS_MEDIA.hero}
            alt="Aditya Institute of Technology and Management campus courtyard at golden hour"
            className="w-full h-full object-cover object-center"
            fallbackTitle="AITAM Campus · Tekkali"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#071528]/90 via-[#0B1F3A]/55 to-[#0B1F3A]/20" />
          <div className="absolute inset-0 flex items-end">
            <div className="max-w-[1280px] w-full mx-auto px-6 pb-10 lg:pb-12">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#FCD34D] mb-3">
                Tekkali, Srikakulam District · Andhra Pradesh
              </p>
              <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-semibold text-white leading-[1.12] max-w-3xl">
                Aditya Institute of Technology and Management
              </h1>
              <p className="mt-3 text-sm sm:text-base text-slate-200 max-w-2xl leading-relaxed">
                Unified academic portal for students, faculty, parents, visitors, and campus administration.
              </p>
            </div>
          </div>
        </section>

        {/* Operational Utility Ribbon */}
        <div className="border-b border-[#E2E6EC] bg-[#F6F7F9]">
          <div className="max-w-[1280px] mx-auto px-6 py-3.5 flex flex-wrap items-center justify-between gap-4 text-xs text-[#475569]">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-medium text-[#0B1F3A]">8 Academic Departments</span>
              <span aria-hidden="true">·</span>
              <span>CSE, IT, ECE, EEE, MECH, CSM, CSD, CSC</span>
              <span aria-hidden="true" className="hidden sm:inline">·</span>
              <span className="hidden sm:inline">Blocks A–F</span>
            </div>
            <div className="flex items-center gap-3 tabular-nums">
              <span>12 Campus Facilities</span>
              <span aria-hidden="true">·</span>
              <span>Library 8:30 AM – 7:00 PM</span>
            </div>
          </div>
        </div>

        {/* Role Selector Section ("Who are you?") */}
        <section className="max-w-[1280px] mx-auto px-6 py-14 lg:py-16">
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 pb-8 border-b border-[#E2E6EC]">
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.16em] text-[#C27803] mb-2">
                Campus Portal Access
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0B1F3A]">
                Who are you?
              </h2>
            </div>
            <p className="text-sm text-[#475569] max-w-md leading-relaxed">
              Select your role to open the right workspace. Visitors may browse public facilities, events, and the multilingual campus guide without signing in.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {ROLE_CARDS.map(({ role, title, subtitle, access, cta, Icon }) => {
              const isVisitor = role === 'visitor';
              return (
                <button
                  key={role}
                  onClick={() => onSelectRole(role)}
                  className={`group text-left flex flex-col justify-between p-5 rounded-lg border transition-all duration-150 cursor-pointer min-h-[230px] ${
                    isVisitor
                      ? 'bg-[#0B1F3A] border-[#0B1F3A] text-white hover:bg-[#132E54]'
                      : 'bg-white border-[#E2E6EC] text-[#0F172A] hover:border-[#0B1F3A]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-5">
                      <Icon
                        className={`w-5 h-5 ${
                          isVisitor ? 'text-[#FCD34D]' : 'text-[#0B1F3A]'
                        }`}
                        strokeWidth={1.75}
                      />
                    </div>
                    <h3
                      className={`font-serif text-xl font-semibold mb-2 ${
                        isVisitor ? 'text-white' : 'text-[#0B1F3A]'
                      }`}
                    >
                      {title}
                    </h3>
                    <p
                      className={`text-[13px] leading-relaxed ${
                        isVisitor ? 'text-slate-200' : 'text-[#475569]'
                      }`}
                    >
                      {subtitle}
                    </p>
                  </div>

                  <div className="mt-6 pt-4 border-t border-current/10">
                    <p
                      className={`text-[11px] mb-2 ${
                        isVisitor ? 'text-slate-300' : 'text-[#64748B]'
                      }`}
                    >
                      {access}
                    </p>
                    <span
                      className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                        isVisitor ? 'text-[#FCD34D]' : 'text-[#0B1F3A]'
                      }`}
                    >
                      {cta}
                      <ArrowRight className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Quiet Campus Snapshot */}
        <section className="bg-[#F6F7F9] border-t border-[#E2E6EC]">
          <div className="max-w-[1280px] mx-auto px-6 py-14 grid grid-cols-1 md:grid-cols-3 gap-6">
            <article className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden flex flex-col">
              <div className="aspect-[4/3] overflow-hidden bg-[#0B1F3A]">
                <ResilientImage
                  src={CAMPUS_MEDIA.library}
                  alt="AITAM Central and Digital Library reading hall"
                  className="w-full h-full object-cover"
                  fallbackTitle="Central Library"
                />
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <p className="text-xs text-[#64748B] mb-1">Block A · Open Access</p>
                  <h3 className="font-serif text-lg font-semibold text-[#0B1F3A] mb-2">
                    Central & Digital Library
                  </h3>
                  <p className="text-sm text-[#475569] leading-relaxed">
                    Barcode-managed print stacks paired with IEEE, ASME, NPTEL, and NDLI digital research terminals.
                  </p>
                </div>
                <button
                  onClick={() => onExploreModule('facilities')}
                  className="mt-4 self-start text-xs font-semibold text-[#0B1F3A] hover:text-[#C27803] transition-colors cursor-pointer"
                >
                  View all 12 facilities →
                </button>
              </div>
            </article>

            <article className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden flex flex-col">
              <div className="aspect-[4/3] overflow-hidden bg-[#0B1F3A]">
                <ResilientImage
                  src={CAMPUS_MEDIA.innovation}
                  alt="AITAM Innovation and Incubation Centre lab"
                  className="w-full h-full object-cover"
                  fallbackTitle="Incubation Centre"
                />
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <p className="text-xs text-[#64748B] mb-1">Block F · IIC & EDC Hub</p>
                  <h3 className="font-serif text-lg font-semibold text-[#0B1F3A] mb-2">
                    Incubation & Technical Labs
                  </h3>
                  <p className="text-sm text-[#475569] leading-relaxed">
                    Mentorship, prototyping benches, APSSDC skill labs, and entrepreneurship support for student teams.
                  </p>
                </div>
                <button
                  onClick={() => onExploreModule('departments')}
                  className="mt-4 self-start text-xs font-semibold text-[#0B1F3A] hover:text-[#C27803] transition-colors cursor-pointer"
                >
                  Browse 8 departments →
                </button>
              </div>
            </article>

            <article className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden flex flex-col">
              <div className="aspect-[4/3] overflow-hidden bg-[#0B1F3A]">
                <ResilientImage
                  src={CAMPUS_MEDIA.auditorium}
                  alt="AITAM Auditorium and seminar hall"
                  className="w-full h-full object-cover"
                  fallbackTitle="Campus Auditorium"
                />
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <p className="text-xs text-[#64748B] mb-1">Workshops · Hackathons · Seminars</p>
                  <h3 className="font-serif text-lg font-semibold text-[#0B1F3A] mb-2">
                    Campus Events & Archive
                  </h3>
                  <p className="text-sm text-[#475569] leading-relaxed">
                    Active schedules and an automatically archived Past Events ledger maintained 2 days post-completion.
                  </p>
                </div>
                <button
                  onClick={() => onExploreModule('events')}
                  className="mt-4 self-start text-xs font-semibold text-[#0B1F3A] hover:text-[#C27803] transition-colors cursor-pointer"
                >
                  View active events →
                </button>
              </div>
            </article>
          </div>
        </section>
      </main>

      <footer className="bg-white border-t border-[#E2E6EC]">
        <div className="max-w-[1280px] mx-auto px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#64748B]">
          <span>© 2026 Aditya Institute of Technology and Management (AITAM), Tekkali</span>
          <span>K. Kotturu, Tekkali · Srikakulam District, Andhra Pradesh</span>
        </div>
      </footer>
    </div>
  );
}
