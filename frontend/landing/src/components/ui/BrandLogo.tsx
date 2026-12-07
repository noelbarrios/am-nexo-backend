import React from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  inverted?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ size = 'md', inverted = false }) => {
  const iconSize = size === 'lg' ? 44 : size === 'sm' ? 28 : 34;
  const textSize =
    size === 'lg' ? 'text-2xl' : size === 'sm' ? 'text-base' : 'text-xl';

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <rect
          width="40"
          height="40"
          rx="10"
          fill={inverted ? '#FFFFFF' : '#0066CC'}
        />
        <path
          d="M11 27L16.8 13H19.9L25.6 27H22.3L21 23.6H15.6L14.3 27H11ZM16.5 21H20.1L18.3 16.2L16.5 21Z"
          fill={inverted ? '#0066CC' : '#FFFFFF'}
        />
        <path
          d="M25.5 14.5L30.5 19.5L25.5 24.5"
          stroke="#00C853"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span
        className={`font-bold tracking-tight ${textSize} ${
          inverted ? 'text-white' : 'text-[#1A1A2E]'
        }`}
      >
        AM <span className={inverted ? 'text-[#7CF3A8]' : 'text-[#0066CC]'}>NEXO</span>
      </span>
    </span>
  );
};
