import React from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  inverted?: boolean;
  compact?: boolean;
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'md',
  inverted = false,
  compact = false,
  className = '',
}) => {
  const height = size === 'lg' ? 48 : size === 'sm' ? 30 : 36;
  const width = compact
    ? Math.round(height * 3.55)
    : Math.round(height * 4.15);

  const badgeBg = inverted ? '#FFFFFF' : '#0066CC';
  const badgeLetter = inverted ? '#0066CC' : '#FFFFFF';
  const amWordColor = inverted ? '#FFFFFF' : '#0066CC';
  const nexoWordColor = inverted ? '#7CF3A8' : '#00C853';

  return (
    <span
      className={`group inline-flex items-center whitespace-nowrap shrink-0 select-none transition-transform duration-150 ease-out hover:scale-[1.03] ${className}`}
    >
      <svg
        width={width}
        height={height}
        viewBox={compact ? '0 0 156 44' : '0 0 182 44'}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="AM NEXO"
        className="transition-[filter] duration-150 group-hover:brightness-105"
      >
        <title>AM NEXO</title>
        {/* Emblem icon */}
        <rect x="2" y="2" width="40" height="40" rx="10" fill={badgeBg} />
        <rect
          x="5"
          y="5"
          width="34"
          height="34"
          rx="8"
          stroke={inverted ? '#0066CC' : '#FFFFFF'}
          strokeOpacity="0.16"
          strokeWidth="1"
        />
        {/* Monogram A */}
        <path
          d="M8.5 29.5L13.8 14.5H17.4L22.7 29.5H19.3L18.2 26H13L11.9 29.5H8.5ZM13.9 23.2H17.3L15.6 17.9L13.9 23.2Z"
          fill={badgeLetter}
        />
        {/* Monogram M */}
        <path
          d="M23.5 29.5V14.5H27L29.8 22.8L32.6 14.5H36.1V29.5H33V20L30.9 25.8H28.7L26.6 20V29.5H23.5Z"
          fill={badgeLetter}
        />
        {/* Green NEXO accent bar & node */}
        <rect x="8.5" y="32.2" width="22.5" height="2.4" rx="1.2" fill="#00C853" />
        <circle cx="34.5" cy="33.4" r="1.6" fill="#00C853" />

        {/* Two-part SVG wordmark: AM (#0066CC) + NEXO (#00C853) */}
        <text
          x={compact ? '50' : '54'}
          y="29.5"
          fill={amWordColor}
          fontFamily="'Plus Jakarta Sans', system-ui, -apple-system, sans-serif"
          fontWeight="800"
          fontSize={compact ? '20' : '22'}
          letterSpacing="-0.6"
        >
          AM
        </text>
        <text
          x={compact ? '86' : '94'}
          y="29.5"
          fill={nexoWordColor}
          fontFamily="'Plus Jakarta Sans', system-ui, -apple-system, sans-serif"
          fontWeight="800"
          fontSize={compact ? '20' : '22'}
          letterSpacing="-0.4"
        >
          NEXO
        </text>
      </svg>
    </span>
  );
};
