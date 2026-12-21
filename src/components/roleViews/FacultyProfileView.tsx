import { useState } from 'react';
import { Lock, Save, User } from 'lucide-react';
import type { FacultyRecord } from '../../types/portal';
import { ResilientImage } from '../ResilientImage';

interface FacultyProfileViewProps {
  facultyMember: FacultyRecord | null;
  onSaveProfile: (
    facultyId: string,
    updates: { contactNumber: string; photoUrl: string }
  ) => Promise<void>;
}

export function FacultyProfileView({ facultyMember, onSaveProfile }: FacultyProfileViewProps) {
  const [contactNumber, setContactNumber] = useState(facultyMember?.contactNumber || '');
  const [photoUrl, setPhotoUrl] = useState(facultyMember?.photoUrl || '');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  if (!facultyMember) {
    return (
      <div className="bg-white border border-[#E2E6EC] rounded-lg p-8 text-sm text-[#475569]">
        No matching faculty profile was linked to your email address yet. Admin can seed faculty records from the Admin Console.
      </div>
    );
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback('');
    setError('');
    try {
      await onSaveProfile(facultyMember.id, { contactNumber, photoUrl });
      setFeedback('Contact details and photo updated successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile changes.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8 max-w-3xl">
      <div className="pb-6 border-b border-[#E2E6EC]">
        <p className="text-xs font-medium uppercase tracking-[0.16em] text-[#C27803] mb-1.5">
          Faculty Workspace
        </p>
        <h2 className="font-serif text-3xl font-semibold text-[#0B1F3A]">
          Faculty Profile
        </h2>
      </div>

      <div className="bg-white border border-[#E2E6EC] rounded-lg p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5 pb-6 border-b border-[#E2E6EC]">
          <div className="w-20 h-20 rounded-lg overflow-hidden bg-[#0B1F3A] shrink-0">
            {photoUrl ? (
              <ResilientImage
                src={photoUrl}
                alt={facultyMember.name}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-white">
                <User className="w-8 h-8" strokeWidth={1.5} />
              </div>
            )}
          </div>
          <div>
            <h3 className="font-serif text-2xl font-semibold text-[#0B1F3A]">
              {facultyMember.name}
            </h3>
            <p className="text-sm text-[#334155] mt-0.5">{facultyMember.designation}</p>
            <p className="text-xs text-[#64748B] mt-1 font-mono">
              {facultyMember.department} · {facultyMember.cabinLocation} · {facultyMember.qualification}
            </p>
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          {feedback && (
            <p className="p-3 rounded-md bg-green-50 border border-green-200 text-xs text-green-800">
              {feedback}
            </p>
          )}
          {error && (
            <p className="p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-800">
              {error}
            </p>
          )}

          {/* Designation strictly locked */}
          <div>
            <label className="text-xs font-medium text-[#334155] mb-1 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-[#64748B]" />
              Designation (Admin-locked)
            </label>
            <input
              type="text"
              value={facultyMember.designation}
              disabled
              readOnly
              className="w-full px-3 py-2 text-sm border border-[#E2E6EC] rounded-md bg-[#F6F7F9] text-[#64748B] cursor-not-allowed"
            />
            <p className="text-[11px] text-[#64748B] mt-1">
              Official designation changes can only be made by an AITAM Administrator.
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">
              Contact Number
            </label>
            <input
              type="tel"
              required
              value={contactNumber}
              onChange={(e) => setContactNumber(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-[#CBD5E1] rounded-md focus:border-[#0B1F3A] focus:outline-none tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">
              Profile Photo URL
            </label>
            <input
              type="url"
              value={photoUrl}
              onChange={(e) => setPhotoUrl(e.target.value)}
              placeholder="https://..."
              className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:border-[#0B1F3A] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B1F3A] rounded-md hover:bg-[#132E54] cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Saving...' : 'Save Contact & Photo'}
          </button>
        </form>
      </div>
    </div>
  );
}
