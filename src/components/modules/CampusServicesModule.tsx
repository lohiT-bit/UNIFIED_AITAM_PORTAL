import { useState } from 'react';
import { CheckCircle2, HelpCircle, MapPin, Phone, Plus, Wifi, X } from 'lucide-react';
import type { LostFoundItem, UserRole } from '../../types/portal';
import { ResilientImage } from '../ResilientImage';

interface CampusServicesModuleProps {
  role: UserRole;
  currentUid: string | null;
  currentUserName: string;
  lostFoundItems: LostFoundItem[];
  onCreateLostFound: (input: {
    itemName: string;
    description: string;
    foundLocation: string;
    contactInfo: string;
    imageUrl?: string;
  }) => Promise<void>;
  onMarkClaimed: (itemId: string) => Promise<void>;
}

async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxWidth = 640;
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Image compression unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.68));
      };
      img.onerror = () => reject(new Error('Could not decode selected image.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

export function CampusServicesModule({
  role,
  currentUid,
  lostFoundItems,
  onCreateLostFound,
  onMarkClaimed,
}: CampusServicesModuleProps) {
  const [lfTab, setLfTab] = useState<'active' | 'claimed'>('active');
  const [showPostForm, setShowPostForm] = useState(false);

  const [itemName, setItemName] = useState('');
  const [description, setDescription] = useState('');
  const [foundLocation, setFoundLocation] = useState('');
  const [contactInfo, setContactInfo] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [busyClaimId, setBusyClaimId] = useState<string | null>(null);
  const [formError, setFormError] = useState('');

  const canPost = role === 'student' || role === 'faculty' || role === 'admin';
  const filteredItems = lostFoundItems.filter((item) => item.status === lfTab);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError('');
    try {
      const compressed = await compressImageToDataUrl(file);
      setImageUrl(compressed);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to process image.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!itemName.trim() || !foundLocation.trim() || !contactInfo.trim()) {
      setFormError('Item name, found location, and contact info are required.');
      return;
    }
    setSubmitting(true);
    try {
      await onCreateLostFound({
        itemName,
        description,
        foundLocation,
        contactInfo,
        imageUrl,
      });
      setItemName('');
      setDescription('');
      setFoundLocation('');
      setContactInfo('');
      setImageUrl('');
      setShowPostForm(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not post found item.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleClaim = async (itemId: string) => {
    setBusyClaimId(itemId);
    try {
      await onMarkClaimed(itemId);
    } finally {
      setBusyClaimId(null);
    }
  };

  return (
    <div className="space-y-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E2E6EC]">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-[#C27803] mb-1.5">
            Student &amp; Staff Utilities
          </p>
          <h2 className="font-serif text-3xl font-semibold text-[#0B1F3A]">
            Campus Services
          </h2>
        </div>
        <p className="text-sm text-[#475569] max-w-md">
          Lost &amp; Found board, Campus Helpdesk, and IT / Wi-Fi support contacts across AITAM.
        </p>
      </div>

      {/* Lost & Found Board */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <h3 className="font-serif text-2xl font-semibold text-[#0B1F3A]">
              Lost &amp; Found
            </h3>
            <div className="inline-flex p-1 bg-[#F6F7F9] border border-[#E2E6EC] rounded-lg">
              <button
                onClick={() => setLfTab('active')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer tabular-nums ${
                  lfTab === 'active'
                    ? 'bg-white text-[#0B1F3A] shadow-xs'
                    : 'text-[#64748B] hover:text-[#0B1F3A]'
                }`}
              >
                Active ({lostFoundItems.filter((i) => i.status === 'active').length})
              </button>
              <button
                onClick={() => setLfTab('claimed')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer tabular-nums ${
                  lfTab === 'claimed'
                    ? 'bg-white text-[#0B1F3A] shadow-xs'
                    : 'text-[#64748B] hover:text-[#0B1F3A]'
                }`}
              >
                Claimed ({lostFoundItems.filter((i) => i.status === 'claimed').length})
              </button>
            </div>
          </div>

          {canPost && (
            <button
              onClick={() => setShowPostForm(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B1F3A] rounded-md hover:bg-[#132E54] transition-colors cursor-pointer self-start sm:self-auto"
            >
              <Plus className="w-4 h-4" />
              Post Found Item
            </button>
          )}
        </div>

        {!canPost && (
          <p className="text-xs text-[#64748B]">
            Sign in as a Student, Faculty member, or Admin to post found items or claim listings.
          </p>
        )}

        {filteredItems.length === 0 ? (
          <div className="p-10 bg-[#F6F7F9] border border-[#E2E6EC] rounded-lg text-center text-sm text-[#475569]">
            {lfTab === 'active'
              ? 'No active found items reported right now.'
              : 'No archived claimed items yet.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredItems.map((item) => {
              const canClaim =
                item.status === 'active' &&
                (role === 'admin' || (currentUid && item.postedByUid === currentUid));

              return (
                <article
                  key={item.id}
                  className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    {item.imageUrl ? (
                      <div className="aspect-[16/10] bg-[#F6F7F9] overflow-hidden">
                        <ResilientImage
                          src={item.imageUrl}
                          alt={item.itemName}
                          className="w-full h-full object-cover"
                          fallbackTitle={item.itemName}
                        />
                      </div>
                    ) : null}
                    <div className="p-5">
                      <div className="flex items-center justify-between gap-2 text-xs text-[#64748B] mb-1.5">
                        <span>Posted by {item.postedByName}</span>
                        <span
                          className={`font-medium ${
                            item.status === 'claimed' ? 'text-green-700' : 'text-[#C27803]'
                          }`}
                        >
                          {item.status === 'claimed' ? 'Claimed' : 'Unclaimed'}
                        </span>
                      </div>
                      <h4 className="font-serif text-lg font-semibold text-[#0B1F3A] mb-1.5">
                        {item.itemName}
                      </h4>
                      {item.description && (
                        <p className="text-xs text-[#475569] leading-relaxed mb-3">
                          {item.description}
                        </p>
                      )}
                      <div className="space-y-1.5 text-xs text-[#334155]">
                        <div className="flex items-start gap-2">
                          <MapPin className="w-3.5 h-3.5 text-[#0B1F3A] mt-0.5 shrink-0" />
                          <span>{item.foundLocation}</span>
                        </div>
                        <div className="flex items-start gap-2">
                          <Phone className="w-3.5 h-3.5 text-[#0B1F3A] mt-0.5 shrink-0" />
                          <span className="font-mono tabular-nums">{item.contactInfo}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {canClaim && (
                    <div className="px-5 py-3 bg-[#F6F7F9] border-t border-[#E2E6EC]">
                      <button
                        disabled={busyClaimId === item.id}
                        onClick={() => handleClaim(item.id)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B1F3A] hover:text-green-700 cursor-pointer disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        {busyClaimId === item.id
                          ? 'Updating...'
                          : 'Mark as Claimed / Handed Over'}
                      </button>
                    </div>
                  )}

                  {item.status === 'claimed' && item.claimedAt && (
                    <div className="px-5 py-2.5 bg-[#F6F7F9] border-t border-[#E2E6EC] text-[11px] text-[#64748B] font-mono tabular-nums">
                      Handed over · {item.claimedAt}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Post Found Item Modal */}
      {showPostForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#071528]/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Post found item"
        >
          <div className="w-full max-w-md bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
            <div className="px-6 py-4 bg-[#0B1F3A] text-white flex items-center justify-between">
              <h3 className="font-serif text-xl font-semibold">Post Found Item</h3>
              <button
                onClick={() => setShowPostForm(false)}
                className="text-slate-300 hover:text-white cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {formError && (
                <p className="p-3 bg-red-50 border border-red-200 rounded text-xs text-red-800">
                  {formError}
                </p>
              )}
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">Item Name</label>
                <input
                  required
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  placeholder="e.g. Black Wireless Earbuds Case"
                  className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:border-[#0B1F3A] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">
                  Found Location / Room
                </label>
                <input
                  required
                  value={foundLocation}
                  onChange={(e) => setFoundLocation(e.target.value)}
                  placeholder="e.g. Block D · Room 304"
                  className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:border-[#0B1F3A] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">
                  Contact Info
                </label>
                <input
                  required
                  value={contactInfo}
                  onChange={(e) => setContactInfo(e.target.value)}
                  placeholder="Phone number or department desk"
                  className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:border-[#0B1F3A] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">
                  Description (optional)
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Identifying marks, color, or where it is currently kept"
                  className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:border-[#0B1F3A] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">
                  Upload Item Photo (optional)
                </label>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleImageUpload}
                  className="w-full text-xs text-[#475569] file:mr-3 file:py-1.5 file:px-3 file:border file:border-[#CBD5E1] file:rounded file:bg-[#F6F7F9] file:text-xs file:font-medium"
                />
                {imageUrl && (
                  <img
                    src={imageUrl}
                    alt="Preview"
                    className="mt-2 h-24 w-auto rounded border border-[#E2E6EC] object-cover"
                  />
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPostForm(false)}
                  className="px-4 py-2 text-xs font-medium text-[#475569] border border-[#CBD5E1] rounded-md hover:bg-[#F6F7F9] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#0B1F3A] rounded-md hover:bg-[#132E54] cursor-pointer disabled:opacity-50"
                >
                  {submitting ? 'Posting...' : 'Publish Found Item'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Helpdesk & IT / Wi-Fi Support */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-[#E2E6EC]">
        <div className="bg-[#F6F7F9] border border-[#E2E6EC] rounded-lg p-6 space-y-3">
          <HelpCircle className="w-5 h-5 text-[#0B1F3A]" />
          <h3 className="font-serif text-xl font-semibold text-[#0B1F3A]">
            Campus Helpdesk
          </h3>
          <p className="text-sm text-[#475569] leading-relaxed">
            Student ID replacement, exam hall ticket issues, bus pass renewals, and general administrative inquiries.
          </p>
          <div className="pt-2 text-xs font-mono text-[#0F172A] space-y-1 tabular-nums">
            <div>Admin Block · Ground Floor Counter 2</div>
            <div>helpdesk@aitam.edu.in · +91 8945-245666</div>
            <div>Mon–Sat · 9:00 AM – 4:30 PM</div>
          </div>
        </div>

        <div className="bg-[#F6F7F9] border border-[#E2E6EC] rounded-lg p-6 space-y-3">
          <Wifi className="w-5 h-5 text-[#0B1F3A]" />
          <h3 className="font-serif text-xl font-semibold text-[#0B1F3A]">
            IT &amp; Wi-Fi Support
          </h3>
          <p className="text-sm text-[#475569] leading-relaxed">
            Institutional email activation, hostel &amp; block Wi-Fi credentials, Digital Library login help, and smart classroom AV support.
          </p>
          <div className="pt-2 text-xs font-mono text-[#0F172A] space-y-1 tabular-nums">
            <div>Central Computing Cell · Block D, 1st Floor</div>
            <div>it.support@aitam.edu.in · Ext. 209</div>
            <div>Mon–Sat · 8:30 AM – 5:30 PM</div>
          </div>
        </div>
      </section>
    </div>
  );
}
