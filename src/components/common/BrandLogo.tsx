import { Link } from 'react-router-dom';

interface BrandLogoProps {
  to?: string;
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
}

export function BrandLogo({ to = '/', size = 'md', showTagline = false }: BrandLogoProps) {
  const iconDim = size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-11 w-11' : 'h-9 w-9';
  const textSize = size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-2xl' : 'text-xl';

  return (
    <Link to={to} className="inline-flex items-center gap-2.5 group focus:outline-none">
      <div
        className={`${iconDim} rounded-xl bg-brand-primary flex items-center justify-center shadow-sm group-hover:bg-brand-secondary transition-colors`}
      >
        <svg viewBox="0 0 36 36" fill="none" className="w-6 h-6" aria-hidden="true">
          <path
            d="M18 5C11.5 5 7 9.8 7 16.2C7 22.8 11.8 29.2 18 31C24.2 29.2 29 22.8 29 16.2C29 9.8 24.5 5 18 5Z"
            fill="#E8F5EC"
          />
          <path
            d="M18 9.5C14.8 12.2 13.5 16 14.5 20C16.8 20.5 19.8 19.6 21.8 17.2C23.5 15.1 23.8 11.8 22.5 9.5C20.9 9.2 19.3 9.2 18 9.5Z"
            fill="#176B45"
          />
          <circle cx="24" cy="12" r="3.5" fill="#FFB547" />
        </svg>
      </div>
      <div className="flex flex-col leading-none">
        <span className={`${textSize} font-extrabold tracking-tight text-brand-dark`}>
          Rescue<span className="text-brand-primary">Bite</span>
        </span>
        {showTagline && (
          <span className="text-[11px] font-medium text-brand-muted mt-0.5">
            Save Food. Save Money. Save Our Planet.
          </span>
        )}
      </div>
    </Link>
  );
}
