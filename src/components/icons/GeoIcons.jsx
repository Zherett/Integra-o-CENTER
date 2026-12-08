import { useId } from 'react';

/**
 * Geometric SVG Icon System — Projeto Integração
 * 100% pure geometric primitives (<rect>, <circle>, <polygon>, <line>, <polyline>, geometric <path>).
 * Zero emojis, zero external icon libraries.
 */

function Svg({ className = 'h-5 w-5', children, ...props }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
      {...props}
    >
      {children}
    </svg>
  );
}

/** Official Projeto Integração Robot Face Mark (100% geometric SVG recreation of the project mascot) */
export function BrandMark({ className = 'h-9 w-9', ...props }) {
  const uid = useId().replace(/:/g, '');
  const gradId = `pi-robot-grad-${uid}`;
  const maskId = `pi-robot-mask-${uid}`;

  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <defs>
        <linearGradient id={gradId} x1="4" y1="3" x2="36" y2="37" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#9d6bff" />
          <stop offset="52%" stopColor="#7c3aed" />
          <stop offset="100%" stopColor="#4f46e5" />
        </linearGradient>
        <mask id={maskId}>
          <rect x="0" y="0" width="40" height="40" fill="#ffffff" />
          {/* Two iconic circular ring eyes (hollow outline, solid center — faithful to official logo) */}
          <circle cx="16.3" cy="21.2" r="3.1" fill="none" stroke="#000000" strokeWidth="1.55" />
          <circle cx="23.7" cy="21.2" r="3.1" fill="none" stroke="#000000" strokeWidth="1.55" />
          {/* Crescent smile centered below eyes */}
          <path
            d="M17.4 26.2C18.2 27.6 19.1 28.2 20 28.2C20.9 28.2 21.8 27.6 22.6 26.2C21.6 26.9 20.8 27.1 20 27.1C19.2 27.1 18.4 26.9 17.4 26.2Z"
            fill="#000000"
          />
        </mask>
      </defs>

      {/* Rounded violet badge */}
      <rect x="2" y="2" width="36" height="36" rx="11" fill={`url(#${gradId})`} />

      {/* Robot silhouette with masked circular eyes & smile */}
      <g mask={`url(#${maskId})`} fill="#ffffff">
        {/* Top ball antenna */}
        <circle cx="20" cy="8.2" r="2.3" />
        <rect x="19.15" y="9.8" width="1.7" height="5.2" />

        {/* Rectangular robot head */}
        <rect x="10.6" y="14.6" width="18.8" height="15.2" rx="1.6" />

        {/* Left & right rounded side ears */}
        <path d="M9.4 18.6H8.3C7.1 18.6 6.2 19.5 6.2 20.7V23.9C6.2 25.1 7.1 26 8.3 26H9.4V18.6Z" fillOpacity="0.94" />
        <path d="M30.6 18.6H31.7C32.9 18.6 33.8 19.5 33.8 20.7V23.9C33.8 25.1 32.9 26 31.7 26H30.6V18.6Z" fillOpacity="0.94" />
      </g>
    </svg>
  );
}

/* =========================================================================
 * NAVIGATION & CORE GEOMETRIC ICONS (Duotone / Solid Geometric Style)
 * ========================================================================= */

export function LayoutDashboard(props) {
  return (
    <Svg {...props}>
      <rect x="3" y="3" width="8" height="8" rx="2.2" fill="currentColor" />
      <rect x="13" y="3" width="8" height="8" rx="2.2" fill="currentColor" fillOpacity="0.45" />
      <rect x="3" y="13" width="8" height="8" rx="2.2" fill="currentColor" fillOpacity="0.45" />
      <rect x="13" y="13" width="8" height="8" rx="2.2" fill="currentColor" />
    </Svg>
  );
}

export function LayoutGrid(props) {
  return <LayoutDashboard {...props} />;
}

export function BarChartGeo(props) {
  return (
    <Svg {...props}>
      <rect x="3.5" y="13" width="4.2" height="7.5" rx="1.4" fill="currentColor" fillOpacity="0.6" />
      <rect x="9.9" y="8.5" width="4.2" height="12" rx="1.4" fill="currentColor" fillOpacity="0.82" />
      <rect x="16.3" y="4" width="4.2" height="16.5" rx="1.4" fill="currentColor" />
    </Svg>
  );
}

