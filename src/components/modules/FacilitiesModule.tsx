import { useMemo, useState } from 'react';
import { Clock, MapPin, Phone, Search } from 'lucide-react';
import type { FacilityRecord } from '../../types/portal';
import { ResilientImage } from '../ResilientImage';

interface FacilitiesModuleProps {
  facilities: FacilityRecord[];
}

const CATEGORIES = [
  'All',
  'Learning & Labs',
  'Residential & Dining',
  'Campus Life',
  'Student Support',
  'Administration',
] as const;

export function FacilitiesModule({ facilities }: FacilitiesModuleProps) {
  const [category, setCategory] = useState<string>('All');
  const [queryText, setQueryText] = useState('');

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return facilities.filter((f) => {
      const matchCat = category === 'All' || f.category === category;
      const matchText =
        !q ||
        f.name.toLowerCase().includes(q) ||
        f.location.toLowerCase().includes(q) ||
        f.summary.toLowerCase().includes(q);
      return matchCat && matchText;
    });
  }, [facilities, category, queryText]);

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E2E6EC]">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-[#C27803] mb-1.5">
            Campus Infrastructure
          </p>
          <h2 className="font-serif text-3xl font-semibold text-[#0B1F3A]">
            College Facilities
          </h2>
        </div>
        <p className="text-sm text-[#475569] max-w-md">
          Timings, exact block locations, and contact desks for all 12 core AITAM facilities.
        </p>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap gap-1 p-1 bg-[#F6F7F9] border border-[#E2E6EC] rounded-lg">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                category === cat
                  ? 'bg-white text-[#0B1F3A] shadow-xs'
                  : 'text-[#64748B] hover:text-[#0B1F3A]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Search facility or block..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-[#CBD5E1] rounded-md bg-white focus:border-[#0B1F3A] focus:outline-none"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="p-10 bg-[#F6F7F9] border border-[#E2E6EC] rounded-lg text-center text-sm text-[#475569]">
          No facilities match your filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((facility) => (
            <article
              key={facility.id}
              className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden flex flex-col"
            >
              {facility.imageUrl && (
                <div className="aspect-[16/9] bg-[#0B1F3A] overflow-hidden">
                  <ResilientImage
                    src={facility.imageUrl}
                    alt={facility.name}
                    className="w-full h-full object-cover"
                    fallbackTitle={facility.name}
                  />
                </div>
              )}
              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <p className="text-xs text-[#64748B] mb-1">{facility.category}</p>
                  <h3 className="font-serif text-xl font-semibold text-[#0B1F3A] mb-2">
                    {facility.name}
                  </h3>
                  <p className="text-sm text-[#475569] leading-relaxed mb-4">
                    {facility.summary}
                  </p>
                  {facility.highlights?.length > 0 && (
                    <ul className="space-y-1 text-xs text-[#334155] mb-4">
                      {facility.highlights.map((h) => (
                        <li key={h} className="flex items-start gap-2">
                          <span aria-hidden="true" className="text-[#C27803] mt-0.5">
                            —
                          </span>
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <dl className="pt-4 border-t border-[#F1F5F9] space-y-2 text-xs text-[#334155]">
                  <div className="flex items-start gap-2">
                    <MapPin className="w-3.5 h-3.5 text-[#0B1F3A] mt-0.5 shrink-0" />
                    <span>{facility.location}</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <Clock className="w-3.5 h-3.5 text-[#0B1F3A] mt-0.5 shrink-0" />
                    <span className="tabular-nums">{facility.timings}</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <Phone className="w-3.5 h-3.5 text-[#0B1F3A] mt-0.5 shrink-0" />
                    <span className="font-mono tabular-nums">{facility.contact}</span>
                  </div>
                </dl>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
