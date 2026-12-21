import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { Loader2 } from 'lucide-react';
import { auth, testConnection } from './services/firebaseConfig';
import {
  checkIsAdmin,
  checkSeedStatus,
  createLostFoundItem,
  fetchFacultyDirectory,
  fetchLostFoundItems,
  fetchPublicCampusData,
  fetchStudentsForRole,
  fetchTimetables,
  loadUserProfile,
  markLostFoundClaimed,
  toggleEventArchive,
  updateFacultySelfProfile,
} from './services/firestoreService';
import {
  SEED_DEPARTMENTS,
  SEED_EVENTS,
  SEED_FACILITIES,
  SEED_FACULTY,
  SEED_NOTICES,
  SEED_PROCEDURES,
  SEED_TIMETABLES,
} from './data/campusSeedData';
import type {
  DepartmentRecord,
  EventRecord,
  FacilityRecord,
  FacultyRecord,
  LostFoundItem,
  NoticeRecord,
  PortalModule,
  ProcedureRecord,
  StudentRecord,
  SyllabusItem,
  TimetableSlot,
  UserProfile,
  UserRole,
} from './types/portal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { RoleLanding } from './components/RoleLanding';
import { AuthScreen } from './components/AuthScreen';
import { PortalShell } from './components/PortalShell';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [currentUid, setCurrentUid] = useState<string | null>(null);
  const [activeRole, setActiveRole] = useState<UserRole | null>(null);
  const [authScreenRole, setAuthScreenRole] = useState<Exclude<UserRole, 'visitor'> | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [activeModule, setActiveModule] = useState<PortalModule>('overview');

  const [departments, setDepartments] = useState<DepartmentRecord[]>(SEED_DEPARTMENTS);
  const [facilities, setFacilities] = useState<FacilityRecord[]>(SEED_FACILITIES);
  const [events, setEvents] = useState<EventRecord[]>(SEED_EVENTS);
  const [notices, setNotices] = useState<NoticeRecord[]>(SEED_NOTICES);
  const [procedures, setProcedures] = useState<ProcedureRecord[]>(SEED_PROCEDURES);
  const [faculty, setFaculty] = useState<FacultyRecord[]>(SEED_FACULTY);
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [timetables, setTimetables] = useState<TimetableSlot[]>(SEED_TIMETABLES);
  const [lostFoundItems, setLostFoundItems] = useState<LostFoundItem[]>([]);
  const [isSeeded, setIsSeeded] = useState(false);
  const [loadingData, setLoadingData] = useState(false);

  // Startup Firestore connectivity check
  useEffect(() => {
    testConnection();
  }, []);

  // Load public catalog on mount (no login required, zero PII)
  const loadPublicCatalog = useCallback(async () => {
    const [catalog, seededFlag] = await Promise.all([
      fetchPublicCampusData(),
      checkSeedStatus(),
    ]);
    setDepartments(catalog.departments);
    setFacilities(catalog.facilities);
    setEvents(catalog.events);
    setNotices(catalog.notices);
    setProcedures(catalog.procedures);
    setIsSeeded(seededFlag || catalog.fromFirestore);
  }, []);

  useEffect(() => {
    loadPublicCatalog();
  }, [loadPublicCatalog]);

  // Load role-gated Firestore collections once authenticated
  const loadProtectedData = useCallback(async (role: UserRole, email: string) => {
    if (role === 'visitor') {
      setStudents([]);
      setLostFoundItems([]);
      return;
    }
    setLoadingData(true);
    try {
      const [facList, ttList, stuList, lfList] = await Promise.all([
        fetchFacultyDirectory().catch(() => SEED_FACULTY),
        fetchTimetables().catch(() => SEED_TIMETABLES),
        fetchStudentsForRole(role, email).catch(() => []),
        fetchLostFoundItems().catch(() => []),
      ]);
      setFaculty(facList);
      setTimetables(ttList);
      setStudents(stuList);
      setLostFoundItems(lfList);
    } finally {
      setLoadingData(false);
    }
  }, []);

  // Subscribe to Firebase Auth state ONCE — never auto-login or skip landing when null
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setCurrentUid(null);
        setUserProfile(null);
        setAuthReady(true);
        return;
      }
      setCurrentUid(user.uid);
      try {
        const profile = await loadUserProfile(user.uid);
        if (profile) {
          setUserProfile(profile);
        } else {
          const isAdmin = await checkIsAdmin(user.uid, user.email, user.emailVerified);
          setUserProfile({
            uid: user.uid,
            email: user.email || '',
            displayName: user.displayName || user.email?.split('@')[0] || 'User',
            role: isAdmin ? 'admin' : 'student',
          });
        }
      } catch {
        // Keep landing accessible if profile read fails
      } finally {
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, []);

  const handleRefreshAll = useCallback(async () => {
    await loadPublicCatalog();
    if (activeRole && activeRole !== 'visitor' && auth.currentUser?.email) {
      await loadProtectedData(activeRole, auth.currentUser.email);
    }
  }, [loadPublicCatalog, loadProtectedData, activeRole]);

  const handleSelectRoleFromLanding = (role: UserRole) => {
    if (role === 'visitor') {
      // Visitor enters directly with NO login required
      setAuthScreenRole(null);
      setActiveRole('visitor');
      setActiveModule('overview');
      return;
    }
    // Student, Faculty, Parent, Admin ALWAYS go to the dedicated Login / Register screen
    setActiveRole(null);
    setAuthScreenRole(role);
  };

  const handleExploreModuleFromLanding = (module: PortalModule) => {
    setAuthScreenRole(null);
    setActiveRole('visitor');
    setActiveModule(module);
  };

  const handleAuthenticated = async (role: Exclude<UserRole, 'visitor'>) => {
    setAuthScreenRole(null);
    const user = auth.currentUser;
    if (user) {
      const profile = await loadUserProfile(user.uid).catch(() => null);
      if (profile) setUserProfile(profile);
      setCurrentUid(user.uid);
      await loadProtectedData(role, user.email || '');
    }
    setActiveRole(role);
    setActiveModule(role === 'admin' ? 'admin' : 'overview');
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch {
      // Proceed resetting view state cleanly
    }
    setActiveRole(null);
    setAuthScreenRole(null);
    setUserProfile(null);
    setCurrentUid(null);
    setStudents([]);
    setLostFoundItems([]);
    setActiveModule('overview');
  };

  const handleCreateLostFound = async (input: {
    itemName: string;
    description: string;
    foundLocation: string;
    contactInfo: string;
    imageUrl?: string;
  }) => {
    if (!currentUid) throw new Error('Please sign in first.');
    const created = await createLostFoundItem({
      ...input,
      postedByUid: currentUid,
      postedByName: userProfile?.displayName || 'AITAM Member',
    });
    setLostFoundItems((prev) => [created, ...prev]);
  };

  const handleMarkClaimed = async (itemId: string) => {
    const claimedBy = userProfile?.displayName || 'AITAM Member';
    await markLostFoundClaimed(itemId, claimedBy);
    setLostFoundItems((prev) =>
      prev.map((item) =>
        item.id === itemId
          ? {
              ...item,
              status: 'claimed',
              claimedByName: claimedBy,
              claimedAt: new Date().toISOString().slice(0, 10),
            }
          : item
      )
    );
  };

  const handleSaveFacultyProfile = async (
    facultyId: string,
    updates: { contactNumber: string; photoUrl: string }
  ) => {
    await updateFacultySelfProfile(facultyId, {
      ...updates,
      uid: currentUid || undefined,
    });
    setFaculty((prev) =>
      prev.map((f) => (f.id === facultyId ? { ...f, ...updates } : f))
    );
  };

  const handleSaveSyllabus = async (facultyId: string, updated: SyllabusItem[]) => {
    await updateFacultySelfProfile(facultyId, {
      syllabusTracker: updated,
      uid: currentUid || undefined,
    });
    setFaculty((prev) =>
      prev.map((f) => (f.id === facultyId ? { ...f, syllabusTracker: updated } : f))
    );
  };

  const handleToggleEventArchive = async (eventId: string, archived: boolean) => {
    await toggleEventArchive(eventId, archived);
    setEvents((prev) =>
      prev.map((e) => (e.id === eventId ? { ...e, archived } : e))
    );
  };

  // Loading spinner while Firebase Auth initializes
  if (!authReady) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-7 h-7 text-[#0B1F3A] animate-spin" />
        <p className="font-serif text-xl font-bold text-[#0B1F3A]">AITAM</p>
        <p className="text-xs text-[#64748B]">Initializing portal...</p>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      {authScreenRole ? (
        <AuthScreen
          selectedRole={authScreenRole}
          onBack={() => {
            setAuthScreenRole(null);
            setActiveRole(null);
          }}
          onChangeRole={(r) => setAuthScreenRole(r)}
          onAuthenticated={handleAuthenticated}
        />
      ) : !activeRole || (activeRole !== 'visitor' && !currentUid) ? (
        <RoleLanding
          onSelectRole={handleSelectRoleFromLanding}
          onExploreModule={handleExploreModuleFromLanding}
        />
      ) : (
        <PortalShell
          role={activeRole}
          userProfile={userProfile}
          currentUid={currentUid}
          activeModule={activeModule}
          onSelectModule={setActiveModule}
          onSwitchRoleOrExit={() => {
            setActiveRole(null);
            setAuthScreenRole(null);
            setActiveModule('overview');
          }}
          onSignOut={handleLogout}
          departments={departments}
          facilities={facilities}
          events={events}
          notices={notices}
          procedures={procedures}
          faculty={faculty}
          students={students}
          timetables={timetables}
          lostFoundItems={lostFoundItems}
          isSeeded={isSeeded}
          loadingData={loadingData}
          onRefreshAll={handleRefreshAll}
          onCreateLostFound={handleCreateLostFound}
          onMarkClaimed={handleMarkClaimed}
          onSaveFacultyProfile={handleSaveFacultyProfile}
          onSaveSyllabus={handleSaveSyllabus}
          onToggleEventArchive={handleToggleEventArchive}
        />
      )}
    </ErrorBoundary>
  );
}
