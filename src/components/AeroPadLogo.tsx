interface AeroPadLogoProps {
  className?: string;
}

export function AeroPadLogo({ className = 'w-6 h-6' }: AeroPadLogoProps) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M8.5 9.5H23.5C26.2 9.5 28.4 11.5 28.9 14.2L29.8 19.6C30.2 22.1 28.3 24.4 25.7 24.4C24.2 24.4 22.8 23.6 22 22.3L20.5 19.8H11.5L10 22.3C9.2 23.6 7.8 24.4 6.3 24.4C3.7 24.4 1.8 22.1 2.2 19.6L3.1 14.2C3.6 11.5 5.8 9.5 8.5 9.5Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M9.5 12.8V17.2M7.3 15H11.7"
        stroke="#00f0ff"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="22.8" cy="13.5" r="1.25" fill="#8b5cf6" />
      <circle cx="20.2" cy="16.2" r="1.25" fill="#00f0ff" />
      <circle cx="25.2" cy="16.2" r="1.25" fill="#f8fafc" />
    </svg>
  );
}
