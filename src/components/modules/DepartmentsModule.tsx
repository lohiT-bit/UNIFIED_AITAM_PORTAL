import { useState } from 'react';
import { Building2, Mail, Phone, User } from 'lucide-react';
import type {
  DepartmentCode,
  DepartmentRecord,
  FacultyRecord,
  NoticeRecord,
  UserRole,
} from '../../types/portal';
import { formatShortDate } from '../../utils/dates';

interface DepartmentsModuleProps {
  departments: DepartmentRecord[];
  faculty: FacultyRecord[];
  notices: NoticeRecord[];
  role: UserRole;
  initialDept?: DepartmentCode;
}

export function DepartmentsModule({
  departments,
  faculty,
  notices,
  role,
  initialDept,
}: DepartmentsModuleProps) {
  const [selectedCode, setSelectedCode] = useState<DepartmentCode>(
    initialDept || departments[0]?.code || 'CSE'
  );

  const dept = departments.find((d) => d.code === selectedCode) || departments[0];
  const deptFaculty = faculty.filter((f) => f.department === dept?.code);
  const deptNotices = notices.filter(
    (n) => n.scope === dept?.code || n.scope === 'College-Wide'
  );
  const canViewDirectoryPII = role !== 'visitor';

  if (!dept) {
    return (
      <div className="p-10 bg-white border border-[#E2E6EC] rounded-lg text-center text-sm text-[#475569]">
        No department records available yet.
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E2E6EC]">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-[#C27803] mb-1.5">
            Academic Structure
          </p>
          <h2 className="font-serif text-3xl font-semibold text-[#0B1F3A]">
            Departments &amp; Faculty
          </h2>
        </div>
        <p className="text-sm text-[#475569] max-w-md">
          Overview, block locations, courses, laboratories, and department-scoped notices across all 8 engineering departments.
        </p>
      </div>

      {/* Interactive 8-Department Segmented Switcher */}
      <div className="flex flex-wrap gap-1.5 p-1.5 bg-[#F6F7F9] border border-[#E2E6EC] rounded-lg">
        {departments.map((d) => {
          const active = d.code === dept.code;
          return (
            <button
              key={d.code}
              onClick={() => setSelectedCode(d.code)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-[#0B1F3A] text-white'
                  : 'text-[#475569] hover:text-[#0B1F3A] hover:bg-white'
              }`}
            >
              {d.code}
            </button>
          );
        })}
      </div>

      {/* Active Department Editorial Detail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-white border border-[#E2E6EC] rounded-lg p-6 sm:p-8">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B] mb-2">
              <span className="font-mono font-semibold text-[#0B1F3A]">{dept.code}</span>
              <span aria-hidden="true">·</span>
              <span>Established {dept.established}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">Annual Intake: {dept.intake}</span>
            </div>
            <h3 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0B1F3A] mb-4">
              {dept.name}
            </h3>
            <p className="text-[15px] text-[#334155] leading-relaxed max-w-prose">
              {dept.overview}
            </p>

            <div className="mt-8 pt-6 border-t border-[#E2E6EC] grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#64748B] mb-3">
                  Core Courses
                </h4>
                <ul className="space-y-2 text-sm text-[#1E293B]">
                  {dept.courses.map((course) => (
                    <li key={course} className="pb-2 border-b border-[#F1F5F9] last:border-0 last:pb-0">
                      {course}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#64748B] mb-3">
                  Laboratories
                </h4>
                <ul className="space-y-2 text-sm text-[#1E293B]">
                  {dept.labs.map((lab) => (
                    <li key={lab} className="pb-2 border-b border-[#F1F5F9] last:border-0 last:pb-0">
                      {lab}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* Faculty Directory */}
          <div className="bg-white border border-[#E2E6EC] rounded-lg p-6">
            <div className="flex items-center justify-between mb-4">
              <h4 className="font-serif text-xl font-semibold text-[#0B1F3A]">
                Faculty Directory
              </h4>
              <span className="text-xs text-[#64748B] tabular-nums">
                {canViewDirectoryPII ? `${deptFaculty.length} listed` : 'Sign in for contacts'}
              </span>
            </div>

            {!canViewDirectoryPII ? (
              <p className="text-sm text-[#475569] leading-relaxed py-3">
                Department Head: <strong className="text-[#0B1F3A]">{dept.hodName}</strong>. Direct faculty contact numbers and emails are available to signed-in students, faculty, parents, and administrators.
              </p>
            ) : deptFaculty.length === 0 ? (
              <p className="text-sm text-[#64748B] py-4">
                No individual faculty profiles recorded for {dept.code} yet. Head of Department: {dept.hodName}.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#E2E6EC] text-xs text-[#64748B]">
                      <th className="py-2.5 pr-4 font-medium">Name</th>
                      <th className="py-2.5 pr-4 font-medium">Designation</th>
                      <th className="py-2.5 pr-4 font-medium">Cabin</th>
                      <th className="py-2.5 font-medium">Contact</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {deptFaculty.map((member) => (
                      <tr key={member.id} className="hover:bg-[#F6F7F9]/60">
                        <td className="py-3 pr-4">
                          <div className="font-medium text-[#0B1F3A]">{member.name}</div>
                          <div className="text-xs text-[#64748B]">{member.qualification}</div>
                        </td>
                        <td className="py-3 pr-4 text-[#334155]">{member.designation}</td>
                        <td className="py-3 pr-4 text-xs text-[#475569] font-mono">
                          {member.cabinLocation}
                        </td>
                        <td className="py-3 text-xs text-[#475569]">
                          <div className="font-mono tabular-nums">{member.contactNumber}</div>
                          <div className="text-[#64748B]">{member.email}</div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Right Margin Column: Office Contact & Department Notices */}
        <aside className="lg:col-span-4 space-y-6">
          <div className="bg-[#F6F7F9] border border-[#E2E6EC] rounded-lg p-6 space-y-4">
            <h4 className="font-serif text-lg font-semibold text-[#0B1F3A]">
              Department Office
            </h4>
            <dl className="space-y-3 text-sm">
              <div className="flex items-start gap-2.5">
                <Building2 className="w-4 h-4 text-[#0B1F3A] mt-0.5 shrink-0" />
                <div>
                  <dt className="text-xs text-[#64748B]">Building / Block</dt>
                  <dd className="font-medium text-[#0F172A]">{dept.block}</dd>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <User className="w-4 h-4 text-[#0B1F3A] mt-0.5 shrink-0" />
                <div>
                  <dt className="text-xs text-[#64748B]">Head of Department</dt>
                  <dd className="font-medium text-[#0F172A]">{dept.hodName}</dd>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Mail className="w-4 h-4 text-[#0B1F3A] mt-0.5 shrink-0" />
                <div>
                  <dt className="text-xs text-[#64748B]">Office Email</dt>
                  <dd className="font-mono text-xs text-[#0F172A]">{dept.email}</dd>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Phone className="w-4 h-4 text-[#0B1F3A] mt-0.5 shrink-0" />
                <div>
                  <dt className="text-xs text-[#64748B]">Phone</dt>
                  <dd className="font-mono text-xs text-[#0F172A] tabular-nums">{dept.phone}</dd>
                </div>
              </div>
            </dl>
          </div>

          <div className="bg-white border border-[#E2E6EC] rounded-lg p-6">
            <h4 className="font-serif text-lg font-semibold text-[#0B1F3A] mb-4">
              {dept.code} Notices
            </h4>
            {deptNotices.length === 0 ? (
              <p className="text-sm text-[#64748B]">No active notices for this department.</p>
            ) : (
              <ul className="divide-y divide-[#E2E6EC]">
                {deptNotices.slice(0, 6).map((notice) => (
                  <li key={notice.id} className="py-3.5 first:pt-0 last:pb-0">
                    <div className="flex items-center gap-2 text-xs text-[#64748B] mb-1">
                      <span className="font-medium text-[#C27803]">{notice.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{notice.scope}</span>
                    </div>
                    <p className="text-sm font-semibold text-[#0B1F3A] leading-snug mb-1">
                      {notice.title}
                    </p>
                    <p className="text-xs text-[#475569] leading-relaxed line-clamp-3">
                      {notice.description}
                    </p>
                    {notice.deadlineDate && (
                      <p className="mt-1.5 text-[11px] font-mono text-[#64748B] tabular-nums">
                        Deadline: {formatShortDate(notice.deadlineDate)}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
