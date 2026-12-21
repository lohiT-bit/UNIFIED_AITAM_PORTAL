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
  number: string;
  role: UserRole;
  title: string;
  subtitle: string;
  access: string;
  cta: string;
  Icon: typeof GraduationCap;
}> = [
  {
    number: '01',
    role: 'student',
    title: 'Student',
    subtitle: 'Personal timetable, attendance, marks, exam deadlines, and Lost & Found.',
    access: 'Login / Register required',
    cta: 'Student login',
    Icon: GraduationCap,
  },
  {
    number: '02',
    role: 'faculty',
    title: 'Faculty',
    subtitle: 'Department info, exam dates, syllabus tracker, and editable profile.',
    access: 'Login / Register required',
    cta: 'Faculty login',
    Icon: BookOpen,
  },
  {
    number: '03',
    role: 'parent',
    title: 'Parent',
    subtitle: "Child's regular classroom, timetable, marks, fee dues, and voice assistant.",
    access: 'Login / Register required',
    cta: 'Parent login',
    Icon: Users,
  },
  {
    number: '04',
    role: 'visitor',
    title: 'Visitor',
    subtitle: 'Campus overview, 12 facilities, public events, and multilingual voice guide.',
    access: 'No login required',
    cta: 'Enter directly',
    Icon: Compass,
  },
  {
    number: '05',
    role: 'admin',
    title: 'Admin',
    subtitle: 'AI Circular Reader, faculty designations, email dispatch, and data seeding.',
    access: 'Admin login required',
    cta: 'Admin login',
    Icon: ShieldCheck,
  },
];

export function RoleLanding({ onSelectRole, onExploreModule }: RoleLandingProps) {
  return (
    <div className="min-h-screen bg-white text-[#0F172A] flex flex-col">
      {/* Top Bar Contract: 3 zones */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-[#E2E6EC]">
        <div className="max-w-[1280px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-serif text-xl font-bold tracking-tight text-[#0B1F3A] whitespace-nowrap shrink-0"
          >
            AITAM
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#475569]">
            <a
              href="#roles"
              className="hover:text-[#0B1F3A] transition-colors whitespace-nowrap shrink-0"
            >
              Roles
            </a>
            <a
              href="#campus-highlights"
              className="hover:text-[#0B1F3A] transition-colors whitespace-nowrap shrink-0"
            >
              Campus
            </a>
            <button
              type="button"
              onClick={() => onExploreModule('facilities')}
              className="hover:text-[#0B1F3A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Facilities
            </button>
            <button
              type="button"
              onClick={() => onExploreModule('events')}
              className="hover:text-[#0B1F3A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Events
            </button>
          </nav>

          <button
            type="button"
            onClick={() => onSelectRole('visitor')}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#0B1F3A] rounded-md hover:bg-[#132E54] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Visitor Portal
          </button>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Compact Institutional Hero so all 5 roles sit cleanly above the fold */}
        <section className="relative w-full h-[210px] sm:h-[240px] overflow-hidden bg-[#0B1F3A]">
          <ResilientImage
            src={CAMPUS_MEDIA.hero}
            alt="Aditya Institute of Technology and Management campus courtyard"
            className="w-full h-full object-cover object-center"
            fallbackTitle="AITAM Campus · Tekkali"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#071528]/90 via-[#0B1F3A]/60 to-[#0B1F3A]/25" />
          <div className="absolute inset-0 flex items-end">
            <div className="max-w-[1280px] w-full mx-auto px-6 pb-7">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#FCD34D] mb-2">
                Tekkali, Srikakulam District · Andhra Pradesh
              </p>
              <h1 className="font-serif text-2xl sm:text-4xl font-semibold text-white leading-tight max-w-3xl">
                Aditya Institute of Technology and Management
              </h1>
            </div>
          </div>
        </section>

        {/* MANDATORY 5-ROLE SELECTOR ("Who are you?") — visible immediately above the fold */}
        <section id="roles" className="max-w-[1280px] mx-auto px-6 py-10 lg:py-12">
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3 pb-6 border-b border-[#E2E6EC]">
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.16em] text-[#C27803] mb-1.5">
                Select Your Portal Role
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0B1F3A]">
                Who are you?
              </h2>
            </div>
            <p className="text-sm text-[#475569] max-w-md leading-relaxed">
              Choose one of the 5 roles below. Visitors enter directly with no login required; all other roles sign in or register securely.
            </p>
          </div>

          <div className="mt-7 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {ROLE_CARDS.map(({ number, role, title, subtitle, access, cta, Icon }) => {
              const isVisitor = role === 'visitor';
              return (
                <button
                  key={role}
                  type="button"
                  onClick={() => onSelectRole(role)}
                  className={`group text-left flex flex-col justify-between p-5 rounded-lg border transition-all duration-150 cursor-pointer min-h-[215px] ${
                    isVisitor
                      ? 'bg-[#0B1F3A] border-[#0B1F3A] text-white hover:bg-[#132E54]'
                      : 'bg-white border-[#E2E6EC] text-[#0F172A] hover:border-[#0B1F3A]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <Icon
                        className={`w-5 h-5 ${
                          isVisitor ? 'text-[#FCD34D]' : 'text-[#0B1F3A]'
                        }`}
                        strokeWidth={1.75}
                      />
                      <span
                        className={`font-mono text-xs tabular-nums ${
                          isVisitor ? 'text-slate-300' : 'text-[#64748B]'
                        }`}
                      >
                        {number}
                      </span>
                    </div>
                    <h3
                      className={`font-serif text-xl font-semibold mb-1.5 ${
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

                  <div className="mt-5 pt-3.5 border-t border-current/10">
                    <p
                      className={`text-[11px] mb-1.5 ${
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

        {/* Operational Utility Ribbon */}
        <div className="border-y border-[#E2E6EC] bg-[#F6F7F9]">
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

        {/* Quiet Campus Highlights */}
        <section id="campus-highlights" className="bg-white">
          <div className="max-w-[1280px] mx-auto px-6 py-12 grid grid-cols-1 md:grid-cols-3 gap-6">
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
                    Central &amp; Digital Library
                  </h3>
                  <p className="text-sm text-[#475569] leading-relaxed">
                    Barcode-managed print stacks paired with IEEE, ASME, NPTEL, and NDLI digital research terminals.
                  </p>
                </div>
                <button
                  type="button"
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
                  <p className="text-xs text-[#64748B] mb-1">Block F · IIC &amp; EDC Hub</p>
                  <h3 className="font-serif text-lg font-semibold text-[#0B1F3A] mb-2">
                    Incubation &amp; Technical Labs
                  </h3>
                  <p className="text-sm text-[#475569] leading-relaxed">
                    Mentorship, prototyping benches, APSSDC skill labs, and entrepreneurship support for student teams.
                  </p>
                </div>
                <button
                  type="button"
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
                    Campus Events &amp; Archive
                  </h3>
                  <p className="text-sm text-[#475569] leading-relaxed">
                    Active schedules and an automatically archived Past Events ledger maintained 2 days post-completion.
                  </p>
                </div>
                <button
                  type="button"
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
