import { useMemo, useState } from 'react';
import { Archive, Calendar, MapPin, Phone, RotateCcw } from 'lucide-react';
import type { EventRecord, UserRole } from '../../types/portal';
import { formatCountdownLabel, formatShortDate, isEventArchived } from '../../utils/dates';
import { ResilientImage } from '../ResilientImage';

interface EventsModuleProps {
  events: EventRecord[];
  role: UserRole;
  onToggleArchive?: (eventId: string, archived: boolean) => Promise<void>;
}

const EVENT_CATEGORIES = [
  'All',
  'Hackathon',
  'Workshop',
  'Ideathon',
  'Cultural Event',
  'Guest Lecture',
  'Seminar',
  'Event',
];

export function EventsModule({ events, role, onToggleArchive }: EventsModuleProps) {
  const [tab, setTab] = useState<'active' | 'past'>('active');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [busyId, setBusyId] = useState<string | null>(null);

  const partitioned = useMemo(() => {
    const active: EventRecord[] = [];
    const past: EventRecord[] = [];
    for (const evt of events) {
      if (isEventArchived(evt)) {
        past.push(evt);
      } else {
        active.push(evt);
      }
    }
    active.sort((a, b) => a.eventDate.localeCompare(b.eventDate));
    past.sort((a, b) => b.eventDate.localeCompare(a.eventDate));
    return { active, past };
  }, [events]);

  const displayed = (tab === 'active' ? partitioned.active : partitioned.past).filter(
    (evt) => categoryFilter === 'All' || evt.category === categoryFilter
  );

  const handleArchiveToggle = async (eventId: string, nextArchived: boolean) => {
    if (!onToggleArchive) return;
    setBusyId(eventId);
    try {
      await onToggleArchive(eventId, nextArchived);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E2E6EC]">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-[#C27803] mb-1.5">
            Campus Calendar
          </p>
          <h2 className="font-serif text-3xl font-semibold text-[#0B1F3A]">
            Events in College
          </h2>
        </div>
        <p className="text-sm text-[#475569] max-w-md">
          Workshops, hackathons, ideathons, cultural events, guest lectures, and seminars. Events automatically archive to Past Events 2 days after completion.
        </p>
      </div>

      {/* Active / Past Events Switcher & Category Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="inline-flex p-1 bg-[#F6F7F9] border border-[#E2E6EC] rounded-lg self-start">
          <button
            onClick={() => setTab('active')}
            className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
              tab === 'active'
                ? 'bg-[#0B1F3A] text-white'
                : 'text-[#475569] hover:text-[#0B1F3A]'
            }`}
          >
            Active Events ({partitioned.active.length})
          </button>
          <button
            onClick={() => setTab('past')}
            className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
              tab === 'past'
                ? 'bg-[#0B1F3A] text-white'
                : 'text-[#475569] hover:text-[#0B1F3A]'
            }`}
          >
            Past Events ({partitioned.past.length})
          </button>
        </div>

        <select
          aria-label="Filter events by category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3 py-2 text-xs font-medium border border-[#CBD5E1] rounded-md bg-white text-[#0F172A] focus:border-[#0B1F3A] focus:outline-none self-start sm:self-auto"
        >
          {EVENT_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c === 'All' ? 'All Categories' : c}
            </option>
          ))}
        </select>
      </div>

      {displayed.length === 0 ? (
        <div className="p-10 bg-[#F6F7F9] border border-[#E2E6EC] rounded-lg text-center text-sm text-[#475569]">
          {tab === 'active'
            ? 'No active events match this filter.'
            : 'No archived past events match this filter.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {displayed.map((evt) => {
            const countdown = formatCountdownLabel(evt.deadlineDate || evt.eventDate);
            const isPast = tab === 'past';
            return (
              <article
                key={evt.id}
                className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden flex flex-col"
              >
                {evt.imageUrl && (
                  <div className="aspect-[16/8] bg-[#0B1F3A] overflow-hidden">
                    <ResilientImage
                      src={evt.imageUrl}
                      alt={evt.title}
                      className={`w-full h-full object-cover ${isPast ? 'grayscale-[30%]' : ''}`}
                      fallbackTitle={evt.category}
                    />
                  </div>
                )}

                <div className="p-6 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B] mb-2">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-[#C27803]">{evt.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{evt.scope}</span>
                      </div>
                      {countdown && (
                        <span
                          className={`font-mono font-medium tabular-nums ${
                            countdown.tone === 'urgent'
                              ? 'text-red-700'
                              : countdown.tone === 'soon'
                              ? 'text-[#B45309]'
                              : 'text-[#64748B]'
                          }`}
                        >
                          {isPast ? 'Archived' : countdown.label}
                        </span>
                      )}
                    </div>

                    <h3 className="font-serif text-xl font-semibold text-[#0B1F3A] mb-2">
                      {evt.title}
                    </h3>
                    <p className="text-sm text-[#475569] leading-relaxed mb-4">
                      {evt.description}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-[#F1F5F9] space-y-2.5 text-xs text-[#334155]">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 tabular-nums">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-[#0B1F3A]" />
                        Event: {formatShortDate(evt.eventDate)}
                      </span>
                      {evt.deadlineDate && (
                        <span className="text-[#64748B]">
                          Reg. Deadline: {formatShortDate(evt.deadlineDate)}
                        </span>
                      )}
                    </div>

                    {evt.venue && (
                      <div className="flex items-center gap-1.5 text-[#475569]">
                        <MapPin className="w-3.5 h-3.5 text-[#0B1F3A] shrink-0" />
                        <span>{evt.venue}</span>
                      </div>
                    )}

                    {evt.eligibility?.length > 0 && (
                      <p className="text-[#64748B]">
                        <strong className="text-[#334155] font-medium">Eligibility:</strong>{' '}
                        {evt.eligibility.join(', ')}
                      </p>
                    )}

                    {evt.coordinators?.length > 0 && (
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[#475569]">
                        {evt.coordinators.map((c, idx) => (
                          <span key={`${c.name}-${idx}`} className="inline-flex items-center gap-1 font-mono tabular-nums">
                            <Phone className="w-3 h-3 text-[#0B1F3A]" />
                            <span className="font-sans">{c.name}</span>
                            {c.phone ? ` · ${c.phone}` : ''}
                          </span>
                        ))}
                      </div>
                    )}

                    {role === 'admin' && onToggleArchive && (
                      <div className="pt-2">
                        <button
                          disabled={busyId === evt.id}
                          onClick={() => handleArchiveToggle(evt.id, !evt.archived)}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B1F3A] hover:text-[#C27803] cursor-pointer disabled:opacity-50"
                        >
                          {evt.archived ? (
                            <>
                              <RotateCcw className="w-3.5 h-3.5" /> Restore to Active
                            </>
                          ) : (
                            <>
                              <Archive className="w-3.5 h-3.5" /> Archive Now
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
