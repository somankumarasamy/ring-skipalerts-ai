
import React from 'react';
import { clsx } from 'clsx';
import { AlertTriangle, Info, Bell, Siren } from 'lucide-react';

interface AlertBadgeProps {
  urgency: 'info' | 'low' | 'medium' | 'high' | 'critical';
  className?: string;
}

const AlertBadge: React.FC<AlertBadgeProps> = ({ urgency, className }) => {
  const safeUrgency = (urgency || 'info').toLowerCase();

  const styles: Record<string, string> = {
    info: 'bg-blue-900/50 text-blue-200 border-blue-700',
    low: 'bg-green-900/50 text-green-200 border-green-700',
    medium: 'bg-yellow-900/50 text-yellow-200 border-yellow-700',
    high: 'bg-orange-900/50 text-orange-200 border-orange-700',
    critical: 'bg-red-900/50 text-red-200 border-red-700 animate-pulse',
  };

  const IconMap: Record<string, React.ElementType> = {
    info: Info,
    low: Bell,
    medium: AlertTriangle,
    high: AlertTriangle,
    critical: Siren,
  };

  // Fallback to Info if urgency is unknown
  const Icon = IconMap[safeUrgency] || Info;
  const styleClass = styles[safeUrgency] || styles['info'];

  return (
    <div className={clsx(
      'flex items-center gap-1.5 px-2 py-1 rounded-md border text-xs font-semibold uppercase tracking-wider',
      styleClass,
      className
    )}>
      <Icon size={14} />
      <span>{safeUrgency}</span>
    </div>
  );
};

export default AlertBadge;
