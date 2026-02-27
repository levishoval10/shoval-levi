
import React, { useState, useEffect, useRef } from 'react';
import { Trainee } from './types';
import { StorageService } from './services/storageService';
import TraineeCard from './components/TraineeCard';
import TraineeDetails from './components/TraineeDetails';
import Login from './components/Login';

// Fixed: The component now has a proper return statement and default export.
const App: React.FC = () => {
  const [trainees, setTrainees] = useState<Trainee[]>([]);
  const [flightTopics, setFlightTopics] = useState<string[]>([]);
  const [simTopics, setSimTopics] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const [currentUser, setCurrentUser] = useState<Trainee | null>(null);
  const [selectedTraineeId, setSelectedTraineeId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // נשתמש ב-ref כדי למנוע לולאות עדכון מיותרות אם המידע זהה
  const lastSnapshotRef = useRef<string>("");
  const [cloudError, setCloudError] = useState<string | null>(null);

  useEffect(() => {
    // טיימר בטיחות - אם הטעינה מהענן לוקחת יותר מדי זמן, נציג נתונים מקומיים
    const safetyTimeout = setTimeout(() => {
      if (loading) {
        console.warn("Firebase loading took too long, showing local data");
        setLoading(false);
        setCloudError("טעינת נתונים מהענן לוקחת זמן רב. מוצגים נתונים מקומיים.");
      }
    }, 8000);

    const unsubscribe = StorageService.subscribeToTrainees((updatedTrainees) => {
      const snapshotStr = JSON.stringify(updatedTrainees);

      // בדיקה אם הנתונים מהענן שונים ממה שיש לנו כרגע בזיכרון (כולל עדכונים אופטימיים)
      if (snapshotStr !== lastSnapshotRef.current) {
        lastSnapshotRef.current = snapshotStr;
        setTrainees(updatedTrainees);

        // מנגנון שמירה על מחובר
        const savedUserId = localStorage.getItem('shoval_team_user_id');
        if (savedUserId && !currentUser) {
          const found = updatedTrainees.find(t => t.id === savedUserId);
          if (found) setCurrentUser(found);
        }

        // עדכון פרטי המשתמש המחובר אם הם השתנו בענן
        if (currentUser) {
          const latestUserData = updatedTrainees.find(t => t.id === currentUser.id);
          if (latestUserData && JSON.stringify(latestUserData) !== JSON.stringify(currentUser)) {
            setCurrentUser(latestUserData);
          }
        }
      }

      setLoading(false);
      setCloudError(null);
      clearTimeout(safetyTimeout);
    }, (error) => {
      console.error("Sync Error:", error);
      setCloudError(error.message);
      setLoading(false);
      clearTimeout(safetyTimeout);
    });

    StorageService.getTopics('flight').then(setFlightTopics);
    StorageService.getTopics('sim').then(setSimTopics);

    if (!StorageService.isCloudEnabled()) {
      setCloudError("חיבור הענן לא מוגדר כראוי או חסר API Key. מוצגים נתונים מדומים.");
    }

    return () => {
      unsubscribe();
      clearTimeout(safetyTimeout);
    };
  }, [currentUser?.id]);

  const handleUpdateTrainee = async (updatedTrainee: Trainee) => {
    // 1. עדכון אופטימי מיידי של ה-State המקומי
    setTrainees(prev => {
      const exists = prev.some(t => t.id === updatedTrainee.id);
      const newList = exists
        ? prev.map(t => t.id === updatedTrainee.id ? updatedTrainee : t)
        : [...prev, updatedTrainee];

      // עדכון ה-ref כדי שה-onSnapshot הבא לא ידרוס אותנו עם נתונים ישנים מהשרת
      lastSnapshotRef.current = JSON.stringify(newList);
      return newList;
    });

    // אם המשתמש מעדכן את עצמו, נעדכן גם את ה-currentUser
    if (currentUser && updatedTrainee.id === currentUser.id) {
      setCurrentUser(updatedTrainee);
    }

    setIsSaving(true);
    try {
      // 2. שמירה לענן
      await StorageService.saveTrainee(updatedTrainee);
    } catch (error: any) {
      console.error("Failed to save:", error);
      alert(`שגיאה בשמירה לענן: ${error.message || 'שגיאה לא ידועה'}`);
      try {
        const freshData = await StorageService.getTrainees();
        setTrainees(freshData);
      } catch (e) {
        console.error("Failed to refresh data after save error:", e);
      }
    } finally {
      setTimeout(() => setIsSaving(false), 500);
    }
  };

  const handleDeleteTrainee = async (id: string) => {
    if (window.confirm("האם למחוק/לדחות את החניך?")) {
      setTrainees(prev => {
        const newList = prev.filter(t => t.id !== id);
        lastSnapshotRef.current = JSON.stringify(newList);
        return newList;
      });
      await StorageService.deleteTrainee(id);
    }
  };

  const handleApproveTrainee = async (id: string) => {
    const trainee = trainees.find(t => t.id === id);
    if (trainee) {
      const approved = { ...trainee, isApproved: true };
      await handleUpdateTrainee(approved);
    }
  };

  const handleRegister = async (newUserData: Partial<Trainee>) => {
    const newTrainee: Trainee = {
      id: `u_${Date.now()}`,
      name: newUserData.name || '',
      email: newUserData.email || '',
      phone: newUserData.phone || '',
      image: `https://api.dicebear.com/7.x/avataaars/svg?seed=${newUserData.name}`,
      password: newUserData.password || '',
      role: 'user',
      isApproved: false,
      certificates: [], theoryTests: [], syllabus: [], simulatorSyllabus: [],
      flightPackages: [], simulatorPackages: [], logbook: [], payments: []
    };
    await handleUpdateTrainee(newTrainee);
  };

  const handleLogin = (user: Trainee) => {
    setCurrentUser(user);
    localStorage.setItem('shoval_team_user_id', user.id);
  };

  const handleLogout = () => {
    setCurrentUser(null);
    // Fixed: Complete variable name to setSelectedTraineeId(null)
    setSelectedTraineeId(null);
    localStorage.removeItem('shoval_team_user_id');
  };

  const filteredTrainees = trainees.filter(t =>
    t.role === 'user' && t.isApproved && (t.name.includes(searchTerm) || t.email.includes(searchTerm))
  );

  const pendingApproval = trainees.filter(t => t.role === 'user' && !t.isApproved);

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center font-['Assistant']">טוען...</div>;
  }

  if (!currentUser) {
    return <Login onLogin={handleLogin} onRegister={handleRegister} trainees={trainees} />;
  }

  const selectedTrainee = trainees.find(t => t.id === selectedTraineeId);

  return (
    <div className="min-h-screen bg-slate-50 font-['Assistant']" dir="rtl">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-sm print:hidden">
        {cloudError && (
          <div className="bg-orange-500 text-white text-center py-1 text-xs font-bold animate-pulse">
            {cloudError}
          </div>
        )}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center">
              <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" /></svg>
            </div>
            <h1 className="text-xl font-black text-slate-800 tracking-tight hidden sm:block">Shoval's Team</h1>
          </div>

          <div className="flex items-center gap-4">
            {isSaving && <span className="text-xs text-blue-500 animate-pulse font-bold">שומר לענן...</span>}
            <div className="text-left">
              <p className="text-xs font-bold text-slate-400">מחובר כ:</p>
              <p className="text-sm font-black text-slate-800">{currentUser.name}</p>
            </div>
            <button
              onClick={handleLogout}
              className="p-2 text-slate-400 hover:text-red-500 transition"
              title="התנתק"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {currentUser.role === 'admin' ? (
          selectedTrainee ? (
            <TraineeDetails
              trainee={selectedTrainee}
              onBack={() => setSelectedTraineeId(null)}
              onUpdate={handleUpdateTrainee}
              flightTopics={flightTopics}
              simulatorTopics={simTopics}
            />
          ) : (
            <div className="space-y-8 animate-fadeIn">
              {/* Admin Dashboard */}
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div>
                  <h2 className="text-3xl font-black text-slate-900">ניהול חניכים</h2>
                  <p className="text-slate-500">יש לך {trainees.filter(t => t.role === 'user').length} חניכים רשומים במערכת</p>
                </div>
                <div className="relative">
                  <input
                    type="text"
                    placeholder="חיפוש חניך..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full md:w-64 bg-white border border-slate-200 rounded-2xl px-10 py-2.5 outline-none focus:ring-2 focus:ring-blue-500 transition"
                  />
                  <svg className="w-5 h-5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                </div>
              </div>

              {/* Pending Approvals */}
              {pendingApproval.length > 0 && (
                <div className="bg-orange-50 border border-orange-100 rounded-3xl p-6">
                  <h3 className="text-lg font-bold text-orange-800 mb-4 flex items-center gap-2">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
                    חניכים הממתינים לאישור ({pendingApproval.length})
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {pendingApproval.map(t => (
                      <div key={t.id} className="bg-white p-4 rounded-2xl border border-orange-200 shadow-sm flex items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                          <img src={t.image} alt={t.name} className="w-10 h-10 rounded-full border border-orange-100" />
                          <div>
                            <p className="text-sm font-bold text-slate-800">{t.name}</p>
                            <p className="text-[10px] text-slate-500">{t.phone}</p>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <button onClick={() => handleApproveTrainee(t.id)} className="bg-green-600 text-white p-1.5 rounded-lg hover:bg-green-700 transition" title="אשר"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" /></svg></button>
                          <button onClick={() => handleDeleteTrainee(t.id)} className="bg-red-50 text-red-600 p-1.5 rounded-lg hover:bg-red-100 transition" title="דחה"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg></button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Trainee Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredTrainees.map(t => (
                  <TraineeCard key={t.id} trainee={t} onClick={() => setSelectedTraineeId(t.id)} />
                ))}
                {filteredTrainees.length === 0 && (
                  <div className="col-span-full py-20 text-center bg-white rounded-3xl border border-dashed border-slate-300">
                    <p className="text-slate-400 font-bold">לא נמצאו חניכים התואמים לחיפוש</p>
                  </div>
                )}
              </div>
            </div>
          )
        ) : (
          /* User Perspective */
          <TraineeDetails
            trainee={currentUser}
            onUpdate={handleUpdateTrainee}
            flightTopics={flightTopics}
            simulatorTopics={simTopics}
          />
        )}
      </main>
    </div>
  );
};

// Fixed: Added missing default export
export default App;