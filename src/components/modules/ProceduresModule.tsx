import { useState } from 'react';
import { Building2, Clock, FileCheck } from 'lucide-react';
import type { ProcedureRecord } from '../../types/portal';

interface ProceduresModuleProps {
  procedures: ProcedureRecord[];
}

export function ProceduresModule({ procedures }: ProceduresModuleProps) {
  const [activeId, setActiveId] = useState(procedures[0]?.id || '');
  const current = procedures.find((p) => p.id === activeId) || procedures[0];

  if (!current) {
    return (
      <div className="p-10 bg-white border border-[#E2E6EC] rounded-lg text-center text-sm text-[#475569]">
        Administrative procedure guides are being updated.
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E2E6EC]">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-[#C27803] mb-1.5">
            Administrative Handbook
          </p>
          <h2 className="font-serif text-3xl font-semibold text-[#0B1F3A]">
            Administrative Procedures
          </h2>
        </div>
        <p className="text-sm text-[#475569] max-w-md">
          Clear step-by-step instructions for admissions, official certificates, scholarships, and fee payments.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4 space-y-2">
          {procedures.map((proc, index) => {
            const active = proc.id === current.id;
            return (
              <button
                key={proc.id}
                onClick={() => setActiveId(proc.id)}
                className={`w-full text-left p-4 rounded-lg border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#0B1F3A] border-[#0B1F3A] text-white'
                    : 'bg-white border-[#E2E6EC] text-[#0F172A] hover:border-[#0B1F3A]'
                }`}
              >
                <span
                  className={`text-[11px] font-mono tabular-nums block mb-1 ${
                    active ? 'text-[#FCD34D]' : 'text-[#64748B]'
                  }`}
                >
                  0{index + 1}.
                </span>
                <span className="font-serif text-lg font-semibold block leading-snug">
                  {proc.title}
                </span>
                <span
                  className={`text-xs block mt-1 ${
                    active ? 'text-slate-300' : 'text-[#64748B]'
                  }`}
                >
                  {proc.office}
                </span>
              </button>
            );
          })}
        </div>

        <article className="lg:col-span-8 bg-white border border-[#E2E6EC] rounded-lg p-6 sm:p-8 space-y-7">
          <div>
            <div className="flex flex-wrap items-center gap-4 text-xs text-[#64748B] mb-2">
              <span className="inline-flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-[#0B1F3A]" />
                {current.office}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#0B1F3A]" />
                {current.processingTime}
              </span>
            </div>
            <h3 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0B1F3A] mb-3">
              {current.title}
            </h3>
            <p className="text-[15px] text-[#334155] leading-relaxed max-w-prose">
              {current.summary}
            </p>
          </div>

          <div className="pt-6 border-t border-[#E2E6EC]">
            <h4 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#64748B] mb-4">
              Step-by-Step Guide
            </h4>
            <ol className="space-y-4">
              {current.steps.map((step, i) => (
                <li key={i} className="flex items-start gap-4">
                  <span className="w-7 h-7 rounded-md bg-[#F6F7F9] border border-[#E2E6EC] text-xs font-mono font-semibold text-[#0B1F3A] flex items-center justify-center shrink-0 tabular-nums">
                    {i + 1}
                  </span>
                  <p className="text-sm text-[#1E293B] leading-relaxed pt-0.5">{step}</p>
                </li>
              ))}
            </ol>
          </div>

          {current.documentsRequired?.length > 0 && (
            <div className="pt-6 border-t border-[#E2E6EC]">
              <h4 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#64748B] mb-3 flex items-center gap-1.5">
                <FileCheck className="w-4 h-4 text-[#0B1F3A]" />
                Documents Required
              </h4>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-sm text-[#334155]">
                {current.documentsRequired.map((docItem) => (
                  <li
                    key={docItem}
                    className="px-3.5 py-2.5 bg-[#F6F7F9] border border-[#E2E6EC] rounded-md text-xs font-medium"
                  >
                    {docItem}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </article>
      </div>
    </div>
  );
}
