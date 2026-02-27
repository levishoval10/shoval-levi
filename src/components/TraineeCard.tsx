import React from 'react';
import { Trainee, Status } from '../types';
import StatusBadge from './StatusBadge';

interface TraineeCardProps {
  trainee: Trainee;
  onClick: () => void;
}

const TraineeCard: React.FC<TraineeCardProps> = ({ trainee, onClick }) => {
  const expiredCount = trainee.certificates.filter(c => c.status === Status.EXPIRED).length;
  const pendingPayments = trainee.payments.filter(p => !p.isPaid).length;

  return (
    <div 
      onClick={onClick}
      className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 hover:shadow-md transition-shadow cursor-pointer flex items-center gap-4"
    >
      <img 
        src={trainee.image} 
        alt={trainee.name} 
        className="w-16 h-16 rounded-full object-cover border-2 border-slate-100"
      />
      <div className="flex-1">
        <h3 className="text-lg font-bold text-slate-800">{trainee.name}</h3>
        <p className="text-sm text-slate-500">{trainee.email}</p>
        <div className="flex gap-2 mt-2">
          {expiredCount > 0 && (
            <span className="text-[10px] bg-red-50 text-red-600 px-2 py-0.5 rounded border border-red-100">
              {expiredCount} תעודות פגות תוקף
            </span>
          )}
          {pendingPayments > 0 && (
            <span className="text-[10px] bg-orange-50 text-orange-600 px-2 py-0.5 rounded border border-orange-100">
              {pendingPayments} תשלומים פתוחים
            </span>
          )}
        </div>
      </div>
      <div className="text-left">
        <button className="text-blue-600 text-sm font-semibold hover:underline">פרטים נוספים ←</button>
      </div>
    </div>
  );
};

export default TraineeCard;