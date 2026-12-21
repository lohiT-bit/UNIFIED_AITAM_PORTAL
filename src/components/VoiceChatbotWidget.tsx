import { useEffect, useRef, useState } from 'react';
import { MessageSquare, Mic, MicOff, Send, Volume2, VolumeX, X } from 'lucide-react';
import { sendCampusChat, type ChatTurn } from '../services/geminiService';
import type {
  DepartmentRecord,
  EventRecord,
  FacilityRecord,
  StudentRecord,
  TimetableSlot,
} from '../types/portal';
import { getCurrentScheduleSnapshot, isEventArchived } from '../utils/dates';

interface VoiceChatbotWidgetProps {
  mode: 'visitor' | 'parent';
  student?: StudentRecord | null;
  timetables?: TimetableSlot[];
  facilities: FacilityRecord[];
  departments: DepartmentRecord[];
  events: EventRecord[];
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
  isFinal: boolean;
}
interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const LANGUAGE_HINTS = [
  { label: 'Auto', code: 'auto', srLang: 'en-IN' },
  { label: 'English', code: 'English', srLang: 'en-IN' },
  { label: 'తెలుగు', code: 'Telugu', srLang: 'te-IN' },
  { label: 'हिन्दी', code: 'Hindi', srLang: 'hi-IN' },
  { label: 'தமிழ்', code: 'Tamil', srLang: 'ta-IN' },
];

