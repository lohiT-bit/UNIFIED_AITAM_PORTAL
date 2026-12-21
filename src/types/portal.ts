export type DepartmentCode =
  | 'CSE'
  | 'IT'
  | 'ECE'
  | 'EEE'
  | 'MECH'
  | 'CSM'
  | 'CSD'
  | 'CSC';

export const DEPARTMENT_CODES: DepartmentCode[] = [
  'CSE',
  'IT',
  'ECE',
  'EEE',
  'MECH',
  'CSM',
  'CSD',
  'CSC',
];

export type UserRole = 'student' | 'faculty' | 'parent' | 'visitor' | 'admin';

export type PortalModule =
  | 'overview'
  | 'departments'
  | 'academics'
  | 'facilities'
  | 'events'
  | 'procedures'
  | 'services'
  | 'facultyProfile'
  | 'childDetail'
  | 'admin';

export type CircularScope = 'College-Wide' | DepartmentCode;
export type CircularCategory = 'Event' | 'Exam' | 'Fee' | 'General Notice';

export interface Coordinator {
  name: string;
  phone: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: Exclude<UserRole, 'visitor'>;
  department?: DepartmentCode;
  rollNumber?: string;
  linkedStudentRoll?: string;
  photoUrl?: string;
  emailVerifiedByCode?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DepartmentRecord {
  id: DepartmentCode;
  code: DepartmentCode;
  name: string;
  block: string;
  hodName: string;
  email: string;
  phone: string;
  established: number;
  intake: number;
  overview: string;
  courses: string[];
  labs: string[];
  updatedAt?: unknown;
}

export interface FacilityRecord {
  id: string;
  name: string;
  category: 'Residential & Dining' | 'Learning & Labs' | 'Campus Life' | 'Student Support' | 'Administration';
  location: string;
  timings: string;
  contact: string;
  summary: string;
  highlights: string[];
  imageUrl?: string;
}

export interface EventRecord {
  id: string;
  title: string;
  category:
    | 'Workshop'
    | 'Hackathon'
    | 'Ideathon'
    | 'Cultural Event'
    | 'Guest Lecture'
    | 'Seminar'
    | 'Event'
    | 'Exam'
    | 'Fee'
    | 'General Notice';
  scope: CircularScope;
  description: string;
  eventDate: string; // ISO YYYY-MM-DD
  deadlineDate?: string; // ISO YYYY-MM-DD
  venue?: string;
  eligibility: string[];
  coordinators: Coordinator[];
  archived?: boolean;
  imageUrl?: string;
  createdByUid?: string;
  createdAt?: unknown;
}

export interface NoticeRecord {
  id: string;
  scope: CircularScope;
  category: CircularCategory;
  title: string;
  description: string;
  eventDate?: string;
  deadlineDate?: string;
  eligibility: string[];
  eligibleDepartments: string[];
  coordinators: Coordinator[];
  publishedByUid?: string;
  publishedByName?: string;
  createdAt?: unknown;
}

export interface ProcedureRecord {
  id: string;
  title: string;
  office: string;
  processingTime: string;
  summary: string;
  steps: string[];
  documentsRequired: string[];
}

export interface SubjectMark {
  code: string;
  subject: string;
  internal: number;
  external: number;
  total: number;
  grade: string;
  credits: number;
}

export interface StudentRecord {
  id: string; // roll number
  rollNumber: string;
  name: string;
  department: DepartmentCode;
  year: number;
  section: string;
  regularClassroom: string;
  email: string;
  parentName: string;
  parentEmail: string;
  photoUrl?: string;
  attendancePercent: number;
  cgpa: number;
  feeDues: number;
  feeDueDate?: string;
  examAlerts?: Array<{ subject: string; date: string; time: string; room: string }>;
  marks: SubjectMark[];
}

export interface SyllabusItem {
  subject: string;
  code: string;
  completedUnits: number;
  totalUnits: number;
  semester: string;
}

export interface FacultyRecord {
  id: string;
  uid?: string;
  name: string;
  department: DepartmentCode;
  designation: string; // Admin-locked
  contactNumber: string;
  email: string;
  cabinLocation: string;
  qualification: string;
  photoUrl?: string;
  subjects: string[];
  syllabusTracker: SyllabusItem[];
  updatedAt?: unknown;
}

export interface TimetableSlot {
  id: string;
  department: DepartmentCode;
  year: number;
  section: string;
  day: 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday';
  period: number;
  startTime: string; // HH:MM 24h
  endTime: string; // HH:MM 24h
  subject: string;
  room: string;
  facultyName: string;
}

export interface LostFoundItem {
  id: string;
  itemName: string;
  description: string;
  foundLocation: string;
  contactInfo: string;
  imageUrl?: string;
  postedByUid: string;
  postedByName: string;
  status: 'active' | 'claimed';
  claimedByName?: string;
  claimedAt?: string;
  createdAt?: unknown;
}

export interface ExtractedCircular {
  scope: CircularScope;
  category: CircularCategory;
  title: string;
  description: string;
  eventDate: string;
  deadlineDate: string;
  eligibility: string[];
  eligibleDepartments: string[];
  coordinators: Coordinator[];
}