export function CalendarDays(props) {
  return (
    <Svg {...props}>
      <rect x="3" y="5" width="18" height="16" rx="3" fill="currentColor" fillOpacity="0.22" />
      <rect x="3" y="5" width="18" height="5.5" rx="2.2" fill="currentColor" />
      <rect x="7" y="2.5" width="2.2" height="4.5" rx="1.1" fill="currentColor" />
      <rect x="14.8" y="2.5" width="2.2" height="4.5" rx="1.1" fill="currentColor" />
      <rect x="6.5" y="13" width="3" height="2.6" rx="0.8" fill="currentColor" />
      <rect x="10.5" y="13" width="3" height="2.6" rx="0.8" fill="currentColor" />
      <rect x="14.5" y="13" width="3" height="2.6" rx="0.8" fill="currentColor" fillOpacity="0.6" />
      <rect x="6.5" y="16.8" width="3" height="2.4" rx="0.8" fill="currentColor" fillOpacity="0.6" />
      <rect x="10.5" y="16.8" width="3" height="2.4" rx="0.8" fill="currentColor" />
    </Svg>
  );
}

export function Calendar(props) {
  return <CalendarDays {...props} />;
}

export function CalendarRange(props) {
  return (
    <Svg {...props}>
      <rect x="3" y="5" width="18" height="16" rx="3" fill="currentColor" fillOpacity="0.22" />
      <rect x="3" y="5" width="18" height="5.2" rx="2.2" fill="currentColor" />
      <rect x="7" y="2.5" width="2.2" height="4.5" rx="1.1" fill="currentColor" />
      <rect x="14.8" y="2.5" width="2.2" height="4.5" rx="1.1" fill="currentColor" />
      <rect x="6" y="13.5" width="12" height="3.2" rx="1.6" fill="currentColor" />
      <circle cx="8" cy="15.1" r="1" fill="#ffffff" fillOpacity="0.9" />
      <circle cx="16" cy="15.1" r="1" fill="#ffffff" fillOpacity="0.9" />
    </Svg>
  );
}

export function Building2(props) {
  return (
    <Svg {...props}>
      <rect x="3" y="8" width="6.5" height="13" rx="1.5" fill="currentColor" fillOpacity="0.45" />
      <rect x="8.5" y="3.5" width="12.5" height="17.5" rx="2" fill="currentColor" />
      <rect x="11.2" y="6.8" width="2.6" height="2.6" rx="0.6" fill="#ffffff" fillOpacity="0.85" />
      <rect x="15.8" y="6.8" width="2.6" height="2.6" rx="0.6" fill="#ffffff" fillOpacity="0.85" />
      <rect x="11.2" y="11" width="2.6" height="2.6" rx="0.6" fill="#ffffff" fillOpacity="0.85" />
      <rect x="15.8" y="11" width="2.6" height="2.6" rx="0.6" fill="#ffffff" fillOpacity="0.85" />
      <rect x="13.2" y="15.8" width="3.2" height="5.2" rx="0.8" fill="#ffffff" fillOpacity="0.9" />
    </Svg>
  );
}

export function GraduationCap(props) {
  return (
    <Svg {...props}>
      <polygon points="12,3.5 22,8.8 12,14 2,8.8" fill="currentColor" />
      <polygon points="6,12.2 12,15.4 18,12.2 18,17.5 12,20.5 6,17.5" fill="currentColor" fillOpacity="0.45" />
      <rect x="20" y="9" width="2" height="7" rx="1" fill="currentColor" />
      <circle cx="21" cy="17.2" r="1.4" fill="currentColor" />
    </Svg>
  );
}

export function Users(props) {
  return (
    <Svg {...props}>
      <circle cx="9.2" cy="8.2" r="3.4" fill="currentColor" />
      <path d="M3 19.5C3 15.9 5.8 13.5 9.2 13.5C12.6 13.5 15.4 15.9 15.4 19.5V20.5H3V19.5Z" fill="currentColor" />
      <circle cx="16.6" cy="9.2" r="2.6" fill="currentColor" fillOpacity="0.55" />
      <path d="M14.2 14.3C15.1 13.9 16 13.7 17 13.7C19.6 13.7 21.5 15.6 21.5 18.6V20.5H16.5V19.2C16.5 17.2 15.6 15.4 14.2 14.3Z" fill="currentColor" fillOpacity="0.55" />
    </Svg>
  );
}

export function User(props) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="8" r="4" fill="currentColor" />
      <path d="M4.5 19.8C4.5 16 7.8 13.5 12 13.5C16.2 13.5 19.5 16 19.5 19.8V21H4.5V19.8Z" fill="currentColor" fillOpacity="0.72" />
    </Svg>
  );
}

export function UserAvatarGeo(props) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="11" fill="currentColor" fillOpacity="0.18" />
      <circle cx="12" cy="9.4" r="3.4" fill="currentColor" />
      <path d="M6.2 19.2C7.4 16.4 9.5 15 12 15C14.5 15 16.6 16.4 17.8 19.2C16.2 20.5 14.2 21.3 12 21.3C9.8 21.3 7.8 20.5 6.2 19.2Z" fill="currentColor" fillOpacity="0.88" />
    </Svg>
  );
}

