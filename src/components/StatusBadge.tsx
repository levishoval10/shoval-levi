import React from 'react';
import { Status } from '../types';

interface StatusBadgeProps {
  status: Status | string;
}

const StatusBadge: React.FC<StatusBadgeProps> = ({ status }) => {
  const getStyles = () => {
    switch (status) {
      case Status.COMPLETED:
      case Status.PASSED:
      case Status.VALID:
        return 'bg-green-100 text-green-800 border-green-200';
      case Status.IN_PROGRESS:
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case Status.EXPIRED:
      case Status.FAILED:
        return 'bg-red-100 text-red-800 border-red-200';
      case Status.PENDING:
      case Status.NOT_STARTED:
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getLabel = () => {
    switch (status) {
      case Status.COMPLETED: return 'הושלם';
      case Status.PASSED: return 'עבר';
      case Status.VALID: return 'בתוקף';
      case Status.IN_PROGRESS: return 'בתהליך';
      case Status.EXPIRED: return 'פג תוקף';
      case Status.FAILED: return 'נכשל';
      case Status.PENDING: return 'ממתין';
      case Status.NOT_STARTED: return 'טרם החל';
      default: return status;
    }
  };

  return (
    <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${getStyles()}`}>
      {getLabel()}
    </span>
  );
};

export default StatusBadge;