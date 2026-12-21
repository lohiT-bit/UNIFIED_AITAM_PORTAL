import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  db,
  handleFirestoreError,
  INITIAL_ADMIN_EMAIL,
  OperationType,
} from './firebaseConfig';
import {
  SEED_DEPARTMENTS,
  SEED_EVENTS,
  SEED_FACILITIES,
  SEED_FACULTY,
  SEED_LOST_FOUND,
  SEED_NOTICES,
  SEED_PROCEDURES,
  SEED_STUDENTS,
  SEED_TIMETABLES,
} from '../data/campusSeedData';
import type {
  DepartmentCode,
  DepartmentRecord,
  EventRecord,
  ExtractedCircular,
  FacilityRecord,
  FacultyRecord,
  LostFoundItem,
  NoticeRecord,
  ProcedureRecord,
  StudentRecord,
  SyllabusItem,
  TimetableSlot,
  UserProfile,
} from '../types/portal';
import { makeSafeId } from '../utils/dates';

export async function checkSeedStatus(): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'meta', 'seedStatus'));
    return snap.exists() && Boolean(snap.data()?.seeded);
  } catch {
    return false;
  }
}

export async function checkIsAdmin(uid: string, email?: string | null, emailVerified?: boolean): Promise<boolean> {
  if (emailVerified && email?.toLowerCase() === INITIAL_ADMIN_EMAIL) {
    return true;
  }
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function loadUserProfile(uid: string): Promise<UserProfile | null> {
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? (snap.data() as UserProfile) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${uid}`);
  }
}

export async function saveUserProfile(profile: UserProfile): Promise<void> {
  const path = `users/${profile.uid}`;
  try {
    const ref = doc(db, 'users', profile.uid);
    const existing = await getDoc(ref);
    if (existing.exists()) {
      const updatePayload: Record<string, unknown> = {
        displayName: profile.displayName.slice(0, 120),
        updatedAt: serverTimestamp(),
      };
      if (profile.department) updatePayload.department = profile.department;
      if (profile.rollNumber) updatePayload.rollNumber = profile.rollNumber.slice(0, 32);
      if (profile.linkedStudentRoll) updatePayload.linkedStudentRoll = profile.linkedStudentRoll.slice(0, 32);
      if (profile.photoUrl) updatePayload.photoUrl = profile.photoUrl.slice(0, 600);
      if (typeof profile.emailVerifiedByCode === 'boolean') {
        updatePayload.emailVerifiedByCode = profile.emailVerifiedByCode;
      }
      await updateDoc(ref, updatePayload);
    } else {
      const createPayload: Record<string, unknown> = {
        uid: profile.uid,
        email: profile.email.toLowerCase().slice(0, 180),
        displayName: profile.displayName.slice(0, 120),
        role: profile.role,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (profile.department) createPayload.department = profile.department;
      if (profile.rollNumber) createPayload.rollNumber = profile.rollNumber.slice(0, 32);
      if (profile.linkedStudentRoll) createPayload.linkedStudentRoll = profile.linkedStudentRoll.slice(0, 32);
      if (profile.photoUrl) createPayload.photoUrl = profile.photoUrl.slice(0, 600);
      if (typeof profile.emailVerifiedByCode === 'boolean') {
        createPayload.emailVerifiedByCode = profile.emailVerifiedByCode;
      }
      await setDoc(ref, createPayload);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// Public catalog loaders (always bounded with limit)
export async function fetchPublicCampusData(): Promise<{
  departments: DepartmentRecord[];
  facilities: FacilityRecord[];
  events: EventRecord[];
  notices: NoticeRecord[];
  procedures: ProcedureRecord[];
  fromFirestore: boolean;
}> {
  try {
    const [deptSnap, facSnap, evtSnap, notSnap, procSnap] = await Promise.all([
      getDocs(query(collection(db, 'departments'), limit(20))),
      getDocs(query(collection(db, 'facilities'), limit(30))),
      getDocs(query(collection(db, 'events'), limit(100))),
      getDocs(query(collection(db, 'notices'), limit(100))),
      getDocs(query(collection(db, 'procedures'), limit(20))),
    ]);

    const hasAny =
      !deptSnap.empty ||
      !facSnap.empty ||
      !evtSnap.empty ||
      !notSnap.empty ||
      !procSnap.empty;

    return {
      departments: deptSnap.empty
        ? SEED_DEPARTMENTS
        : deptSnap.docs.map((d) => d.data() as DepartmentRecord),
      facilities: facSnap.empty
        ? SEED_FACILITIES
        : facSnap.docs.map((d) => d.data() as FacilityRecord),
      events: evtSnap.empty
        ? SEED_EVENTS
        : evtSnap.docs
            .map((d) => d.data() as EventRecord)
            .sort((a, b) => (b.eventDate || '').localeCompare(a.eventDate || '')),
      notices: notSnap.empty
        ? SEED_NOTICES
        : notSnap.docs.map((d) => d.data() as NoticeRecord),
      procedures: procSnap.empty
        ? SEED_PROCEDURES
        : procSnap.docs.map((d) => d.data() as ProcedureRecord),
      fromFirestore: hasAny,
    };
  } catch (err) {
    console.warn('Public catalog read fallback:', err);
    return {
      departments: SEED_DEPARTMENTS,
      facilities: SEED_FACILITIES,
      events: SEED_EVENTS,
      notices: SEED_NOTICES,
      procedures: SEED_PROCEDURES,
      fromFirestore: false,
    };
  }
}

export async function fetchFacultyDirectory(): Promise<FacultyRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'faculty'), limit(100)));
    return snap.empty ? SEED_FACULTY : snap.docs.map((d) => d.data() as FacultyRecord);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'faculty');
  }
}

export async function fetchTimetables(): Promise<TimetableSlot[]> {
  try {
    const snap = await getDocs(query(collection(db, 'timetables'), limit(200)));
    return snap.empty ? SEED_TIMETABLES : snap.docs.map((d) => d.data() as TimetableSlot);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'timetables');
  }
}

export async function fetchStudentsForRole(
  role: string,
  email: string
): Promise<StudentRecord[]> {
  const normalized = email.toLowerCase();
  try {
    if (role === 'admin' || role === 'faculty') {
      const snap = await getDocs(query(collection(db, 'students'), limit(200)));
      return snap.empty ? (role === 'admin' ? [] : SEED_STUDENTS) : snap.docs.map((d) => d.data() as StudentRecord);
    }
    if (role === 'student') {
      const q = query(
        collection(db, 'students'),
        where('email', '==', normalized),
        limit(5)
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as StudentRecord);
    }
    if (role === 'parent') {
      const q = query(
        collection(db, 'students'),
        where('parentEmail', '==', normalized),
        limit(5)
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as StudentRecord);
    }
    return [];
  } catch (err) {
    console.warn('Student query notice:', err);
    return [];
  }
}

export async function fetchLostFoundItems(): Promise<LostFoundItem[]> {
  try {
    const snap = await getDocs(query(collection(db, 'lostFound'), limit(100)));
    return snap.empty
      ? []
      : snap.docs.map((d) => d.data() as LostFoundItem);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'lostFound');
  }
}

export async function createLostFoundItem(input: {
  itemName: string;
  description: string;
  foundLocation: string;
  contactInfo: string;
  imageUrl?: string;
  postedByUid: string;
  postedByName: string;
}): Promise<LostFoundItem> {
  const id = makeSafeId('lf');
  const record: LostFoundItem = {
    id,
    itemName: input.itemName.trim().slice(0, 140),
    description: input.description.trim().slice(0, 1000),
    foundLocation: input.foundLocation.trim().slice(0, 160),
    contactInfo: input.contactInfo.trim().slice(0, 160),
    imageUrl: input.imageUrl?.trim().slice(0, 250000) || '',
    postedByUid: input.postedByUid,
    postedByName: input.postedByName.trim().slice(0, 120),
    status: 'active',
  };
  try {
    await setDoc(doc(db, 'lostFound', id), {
      ...record,
      createdAt: serverTimestamp(),
    });
    return record;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `lostFound/${id}`);
  }
}

export async function markLostFoundClaimed(
  itemId: string,
  claimedByName: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'lostFound', itemId), {
      status: 'claimed',
      claimedByName: claimedByName.slice(0, 120),
      claimedAt: new Date().toISOString().slice(0, 10),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `lostFound/${itemId}`);
  }
}

export async function updateFacultySelfProfile(
  facultyId: string,
  updates: {
    contactNumber?: string;
    photoUrl?: string;
    syllabusTracker?: SyllabusItem[];
    uid?: string;
  }
): Promise<void> {
  try {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.contactNumber !== undefined) clean.contactNumber = updates.contactNumber.trim().slice(0, 30);
    if (updates.photoUrl !== undefined) clean.photoUrl = updates.photoUrl.trim().slice(0, 2000);
    if (updates.syllabusTracker !== undefined) clean.syllabusTracker = updates.syllabusTracker;
    if (updates.uid) clean.uid = updates.uid;
    await updateDoc(doc(db, 'faculty', facultyId), clean);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `faculty/${facultyId}`);
  }
}

export async function adminUpdateFacultyDesignation(
  facultyId: string,
  designation: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'faculty', facultyId), {
      designation: designation.trim().slice(0, 100),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `faculty/${facultyId}`);
  }
}

export async function publishApprovedCircular(
  extracted: ExtractedCircular,
  adminUid: string,
  adminName: string
): Promise<{ noticeId: string; eventId?: string }> {
  const noticeId = makeSafeId('not');
  const notice: NoticeRecord = {
    id: noticeId,
    scope: extracted.scope,
    category: extracted.category,
    title: extracted.title.trim().slice(0, 200),
    description: extracted.description.trim().slice(0, 4000),
    eventDate: extracted.eventDate || '',
    deadlineDate: extracted.deadlineDate || '',
    eligibility: extracted.eligibility.slice(0, 20),
    eligibleDepartments: extracted.eligibleDepartments.slice(0, 12),
    coordinators: extracted.coordinators.slice(0, 10),
    publishedByUid: adminUid,
    publishedByName: adminName.slice(0, 120),
  };

  try {
    await setDoc(doc(db, 'notices', noticeId), {
      ...notice,
      createdAt: serverTimestamp(),
    });

    let eventId: string | undefined;
    if (extracted.category === 'Event') {
      eventId = makeSafeId('evt');
      const evt: EventRecord = {
        id: eventId,
        title: notice.title,
        category: 'Event',
        scope: notice.scope,
        description: notice.description,
        eventDate: notice.eventDate || new Date().toISOString().slice(0, 10),
        deadlineDate: notice.deadlineDate || '',
        venue: 'AITAM Campus',
        eligibility: notice.eligibility,
        coordinators: notice.coordinators,
        archived: false,
        createdByUid: adminUid,
      };
      await setDoc(doc(db, 'events', eventId), {
        ...evt,
        createdAt: serverTimestamp(),
      });
    }
    return { noticeId, eventId };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `notices/${noticeId}`);
  }
}

export async function toggleEventArchive(eventId: string, archived: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'events', eventId), { archived });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `events/${eventId}`);
  }
}

export async function queryEligibleStudentsForCircular(
  scope: string,
  eligibleDepartments: string[]
): Promise<StudentRecord[]> {
  try {
    const allSnap = await getDocs(query(collection(db, 'students'), limit(200)));
    const all = allSnap.docs.map((d) => d.data() as StudentRecord);
    if (scope === 'College-Wide' || eligibleDepartments.includes('ALL')) {
      return all;
    }
    const targetSet = new Set<string>([scope, ...eligibleDepartments]);
    return all.filter((s) => targetSet.has(s.department));
  } catch (err) {
    console.warn('Could not query students:', err);
    return [];
  }
}

export async function seedDatabaseByAdmin(): Promise<{ counts: Record<string, number> }> {
  try {
    const batch = writeBatch(db);
    SEED_DEPARTMENTS.forEach((item) => batch.set(doc(db, 'departments', item.id), item));
    SEED_FACILITIES.forEach((item) => batch.set(doc(db, 'facilities', item.id), item));
    SEED_EVENTS.forEach((item) => batch.set(doc(db, 'events', item.id), item));
    SEED_NOTICES.forEach((item) => batch.set(doc(db, 'notices', item.id), item));
    SEED_PROCEDURES.forEach((item) => batch.set(doc(db, 'procedures', item.id), item));
    SEED_STUDENTS.forEach((item) => batch.set(doc(db, 'students', item.id), item));
    SEED_FACULTY.forEach((item) => batch.set(doc(db, 'faculty', item.id), item));
    SEED_TIMETABLES.forEach((item) => batch.set(doc(db, 'timetables', item.id), item));
    SEED_LOST_FOUND.forEach((item) =>
      batch.set(doc(db, 'lostFound', item.id), { ...item, createdAt: serverTimestamp() })
    );
    batch.set(doc(db, 'meta', 'seedStatus'), {
      seeded: true,
      seededAt: serverTimestamp(),
    });
    await batch.commit();

    return {
      counts: {
        departments: SEED_DEPARTMENTS.length,
        facilities: SEED_FACILITIES.length,
        events: SEED_EVENTS.length,
        notices: SEED_NOTICES.length,
        procedures: SEED_PROCEDURES.length,
        students: SEED_STUDENTS.length,
        faculty: SEED_FACULTY.length,
        timetables: SEED_TIMETABLES.length,
        lostFound: SEED_LOST_FOUND.length,
      },
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'batchSeed');
  }
}

export function getDepartmentLabel(code?: DepartmentCode): string {
  const found = SEED_DEPARTMENTS.find((d) => d.code === code);
  return found ? `${found.code} — ${found.name}` : code || 'All Departments';
}
