import React, { useState } from 'react';
import { Trainee } from '../types';

interface LoginProps {
  onLogin: (user: Trainee) => void;
  onRegister: (data: Partial<Trainee>) => void;
  trainees: Trainee[];
}

const Login: React.FC<LoginProps> = ({ onLogin, onRegister, trainees }) => {
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const user = trainees.find(u => u.email === email && u.password === password);
    
    if (user) {
      if (user.role === 'user' && !user.isApproved) {
        setError('חשבונך ממתין לאישור המנהל.');
        return;
      }
      onLogin(user);
    } else {
      setError('אימייל או סיסמה שגויים');
    }
  };

  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    
    if (trainees.find(t => t.email === email)) {
      setError('משתמש עם אימייל זה כבר קיים.');
      return;
    }

    onRegister({ name, email, phone, password });
    setSuccess('בקשת ההרשמה נשלחה! המתן לאישור המנהל.');
    setIsSignUp(false);
    setEmail('');
    setPassword('');
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4 font-['Assistant']">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden">
        <div className="bg-blue-600 p-8 text-white text-center">
          <div className="w-16 h-16 bg-white/20 rounded-2xl flex items-center justify-center mx-auto mb-4 backdrop-blur-sm">
            <svg className="w-10 h-10 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"/></svg>
          </div>
          <h1 className="text-3xl font-black mb-1 tracking-tight">Shoval's Team</h1>
          <p className="text-blue-100 opacity-80">מערכת ניהול חניכי טיסה</p>
        </div>
        
        <div className="p-8">
          <div className="flex gap-4 mb-8">
            <button 
              onClick={() => { setIsSignUp(false); setError(''); setSuccess(''); }}
              className={`flex-1 py-2 text-sm font-bold rounded-xl transition ${!isSignUp ? 'bg-blue-50 text-blue-600 border border-blue-200' : 'text-slate-400'}`}
            >
              התחברות
            </button>
            <button 
              onClick={() => { setIsSignUp(true); setError(''); setSuccess(''); }}
              className={`flex-1 py-2 text-sm font-bold rounded-xl transition ${isSignUp ? 'bg-blue-50 text-blue-600 border border-blue-200' : 'text-slate-400'}`}
            >
              הרשמה
            </button>
          </div>

          {success && (
            <div className="mb-6 bg-green-50 border border-green-100 p-4 rounded-xl text-green-700 text-sm font-bold text-center animate-fadeIn">
              {success}
            </div>
          )}

          <form onSubmit={isSignUp ? handleRegisterSubmit : handleLoginSubmit} className="space-y-4">
            {isSignUp && (
              <>
                <div className="space-y-1 text-right">
                  <label className="text-xs font-bold text-slate-500 pr-1">שם מלא</label>
                  <input 
                    type="text" 
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 outline-none focus:ring-2 focus:ring-blue-500 transition"
                    placeholder="ישראל ישראלי"
                    required
                  />
                </div>
                <div className="space-y-1 text-right">
                  <label className="text-xs font-bold text-slate-500 pr-1">טלפון</label>
                  <input 
                    type="tel" 
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 outline-none focus:ring-2 focus:ring-blue-500 transition"
                    placeholder="050-0000000"
                    required
                  />
                </div>
              </>
            )}
            
            <div className="space-y-1 text-right">
              <label className="text-xs font-bold text-slate-500 pr-1">אימייל</label>
              <input 
                type="email" 
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 outline-none focus:ring-2 focus:ring-blue-500 transition"
                placeholder="name@example.com"
                required
              />
            </div>
            
            <div className="space-y-1 text-right">
              <label className="text-xs font-bold text-slate-500 pr-1">סיסמה</label>
              <input 
                type="password" 
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 outline-none focus:ring-2 focus:ring-blue-500 transition"
                placeholder="••••••••"
                required
              />
            </div>
            
            {error && <p className="text-red-500 text-xs text-center font-bold bg-red-50 py-2 rounded-lg">{error}</p>}
            
            <button 
              type="submit"
              className="w-full bg-blue-600 text-white py-3.5 rounded-xl font-black shadow-lg shadow-blue-200 hover:bg-blue-700 hover:-translate-y-0.5 transition active:scale-95 mt-4"
            >
              {isSignUp ? 'שלח בקשת הרשמה' : 'התחבר למערכת'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default Login;