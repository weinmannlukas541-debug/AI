interface LuiLogoProps {
  size?: number;
  className?: string;
}

export function LuiLogo({ size = 32, className = '' }: LuiLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="1"
        y="1"
        width="38"
        height="38"
        rx="11"
        className="fill-slate-900 dark:fill-[#1B2028] stroke-slate-200 dark:stroke-white/15"
        strokeWidth="1.25"
      />
      <circle
        cx="20"
        cy="20"
        r="10.5"
        className="stroke-blue-400 dark:stroke-blue-400"
        strokeWidth="2.2"
        strokeDasharray="48 18"
        strokeLinecap="round"
      />
      <path
        d="M16.5 14.5V24.5H24.5"
        stroke="white"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="25.5" cy="14.5" r="2" className="fill-blue-400" />
    </svg>
  );
}
