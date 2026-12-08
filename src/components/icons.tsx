/** Icônes SVG intégrées (aucune ressource distante). Décoratives : le texte voisin porte le sens. */
const Svg = ({ children, size = 18 }: { children: React.ReactNode; size?: number }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    {children}
  </svg>
);

export const BatteryIcon = () => (
  <Svg>
    <rect x="2" y="7" width="17" height="10" rx="2" />
    <path d="M22 11v2M6 10v4M10 10v4" />
  </Svg>
);
export const ThermometerIcon = () => (
  <Svg>
    <path d="M10 14V5a2 2 0 0 1 4 0v9a4 4 0 1 1-4 0z" />
  </Svg>
);
export const SignalIcon = () => (
  <Svg>
    <path d="M5 20v-4M10 20v-8M15 20v-12M20 20V4" />
  </Svg>
);
export const CameraIcon = ({ size = 34 }: { size?: number }) => (
  <Svg size={size}>
    <rect x="2" y="6" width="14" height="12" rx="2" />
    <path d="M16 10l6-3v10l-6-3z" />
  </Svg>
);
export const HeartIcon = () => (
  <Svg size={14}>
    <path
      d="M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.5A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11z"
      fill="currentColor"
    />
  </Svg>
);
export const HelpIcon = () => (
  <Svg size={16}>
    <circle cx="12" cy="12" r="9" />
    <path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7M12 17h.01" />
  </Svg>
);
export const GearIcon = () => (
  <Svg size={16}>
    <circle cx="12" cy="12" r="3" />
    <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1" />
  </Svg>
);
export const StopDot = () => (
  <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" focusable="false">
    <circle cx="12" cy="12" r="9" fill="currentColor" />
  </svg>
);
export const RestartIcon = () => (
  <Svg size={16}>
    <path d="M20 12a8 8 0 1 1-2.5-5.8M20 4v5h-5" />
  </Svg>
);
export const DownloadIcon = () => (
  <Svg size={16}>
    <path d="M12 3v12M7 11l5 5 5-5M4 20h16" />
  </Svg>
);
export const CloseIcon = () => (
  <Svg size={16}>
    <path d="M6 6l12 12M18 6L6 18" />
  </Svg>
);
export const AlertIcon = ({ size = 16 }: { size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false">
    <path d="M12 3l10 18H2z" fill="currentColor" />
    <path d="M12 10v5M12 17.5v.01" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
  </svg>
);
