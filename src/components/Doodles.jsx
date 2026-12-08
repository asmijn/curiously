/* Decorative SVGs from the moodboard: sparkles, lotus, paisley, starburst. */

export function Sparkle({ color = "var(--red)", className = "", style }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={`hx-float ${className}`} style={style}>
      <path
        d="M12 0C13 8 16 11 24 12C16 13 13 16 12 24C11 16 8 13 0 12C8 11 11 8 12 0Z"
        fill={color}
      />
    </svg>
  );
}

export function Lotus({ className = "", style }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 120 84" className={`hx-float ${className}`} style={style}>
      <g stroke="var(--rule)" strokeWidth="2.5" strokeLinejoin="round">
        <path d="M58 78C34 78 12 58 10 30C36 34 54 54 58 78Z" fill="var(--pink)" />
        <path d="M62 78C86 78 108 58 110 30C84 34 66 54 62 78Z" fill="var(--pink)" />
        <path d="M60 80C38 68 36 36 60 4C84 36 82 68 60 80Z" fill="var(--red)" />
        <path d="M60 80C50 66 50 40 60 24C70 40 70 66 60 80Z" fill="var(--yellow)" />
      </g>
    </svg>
  );
}

export function Paisley({ fill = "var(--yellow)", className = "", style }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 100 100" className={className} style={style}>
      <path
        d="M22 92C-2 70 6 22 48 10C84 2 98 42 70 60C52 70 44 52 56 44C64 38 54 28 44 38C30 54 42 80 22 92Z"
        fill={fill}
        stroke="var(--rule)"
        strokeWidth="3"
      />
      <circle cx="66" cy="34" r="5" fill="var(--paper2)" stroke="var(--rule)" strokeWidth="2" />
    </svg>
  );
}

export function Starburst({ lines = ["NEW", "ISSUE"], className = "", style }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 100 100" className={`hx-float ${className}`} style={style}>
      <polygon
        fill="var(--pink)"
        stroke="var(--rule)"
        strokeWidth="1.5"
        points="50,0 59,14 74,6 77,23 94,22 88,38 100,50 88,62 94,78 77,77 74,94 59,86 50,100 41,86 26,94 23,77 6,78 12,62 0,50 12,38 6,22 23,23 26,6 41,14"
      />
      <text x="50" y="47" textAnchor="middle" fontFamily="DM Sans" fontWeight="700" fontSize="11" fill="var(--ink)">{lines[0]}</text>
      <text x="50" y="61" textAnchor="middle" fontFamily="DM Sans" fontWeight="700" fontSize="11" fill="var(--ink)">{lines[1]}</text>
    </svg>
  );
}
