import { Trainee, Status, SyllabusItem } from './types';

export const FLIGHT_TOPICS = [
  "הכרת המטוס",
  "הסעה והמראה",
  "טיסה ישרה ואופקית",
  "פניות",
  "טיסה איטית",
  "הזדקרויות",
  "הקפות ונחיתות",
  "ניווט מגע",
  "ניווט מכשירים",
  "חירום",
  "סולו"
];

export const SIMULATOR_TOPICS = [
  "נוהלי מכשירים",
  "תהליכי חירום",
  "הנמכות (ILS/VOR)",
  "תרגול קשר (ATC)",
  "טיסה עיוורת",
  "תהליכי יציאה וכניסה",
  "ניהול קוקפיט"
];

export const THEORY_SUBJECTS = [
  "ספר מטוס סגור",
  "ספר מטוס פתוח",
  "ידע טכני כללי",
  "מטאורולוגיה",
  "חוקה",
  "נווטות",
  "ביצועי אנוש",
  "רדיו טלפון"
];


export const MOCK_TRAINEES: Trainee[] = [
  {
    id: 'admin-shoval',
    name: 'שובל',
    email: 'levi10shoval@gmail.com',
    phone: '050-0000000',
    image: 'https://picsum.photos/seed/shoval/200/200',
    password: '1232',
    role: 'admin',
    isApproved: true,
    certificates: [],
    theoryTests: [],
    syllabus: [],
    simulatorSyllabus: [],
    flightPackages: [],
    simulatorPackages: [],
    logbook: [],
    payments: []
  },
  {
    id: '1',
    name: 'יוסי כהן',
    email: 'yossi@example.com',
    phone: '054-1234567',
    image: 'https://picsum.photos/seed/yossi/200/200',
    password: '123',
    role: 'user',
    isApproved: true,
    certificates: [
      { id: 'c1', name: 'תעודה רפואית דרגה 1', expiryDate: '2024-12-01', status: Status.VALID },
      { id: 'c2', name: 'רישיון רדיו', expiryDate: '2025-06-15', status: Status.VALID }
    ],
    theoryTests: [
      { id: 't1', subject: 'ידע טכני כללי', status: Status.PASSED, grade: 92, scheduledDate: '2023-08-15', feePaid: true },
      { id: 't2', subject: 'ניווט', status: Status.PENDING, scheduledDate: '2024-03-20', feePaid: false }
    ],
    syllabus: [
      {
        id: 's1',
        lessonNumber: 1,
        topics: ["הכרת המטוס"],
        title: 'הכרת המטוס ובדיקות קרקע',
        description: 'שיעור ראשון - הכרת הקוקפיט',
        status: Status.COMPLETED,
        date: '2023-10-01',
        duration: "1.2",
        charge: 480,
        isPaid: true,
        aircraftType: 'Cessna 172',
        callsign: '4X-CGA',
        dualDayTime: '1.2',
        fromField: 'LLHZ',
        toField: 'LLHZ',
        landingsCount: 3,
        instructorName: 'מדריך א'
      }
    ],
    simulatorSyllabus: [
      { id: 'sim1', lessonNumber: 1, topics: ["נוהלי מכשירים"], title: "מבוא לסימולטור", description: "הכרת מכשור וטיסה בסיסית", status: Status.COMPLETED, date: '2023-10-15', duration: "1.0", charge: 400, isPaid: true }
    ],
    flightPackages: [
      { id: 'fp1', hours: 10, purchaseDate: '2023-09-01', pricePaid: 10000, description: 'חבילת 10 שעות PPL' }
    ],
    simulatorPackages: [],
    logbook: [],
    payments: [
      { id: 'p1', amount: 1500, date: '2023-10-05', description: 'חבילת 5 שעות טיסה', isPaid: true, instructorApproved: true }
    ]
  }
];