import { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';

export function CountdownTimer({
  targetIso,
  prefix = 'Ends in',
  expiredLabel = 'Expired',
  className = '',
}: {
  targetIso: string;
  prefix?: string;
  expiredLabel?: string;
  className?: string;
}) {
  const [remainingMs, setRemainingMs] = useState(() => new Date(targetIso).getTime() - Date.now());

  useEffect(() => {
    const tick = () => setRemainingMs(new Date(targetIso).getTime() - Date.now());
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [targetIso]);

  if (remainingMs <= 0) {
    return (
      <span className={`inline-flex items-center gap-1 text-xs font-semibold text-rose-600 ${className}`}>
        <Clock className="h-3.5 w-3.5" />
        {expiredLabel}
      </span>
    );
  }

  const totalSeconds = Math.floor(remainingMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const pad = (n: number) => String(n).padStart(2, '0');
  const label =
    days > 0
      ? `${days}d ${pad(hours)}h ${pad(minutes)}m`
      : `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;

  return (
    <span className={`inline-flex items-center gap-1 text-xs font-semibold ${className}`}>
      <Clock className="h-3.5 w-3.5" />
      {prefix} {label}
    </span>
  );
}
