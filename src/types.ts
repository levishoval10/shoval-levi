
export enum Status {
  COMPLETED = 'COMPLETED',
  IN_PROGRESS = 'IN_PROGRESS',
  NOT_STARTED = 'NOT_STARTED',
  PENDING = 'PENDING',
  EXPIRED = 'EXPIRED',
  VALID = 'VALID',
  FAILED = 'FAILED',
  PASSED = 'PASSED'
}

export type UserRole = 'admin' | 'user';

export interface Certificate {
  id: string;
  name: string;
  expiryDate: string;
  status: Status.VALID | Status.EXPIRED;
  fileUrl?: string;
}

export interface TheoryTest {
  id: string;
  subject: string;
  status: Status.PASSED | Status.FAILED | Status.PENDING;
  grade?: number;
  scheduledDate?: string;
  passDate?: string;
  fileUrl?: string;
  feePaid?: boolean;
}

export interface SyllabusItem {
  id: string;
  lessonNumber: number;
  title?: string;
  topics?: string[];
  description: string;
  status: Status;
  date?: string;
  duration?: string;
  charge?: number;
  isPaid?: boolean;
  aircraftType?: string;
  callsign?: string;
  picTime?: string;
  soloTime?: string;
  dualDayTime?: string;
  dualNightTime?: string;
  dualInstrumentTime?: string;
  fromField?: string;
  intermediateField?: string;
  toField?: string;
  landingsCount?: number;
  instructorName?: string;
}

export interface LogbookEntry {
  id: string;
  date: string;
  aircraftType: string;
  callsign: string;
  picTime: string;
  soloTime?: string;
  dualDayTime: string;
  dualNightTime: string;
  dualInstrumentTime: string;
  fromField: string;
  intermediateField: string;
  toField: string;
  landingsCount: number;
  instructorName: string;
  isSyllabusReference?: boolean;
}

export interface FlightPackage {
  id: string;
  hours: number;
  purchaseDate: string;
  pricePaid: number;
  description: string;
}

export interface Payment {
  id: string;
  amount: number;
  date: string;
  paymentDate?: string;
  description: string;
  isPaid: boolean;
  instructorApproved: boolean;
}

export interface Trainee {
  id: string;
  name: string;
  email: string;
  phone: string;
  image: string;
  password?: string; // For login
  role: UserRole;    // admin or user
  isApproved?: boolean; // For new registrations
  canApprovePayment?: boolean; // Special manager permission (Shoval)
  certificates: Certificate[];
  theoryTests: TheoryTest[];
  syllabus: SyllabusItem[];
  simulatorSyllabus: SyllabusItem[];
  payments: Payment[];
  flightPackages: FlightPackage[];
  simulatorPackages: FlightPackage[];
  logbook: LogbookEntry[];
}
