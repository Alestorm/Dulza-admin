import React from 'react';

interface DulzaLogoProps {
  className?: string;
}

export const DulzaLogoMark: React.FC<DulzaLogoProps> = ({ className = 'w-7 h-7' }) => (
  <svg
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M34 8C37 13 36 18 30 21C24 24 21 28 23 32"
      stroke="#593D26"
      strokeWidth="3.2"
      strokeLinecap="round"
    />
    <path
      d="M21 34C26 28 38 25 46 30C50 32.5 48 38 43 40C33 43.5 18 42 14 48C11.5 52 17 56 27 56.5C38 57 48 53 52 48"
      stroke="#B8522A"
      strokeWidth="3.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M24 30C29 26 37 25 42 27.5"
      stroke="#D4B59A"
      strokeWidth="2.4"
      strokeLinecap="round"
    />
  </svg>
);
