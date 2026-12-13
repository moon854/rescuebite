import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Inbox, LucideIcon } from 'lucide-react';

interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description: string;
  actionLabel?: string;
  actionTo?: string;
  onAction?: () => void;
}

export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  actionLabel,
  actionTo,
  onAction,
}: EmptyStateProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.1 }}
      whileHover={{ y: -4 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
      className="rb-card group rounded-3xl p-10 text-center"
    >
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-light text-brand-primary transition-transform duration-300 group-hover:scale-110 group-hover:bg-brand-primary group-hover:text-white">
        <Icon className="h-7 w-7" />
      </div>
      <h3 className="text-lg font-bold text-brand-dark">{title}</h3>
      <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-brand-muted">
        {description}
      </p>
      {actionLabel && actionTo && (
        <Link to={actionTo} className="rb-btn-primary mt-5">
          {actionLabel}
        </Link>
      )}
      {actionLabel && onAction && !actionTo && (
        <button type="button" onClick={onAction} className="rb-btn-primary mt-5">
          {actionLabel}
        </button>
      )}
    </motion.div>
  );
}

export function CardGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="overflow-hidden rounded-2xl border border-brand-border bg-white shadow-card animate-pulse"
        >
          <div className="h-48 bg-brand-light/70" />
          <div className="space-y-3 p-5">
            <div className="h-4 w-1/3 rounded bg-brand-border" />
            <div className="h-5 w-3/4 rounded bg-brand-border" />
            <div className="h-4 w-1/2 rounded bg-brand-border" />
            <div className="flex justify-between pt-2">
              <div className="h-6 w-20 rounded bg-brand-light" />
              <div className="h-9 w-28 rounded-xl bg-brand-border" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