export function UserPlus(props) {
  return (
    <Svg {...props}>
      <circle cx="9.5" cy="8.2" r="3.5" fill="currentColor" />
      <path d="M3 19.6C3 16 5.9 13.6 9.5 13.6C13.1 13.6 16 16 16 19.6V20.5H3V19.6Z" fill="currentColor" fillOpacity="0.65" />
      <rect x="18" y="8" width="2.2" height="7" rx="1.1" fill="currentColor" />
      <rect x="15.6" y="10.4" width="7" height="2.2" rx="1.1" fill="currentColor" />
    </Svg>
  );
}

export function UserCheck(props) {
  return (
    <Svg {...props}>
      <circle cx="9.5" cy="8.2" r="3.5" fill="currentColor" />
      <path d="M3 19.6C3 16 5.9 13.6 9.5 13.6C13.1 13.6 16 16 16 19.6V20.5H3V19.6Z" fill="currentColor" fillOpacity="0.65" />
      <polyline points="15.5,11.5 17.7,13.7 21.8,9.2" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function UserX(props) {
  return (
    <Svg {...props}>
      <circle cx="9.5" cy="8.2" r="3.5" fill="currentColor" />
      <path d="M3 19.6C3 16 5.9 13.6 9.5 13.6C13.1 13.6 16 16 16 19.6V20.5H3V19.6Z" fill="currentColor" fillOpacity="0.65" />
      <line x1="16.2" y1="9.2" x2="21.2" y2="14.2" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <line x1="21.2" y1="9.2" x2="16.2" y2="14.2" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </Svg>
  );
}

export function CheckSquare(props) {
  return (
    <Svg {...props}>
      <rect x="3" y="3" width="18" height="18" rx="4.5" fill="currentColor" fillOpacity="0.24" />
      <rect x="4" y="4" width="16" height="16" rx="3.8" stroke="currentColor" strokeWidth="1.9" />
      <polyline points="8,12.2 10.8,15 16.4,9.2" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function CheckCircle2(props) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="9.5" fill="currentColor" fillOpacity="0.22" />
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.9" />
      <polyline points="8.2,12.2 10.8,14.8 16,9.4" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function Check(props) {
  return (
    <Svg {...props}>
      <polyline points="4.5,12.5 9.5,17.5 19.5,7" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function CheckCheck(props) {
  return (
    <Svg {...props}>
      <polyline points="2.5,12.5 7,17 15,8" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
      <polyline points="9.5,14.5 12,17 21.5,7.5" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function Award(props) {
  return (
    <Svg {...props}>
      <polygon points="8.5,14 12,15.5 15.5,14 16.8,21.5 12,19 7.2,21.5" fill="currentColor" fillOpacity="0.48" />
      <circle cx="12" cy="9.5" r="6" fill="currentColor" />
      <polygon points="12,6.2 13.1,8.5 15.6,8.8 13.8,10.5 14.2,13 12,11.8 9.8,13 10.2,10.5 8.4,8.8 10.9,8.5" fill="#ffffff" fillOpacity="0.9" />
    </Svg>
  );
}

export function Medal(props) {
  return <Award {...props} />;
}

export function StarGeo(props) {
  return (
    <Svg {...props}>
      <polygon
        points="12,2.8 14.9,8.6 21.3,9.5 16.6,14 17.8,20.4 12,17.3 6.2,20.4 7.4,14 2.7,9.5 9.1,8.6"
        fill="currentColor"
      />
    </Svg>
  );
}

export function Trophy(props) {
  return (
    <Svg {...props}>
      <rect x="6.5" y="3.5" width="11" height="9" rx="3.2" fill="currentColor" />
      <rect x="3" y="5.2" width="3.5" height="5" rx="1.6" fill="currentColor" fillOpacity="0.45" />
      <rect x="17.5" y="5.2" width="3.5" height="5" rx="1.6" fill="currentColor" fillOpacity="0.45" />
      <rect x="10.6" y="12.5" width="2.8" height="4.5" rx="0.8" fill="currentColor" fillOpacity="0.7" />
      <rect x="7" y="17" width="10" height="3.2" rx="1.4" fill="currentColor" />
    </Svg>
  );
}

export function BookOpen(props) {
  return (
    <Svg {...props}>
      <rect x="3" y="4.5" width="8.5" height="15" rx="2" fill="currentColor" />
      <rect x="12.5" y="4.5" width="8.5" height="15" rx="2" fill="currentColor" fillOpacity="0.52" />
      <rect x="5.2" y="8" width="4" height="1.8" rx="0.9" fill="#ffffff" fillOpacity="0.85" />
      <rect x="5.2" y="11.5" width="4" height="1.8" rx="0.9" fill="#ffffff" fillOpacity="0.85" />
      <rect x="14.8" y="8" width="4" height="1.8" rx="0.9" fill="#ffffff" fillOpacity="0.85" />
    </Svg>
  );
}

export function BookCheck(props) {
  return (
    <Svg {...props}>
      <rect x="4" y="3" width="16" height="18" rx="3" fill="currentColor" fillOpacity="0.25" />
      <rect x="4" y="3" width="4.2" height="18" rx="1.8" fill="currentColor" />
      <polyline points="10.5,12.2 12.8,14.5 17.5,9.5" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function FileSpreadsheet(props) {
  return (
    <Svg {...props}>
      <polygon points="5,3 14.5,3 19.5,8 19.5,21 5,21" fill="currentColor" fillOpacity="0.24" />
      <polygon points="14.5,3 19.5,8 14.5,8" fill="currentColor" />
      <rect x="7.5" y="10.5" width="4" height="3" rx="0.7" fill="currentColor" />
      <rect x="13" y="10.5" width="4" height="3" rx="0.7" fill="currentColor" fillOpacity="0.7" />
      <rect x="7.5" y="15" width="4" height="3" rx="0.7" fill="currentColor" fillOpacity="0.7" />
      <rect x="13" y="15" width="4" height="3" rx="0.7" fill="currentColor" />
    </Svg>
  );
}

export function FileText(props) {
  return (
    <Svg {...props}>
      <polygon points="5,3 14.5,3 19.5,8 19.5,21 5,21" fill="currentColor" fillOpacity="0.24" />
      <polygon points="14.5,3 19.5,8 14.5,8" fill="currentColor" />
      <rect x="7.8" y="10.8" width="8.4" height="2" rx="1" fill="currentColor" />
      <rect x="7.8" y="14.5" width="6.2" height="2" rx="1" fill="currentColor" fillOpacity="0.75" />
    </Svg>
  );
}

export function FileDown(props) {
  return (
    <Svg {...props}>
      <polygon points="5,3 14.5,3 19.5,8 19.5,21 5,21" fill="currentColor" fillOpacity="0.24" />
      <polygon points="14.5,3 19.5,8 14.5,8" fill="currentColor" />
      <line x1="12" y1="10" x2="12" y2="17" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <polyline points="9,14.5 12,17.6 15,14.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function Settings(props) {
  return (
    <Svg {...props}>
      <rect x="10.4" y="2.2" width="3.2" height="19.6" rx="1.4" fill="currentColor" fillOpacity="0.55" />
      <rect x="2.2" y="10.4" width="19.6" height="3.2" rx="1.4" fill="currentColor" fillOpacity="0.55" />
      <rect x="10.4" y="2.2" width="3.2" height="19.6" rx="1.4" transform="rotate(45 12 12)" fill="currentColor" fillOpacity="0.55" />
      <rect x="10.4" y="2.2" width="3.2" height="19.6" rx="1.4" transform="rotate(-45 12 12)" fill="currentColor" fillOpacity="0.55" />
      <circle cx="12" cy="12" r="6.2" fill="currentColor" />
      <circle cx="12" cy="12" r="2.7" fill="#ffffff" fillOpacity="0.92" />
    </Svg>
  );
}

export function Settings2(props) {
  return (
    <Svg {...props}>
      <rect x="3" y="6.5" width="18" height="2.4" rx="1.2" fill="currentColor" fillOpacity="0.4" />
      <circle cx="9" cy="7.7" r="3" fill="currentColor" />
      <rect x="3" y="15.1" width="18" height="2.4" rx="1.2" fill="currentColor" fillOpacity="0.4" />
      <circle cx="15.5" cy="16.3" r="3" fill="currentColor" />
    </Svg>
  );
}

/* =========================================================================
 * THEME, STATUS & ACTION GEOMETRIC ICONS
 * ========================================================================= */

export function SunGeo(props) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="4.5" fill="currentColor" />
      <rect x="11" y="2" width="2" height="3.2" rx="1" fill="currentColor" />
      <rect x="11" y="18.8" width="2" height="3.2" rx="1" fill="currentColor" />
      <rect x="2" y="11" width="3.2" height="2" rx="1" fill="currentColor" />
      <rect x="18.8" y="11" width="3.2" height="2" rx="1" fill="currentColor" />
      <rect x="11" y="2.2" width="2" height="3" rx="1" transform="rotate(45 12 12)" fill="currentColor" fillOpacity="0.7" />
      <rect x="11" y="18.8" width="2" height="3" rx="1" transform="rotate(45 12 12)" fill="currentColor" fillOpacity="0.7" />
      <rect x="11" y="2.2" width="2" height="3" rx="1" transform="rotate(-45 12 12)" fill="currentColor" fillOpacity="0.7" />
      <rect x="11" y="18.8" width="2" height="3" rx="1" transform="rotate(-45 12 12)" fill="currentColor" fillOpacity="0.7" />
    </Svg>
  );
}

export function MoonGeo(props) {
  return (
    <Svg {...props}>
      <path
        d="M19.8 14.6A8.2 8.2 0 0 1 9.4 4.2A8.5 8.5 0 1 0 19.8 14.6Z"
        fill="currentColor"
      />
      <polygon points="17.5,4.2 18.2,5.8 19.8,6.5 18.2,7.2 17.5,8.8 16.8,7.2 15.2,6.5 16.8,5.8" fill="currentColor" fillOpacity="0.65" />
    </Svg>
  );
}

export function Sparkles(props) {
  return (
    <Svg {...props}>
      <polygon points="11,2.5 13.2,8.8 19.5,11 13.2,13.2 11,19.5 8.8,13.2 2.5,11 8.8,8.8" fill="currentColor" />
      <polygon points="18.5,14.5 19.4,17.1 22,18 19.4,18.9 18.5,21.5 17.6,18.9 15,18 17.6,17.1" fill="currentColor" fillOpacity="0.6" />
    </Svg>
  );
}

export function Search(props) {
  return (
    <Svg {...props}>
      <circle cx="10.5" cy="10.5" r="6.2" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth="2.2" />
      <line x1="15.3" y1="15.3" x2="20.5" y2="20.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </Svg>
  );
}

export function Filter(props) {
  return (
    <Svg {...props}>
      <polygon points="3,4.5 21,4.5 14.5,12.5 14.5,19.5 9.5,17.2 9.5,12.5" fill="currentColor" fillOpacity="0.82" />
    </Svg>
  );
}

export function Plus(props) {
  return (
    <Svg {...props}>
      <rect x="10.8" y="4" width="2.4" height="16" rx="1.2" fill="currentColor" />
      <rect x="4" y="10.8" width="16" height="2.4" rx="1.2" fill="currentColor" />
    </Svg>
  );
}

export function PlusCircle(props) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="9.5" fill="currentColor" fillOpacity="0.22" />
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.9" />
      <rect x="11" y="7.5" width="2" height="9" rx="1" fill="currentColor" />
      <rect x="7.5" y="11" width="9" height="2" rx="1" fill="currentColor" />
    </Svg>
  );
}

export function MinusCircle(props) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="9.5" fill="currentColor" fillOpacity="0.22" />
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.9" />
      <rect x="7.5" y="11" width="9" height="2" rx="1" fill="currentColor" />
    </Svg>
  );
}

export function X(props) {
  return (
    <Svg {...props}>
      <line x1="6" y1="6" x2="18" y2="18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      <line x1="18" y1="6" x2="6" y2="18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </Svg>
  );
}

export function XCircle(props) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="9.5" fill="currentColor" fillOpacity="0.22" />
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.9" />
      <line x1="9" y1="9" x2="15" y2="15" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
      <line x1="15" y1="9" x2="9" y2="15" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
    </Svg>
  );
}

export function AlertTriangle(props) {
  return (
    <Svg {...props}>
      <polygon points="12,3 22,20 2,20" fill="currentColor" fillOpacity="0.25" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" />
      <rect x="11" y="9" width="2" height="5.5" rx="1" fill="currentColor" />
      <circle cx="12" cy="17" r="1.2" fill="currentColor" />
    </Svg>
  );
}

export function AlertCircle(props) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="9.5" fill="currentColor" fillOpacity="0.22" />
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.9" />
      <rect x="11" y="7.2" width="2" height="6" rx="1" fill="currentColor" />
      <circle cx="12" cy="16" r="1.2" fill="currentColor" />
    </Svg>
  );
}

export function Info(props) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="9.5" fill="currentColor" fillOpacity="0.22" />
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.9" />
      <circle cx="12" cy="8" r="1.2" fill="currentColor" />
      <rect x="11" y="10.8" width="2" height="5.8" rx="1" fill="currentColor" />
    </Svg>
  );
}