export function VoiceChatbotWidget({
  mode,
  student,
  timetables = [],
  facilities,
  departments,
  events,
}: VoiceChatbotWidgetProps) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [langHint, setLangHint] = useState(LANGUAGE_HINTS[0]);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [thinking, setThinking] = useState(false);
  const [messages, setMessages] = useState<Array<ChatTurn & { language?: string; langCode?: string }>>([
    {
      role: 'assistant',
      text:
        mode === 'parent'
          ? `Welcome. Ask me in English, Telugu, Hindi, or Tamil about ${student?.name || "your child"}'s scheduled class right now, attendance, fee dues, or campus facilities.`
          : 'Welcome to AITAM, Tekkali. Ask me in English, Telugu, Hindi, or Tamil about campus facilities, blocks, directions, or upcoming public events.',
      language: 'English',
      langCode: 'en-IN',
    },
  ]);
  const [voiceError, setVoiceError] = useState('');

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open, thinking]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      window.speechSynthesis?.cancel();
    };
  }, []);

  const speakReply = (text: string, langCode?: string) => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    const targetLang = langCode || 'en-IN';
    utter.lang = targetLang;
    const voices = window.speechSynthesis.getVoices();
    const exactMatch =
      voices.find((v) => v.lang.toLowerCase() === targetLang.toLowerCase()) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(targetLang.split('-')[0].toLowerCase()));
    if (exactMatch) utter.voice = exactMatch;
    utter.rate = 0.96;
    utter.onstart = () => setSpeaking(true);
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utter);
  };

  const stopSpeaking = () => {
    window.speechSynthesis?.cancel();
    setSpeaking(false);
  };

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || thinking) return;
    setVoiceError('');
    setInput('');
    const nextHistory: ChatTurn[] = [
      ...messages.slice(-6).map((m) => ({ role: m.role, text: m.text })),
    ];
    setMessages((prev) => [...prev, { role: 'user', text: trimmed }]);
    setThinking(true);

    try {
      const campusContext = {
        facilities: facilities.map((f) => `${f.name} (${f.location}, ${f.timings}): ${f.summary}`),
        departments: departments.map((d) => `${d.code} - ${d.name} (${d.block})`),
        upcomingEvents: events
          .filter((e) => !isEventArchived(e))
          .slice(0, 8)
          .map((e) => `${e.title} (${e.category}, ${e.eventDate}, ${e.venue || e.scope})`),
      };

      const studentContext =
        mode === 'parent' && student
          ? {
              name: student.name,
              rollNumber: student.rollNumber,
              department: student.department,
              year: student.year,
              section: student.section,
              regularClassroom: student.regularClassroom,
              attendancePercent: student.attendancePercent,
              feeDues: student.feeDues,
              feeDueDate: student.feeDueDate,
              ...(() => {
                const snap = getCurrentScheduleSnapshot(timetables, student.name);
                return {
                  currentDay: snap.currentDay,
                  currentTime: snap.currentTime,
                  scheduledNow: snap.scheduledNow,
                  todaySchedule: snap.todaySchedule,
                };
              })(),
            }
          : undefined;

      const reply = await sendCampusChat({
        message: trimmed,
        mode,
        preferredLanguage: langHint.code,
        studentContext,
        campusContext,
        history: nextHistory,
      });

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: reply.reply,
          language: reply.language,
          langCode: reply.langCode,
        },
      ]);

      if (autoSpeak) {
        speakReply(reply.reply, reply.langCode);
      }
    } catch (err) {
      setVoiceError(err instanceof Error ? err.message : 'Unable to reach assistant.');
    } finally {
      setThinking(false);
    }
  };

  const toggleListening = () => {
    setVoiceError('');
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SR = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SR) {
      setVoiceError('Speech recognition is unavailable in this browser. Type your question below.');
      return;
    }

    stopSpeaking();
    const recognition = new SR();
    recognition.lang = langHint.srLang;
    recognition.interimResults = true;
    recognition.continuous = false;
    recognitionRef.current = recognition;

    let finalTranscript = '';
    recognition.onresult = (event) => {
      let combined = '';
      for (let i = 0; i < event.results.length; i++) {
        combined += event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript = combined;
        }
      }
      setInput(combined);
    };
    recognition.onerror = (evt) => {
      setListening(false);
      if (evt.error !== 'no-speech') {
        setVoiceError(`Microphone error: ${evt.error || 'permission denied'}.`);
      }
    };
    recognition.onend = () => {
      setListening(false);
      if (finalTranscript.trim()) {
        sendMessage(finalTranscript);
      }
    };

    try {
      recognition.start();
      setListening(true);
    } catch {
      setListening(false);
      setVoiceError('Could not start microphone. Please check browser permissions.');
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-40">
      {!open ? (
        <button
          onClick={() => setOpen(true)}
          className="flex items-center gap-2.5 px-4 py-3 bg-[#0B1F3A] text-white rounded-full shadow-lg border border-[#1E4172] hover:bg-[#132E54] transition-colors cursor-pointer"
          aria-label="Open AITAM Voice Assistant"
        >
          <Mic className="w-4 h-4 text-[#FCD34D]" />
          <span className="text-xs font-semibold whitespace-nowrap">
            {mode === 'parent' ? 'Parent Voice Guide' : 'Campus Voice Guide'}
          </span>
        </button>
      ) : (
        <section
          className="w-[340px] sm:w-[390px] max-h-[540px] bg-white border border-[#CBD5E1] rounded-xl shadow-2xl flex flex-col overflow-hidden"
          role="dialog"
          aria-label="AITAM Multilingual Voice Assistant"
        >
          {/* Header */}
          <div className="px-4 py-3.5 bg-[#0B1F3A] text-white flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <MessageSquare className="w-4 h-4 text-[#FCD34D]" />
              <div>
                <h3 className="text-sm font-semibold leading-tight">
                  {mode === 'parent' ? 'Parent Voice Assistant' : 'Visitor Campus Guide'}
                </h3>
                <p className="text-[11px] text-slate-300">
                  {mode === 'parent' ? 'Schedule lookup · Multilingual' : 'Facilities & events · Multilingual'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  if (speaking) stopSpeaking();
                  setAutoSpeak(!autoSpeak);
                }}
                title={autoSpeak ? 'Mute spoken replies' : 'Enable spoken replies'}
                className="p-1.5 text-slate-300 hover:text-white cursor-pointer"
              >
                {autoSpeak ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  stopSpeaking();
                  setOpen(false);
                }}
                aria-label="Close voice assistant"
                className="p-1.5 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Language Hint Bar */}
          <div className="px-3 py-2 bg-[#F6F7F9] border-b border-[#E2E6EC] flex items-center gap-1 overflow-x-auto">
            {LANGUAGE_HINTS.map((lh) => (
              <button
                key={lh.code}
                onClick={() => setLangHint(lh)}
                className={`px-2 py-1 text-[11px] font-medium rounded whitespace-nowrap cursor-pointer transition-colors ${
                  langHint.code === lh.code
                    ? 'bg-[#0B1F3A] text-white'
                    : 'text-[#475569] hover:bg-white'
                }`}
              >
                {lh.label}
              </button>
            ))}
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-white max-h-[300px]">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[85%] px-3.5 py-2.5 rounded-lg text-xs leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-[#0B1F3A] text-white'
                      : 'bg-[#F6F7F9] border border-[#E2E6EC] text-[#0F172A]'
                  }`}
                >
                  {m.text}
                </div>
                {m.role === 'assistant' && m.language && (
                  <div className="mt-1 flex items-center gap-2 text-[10px] text-[#64748B]">
                    <span>{m.language}</span>
                    <button
                      type="button"
                      onClick={() => speakReply(m.text, m.langCode)}
                      className="text-[#0B1F3A] hover:text-[#C27803] cursor-pointer font-medium"
                    >
                      Play voice
                    </button>
                  </div>
                )}
              </div>
            ))}
            {thinking && (
              <div className="text-xs text-[#64748B] italic">Checking campus records...</div>
            )}
            {voiceError && (
              <p className="text-[11px] text-red-700 bg-red-50 border border-red-200 rounded p-2">
                {voiceError}
              </p>
            )}
            <div ref={endRef} />
          </div>

          {/* Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="p-3 bg-[#F6F7F9] border-t border-[#E2E6EC] flex items-center gap-2"
          >
            <button
              type="button"
              onClick={toggleListening}
              aria-label={listening ? 'Stop listening' : 'Speak question'}
              className={`w-9 h-9 rounded-md flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                listening
                  ? 'bg-red-600 text-white'
                  : 'bg-white border border-[#CBD5E1] text-[#0B1F3A] hover:border-[#0B1F3A]'
              }`}
            >
              {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                listening
                  ? 'Listening...'
                  : mode === 'parent'
                  ? 'Where is my child right now?'
                  : 'Ask about library, hostels, events...'
              }
              className="flex-1 min-w-0 px-3 py-2 text-xs bg-white border border-[#CBD5E1] rounded-md focus:border-[#0B1F3A] focus:outline-none"
            />
            <button
              type="submit"
              disabled={!input.trim() || thinking}
              aria-label="Send message"
              className="w-9 h-9 rounded-md bg-[#0B1F3A] text-white flex items-center justify-center shrink-0 hover:bg-[#132E54] cursor-pointer disabled:opacity-40"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </section>
      )}
    </div>
  );
}
