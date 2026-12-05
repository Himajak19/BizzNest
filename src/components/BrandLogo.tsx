interface BrandLogoProps {
  variant?: 'dark' | 'light';
  compact?: boolean;
}

export function BrandLogo({ variant = 'dark', compact = false }: BrandLogoProps) {
  const textColor = variant === 'light' ? 'text-white' : 'text-[#0B1F3A]';
  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
      <svg
        width="28"
        height="28"
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          width="32"
          height="32"
          rx="8"
          fill={variant === 'light' ? '#10B981' : '#0B1F3A'}
        />
        <path
          d="M9 21V14.5M14.5 21V11M20 21V15.5M23 11L17.5 16.5L14.5 13.5L9 19"
          stroke={variant === 'light' ? '#071426' : '#10B981'}
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {!compact && (
        <span className={`font-display text-lg font-bold tracking-tight ${textColor}`}>
          BizzNest
        </span>
      )}
    </span>
  );
}