export function ChevronLeft(props) {
  return (
    <Svg {...props}>
      <polyline points="15,6 9,12 15,18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function ChevronRight(props) {
  return (
    <Svg {...props}>
      <polyline points="9,6 15,12 9,18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function ArrowLeft(props) {
  return (
    <Svg {...props}>
      <line x1="19" y1="12" x2="6" y2="12" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" />
      <polyline points="11.5,6.5 6,12 11.5,17.5" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function ArrowUp(props) {
  return (
    <Svg {...props}>
      <line x1="12" y1="19" x2="12" y2="6" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" />
      <polyline points="6.5,11.5 12,6 17.5,11.5" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function ArrowDown(props) {
  return (
    <Svg {...props}>
      <line x1="12" y1="5" x2="12" y2="18" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" />
      <polyline points="6.5,12.5 12,18 17.5,12.5" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function ArrowUpDown(props) {
  return (
    <Svg {...props}>
      <polyline points="5,9 8,5.5 11,9" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
      <line x1="8" y1="6" x2="8" y2="18" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
      <polyline points="13,15 16,18.5 19,15" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
      <line x1="16" y1="6" x2="16" y2="18" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
    </Svg>
  );
}

export function ArrowRightLeft(props) {
  return (
    <Svg {...props}>
      <polyline points="15,5 19,8.5 15,12" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
      <line x1="5" y1="8.5" x2="18.5" y2="8.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
      <polyline points="9,12 5,15.5 9,19" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
      <line x1="5.5" y1="15.5" x2="19" y2="15.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
    </Svg>
  );
}

export function Menu(props) {
  return (
    <Svg {...props}>
      <rect x="3.5" y="5.5" width="17" height="2.4" rx="1.2" fill="currentColor" />
      <rect x="3.5" y="10.8" width="13" height="2.4" rx="1.2" fill="currentColor" />
      <rect x="3.5" y="16.1" width="17" height="2.4" rx="1.2" fill="currentColor" />
    </Svg>
  );
}

export function LogOut(props) {
  return (
    <Svg {...props}>
      <rect x="3.5" y="4" width="8.5" height="16" rx="2.2" fill="currentColor" fillOpacity="0.28" stroke="currentColor" strokeWidth="1.9" />
      <line x1="10" y1="12" x2="20" y2="12" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <polyline points="16.5,8.2 20.5,12 16.5,15.8" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function RefreshCw(props) {
  return (
    <Svg {...props}>
      <path d="M19.5 12A7.5 7.5 0 1 1 17.2 6.6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <polygon points="19.8,3.8 19.8,9.2 14.4,9.2" fill="currentColor" />
    </Svg>
  );
}

export function RotateCcw(props) {
  return (
    <Svg {...props}>
      <path d="M4.5 12A7.5 7.5 0 1 0 6.8 6.6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <polygon points="4.2,3.8 4.2,9.2 9.6,9.2" fill="currentColor" />
    </Svg>
  );
}

export function Save(props) {
  return (
    <Svg {...props}>
      <polygon points="4,4 16.5,4 20,7.5 20,20 4,20" fill="currentColor" fillOpacity="0.26" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <rect x="7.5" y="4" width="7.5" height="5.2" rx="0.8" fill="currentColor" />
      <rect x="7" y="13" width="10" height="7" rx="1" fill="currentColor" fillOpacity="0.7" />
    </Svg>
  );
}

export function Download(props) {
  return (
    <Svg {...props}>
      <line x1="12" y1="4" x2="12" y2="14.5" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" />
      <polyline points="8,11 12,15.2 16,11" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="4" y="17.8" width="16" height="2.4" rx="1.2" fill="currentColor" />
    </Svg>
  );
}

export function Upload(props) {
  return (
    <Svg {...props}>
      <line x1="12" y1="15" x2="12" y2="4.5" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" />
      <polyline points="8,8.5 12,4.3 16,8.5" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="4" y="17.8" width="16" height="2.4" rx="1.2" fill="currentColor" />
    </Svg>
  );
}

export function Pencil(props) {
  return (
    <Svg {...props}>
      <polygon points="15.5,3.8 20.2,8.5 9.2,19.5 4.2,19.8 4.5,14.8" fill="currentColor" fillOpacity="0.32" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <polygon points="15.5,3.8 20.2,8.5 17.6,11.1 12.9,6.4" fill="currentColor" />
    </Svg>
  );
}

export function Edit3(props) {
  return <Pencil {...props} />;
}

export function Trash2(props) {
  return (
    <Svg {...props}>
      <rect x="4" y="6" width="16" height="2.4" rx="1.2" fill="currentColor" />
      <rect x="8.8" y="3.2" width="6.4" height="2.4" rx="1.1" fill="currentColor" fillOpacity="0.7" />
      <rect x="6" y="9.5" width="12" height="11.2" rx="2" fill="currentColor" fillOpacity="0.28" stroke="currentColor" strokeWidth="1.7" />
      <rect x="9.5" y="12" width="1.8" height="6" rx="0.9" fill="currentColor" />
      <rect x="12.7" y="12" width="1.8" height="6" rx="0.9" fill="currentColor" />
    </Svg>
  );
}

export function Archive(props) {
  return (
    <Svg {...props}>
      <rect x="3" y="4" width="18" height="4.8" rx="1.6" fill="currentColor" />
      <rect x="4.5" y="9.8" width="15" height="10.2" rx="2" fill="currentColor" fillOpacity="0.3" />
      <rect x="9" y="13" width="6" height="2.2" rx="1.1" fill="currentColor" />
    </Svg>
  );
}

export function Eye(props) {
  return (
    <Svg {...props}>
      <path d="M2.5 12C4.8 7.6 8.2 5.5 12 5.5C15.8 5.5 19.2 7.6 21.5 12C19.2 16.4 15.8 18.5 12 18.5C8.2 18.5 4.8 16.4 2.5 12Z" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="1.9" />
      <circle cx="12" cy="12" r="3.1" fill="currentColor" />
    </Svg>
  );
}

export function EyeOff(props) {
  return (
    <Svg {...props}>
      <path d="M2.5 12C4.8 7.6 8.2 5.5 12 5.5C15.8 5.5 19.2 7.6 21.5 12C19.2 16.4 15.8 18.5 12 18.5C8.2 18.5 4.8 16.4 2.5 12Z" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="12" cy="12" r="2.6" fill="currentColor" fillOpacity="0.45" />
      <line x1="4" y1="4" x2="20" y2="20" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" />
    </Svg>
  );
}

export function Lock(props) {
  return (
    <Svg {...props}>
      <rect x="5" y="10.2" width="14" height="10.5" rx="2.8" fill="currentColor" />
      <path d="M8 10.2V7.6A4 4 0 0 1 16 7.6V10.2" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="12" cy="15.2" r="1.5" fill="#ffffff" fillOpacity="0.9" />
    </Svg>
  );
}

export function KeyRound(props) {
  return (
    <Svg {...props}>
      <circle cx="8.2" cy="12" r="4.6" fill="currentColor" fillOpacity="0.28" stroke="currentColor" strokeWidth="2" />
      <circle cx="8.2" cy="12" r="1.5" fill="currentColor" />
      <rect x="12.5" y="10.9" width="8.5" height="2.2" rx="1.1" fill="currentColor" />
      <rect x="17" y="12.5" width="2.2" height="3.2" rx="0.9" fill="currentColor" />
    </Svg>
  );
}

export function Shield(props) {
  return (
    <Svg {...props}>
      <polygon points="12,2.5 20,5.8 19.2,13.8 12,21.5 4.8,13.8 4,5.8" fill="currentColor" fillOpacity="0.28" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" />
    </Svg>
  );
}

export function ShieldCheck(props) {
  return (
    <Svg {...props}>
      <polygon points="12,2.5 20,5.8 19.2,13.8 12,21.5 4.8,13.8 4,5.8" fill="currentColor" fillOpacity="0.28" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" />
      <polyline points="8.6,12.2 11,14.6 15.8,9.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function ShieldAlert(props) {
  return (
    <Svg {...props}>
      <polygon points="12,2.5 20,5.8 19.2,13.8 12,21.5 4.8,13.8 4,5.8" fill="currentColor" fillOpacity="0.28" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" />
      <rect x="11" y="7.5" width="2" height="5.2" rx="1" fill="currentColor" />
      <circle cx="12" cy="15.4" r="1.2" fill="currentColor" />
    </Svg>
  );
}

export function Cloud(props) {
  return (
    <Svg {...props}>
      <circle cx="9.5" cy="12" r="4.8" fill="currentColor" />
      <circle cx="15" cy="13" r="4" fill="currentColor" />
      <rect x="5.5" y="12.5" width="13.2" height="4.5" rx="2.2" fill="currentColor" />
    </Svg>
  );
}

export function Database(props) {
  return (
    <Svg {...props}>
      <ellipse cx="12" cy="6" rx="7.5" ry="2.8" fill="currentColor" />
      <path d="M4.5 6V12C4.5 13.6 7.9 14.8 12 14.8C16.1 14.8 19.5 13.6 19.5 12V6" fill="currentColor" fillOpacity="0.45" />
      <path d="M4.5 12V18C4.5 19.6 7.9 20.8 12 20.8C16.1 20.8 19.5 19.6 19.5 18V12" fill="currentColor" fillOpacity="0.28" />
      <ellipse cx="12" cy="12" rx="7.5" ry="2.2" stroke="currentColor" strokeWidth="1.4" />
    </Svg>
  );
}

export function PlugZap(props) {
  return (
    <Svg {...props}>
      <polygon points="13.5,2.5 5.5,13 11.5,13 10.5,21.5 18.5,11 12.5,11" fill="currentColor" />
    </Svg>
  );
}

export function Clock(props) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="1.9" />
      <line x1="12" y1="7.2" x2="12" y2="12" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <line x1="12" y1="12" x2="15.8" y2="14" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </Svg>
  );
}

export function History(props) {
  return (
    <Svg {...props}>
      <path d="M4.5 12A7.5 7.5 0 1 0 7 6.4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <polygon points="4.2,4 4.2,9 9.2,9" fill="currentColor" />
      <line x1="12" y1="8.2" x2="12" y2="12.2" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
      <line x1="12" y1="12.2" x2="15" y2="13.8" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
    </Svg>
  );
}

export function Briefcase(props) {
  return (
    <Svg {...props}>
      <rect x="8.5" y="4" width="7" height="3.5" rx="1.2" stroke="currentColor" strokeWidth="1.9" />
      <rect x="3" y="7.5" width="18" height="12.5" rx="2.6" fill="currentColor" fillOpacity="0.3" stroke="currentColor" strokeWidth="1.8" />
      <rect x="3" y="7.5" width="18" height="5.5" rx="2" fill="currentColor" fillOpacity="0.7" />
      <rect x="10.5" y="11.6" width="3" height="2.8" rx="0.8" fill="#ffffff" fillOpacity="0.92" />
    </Svg>
  );
}

export function Table2(props) {
  return (
    <Svg {...props}>
      <rect x="3" y="4" width="18" height="16" rx="2.6" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="1.8" />
      <rect x="3" y="4" width="18" height="4.8" rx="2" fill="currentColor" />
      <line x1="9.5" y1="8.8" x2="9.5" y2="20" stroke="currentColor" strokeWidth="1.7" />
      <line x1="3" y1="14.2" x2="21" y2="14.2" stroke="currentColor" strokeWidth="1.7" />
    </Svg>
  );
}

export function ClipboardCheck(props) {
  return (
    <Svg {...props}>
      <rect x="5" y="4.5" width="14" height="16.5" rx="2.5" fill="currentColor" fillOpacity="0.24" stroke="currentColor" strokeWidth="1.8" />
      <rect x="8.5" y="2.5" width="7" height="3.6" rx="1.4" fill="currentColor" />
      <polyline points="8.6,13 11,15.4 15.8,10.2" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function Gamepad2(props) {
  return (
    <Svg {...props}>
      <rect x="3" y="7" width="18" height="10.5" rx="5" fill="currentColor" fillOpacity="0.32" stroke="currentColor" strokeWidth="1.8" />
      <rect x="6.5" y="11.2" width="4.5" height="1.8" rx="0.9" fill="currentColor" />
      <rect x="7.9" y="9.8" width="1.8" height="4.5" rx="0.9" fill="currentColor" />
      <circle cx="15.2" cy="11" r="1.2" fill="currentColor" />
      <circle cx="17.4" cy="13.2" r="1.2" fill="currentColor" />
    </Svg>
  );
}

export function Layers(props) {
  return (
    <Svg {...props}>
      <polygon points="12,3.5 21,8.2 12,13 3,8.2" fill="currentColor" />
      <polygon points="3,12.5 12,17 21,12.5 19,11.5 12,15 5,11.5" fill="currentColor" fillOpacity="0.65" />
      <polygon points="3,16.5 12,21 21,16.5 19,15.5 12,19 5,15.5" fill="currentColor" fillOpacity="0.4" />
    </Svg>
  );
}

export function Play(props) {
  return (
    <Svg {...props}>
      <polygon points="7,4.5 19.5,12 7,19.5" fill="currentColor" />
    </Svg>
  );
}

export function ImageIcon(props) {
  return (
    <Svg {...props}>
      <rect x="3" y="4.5" width="18" height="15" rx="2.8" fill="currentColor" fillOpacity="0.24" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="8.5" cy="9.2" r="1.8" fill="currentColor" />
      <polygon points="4.5,18 10.5,12 14.5,15.5 17,13.2 19.5,18" fill="currentColor" fillOpacity="0.82" />
    </Svg>
  );
}

export function Tag(props) {
  return (
    <Svg {...props}>
      <polygon points="3.5,4 11.8,4 20.5,12.7 12.7,20.5 4,11.8" fill="currentColor" fillOpacity="0.3" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <circle cx="8.5" cy="8.5" r="1.6" fill="currentColor" />
    </Svg>
  );
}
