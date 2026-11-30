import React from 'react';

interface LogoProps {
  className?: string;
  variant?: 'full' | 'compact' | 'icon';
  size?: 'sm' | 'md' | 'lg';
}

export const MedNavLogo: React.FC<LogoProps> = ({
  className = '',
  variant = 'full',
  size = 'md',
}) => {
  let iconDimensions = 'w-9 h-9';
  let textTitleClass = 'text-xl';
  let taglineClass = 'text-[10px]';

  if (size === 'sm') {
    iconDimensions = 'w-7 h-7';
    textTitleClass = 'text-base';
    taglineClass = 'text-[9px]';
  } else if (size === 'lg') {
    iconDimensions = 'w-11 h-11';
    textTitleClass = 'text-2xl';
    taglineClass = 'text-xs';
  }

  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      {/* Custom Vector Icon: Cross + Geo Pin + Compass/AI Pulse */}
      <div className={`relative shrink-0 flex items-center justify-center ${iconDimensions}`}>
        <svg
          viewBox="0 0 44 44"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-full drop-shadow-xs"
        >
          {/* Subtle gradient definitions */}
          <defs>
            <linearGradient id="mednav-primary" x1="4" y1="4" x2="40" y2="40" gradientUnits="userSpaceOnUse">
              <stop stopColor="#2563EB" />
              <stop offset="1" stopColor="#1D4ED8" />
            </linearGradient>
            <linearGradient id="mednav-accent" x1="16" y1="12" x2="28" y2="32" gradientUnits="userSpaceOnUse">
              <stop stopColor="#22C55E" />
              <stop offset="1" stopColor="#16A34A" />
            </linearGradient>
            <linearGradient id="mednav-glow" x1="0" y1="0" x2="44" y2="44" gradientUnits="userSpaceOnUse">
              <stop stopColor="#EFF6FF" />
              <stop offset="1" stopColor="#DCFCE7" />
            </linearGradient>
          </defs>

          {/* Background Rounded Shield / Pin Base */}
          <rect x="2" y="2" width="40" height="40" rx="12" fill="url(#mednav-glow)" stroke="#E2E8F0" strokeWidth="1.5" />

          {/* Map Pin Contour (Smooth Modern Vector) */}
          <path
            d="M22 6C15.3726 6 10 11.3726 10 18C10 26.5 22 38 22 38C22 38 34 26.5 34 18C34 11.3726 28.6274 6 22 6Z"
            fill="url(#mednav-primary)"
            opacity="0.95"
          />

          {/* Medical Plus Cross Inside Location Pin */}
          {/* Vertical Bar */}
          <rect x="20" y="12" width="4" height="12" rx="2" fill="#FFFFFF" />
          {/* Horizontal Bar */}
          <rect x="16" y="16" width="12" height="4" rx="2" fill="#FFFFFF" />

          {/* AI / Compass Intelligent Center Dot */}
          <circle cx="22" cy="18" r="2.2" fill="url(#mednav-accent)" />

          {/* Dynamic AI Pulse Orbit Element */}
          <circle cx="34" cy="10" r="3" fill="#22C55E" />
          <circle cx="34" cy="10" r="1.5" fill="#FFFFFF" />
        </svg>
      </div>

      {variant !== 'icon' && (
        <div className="flex flex-col text-left">
          <div className="flex items-center gap-1.5 leading-none">
            <span className={`${textTitleClass} font-black tracking-tight text-slate-900`}>
              Med<span className="text-[#2563EB]">Nav</span>
            </span>
            <span className="px-1.5 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider bg-emerald-50 text-[#16A34A] border border-emerald-200">
              AI
            </span>
          </div>
          {variant === 'full' && (
            <span className={`${taglineClass} font-semibold text-slate-500 tracking-normal mt-0.5`}>
              Navigate Healthcare Smarter
            </span>
          )}
        </div>
      )}
    </div>
  );
};
