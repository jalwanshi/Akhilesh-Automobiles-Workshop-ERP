/**
 * Workshop-themed vector illustration for the login screen.
 * Depicts a stylized motorcycle silhouette, gear cog, and wrench in #F5C400 / #171717.
 */
export function WorkshopIllustration() {
  return (
    <svg
      viewBox="0 0 420 260"
      className="w-full max-w-md h-auto select-none"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Background gear */}
      <circle cx="320" cy="86" r="52" stroke="#F5C400" strokeOpacity="0.22" strokeWidth="14" strokeDasharray="12 10" />
      <circle cx="320" cy="86" r="26" stroke="#F5C400" strokeOpacity="0.35" strokeWidth="3" />

      {/* Ground road line */}
      <line x1="28" y1="214" x2="392" y2="214" stroke="#F5C400" strokeWidth="3" strokeLinecap="round" />
      <line x1="56" y1="226" x2="180" y2="226" stroke="#525252" strokeWidth="2" strokeLinecap="round" strokeDasharray="8 8" />
      <line x1="220" y1="226" x2="360" y2="226" stroke="#525252" strokeWidth="2" strokeLinecap="round" strokeDasharray="8 8" />

      {/* Rear Wheel */}
      <circle cx="115" cy="176" r="36" stroke="#FFFFFF" strokeWidth="8" />
      <circle cx="115" cy="176" r="22" stroke="#F5C400" strokeWidth="3" />
      <circle cx="115" cy="176" r="6" fill="#F5C400" />

      {/* Front Wheel */}
      <circle cx="305" cy="176" r="36" stroke="#FFFFFF" strokeWidth="8" />
      <circle cx="305" cy="176" r="22" stroke="#F5C400" strokeWidth="3" />
      <circle cx="305" cy="176" r="6" fill="#F5C400" />

      {/* Swingarm & Exhaust */}
      <path d="M115 176L195 166" stroke="#A3A3A3" strokeWidth="6" strokeLinecap="round" />
      <path d="M100 186L185 186" stroke="#737373" strokeWidth="7" strokeLinecap="round" />

      {/* Frame, Engine & Fuel Tank */}
      <path d="M195 166L222 118L268 112L305 176" stroke="#F5C400" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="184" y="136" width="44" height="30" rx="6" fill="#262626" stroke="#A3A3A3" strokeWidth="2.5" />

      {/* Fuel Tank (Brand Yellow) */}
      <path d="M196 116C210 96 244 94 264 108L254 126H198L196 116Z" fill="#F5C400" />
      {/* Seat */}
      <path d="M132 120C156 120 180 124 198 124L192 134H126L132 120Z" fill="#404040" />

      {/* Handlebar & Headlight */}
      <path d="M268 112L254 88L238 88" stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="282" cy="108" r="10" fill="#F5C400" />
      <path d="M292 104L324 96V120L292 112Z" fill="#F5C400" fillOpacity="0.22" />

      {/* Wrench Accent */}
      <path
        d="M72 78L108 114M64 62C58 68 58 78 65 83C71 88 80 86 84 80L74 70L80 64L90 74C94 67 92 58 85 54C78 49 69 52 64 62Z"
        stroke="#F5C400"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

