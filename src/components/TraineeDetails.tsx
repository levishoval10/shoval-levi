
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Trainee, Status, SyllabusItem, FlightPackage, LogbookEntry, Certificate, Payment, TheoryTest } from '../types';
import StatusBadge from './StatusBadge';
import { generateTraineeInsights } from '../services/geminiService';
import { StorageService } from '../services/storageService';
import { THEORY_SUBJECTS } from '../constants';

interface TraineeDetailsProps {
  trainee: Trainee;
  onBack?: () => void;
  onUpdate: (trainee: Trainee) => void;
  flightTopics: string[];
  simulatorTopics: string[];
  currentUser?: Trainee | null;
}

type Tab = 'overview' | 'certificates' | 'theory_tests' | 'syllabus' | 'simulator' | 'logbook' | 'training_payments' | 'packages' | 'profile';

const TraineeDetails: React.FC<TraineeDetailsProps> = ({ trainee, onBack, onUpdate, flightTopics, simulatorTopics, currentUser }) => {
  const [activeTab, setActiveTab] = useState<Tab>('overview');
  const [insights, setInsights] = useState<string>('');
  const [loadingInsights, setLoadingInsights] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  // Edit states
  const [editingSyllabusId, setEditingSyllabusId] = useState<string | null>(null);
  const [editSyllabusData, setEditSyllabusData] = useState<Partial<SyllabusItem>>({});

  const [editingLogbookId, setEditingLogbookId] = useState<string | null>(null);
  const [editLogbookData, setEditLogbookData] = useState<Partial<LogbookEntry>>({});

  // Form states for Syllabus (Add New)
  const [newSyllabusTopics, setNewSyllabusTopics] = useState<string[]>([]);
  const [newSyllabusTitle, setNewSyllabusTitle] = useState("");
  const [newSyllabusDesc, setNewSyllabusDesc] = useState("");
  const [newLessonDuration, setNewLessonDuration] = useState("");
  const [newLessonCharge, setNewLessonCharge] = useState<number>(0);

  // Logbook fields for Flight Syllabus & Manual Logbook
  const [newAircraftType, setNewAircraftType] = useState("Cessna 172");
  const [newCallsign, setNewCallsign] = useState("");
  const [newFromField, setNewFromField] = useState("LLHZ");
  const [newInterField, setNewInterField] = useState("");
  const [newToField, setNewToField] = useState("LLHZ");
  const [newLandings, setNewLandings] = useState(1);
  const [newInstructor, setNewInstructor] = useState("מדריך");
  const [newPicTime, setNewPicTime] = useState("0.0");
  const [newSoloTime, setNewSoloTime] = useState("0.0");
  const [newDualDay, setNewDualDay] = useState("0.0");
  const [newDualNight, setNewDualNight] = useState("0.0");
  const [newDualInst, setNewDualInst] = useState("0.0");
  const [newLogDate, setNewLogDate] = useState(new Date().toISOString().split('T')[0]);

  // Package Form
  const [pkgHours, setPkgHours] = useState("");
  const [pkgPrice, setPkgPrice] = useState("");
  const [pkgDesc, setPkgDesc] = useState("");

  // Payment Form
  const [payAmount, setPayAmount] = useState("");
  const [payDesc, setPayDesc] = useState("");
  const [payDate, setPayDate] = useState(new Date().toISOString().split('T')[0]);

  // Theory Test Form
  const [theorySubject, setTheorySubject] = useState(THEORY_SUBJECTS[0]);
  const [theoryPassDate, setTheoryPassDate] = useState(new Date().toISOString().split('T')[0]);
  const [theoryGrade, setTheoryGrade] = useState("");
  const [theoryFile, setTheoryFile] = useState<File | null>(null);

  // Profile update states
  const [editName, setEditName] = useState(trainee.name);
  const [editPhone, setEditPhone] = useState(trainee.phone);
  const [editPassword, setEditPassword] = useState(trainee.password || '');
  const [profilePic, setProfilePic] = useState<File | null>(null);

  // Certificate form states
  const [newCertName, setNewCertName] = useState("");
  const [newCertDate, setNewCertDate] = useState("");
  const [newCertFile, setNewCertFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);


  const fetchInsights = async () => {
    setLoadingInsights(true);
    const result = await generateTraineeInsights(trainee);
    setInsights(result);
    setLoadingInsights(false);
  };

  useEffect(() => {
    if (activeTab === 'overview' && !insights) {
      fetchInsights();
    }
  }, [activeTab]);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsUploading(true);
    let updatedImage = trainee.image;

    try {
      if (profilePic) {
        const path = `trainees/${trainee.id}/profile_${Date.now()}`;
        updatedImage = await StorageService.uploadFile(path, profilePic, profilePic.name);
      }
      onUpdate({ ...trainee, name: editName, phone: editPhone, password: editPassword, image: updatedImage });
      alert('הפרופיל עודכן בהצלחה');
    } catch (error) {
      console.error("Profile update error:", error);
      alert("שגיאה בעדכון הפרופיל");
    } finally {
      setIsUploading(false);
    }
  };

  const getStatusFromDate = (dateStr: string): Status.VALID | Status.EXPIRED => {
    if (!dateStr) return Status.EXPIRED;
    const expiry = new Date(dateStr);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return expiry >= today ? Status.VALID : Status.EXPIRED;
  };

  const reconciliation = useMemo(() => {
    const totalPaidAmount = trainee.payments
      .filter(p => p.isPaid)
      .reduce((acc, p) => acc + p.amount, 0);

    const allBillableItems = [
      ...trainee.syllabus.map(s => ({ ...s, source: 'flight' })),
      ...trainee.simulatorSyllabus.map(s => ({ ...s, source: 'sim' }))
    ]
      .sort((a, b) => {
        if (a.date && b.date) return new Date(a.date).getTime() - new Date(b.date).getTime();
        return a.lessonNumber - b.lessonNumber;
      });

    let runningPaidBalance = totalPaidAmount;
    const itemsWithOffsetStatus = allBillableItems.map(item => {
      const cost = item.charge || 0;
      const isOffset = runningPaidBalance >= cost && cost > 0;
      if (isOffset) {
        runningPaidBalance -= cost;
      }
      return { ...item, isOffset };
    });

    const totalTrainingCost = allBillableItems.reduce((acc, item) => acc + (item.charge || 0), 0);
    const remainingToPay = Math.max(0, totalTrainingCost - totalPaidAmount);

    return {
      totalPaidAmount,
      totalTrainingCost,
      remainingToPay,
      itemsWithOffsetStatus,
      offsetMap: new Map(itemsWithOffsetStatus.map(i => [i.id, i.isOffset]))
    };
  }, [trainee]);

  const handleDurationChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setNewLessonDuration(val);
    const numVal = parseFloat(val);
    if (!isNaN(numVal)) {
      setNewLessonCharge(Math.round(numVal * 400));
    } else {
      setNewLessonCharge(0);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setNewCertFile(file);
    }
  };

  const addCertificate = async () => {
    if (!newCertName || !newCertDate) {
      alert("אנא מלא שם תעודה ותאריך תוקף");
      return;
    }

    setIsUploading(true);
    try {
      const id = Math.random().toString(36).substr(2, 9);
      let fileUrl = undefined;

      if (newCertFile) {
        const path = `trainees/${trainee.id}/certificates/${id}`;
        fileUrl = await StorageService.uploadFile(path, newCertFile, newCertFile.name);
      }

      const newCert: Certificate = {
        id,
        name: newCertName,
        expiryDate: newCertDate,
        status: getStatusFromDate(newCertDate),
        fileUrl
      };

      onUpdate({ ...trainee, certificates: [...trainee.certificates, newCert] });
      setNewCertName(""); setNewCertDate(""); setNewCertFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (error) {
      console.error("Certificate upload error:", error);
      alert("שגיאה בהעלאת התעודה");
    } finally {
      setIsUploading(false);
    }
  };


  const handleDeleteCertificate = (id: string) => {
    if (confirm("האם למחוק תעודה זו?")) {
      onUpdate({ ...trainee, certificates: trainee.certificates.filter(c => c.id !== id) });
    }
  };

  const addTheoryTest = async () => {
    if (!theorySubject || !theoryPassDate) {
      alert("אנא מלא מקצוע ותאריך מעבר");
      return;
    }

    setIsUploading(true);
    try {
      const id = Math.random().toString(36).substr(2, 9);
      let fileUrl = undefined;

      if (theoryFile) {
        const path = `trainees/${trainee.id}/theory/${id}`;
        fileUrl = await StorageService.uploadFile(path, theoryFile, theoryFile.name);
      }

      const newTest: TheoryTest = {
        id,
        subject: theorySubject,
        status: Status.PASSED,
        passDate: theoryPassDate,
        grade: parseInt(theoryGrade) || undefined,
        fileUrl,
        feePaid: true
      };

      onUpdate({ ...trainee, theoryTests: [...(trainee.theoryTests || []), newTest] });
      setTheoryGrade(""); setTheoryFile(null);
      alert("אישור המבחן נשמר בהצלחה");
    } catch (error) {
      console.error("Theory upload error:", error);
      alert("שגיאה בהעלאת אישור המבחן");
    } finally {
      setIsUploading(false);
    }
  };

  const toggleTopic = (topic: string) => {
    setNewSyllabusTopics(prev =>
      prev.includes(topic) ? prev.filter(t => t !== topic) : [...prev, topic]
    );
  };

  const handleAddSyllabus = (isSimulator: boolean) => {
    if (newSyllabusTopics.length === 0 && !newSyllabusTitle) {
      alert("אנא בחר לפחות נושא אחד או הזן כותרת לשיעור");
      return;
    }
    if (!newLessonDuration) {
      alert("אנא הזן זמן טיסה");
      return;
    }

    const newItem: SyllabusItem = {
      id: Math.random().toString(36).substr(2, 9),
      lessonNumber: (isSimulator ? trainee.simulatorSyllabus.length : trainee.syllabus.length) + 1,
      topics: newSyllabusTopics,
      title: newSyllabusTitle || newSyllabusTopics.join(', '),
      description: newSyllabusDesc || "שיעור הדרכה",
      status: Status.COMPLETED,
      date: new Date().toISOString().split('T')[0],
      duration: newLessonDuration,
      charge: newLessonCharge,
      aircraftType: isSimulator ? "Simulator" : newAircraftType,
      callsign: newCallsign,
      fromField: newFromField,
      intermediateField: newInterField,
      toField: newToField,
      landingsCount: newLandings,
      instructorName: newInstructor,
      picTime: newPicTime,
      soloTime: newSoloTime,
      dualDayTime: newDualDay,
      dualNightTime: newDualNight,
      dualInstrumentTime: newDualInst
    };

    if (isSimulator) {
      onUpdate({ ...trainee, simulatorSyllabus: [...trainee.simulatorSyllabus, newItem] });
    } else {
      onUpdate({ ...trainee, syllabus: [...trainee.syllabus, newItem] });
    }

    // Reset
    setNewSyllabusTopics([]); setNewSyllabusTitle(""); setNewSyllabusDesc(""); setNewLessonDuration(""); setNewLessonCharge(0);
    setNewPicTime("0.0"); setNewSoloTime("0.0"); setNewDualDay("0.0"); setNewDualNight("0.0"); setNewDualInst("0.0");
  };

  const handleDeleteSyllabus = (id: string, isSimulator: boolean) => {
    if (confirm("האם למחוק שיעור זה? הפעולה תמחק גם את הרישום מהלוג-בוק.")) {
      if (isSimulator) {
        onUpdate({ ...trainee, simulatorSyllabus: trainee.simulatorSyllabus.filter(s => s.id !== id) });
      } else {
        onUpdate({ ...trainee, syllabus: trainee.syllabus.filter(s => s.id !== id) });
      }
    }
  };

  const handleAddManualLogbookEntry = () => {
    const newEntry: LogbookEntry = {
      id: Math.random().toString(36).substr(2, 9),
      date: newLogDate,
      aircraftType: newAircraftType,
      callsign: newCallsign,
      picTime: newPicTime,
      soloTime: newSoloTime,
      dualDayTime: newDualDay,
      dualNightTime: newDualNight,
      dualInstrumentTime: newDualInst,
      fromField: newFromField,
      intermediateField: newInterField,
      toField: newToField,
      landingsCount: newLandings,
      instructorName: newInstructor,
      isSyllabusReference: false
    };

    onUpdate({ ...trainee, logbook: [...trainee.logbook, newEntry] });
    // Reset manual entry specific fields
    setNewPicTime("0.0"); setNewSoloTime("0.0"); setNewDualDay("0.0"); setNewDualNight("0.0"); setNewDualInst("0.0");
  };

  const handleDeleteLogbookEntry = (id: string) => {
    if (confirm("האם למחוק שורה זו מהלוג-בוק?")) {
      const entry = getLogbookEntries().find(e => e.id === id);
      if (entry?.isSyllabusReference) {
        handleDeleteSyllabus(id, false);
      } else {
        onUpdate({ ...trainee, logbook: trainee.logbook.filter(l => l.id !== id) });
      }
    }
  };

  const startEditingSyllabus = (item: SyllabusItem) => {
    setEditingSyllabusId(item.id);
    setEditSyllabusData({ ...item });
  };

  const toggleEditTopic = (topic: string) => {
    setEditSyllabusData(prev => {
      const currentTopics = prev.topics || [];
      const updatedTopics = currentTopics.includes(topic)
        ? currentTopics.filter(t => t !== topic)
        : [...currentTopics, topic];
      return { ...prev, topics: updatedTopics };
    });
  };

  const saveSyllabusEdit = (isSimulator: boolean) => {
    if (!editingSyllabusId) return;
    const updateFn = (items: SyllabusItem[]) => items.map(item => item.id === editingSyllabusId ? { ...item, ...editSyllabusData } as SyllabusItem : item);

    if (isSimulator) {
      onUpdate({ ...trainee, simulatorSyllabus: updateFn(trainee.simulatorSyllabus) });
    } else {
      onUpdate({ ...trainee, syllabus: updateFn(trainee.syllabus) });
    }
    setEditingSyllabusId(null);
  };

  const startEditingLogbook = (entry: LogbookEntry) => {
    setEditingLogbookId(entry.id);
    setEditLogbookData({ ...entry });
  };

  const saveLogbookEdit = () => {
    if (!editingLogbookId) return;
    const entries = getLogbookEntries();
    const entry = entries.find(e => e.id === editingLogbookId);
    if (!entry) return;

    if (entry.isSyllabusReference) {
      onUpdate({
        ...trainee,
        syllabus: trainee.syllabus.map(s => s.id === editingLogbookId ? {
          ...s,
          date: editLogbookData.date,
          aircraftType: editLogbookData.aircraftType,
          callsign: editLogbookData.callsign,
          picTime: editLogbookData.picTime,
          duration: editLogbookData.dualDayTime,
          dualDayTime: editLogbookData.dualDayTime,
          dualNightTime: editLogbookData.dualNightTime,
          dualInstrumentTime: editLogbookData.dualInstrumentTime,
          fromField: editLogbookData.fromField,
          intermediateField: editLogbookData.intermediateField,
          toField: editLogbookData.toField,
          landingsCount: editLogbookData.landingsCount,
          instructorName: editLogbookData.instructorName
        } : s)
      });
    } else {
      onUpdate({
        ...trainee,
        logbook: trainee.logbook.map(l => l.id === editingLogbookId ? { ...l, ...editLogbookData } as LogbookEntry : l)
      });
    }
    setEditingLogbookId(null);
  };

  const handleAddPackage = (type: 'flight' | 'sim') => {
    const hours = parseFloat(pkgHours);
    const price = parseFloat(pkgPrice);
    if (isNaN(hours) || isNaN(price)) {
      alert("אנא הזן שעות ומחיר תקינים");
      return;
    }
    const newPkg: FlightPackage = {
      id: Math.random().toString(36).substr(2, 9),
      hours,
      pricePaid: price,
      purchaseDate: new Date().toISOString().split('T')[0],
      description: pkgDesc || `חבילת ${hours} שעות`
    };

    if (type === 'flight') {
      onUpdate({ ...trainee, flightPackages: [...trainee.flightPackages, newPkg] });
    } else {
      onUpdate({ ...trainee, simulatorPackages: [...trainee.simulatorPackages, newPkg] });
    }
    setPkgHours(""); setPkgPrice(""); setPkgDesc("");
  };

  const handleDeletePackage = (id: string, type: 'flight' | 'sim') => {
    if (confirm("האם למחוק חבילה זו?")) {
      if (type === 'flight') {
        onUpdate({ ...trainee, flightPackages: trainee.flightPackages.filter(p => p.id !== id) });
      } else {
        onUpdate({ ...trainee, simulatorPackages: trainee.simulatorPackages.filter(p => p.id !== id) });
      }
    }
  };

  const handleAddPayment = () => {
    const amount = parseFloat(payAmount);
    if (isNaN(amount)) {
      alert("אנא הזן סכום תקין");
      return;
    }
    const newPay: Payment = {
      id: Math.random().toString(36).substr(2, 9),
      amount,
      date: new Date().toISOString().split('T')[0],
      paymentDate: payDate,
      description: payDesc || "תשלום הדרכה",
      isPaid: true,
      instructorApproved: false
    };
    onUpdate({ ...trainee, payments: [...trainee.payments, newPay] });
    setPayAmount(""); setPayDesc("");
  };

  const handleApprovePayment = (id: string) => {
    onUpdate({
      ...trainee,
      payments: trainee.payments.map(p => p.id === id ? { ...p, instructorApproved: true } : p)
    });
  };

  const handleDeletePayment = (id: string) => {
    if (confirm("האם למחוק תשלום זה?")) {
      onUpdate({ ...trainee, payments: trainee.payments.filter(p => p.id !== id) });
    }
  };

  const handleDeleteTheoryTest = (id: string) => {
    if (confirm("האם למחוק אישור מבחן זה?")) {
      onUpdate({ ...trainee, theoryTests: trainee.theoryTests.filter(t => t.id !== id) });
    }
  };


  const calculateHourBalance = () => {
    // Helper to parse string to number safely
    const safeParse = (val: any) => {
      if (typeof val === 'number') return val;
      const parsed = parseFloat(val || '0');
      return isNaN(parsed) ? 0 : parsed;
    };

    const totalFlightPurchased = (trainee.flightPackages || []).reduce((acc, pkg) => acc + safeParse(pkg.hours), 0);

    // 1. שעות מסילבוס הטיסות (שיעורים שהושלמו)
    let syllabusSolo = 0;
    let syllabusDual = 0;

    const syllabusFlightFlown = trainee.syllabus
      .filter(s => s.status === Status.COMPLETED)
      .reduce((acc, s) => {
        const pic = safeParse(s.picTime);
        const solo = safeParse(s.soloTime);
        const dualDay = safeParse(s.dualDayTime);
        const dualNight = safeParse(s.dualNightTime);
        const dualInst = safeParse(s.dualInstrumentTime);

        syllabusSolo += solo;
        syllabusDual += dualDay + dualNight + dualInst;

        const totalDetailed = pic + solo + dualDay + dualNight + dualInst;
        return acc + (totalDetailed > 0 ? totalDetailed : safeParse(s.duration));
      }, 0);

    // 2. שעות מדיווחים ידניים בלוגבוק (שאינם הפניות לסילבוס)
    let logbookSolo = 0;
    let logbookDual = 0;

    const manualLogbookFlown = (trainee.logbook || [])
      .reduce((acc, entry) => {
        const pic = safeParse(entry.picTime);
        const solo = safeParse(entry.soloTime);
        const dualDay = safeParse(entry.dualDayTime);
        const dualNight = safeParse(entry.dualNightTime);
        const dualInst = safeParse(entry.dualInstrumentTime);

        logbookSolo += solo;
        logbookDual += dualDay + dualNight + dualInst;

        return acc + pic + solo + dualDay + dualNight + dualInst;
      }, 0);

    const totalFlightFlown = syllabusFlightFlown + manualLogbookFlown;
    const totalSolo = syllabusSolo + logbookSolo;
    const totalDual = syllabusDual + logbookDual;

    const totalSimPurchased = (trainee.simulatorPackages || []).reduce((acc, pkg) => acc + safeParse(pkg.hours), 0);
    const totalSimDone = trainee.simulatorSyllabus
      .filter(s => s.status === Status.COMPLETED)
      .reduce((acc, s) => acc + safeParse(s.duration), 0);

    // Progress percentage
    const totalSyllabusLessons = flightTopics.length + simulatorTopics.length;
    const completedSyllabusLessons = trainee.syllabus.filter(s => s.status === Status.COMPLETED).length +
      trainee.simulatorSyllabus.filter(s => s.status === Status.COMPLETED).length;
    const progress = totalSyllabusLessons > 0 ? (completedSyllabusLessons / totalSyllabusLessons) * 100 : 0;

    return {
      flight: {
        purchased: totalFlightPurchased,
        used: totalFlightFlown,
        remaining: totalFlightPurchased - totalFlightFlown,
        solo: totalSolo,
        dual: totalDual
      },
      sim: {
        purchased: totalSimPurchased,
        used: totalSimDone,
        remaining: totalSimPurchased - totalSimDone
      },
      progress
    };
  };

  const balances = calculateHourBalance();

  const exportFullBackupCSV = () => {
    const today = new Date().toISOString().split('T')[0];
    const filename = `${trainee.name}_Backup_${today}.csv`;
    const rows: string[][] = [];

    // ===== SECTION: Profile =====
    rows.push(['=== פרטי חניך ===', '', '', '', '']);
    rows.push(['שם', 'אימייל', 'טלפון', 'תפקיד', 'סטטוס']);
    rows.push([trainee.name, trainee.email, trainee.phone, trainee.role, trainee.isApproved ? 'מאושר' : 'ממתין']);
    rows.push([]);

    // ===== SECTION: Hours Summary =====
    rows.push(['=== סיכום שעות ===', '', '', '', '']);
    rows.push(['קטגוריה', 'שעות שנרכשו', 'שעות שבוצעו', 'יתרה', '']);
    rows.push(['טיסה', balances.flight.purchased.toFixed(1), balances.flight.used.toFixed(1), balances.flight.remaining.toFixed(1), '']);
    rows.push(['סימולטור', balances.sim.purchased.toFixed(1), balances.sim.used.toFixed(1), balances.sim.remaining.toFixed(1), '']);
    rows.push(['סולו', '', balances.flight.solo.toFixed(1), '', '']);
    rows.push(['הדרכה (כולל)', '', balances.flight.dual.toFixed(1), '', '']);
    rows.push([`התקדמות סילבוס: ${balances.progress.toFixed(0)}%`, '', '', '', '']);
    rows.push([]);

    // ===== SECTION: Payments =====
    rows.push(['=== תשלומים ===', '', '', '', '']);
    rows.push(['תיאור', 'תאריך', 'סכום', 'שולם', 'אושר ע"י מדריך']);
    trainee.payments.forEach(p => {
      rows.push([p.description, p.date, `₪${p.amount}`, p.isPaid ? 'כן' : 'לא', p.instructorApproved ? 'כן' : 'לא']);
    });
    rows.push(['', '', `סה"כ שולם: ₪${reconciliation.totalPaidAmount}`, `יתרה: ₪${reconciliation.remainingToPay}`, '']);
    rows.push([]);

    // ===== SECTION: Certificates =====
    rows.push(['=== תעודות ===', '', '', '', '']);
    rows.push(['שם תעודה', 'תאריך תוקף', 'סטטוס', '', '']);
    trainee.certificates.forEach(c => {
      rows.push([c.name, c.expiryDate, c.status === 'VALID' ? 'בתוקף' : 'פג תוקף', '', '']);
    });
    rows.push([]);

    // ===== SECTION: Theory Tests =====
    rows.push(['=== מבחני תיאוריה ===', '', '', '', '']);
    rows.push(['מקצוע', 'תאריך מעבר', 'ציון', '', '']);
    (trainee.theoryTests || []).forEach(t => {
      rows.push([t.subject, t.passDate || '-', t.grade?.toString() || '-', '', '']);
    });
    rows.push([]);

    // ===== SECTION: Flight Syllabus =====
    rows.push(['=== סילבוס טיסות ===', '', '', '', '']);
    rows.push(['מס.', 'כותרת', 'נושאים', 'תאריך', 'שעות']);
    trainee.syllabus.forEach(s => {
      rows.push([s.lessonNumber.toString(), s.title || '', (s.topics || []).join(' | '), s.date || '-', s.duration || '0']);
    });
    rows.push([]);

    // ===== SECTION: Simulator Syllabus =====
    rows.push(['=== סילבוס סימולטור ===', '', '', '', '']);
    rows.push(['מס.', 'כותרת', 'נושאים', 'תאריך', 'שעות']);
    trainee.simulatorSyllabus.forEach(s => {
      rows.push([s.lessonNumber.toString(), s.title || '', (s.topics || []).join(' | '), s.date || '-', s.duration || '0']);
    });
    rows.push([]);

    // ===== SECTION: Logbook =====
    rows.push(['=== לוג בוק ===', '', '', '', '']);
    rows.push(['תאריך', 'מטוס', 'PIC', 'מתלמד יום', 'נחיתות']);
    getLogbookEntries().forEach(e => {
      rows.push([e.date, e.aircraftType, e.picTime || '0', e.dualDayTime || '0', e.landingsCount.toString()]);
    });

    // Build CSV
    const escape = (v: string) => `"${(v || '').replace(/"/g, '""')}"`;
    const csvContent = rows.map(r => r.map(escape).join(',')).join('\n');
    const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const getLogbookEntries = (): LogbookEntry[] => {
    const syllabusFlights: LogbookEntry[] = trainee.syllabus
      .filter(s => s.status === Status.COMPLETED)
      .map(s => ({
        id: s.id,
        date: s.date || '-',
        aircraftType: s.aircraftType || '-',
        callsign: s.callsign || '-',
        picTime: s.picTime || '0.0',
        dualDayTime: s.dualDayTime || s.duration || '0.0',
        dualNightTime: s.dualNightTime || '0.0',
        dualInstrumentTime: s.dualInstrumentTime || '0.0',
        fromField: s.fromField || '-',
        intermediateField: s.intermediateField || '-',
        toField: s.toField || '-',
        landingsCount: s.landingsCount || 0,
        instructorName: s.instructorName || '-',
        isSyllabusReference: true
      }));
    const combined = [...syllabusFlights, ...(trainee.logbook || [])];
    return combined.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  };

  const exportLogbookCSV = () => {
    const entries = getLogbookEntries();
    const headers = ['תאריך', 'מטוס', 'אות קריאה', 'PIC', 'מתלמד יום', 'מתלמד לילה', 'מתלמד מכשירים', 'המראה', 'ביניים', 'נחיתה', 'נחיתות', 'מדריך'];
    const rows = entries.map(e => [e.date, e.aircraftType, e.callsign, e.picTime, e.dualDayTime, e.dualNightTime, e.dualInstrumentTime, e.fromField, e.intermediateField, e.toField, e.landingsCount, e.instructorName]);
    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url; link.download = `logbook_${trainee.name}.csv`;
    document.body.appendChild(link); link.click(); document.body.removeChild(link);
  };

  const renderSyllabusList = (items: SyllabusItem[], availableTopics: string[], label: string, isSimulator: boolean) => (
    <div className="space-y-4 animate-fadeIn text-right">
      <div className="flex justify-between items-center mb-2 px-2">
        <h3 className="text-lg font-bold text-slate-800">{label}</h3>
        <div className="text-slate-500 bg-slate-100 px-2 py-1 rounded text-xs">
          סה"כ שעות: {items.reduce((acc, i) => acc + (parseFloat(i.duration || '0')), 0).toFixed(1)}
        </div>
      </div>
      <div className="space-y-4">
        {items.map((item, idx) => {
          const isOffset = reconciliation.offsetMap.get(item.id);
          const isEditing = editingSyllabusId === item.id;

          if (isEditing) {
            return (
              <div key={item.id} className="bg-slate-50 border-2 border-blue-500 rounded-xl p-5 shadow-lg">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-500">נושאים (בחר כמה)</label>
                    <div className="flex flex-wrap gap-1 max-h-32 overflow-y-auto border p-2 rounded bg-white">
                      {availableTopics.map(t => (
                        <button
                          key={t}
                          onClick={() => toggleEditTopic(t)}
                          className={`px-2 py-1 rounded text-[10px] border transition ${editSyllabusData.topics?.includes(t) ? 'bg-blue-600 border-blue-600 text-white' : 'bg-slate-50 border-slate-200 text-slate-600'}`}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-500">כותרת (אופציונלי)</label>
                    <input type="text" value={editSyllabusData.title || ''} onChange={e => setEditSyllabusData({ ...editSyllabusData, title: e.target.value })} className="w-full border rounded px-3 py-2 outline-none" placeholder="אם ריק, ייווצר מהנושאים" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-500">תיאור</label>
                    <input type="text" value={editSyllabusData.description || ''} onChange={e => setEditSyllabusData({ ...editSyllabusData, description: e.target.value })} className="w-full border rounded px-3 py-2 outline-none" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-500">שעות</label>
                    <input type="number" step="0.1" value={editSyllabusData.duration || ''} onChange={e => setEditSyllabusData({ ...editSyllabusData, duration: e.target.value })} className="w-full border rounded px-3 py-2 outline-none" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-500">חיוב (₪)</label>
                    <input type="number" value={editSyllabusData.charge || 0} onChange={e => setEditSyllabusData({ ...editSyllabusData, charge: parseInt(e.target.value) || 0 })} className="w-full border rounded px-3 py-2 outline-none" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-500">תאריך</label>
                    <input type="date" value={editSyllabusData.date || ''} onChange={e => setEditSyllabusData({ ...editSyllabusData, date: e.target.value })} className="w-full border rounded px-3 py-2 outline-none" />
                  </div>
                </div>
                {!isSimulator && (
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-4 border-t pt-4">
                    <input type="text" placeholder="מטוס" value={editSyllabusData.aircraftType || ''} onChange={e => setEditSyllabusData({ ...editSyllabusData, aircraftType: e.target.value })} className="text-xs border rounded px-2 py-1.5 outline-none" />
                    <input type="text" placeholder="אות קריאה" value={editSyllabusData.callsign || ''} onChange={e => setEditSyllabusData({ ...editSyllabusData, callsign: e.target.value })} className="text-xs border rounded px-2 py-1.5 outline-none" />
                    <input type="text" placeholder="המראה" value={editSyllabusData.fromField || ''} onChange={e => setEditSyllabusData({ ...editSyllabusData, fromField: e.target.value })} className="text-xs border rounded px-2 py-1.5 outline-none" />
                    <input type="text" placeholder="נחיתה" value={editSyllabusData.toField || ''} onChange={e => setEditSyllabusData({ ...editSyllabusData, toField: e.target.value })} className="text-xs border rounded px-2 py-1.5 outline-none" />
                  </div>
                )}
                <div className="flex gap-2 mt-4">
                  <button onClick={() => saveSyllabusEdit(isSimulator)} className="flex-1 bg-green-600 text-white py-2 rounded-lg font-bold shadow hover:bg-green-700 transition">שמור שינויים</button>
                  <button onClick={() => setEditingSyllabusId(null)} className="flex-1 bg-slate-200 text-slate-600 py-2 rounded-lg font-bold hover:bg-slate-300 transition">ביטול</button>
                </div>
              </div>
            );
          }

          return (
            <div key={item.id} className="relative flex gap-4 group">
              <div className="flex flex-col items-center">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold border-2 shrink-0 ${item.status === Status.COMPLETED ? 'bg-green-500 border-green-600 text-white' : 'bg-slate-100 border-slate-300 text-slate-500'}`}>{item.lessonNumber}</div>
                {idx !== items.length - 1 && <div className="w-0.5 h-full bg-slate-200 mt-2"></div>}
              </div>
              <div className={`flex-1 bg-white p-4 rounded-xl border shadow-sm mb-4 transition-all ${isOffset ? 'border-slate-200' : 'border-orange-200 ring-1 ring-orange-50'}`}>
                <div className="flex justify-between items-start gap-4 text-right">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <h4 className="font-bold text-slate-800">{item.title}</h4>
                      {item.topics?.map(t => <span key={t} className="text-[9px] bg-blue-50 text-blue-600 px-2 py-0.5 rounded border border-blue-100">{t}</span>)}
                      <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={() => startEditingSyllabus(item)}
                          className="p-1 text-slate-400 hover:text-blue-600"
                          title="ערוך שיעור"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
                        </button>
                        <button
                          onClick={() => handleDeleteSyllabus(item.id, isSimulator)}
                          className="p-1 text-slate-400 hover:text-red-500"
                          title="מחק שיעור"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                        </button>
                      </div>
                    </div>
                    <p className="text-sm text-slate-500">{item.description}</p>
                    <div className="flex flex-wrap gap-4 mt-3">
                      {item.date && <div className="text-[11px] text-slate-400">{item.date}</div>}
                      {item.duration && <div className="text-[11px] text-slate-600 font-medium">{item.duration} שעות</div>}
                      {item.charge && <div className={`text-[11px] font-bold ${isOffset ? 'text-green-600' : 'text-orange-600'}`}>₪{item.charge} ({isOffset ? 'מקוזז' : 'טרם קוזז'})</div>}
                    </div>
                  </div>
                  <StatusBadge status={item.status} />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="bg-slate-50 border-2 border-dashed border-slate-300 rounded-xl p-5 print:hidden">
        <h4 className="text-sm font-bold text-slate-600 mb-4">הוספת שיעור {isSimulator ? 'סימולטור' : 'טיסה'} חדש</h4>

        <div className="mb-4 space-y-2">
          <label className="text-xs font-bold text-slate-500 block mb-1">בחר נושאים שבוצעו:</label>
          <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto p-3 border rounded-xl bg-white shadow-inner">
            {availableTopics.map(t => (
              <button
                key={t}
                onClick={() => toggleTopic(t)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${newSyllabusTopics.includes(t) ? 'bg-blue-600 border-blue-600 text-white shadow-sm' : 'bg-slate-50 border-slate-200 text-slate-500 hover:border-blue-300'}`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
          <input type="text" placeholder="כותרת השיעור (אופציונלי)" value={newSyllabusTitle} onChange={(e) => setNewSyllabusTitle(e.target.value)} className="text-sm border rounded px-3 py-2 outline-none" />
          <input type="number" step="0.1" placeholder="זמן (שעות)" value={newLessonDuration} onChange={handleDurationChange} className="text-sm border rounded px-3 py-2 outline-none" />
          <input type="number" placeholder="חיוב (₪)" value={newLessonCharge} onChange={(e) => setNewLessonCharge(parseInt(e.target.value) || 0)} className="text-sm border rounded px-3 py-2 font-bold text-blue-700 outline-none" />
          <input type="text" placeholder="תיאור קצר" value={newSyllabusDesc} onChange={(e) => setNewSyllabusDesc(e.target.value)} className="text-sm border rounded px-3 py-2 outline-none" />
        </div>
        {!isSimulator && (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 mt-4 border-t pt-4">
            <input type="text" placeholder="מטוס" value={newAircraftType} onChange={(e) => setNewAircraftType(e.target.value)} className="text-xs border rounded px-2 py-1.5 outline-none" />
            <input type="text" placeholder="אות קריאה" value={newCallsign} onChange={(e) => setNewCallsign(e.target.value)} className="text-xs border rounded px-2 py-1.5 outline-none" />
            <input type="text" placeholder="שדה המראה" value={newFromField} onChange={(e) => setNewFromField(e.target.value)} className="text-xs border rounded px-2 py-1.5 outline-none" />
            <input type="text" placeholder="שדה נחיתה" value={newToField} onChange={(e) => setNewToField(e.target.value)} className="text-xs border rounded px-2 py-1.5 outline-none" />
            <input type="number" placeholder="נחיתות" value={newLandings} onChange={(e) => setNewLandings(parseInt(e.target.value) || 0)} className="text-xs border rounded px-2 py-1.5 outline-none" />
            <input type="text" placeholder="מדריך" value={newInstructor} onChange={(e) => setNewInstructor(e.target.value)} className="text-xs border rounded px-2 py-1.5 outline-none" />
          </div>
        )}
        <button onClick={() => handleAddSyllabus(isSimulator)} className="w-full mt-5 bg-blue-600 text-white py-3 rounded-xl text-sm font-bold hover:bg-blue-700 transition shadow-lg">שמור שיעור ועדכן מערכת</button>
      </div>
    </div>
  );

  const renderTabContent = () => {
    switch (activeTab) {
      case 'overview':
        return (
          <div className="space-y-6 animate-fadeIn text-right">

            {/* ── KPI Cards ── */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Total Hours */}
              <div className="bg-gradient-to-br from-blue-600 to-blue-700 text-white p-5 rounded-2xl shadow-md flex flex-col gap-1">
                <p className="text-[10px] font-bold uppercase tracking-widest opacity-70">סה"כ שעות טיסה</p>
                <p className="text-3xl font-black">{balances.flight.used.toFixed(1)}</p>
                <div className="flex gap-3 mt-1 text-[11px] opacity-80">
                  <span>✈ סולו {balances.flight.solo.toFixed(1)}</span>
                  <span>🎓 הדרכה {balances.flight.dual.toFixed(1)}</span>
                </div>
              </div>

              {/* Syllabus Progress */}
              <div className="bg-white border border-slate-200 p-5 rounded-2xl shadow-sm flex flex-col gap-2">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">התקדמות סילבוס</p>
                <p className="text-3xl font-black text-slate-800">{balances.progress.toFixed(0)}%</p>
                <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-1000"
                    style={{ width: `${balances.progress}%`, background: 'linear-gradient(90deg,#3b82f6,#6366f1)' }}
                  />
                </div>
              </div>

              {/* Remaining Hours */}
              <div className={`p-5 rounded-2xl shadow-sm flex flex-col gap-1 border ${balances.flight.remaining < 2
                  ? 'bg-red-50 border-red-200'
                  : 'bg-white border-slate-200'
                }`}>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">יתרת שעות</p>
                <p className={`text-3xl font-black ${balances.flight.remaining < 2 ? 'text-red-500' : 'text-emerald-600'
                  }`}>{balances.flight.remaining.toFixed(1)}</p>
                <p className="text-[11px] text-slate-400">מתוך {balances.flight.purchased.toFixed(1)} שנרכשו</p>
              </div>

              {/* Debt */}
              <div className={`p-5 rounded-2xl shadow-sm flex flex-col gap-1 border ${reconciliation.remainingToPay > 0
                  ? 'bg-orange-50 border-orange-200'
                  : 'bg-emerald-50 border-emerald-200'
                }`}>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">יתרה לתשלום</p>
                <p className={`text-3xl font-black ${reconciliation.remainingToPay > 0 ? 'text-orange-600' : 'text-emerald-600'
                  }`}>₪{reconciliation.remainingToPay.toLocaleString()}</p>
                <p className="text-[11px] text-slate-400">שולם: ₪{reconciliation.totalPaidAmount.toLocaleString()}</p>
              </div>
            </div>

            {/* ── Simulator Row ── */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-indigo-50 border border-indigo-100 p-4 rounded-2xl">
                <p className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest mb-1">שעות סימולטור שבוצעו</p>
                <p className="text-2xl font-black text-indigo-700">{balances.sim.used.toFixed(1)}</p>
                <p className="text-[11px] text-indigo-400">מתוך {balances.sim.purchased.toFixed(1)} שנרכשו</p>
              </div>
              <div className="bg-white border border-slate-100 p-4 rounded-2xl">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">שיעורים שהושלמו</p>
                <p className="text-2xl font-black text-slate-800">
                  {trainee.syllabus.filter(s => s.status === Status.COMPLETED).length + trainee.simulatorSyllabus.filter(s => s.status === Status.COMPLETED).length}
                </p>
                <p className="text-[11px] text-slate-400">טיסות + סימולטור</p>
              </div>
              <div className="bg-white border border-slate-100 p-4 rounded-2xl">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">תעודות בתוקף</p>
                <p className="text-2xl font-black text-slate-800">
                  {trainee.certificates.filter(c => getStatusFromDate(c.expiryDate) === Status.VALID).length}
                  <span className="text-base font-medium text-slate-400"> / {trainee.certificates.length}</span>
                </p>
                <p className="text-[11px] text-slate-400">מבחני תיאוריה: {(trainee.theoryTests || []).length}</p>
              </div>
            </div>

            {/* ── AI Insights ── */}
            <div className="bg-gradient-to-br from-slate-800 to-slate-900 text-white p-5 rounded-2xl shadow-lg">
              <div className="flex justify-between items-center mb-3">
                <h3 className="font-bold flex items-center gap-2 text-sm">
                  <svg className="w-4 h-4 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
                  תובנות AI
                </h3>
                <button onClick={fetchInsights} disabled={loadingInsights}
                  className="text-xs bg-blue-600 text-white px-3 py-1 rounded-lg hover:bg-blue-500 transition disabled:opacity-50">
                  {loadingInsights ? 'מנתח...' : 'רענן'}
                </button>
              </div>
              <p className="text-slate-300 leading-relaxed text-sm whitespace-pre-wrap">
                {insights || (loadingInsights ? 'מנתח נתוני חניך...' : 'לחץ רענן לקבלת תובנות AI מותאמות אישית.')}
              </p>
            </div>

            {/* ── Export Button ── */}
            <div className="flex justify-end print:hidden">
              <button
                onClick={exportFullBackupCSV}
                className="bg-slate-800 hover:bg-slate-700 text-white px-6 py-2.5 rounded-xl text-sm font-bold transition shadow-lg flex items-center gap-2"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
                ייצוא גיבוי מלא (CSV)
              </button>
            </div>
          </div>
        );
      case 'certificates':
        return (
          <div className="space-y-6 animate-fadeIn text-right">
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm print:hidden">
              <h3 className="text-lg font-bold text-slate-800 mb-4">הוספת תעודה חדשה</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                <div className="space-y-1"><label className="text-xs font-bold text-slate-500">שם התעודה</label><input type="text" value={newCertName} onChange={(e) => setNewCertName(e.target.value)} className="w-full text-sm border rounded-lg px-3 py-2 outline-none" /></div>
                <div className="space-y-1"><label className="text-xs font-bold text-slate-500">תאריך תוקף</label><input type="date" value={newCertDate} onChange={(e) => setNewCertDate(e.target.value)} className="w-full text-sm border rounded-lg px-3 py-2 outline-none" /></div>
                <div className="space-y-1"><label className="text-xs font-bold text-slate-500">מסמך</label><input type="file" ref={fileInputRef} accept=".pdf,.jpg,.png" onChange={handleFileChange} className="w-full text-xs" /></div>
              </div>
              <button onClick={addCertificate} disabled={isUploading} className="mt-6 px-8 py-2.5 bg-blue-600 text-white rounded-xl font-bold hover:bg-blue-700 transition shadow-lg disabled:opacity-50">
                {isUploading ? 'מעלה...' : 'שמור תעודה'}
              </button>
            </div>
            <div className="bg-white rounded-xl border overflow-hidden shadow-sm">
              <table className="w-full text-right text-sm">
                <thead className="bg-slate-50 border-b text-slate-600"><tr><th className="px-4 py-3">שם התעודה</th><th className="px-4 py-3">תוקף</th><th className="px-4 py-3 text-center">סטטוס</th><th className="px-4 py-3 text-center">פעולות</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {trainee.certificates.map(cert => (
                    <tr key={cert.id} className="hover:bg-slate-50 transition">
                      <td className="px-4 py-4 font-medium">{cert.name}</td>
                      <td className="px-4 py-4 text-slate-500">{cert.expiryDate}</td>
                      <td className="px-4 py-4 text-center"><StatusBadge status={getStatusFromDate(cert.expiryDate)} /></td>
                      <td className="px-4 py-4 text-center">
                        <div className="flex gap-2 justify-center">
                          {cert.fileUrl && <a href={cert.fileUrl} target="_blank" rel="noreferrer" className="text-blue-600 hover:text-blue-800"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg></a>}
                          <button onClick={() => handleDeleteCertificate(cert.id)} className="text-slate-300 hover:text-red-500 transition">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );
      case 'theory_tests':
        return (
          <div className="space-y-6 animate-fadeIn text-right">
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm print:hidden">
              <h3 className="text-lg font-bold text-slate-800 mb-4">הוספת אישור מבחן תיאוריה</h3>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500">מקצוע</label>
                  <select value={theorySubject} onChange={e => setTheorySubject(e.target.value)} className="w-full text-sm border rounded-lg px-3 py-2 outline-none">
                    {THEORY_SUBJECTS.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500">תאריך מעבר</label>
                  <input type="date" value={theoryPassDate} onChange={e => setTheoryPassDate(e.target.value)} className="w-full text-sm border rounded-lg px-3 py-2 outline-none" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500">ציון (אופציונלי)</label>
                  <input type="number" value={theoryGrade} onChange={e => setTheoryGrade(e.target.value)} className="w-full text-sm border rounded-lg px-3 py-2 outline-none" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500">העלאת אישור (PDF)</label>
                  <input type="file" accept=".pdf,.jpg,.png" onChange={e => setTheoryFile(e.target.files?.[0] || null)} className="w-full text-xs" />
                </div>
              </div>
              <button onClick={addTheoryTest} disabled={isUploading} className="mt-6 px-8 py-2.5 bg-blue-600 text-white rounded-xl font-bold hover:bg-blue-700 transition shadow-lg disabled:opacity-50">
                {isUploading ? 'מעלה...' : 'שמור אישור'}
              </button>
            </div>
            <div className="bg-white rounded-xl border overflow-hidden shadow-sm">
              <table className="w-full text-right text-sm">
                <thead className="bg-slate-50 border-b text-slate-600"><tr><th className="px-4 py-3">מקצוע</th><th className="px-4 py-3">תאריך</th><th className="px-4 py-3">ציון</th><th className="px-4 py-3 text-center">מסמך</th><th className="px-4 py-3 text-center">פעולות</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {(trainee.theoryTests || []).map(test => (
                    <tr key={test.id} className="hover:bg-slate-50 transition">
                      <td className="px-4 py-4 font-medium">{test.subject}</td>
                      <td className="px-4 py-4 text-slate-500">{test.passDate}</td>
                      <td className="px-4 py-4">{test.grade || '-'}</td>
                      <td className="px-4 py-4 text-center">
                        {test.fileUrl ? (
                          <a href={test.fileUrl} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline">הצג מסמך</a>
                        ) : '-'}
                      </td>
                      <td className="px-4 py-4 text-center">
                        <button onClick={() => handleDeleteTheoryTest(test.id)} className="text-slate-300 hover:text-red-500 transition">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );
      case 'syllabus': return renderSyllabusList(trainee.syllabus, flightTopics, "סילבוס טיסות", false);
      case 'simulator': return renderSyllabusList(trainee.simulatorSyllabus, simulatorTopics, "סילבוס סימולטור", true);
      case 'packages':
        return (
          <div className="space-y-8 animate-fadeIn text-right">
            <section className="bg-white p-6 rounded-2xl border shadow-sm">
              <h3 className="text-lg font-bold mb-4">חבילות שעות</h3>
              <div className="overflow-hidden border rounded-lg mb-6">
                <table className="w-full text-right text-sm">
                  <thead className="bg-slate-50 border-b"><tr><th className="px-4 py-3">תיאור</th><th className="px-4 py-3">שעות</th><th className="px-4 py-3">שולם</th><th className="px-4 py-3">פעולות</th></tr></thead>
                  <tbody>
                    {trainee.flightPackages.map(pkg => (<tr key={pkg.id} className="border-b"><td className="px-4 py-3">{pkg.description}</td><td className="px-4 py-3 font-bold">{pkg.hours}</td><td className="px-4 py-3">₪{pkg.pricePaid}</td><td className="px-4 py-3"><button onClick={() => handleDeletePackage(pkg.id, 'flight')} className="text-slate-300 hover:text-red-500"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg></button></td></tr>))}
                    {trainee.simulatorPackages.map(pkg => (<tr key={pkg.id} className="border-b bg-indigo-50/30"><td className="px-4 py-3">{pkg.description} (סימולטור)</td><td className="px-4 py-3 font-bold">{pkg.hours}</td><td className="px-4 py-3">₪{pkg.pricePaid}</td><td className="px-4 py-3"><button onClick={() => handleDeletePackage(pkg.id, 'sim')} className="text-slate-300 hover:text-red-500"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg></button></td></tr>))}
                  </tbody>
                </table>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                <input type="number" placeholder="שעות" value={pkgHours} onChange={e => setPkgHours(e.target.value)} className="border rounded px-3 py-2 outline-none" />
                <input type="number" placeholder="מחיר שולם (₪)" value={pkgPrice} onChange={e => setPkgPrice(e.target.value)} className="border rounded px-3 py-2 outline-none" />
                <input type="text" placeholder="תיאור" value={pkgDesc} onChange={e => setPkgDesc(e.target.value)} className="border rounded px-3 py-2 outline-none" />
              </div>
              <div className="flex gap-2">
                <button onClick={() => handleAddPackage('flight')} className="flex-1 py-3 bg-blue-600 text-white rounded-xl font-bold shadow hover:bg-blue-700 transition">הוסף חבילת מטוס</button>
                <button onClick={() => handleAddPackage('sim')} className="flex-1 py-3 bg-indigo-600 text-white rounded-xl font-bold shadow hover:bg-indigo-700 transition">הוסף חבילת סימולטור</button>
              </div>
            </section>
          </div>
        );
      case 'training_payments':
        return (
          <div className="space-y-6 animate-fadeIn text-right">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-white p-4 rounded-xl border shadow-sm"><p className="text-xs font-bold text-slate-400">עלות הדרכה</p><p className="text-xl font-black">₪{reconciliation.totalTrainingCost}</p></div>
              <div className="bg-green-50 p-4 rounded-xl border shadow-sm"><p className="text-xs font-bold text-green-600">שולם למדריך</p><p className="text-xl font-black text-green-700">₪{reconciliation.totalPaidAmount}</p></div>
              <div className="bg-red-50 p-4 rounded-xl border shadow-sm"><p className="text-xs font-bold text-red-600">יתרה לתשלום</p><p className="text-xl font-black text-red-700">₪{reconciliation.remainingToPay}</p></div>
            </div>
            <div className="bg-white rounded-xl border shadow-sm overflow-hidden">
              <table className="w-full text-right text-sm">
                <thead className="bg-slate-50 border-b"><tr><th className="px-4 py-3">תיאור</th><th className="px-4 py-3">תאריך ביצוע</th><th className="px-4 py-3">ערך לתשלום</th><th className="px-4 py-3">סכום</th><th className="px-4 py-3">אישור מנהל</th><th className="px-4 py-3">פעולות</th></tr></thead>
                <tbody className="divide-y">
                  {trainee.payments.map(p => {
                    const canApprove = currentUser?.canApprovePayment === true || currentUser?.name === 'שובל' || currentUser?.name === 'Shoval';
                    return (
                      <tr key={p.id}>
                        <td className="px-4 py-3 font-medium">{p.description}</td>
                        <td className="px-4 py-3">{p.date}</td>
                        <td className="px-4 py-3 text-slate-500">{p.paymentDate || '-'}</td>
                        <td className="px-4 py-3 font-bold">₪{p.amount}</td>
                        <td className="px-4 py-3">
                          {p.instructorApproved ? (
                            <span className="bg-green-100 text-green-700 px-2 py-1 rounded-full text-[10px] font-bold">✓ מאושר</span>
                          ) : (
                            <div className="flex items-center gap-2">
                              <span className="bg-orange-100 text-orange-700 px-2 py-1 rounded-full text-[10px] font-bold">ממתין לאישור</span>
                              {canApprove && (
                                <button
                                  onClick={() => handleApprovePayment(p.id)}
                                  className="text-[10px] bg-emerald-600 text-white px-3 py-1 rounded-lg hover:bg-emerald-700 transition font-bold shadow-sm"
                                >
                                  ✓ אשר תשלום
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3"><button onClick={() => handleDeletePayment(p.id)} className="text-slate-300 hover:text-red-500"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg></button></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="bg-slate-50 p-6 rounded-2xl border-2 border-dashed border-slate-300">
              <h4 className="font-bold mb-4">הוספת תשלום הדרכה שבוצע</h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500">חויב בתאריך</label>
                  <input type="date" value={payDate} onChange={e => setPayDate(e.target.value)} className="w-full border rounded px-3 py-2 outline-none" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500">סכום (₪)</label>
                  <input type="number" placeholder="סכום (₪)" value={payAmount} onChange={e => setPayAmount(e.target.value)} className="w-full border rounded px-3 py-2 outline-none" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500">תיאור</label>
                  <input type="text" placeholder="לדוגמה: ביט מזומן" value={payDesc} onChange={e => setPayDesc(e.target.value)} className="w-full border rounded px-3 py-2 outline-none" />
                </div>
              </div>
              <button onClick={handleAddPayment} className="w-full py-3 bg-green-600 text-white rounded-xl font-bold shadow-lg hover:bg-green-700 transition">הוסף תקבול חדש והמתן לאישור</button>
            </div>
          </div>
        );

      case 'profile':
        return (
          <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm animate-fadeIn text-right max-w-xl mx-auto">
            <h3 className="text-xl font-bold text-slate-800 mb-6">עדכון פרטים וסיסמה</h3>
            <form onSubmit={handleUpdateProfile} className="space-y-4">
              <div className="flex justify-center mb-6">
                <div className="relative group cursor-pointer">
                  <img src={profilePic ? URL.createObjectURL(profilePic) : trainee.image} alt="Profile" className="w-24 h-24 rounded-full object-cover border-4 border-white shadow-md" />
                  <label className="absolute inset-0 flex items-center justify-center bg-black/40 text-white rounded-full opacity-0 group-hover:opacity-100 transition transition-opacity">
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                    <input type="file" accept="image/*" onChange={e => setProfilePic(e.target.files?.[0] || null)} className="hidden" />
                  </label>
                </div>
              </div>
              <div className="space-y-1"><label className="text-sm font-bold text-slate-500">שם מלא</label><input type="text" value={editName} onChange={(e) => setEditName(e.target.value)} className="w-full border rounded-xl px-4 py-2 outline-none focus:ring-2 focus:ring-blue-500" /></div>
              <div className="space-y-1"><label className="text-sm font-bold text-slate-500">טלפון</label><input type="text" value={editPhone} onChange={(e) => setEditPhone(e.target.value)} className="w-full border rounded-xl px-4 py-2 outline-none focus:ring-2 focus:ring-blue-500" /></div>
              <div className="space-y-1"><label className="text-sm font-bold text-slate-500">סיסמה חדשה</label><input type="password" value={editPassword} onChange={(e) => setEditPassword(e.target.value)} className="w-full border rounded-xl px-4 py-2 outline-none focus:ring-2 focus:ring-blue-500" placeholder="שנה סיסמה..." /></div>
              <button type="submit" disabled={isUploading} className="w-full bg-blue-600 text-white py-3 rounded-xl font-bold hover:bg-blue-700 transition shadow-lg disabled:opacity-50">
                {isUploading ? 'מעלה...' : 'שמור שינויים'}
              </button>
            </form>
          </div>
        );
      default: return null;
    }
  };

  const entries = getLogbookEntries();

  return (
    <div className="max-w-4xl mx-auto p-4 md:p-6 pb-20">
      {onBack && (
        <button onClick={onBack} className="flex items-center gap-2 text-slate-500 hover:text-slate-800 transition mb-6 print:hidden">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 12H5m7 7l-7-7 7-7" /></svg> חזרה לרשימה
        </button>
      )}
      <div className="flex flex-col md:flex-row items-center gap-6 mb-8">
        <img src={trainee.image} alt={trainee.name} className="w-32 h-32 rounded-3xl shadow-lg border-4 border-white object-cover" />
        <div className="text-center md:text-right flex-1">
          <h2 className="text-3xl font-extrabold text-slate-900">{trainee.name}</h2>
          <p className="text-slate-500 text-lg mb-4">{trainee.phone} | {trainee.email}</p>
        </div>
      </div>
      <div className="flex border-b border-slate-200 mb-6 overflow-x-auto pb-1 gap-2 no-scrollbar text-right print:hidden">
        {[
          { id: 'overview', label: 'סקירה כללית' },
          { id: 'certificates', label: 'תעודות' },
          { id: 'theory_tests', label: 'מבחני תיאוריה' },
          { id: 'syllabus', label: 'סילבוס טיסות' },
          { id: 'simulator', label: 'סילבוס סימולטור' },
          { id: 'logbook', label: 'לוג בוק' },
          { id: 'packages', label: 'חבילות שעות' },
          { id: 'training_payments', label: 'תשלומי הדרכה' },
          { id: 'profile', label: 'פרופיל וסיסמה' },
        ].map(tab => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id as Tab)} className={`px-4 py-2 text-sm font-bold whitespace-nowrap transition-colors border-b-2 ${activeTab === tab.id ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>
            {tab.label}
          </button>
        ))}
      </div>
      <div className="min-h-[400px]">
        {activeTab === 'logbook' ? (
          <div className="space-y-6 animate-fadeIn text-right">
            <div className="bg-slate-800 text-white p-6 rounded-2xl shadow-lg flex flex-wrap items-center justify-between gap-8">
              <div className="flex flex-wrap gap-8 text-center">
                <div><p className="text-[10px] opacity-60 font-bold mb-1">PIC</p><p className="text-xl font-black">{entries.reduce((acc, e) => acc + parseFloat(e.picTime || '0'), 0).toFixed(1)}</p></div>
                <div><p className="text-[10px] opacity-60 font-bold mb-1">מתלמד יום</p><p className="text-xl font-black">{entries.reduce((acc, e) => acc + parseFloat(e.dualDayTime || '0'), 0).toFixed(1)}</p></div>
                <div><p className="text-[10px] opacity-60 font-bold mb-1">נחיתות</p><p className="text-xl font-black">{entries.reduce((acc, e) => acc + (e.landingsCount || 0), 0)}</p></div>
              </div>
              <div className="flex gap-2 print:hidden">
                <button onClick={exportLogbookCSV} className="bg-green-600 text-white px-4 py-2 rounded-xl text-xs font-bold hover:bg-green-700 transition">אקסל</button>
                <button onClick={() => window.print()} className="bg-slate-700 text-white px-4 py-2 rounded-xl text-xs font-bold hover:bg-slate-600 transition">הדפסה</button>
              </div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto shadow-sm no-scrollbar">
              <table className="w-full text-right text-[10px] min-w-[1200px]">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-2 py-3 font-bold">תאריך</th>
                    <th className="px-2 py-3 font-bold">סוג מטוס</th>
                    <th className="px-2 py-3 font-bold">אות קריאה</th>
                    <th className="px-2 py-3 font-bold">PIC</th>
                    <th className="px-2 py-3 font-bold">סולו</th>
                    <th className="px-2 py-3 font-bold text-blue-600">הדרכת יום</th>
                    <th className="px-2 py-3 font-bold">הדרכת לילה</th>
                    <th className="px-2 py-3 font-bold">מכשירים</th>
                    <th className="px-2 py-3 font-bold">המראה</th>
                    <th className="px-2 py-3 font-bold">ביניים</th>
                    <th className="px-2 py-3 font-bold">נחיתה</th>
                    <th className="px-2 py-3 font-bold">נח'</th>
                    <th className="px-2 py-3 font-bold">מדריך</th>
                    <th className="px-2 py-3 font-bold print:hidden">פעולות</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {entries.map(e => {
                    const isEditing = editingLogbookId === e.id;
                    if (isEditing) {
                      return (
                        <tr key={e.id} className="bg-blue-50">
                          <td className="px-1 py-1"><input type="date" value={editLogbookData.date || ''} onChange={val => setEditLogbookData({ ...editLogbookData, date: val.target.value })} className="w-full border rounded text-[10px]" /></td>
                          <td className="px-1 py-1"><input type="text" value={editLogbookData.aircraftType || ''} onChange={val => setEditLogbookData({ ...editLogbookData, aircraftType: val.target.value })} className="w-full border rounded text-[10px]" /></td>
                          <td className="px-1 py-1"><input type="text" value={editLogbookData.callsign || ''} onChange={val => setEditLogbookData({ ...editLogbookData, callsign: val.target.value })} className="w-full border rounded text-[10px]" /></td>
                          <td className="px-1 py-1"><input type="text" value={editLogbookData.picTime || ''} onChange={val => setEditLogbookData({ ...editLogbookData, picTime: val.target.value })} className="w-full border rounded text-[10px]" /></td>
                          <td className="px-1 py-1"><input type="text" value={editLogbookData.dualDayTime || ''} onChange={val => setEditLogbookData({ ...editLogbookData, dualDayTime: val.target.value })} className="w-full border rounded text-[10px]" /></td>
                          <td className="px-1 py-1"><input type="text" value={editLogbookData.dualNightTime || ''} onChange={val => setEditLogbookData({ ...editLogbookData, dualNightTime: val.target.value })} className="w-full border rounded text-[10px]" /></td>
                          <td className="px-1 py-1"><input type="text" value={editLogbookData.dualInstrumentTime || ''} onChange={val => setEditLogbookData({ ...editLogbookData, dualInstrumentTime: val.target.value })} className="w-full border rounded text-[10px]" /></td>
                          <td className="px-1 py-1"><input type="text" value={editLogbookData.fromField || ''} onChange={val => setEditLogbookData({ ...editLogbookData, fromField: val.target.value })} className="w-full border rounded text-[10px]" /></td>
                          <td className="px-1 py-1"><input type="text" value={editLogbookData.intermediateField || ''} onChange={val => setEditLogbookData({ ...editLogbookData, intermediateField: val.target.value })} className="w-full border rounded text-[10px]" /></td>
                          <td className="px-1 py-1"><input type="text" value={editLogbookData.toField || ''} onChange={val => setEditLogbookData({ ...editLogbookData, toField: val.target.value })} className="w-full border rounded text-[10px]" /></td>
                          <td className="px-1 py-1"><input type="number" value={editLogbookData.landingsCount || 0} onChange={val => setEditLogbookData({ ...editLogbookData, landingsCount: parseInt(val.target.value) })} className="w-full border rounded text-[10px]" /></td>
                          <td className="px-1 py-1"><input type="text" value={editLogbookData.instructorName || ''} onChange={val => setEditLogbookData({ ...editLogbookData, instructorName: val.target.value })} className="w-full border rounded text-[10px]" /></td>
                          <td className="px-1 py-1 flex gap-1 justify-center">
                            <button onClick={saveLogbookEdit} className="text-green-600 font-bold">V</button>
                            <button onClick={() => setEditingLogbookId(null)} className="text-red-500 font-bold">X</button>
                          </td>
                        </tr>
                      );
                    }
                    return (
                      <tr key={e.id} className="hover:bg-slate-50 transition group">
                        <td className="px-2 py-3 whitespace-nowrap">{e.date}</td>
                        <td className="px-2 py-3 font-bold">{e.aircraftType}</td>
                        <td className="px-2 py-3">{e.callsign}</td>
                        <td className="px-2 py-3 font-mono">{e.picTime}</td>
                        <td className="px-2 py-3 font-mono text-orange-600">{e.soloTime || '0.0'}</td>
                        <td className="px-2 py-3 font-mono text-blue-600">{e.dualDayTime}</td>
                        <td className="px-2 py-3 font-mono text-indigo-600">{e.dualNightTime}</td>
                        <td className="px-2 py-3 font-mono text-purple-600">{e.dualInstrumentTime}</td>
                        <td className="px-2 py-3">{e.fromField}</td>
                        <td className="px-2 py-3">{e.intermediateField || '-'}</td>
                        <td className="px-2 py-3">{e.toField}</td>
                        <td className="px-2 py-3 font-bold">{e.landingsCount}</td>
                        <td className="px-2 py-3 text-slate-500">{e.instructorName}</td>
                        <td className="px-2 py-3 text-center print:hidden flex gap-1 items-center justify-center">
                          <button onClick={() => startEditingLogbook(e)} className="text-slate-300 hover:text-blue-600 transition">
                            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
                          </button>
                          <button onClick={() => handleDeleteLogbookEntry(e.id)} className="text-slate-300 hover:text-red-500 transition">
                            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="bg-slate-50 border-2 border-dashed border-slate-300 rounded-2xl p-6 print:hidden">
              <h4 className="font-bold text-slate-700 mb-6">הוספת שורה ידנית ללוג-בוק</h4>
              <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4 mb-4">
                <div className="space-y-1"><label className="text-[10px] font-bold text-slate-500">תאריך</label><input type="date" value={newLogDate} onChange={e => setNewLogDate(e.target.value)} className="w-full border rounded px-2 py-1.5 text-xs outline-none" /></div>
                <div className="space-y-1"><label className="text-[10px] font-bold text-slate-500">סוג מטוס</label><input type="text" value={newAircraftType} onChange={e => setNewAircraftType(e.target.value)} className="w-full border rounded px-2 py-1.5 text-xs outline-none" /></div>
                <div className="space-y-1"><label className="text-[10px] font-bold text-slate-500">אות קריאה</label><input type="text" value={newCallsign} onChange={e => setNewCallsign(e.target.value)} className="w-full border rounded px-2 py-1.5 text-xs outline-none" /></div>
                <div className="space-y-1"><label className="text-[10px] font-bold text-slate-500">זמן PIC</label><input type="text" value={newPicTime} onChange={e => setNewPicTime(e.target.value)} className="w-full border rounded px-2 py-1.5 text-xs outline-none" /></div>
                <div className="space-y-1"><label className="text-[10px] font-bold text-slate-500">מתלמד יום</label><input type="text" value={newDualDay} onChange={e => setNewDualDay(e.target.value)} className="w-full border rounded px-2 py-1.5 text-xs outline-none" /></div>
                <div className="space-y-1"><label className="text-[10px] font-bold text-slate-500">מתלמד לילה</label><input type="text" value={newDualNight} onChange={e => setNewDualNight(e.target.value)} className="w-full border rounded px-2 py-1.5 text-xs outline-none" /></div>
                <div className="space-y-1"><label className="text-[10px] font-bold text-slate-500">מתלמד מכשירים</label><input type="text" value={newDualInst} onChange={e => setNewDualInst(e.target.value)} className="w-full border rounded px-2 py-1.5 text-xs outline-none" /></div>
                <div className="space-y-1"><label className="text-[10px] font-bold text-slate-500">המראה</label><input type="text" value={newFromField} onChange={e => setNewFromField(e.target.value)} className="w-full border rounded px-2 py-1.5 text-xs outline-none" /></div>
                <div className="space-y-1"><label className="text-[10px] font-bold text-slate-500">ביניים</label><input type="text" value={newInterField} onChange={e => setNewInterField(e.target.value)} className="w-full border rounded px-2 py-1.5 text-xs outline-none" /></div>
                <div className="space-y-1"><label className="text-[10px] font-bold text-slate-500">נחיתה</label><input type="text" value={newToField} onChange={e => setNewToField(e.target.value)} className="w-full border rounded px-2 py-1.5 text-xs outline-none" /></div>
                <div className="space-y-1"><label className="text-[10px] font-bold text-slate-500">נחיתות</label><input type="number" value={newLandings} onChange={e => setNewLandings(parseInt(e.target.value))} className="w-full border rounded px-2 py-1.5 text-xs outline-none" /></div>
                <div className="space-y-1"><label className="text-[10px] font-bold text-slate-500">מדריך</label><input type="text" value={newInstructor} onChange={e => setNewInstructor(e.target.value)} className="w-full border rounded px-2 py-1.5 text-xs outline-none" /></div>
              </div>
              <button onClick={handleAddManualLogbookEntry} className="w-full py-3 bg-slate-800 text-white rounded-xl font-bold shadow-lg hover:bg-slate-900 transition">הוסף טיסה ליומן</button>
            </div>
            <p className="text-[10px] text-slate-400 italic text-right">הלוג-בוק מסתנכרן אוטומטית עם סילבוס הטיסות. ניתן לערוך רשומות ולהוסיף טיסות חיצוניות.</p>
          </div>
        ) : renderTabContent()}
      </div>
    </div>
  );
};

export default TraineeDetails;