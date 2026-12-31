import React from 'react';

/**
 * Renders an authentic full-body chunky Big Win Sports style bobble-head cartoon player!
 */
export function BigWinBobblePlayer({
  card,
  primaryColor = '#16a34a',
  secondaryColor = '#facc15',
  size = 'md',
  animate = false
}) {
  const skin = card.look?.skin || '#e0a96d';
  const hair = card.look?.hair || '#1c1c1c';
  const acc = card.look?.acc || 'none';
  const sId = card.sportId;

  const sizeCls =
    size === 'lg'
      ? 'w-32 h-40'
      : size === 'sm'
        ? 'w-20 h-24'
        : 'w-24 h-30';

  return (
    <svg
      viewBox="0 0 120 148"
      className={`${sizeCls} drop-shadow-[0_6px_6px_rgba(0,0,0,0.55)] shrink-0 ${animate ? 'bobble-idle' : ''}`}
    >
      {/* Turf / Floor Shadow */}
      <ellipse cx="60" cy="139" rx="34" ry="7" fill="rgba(0,0,0,0.45)" />

      {/* Chunky Cartoon Cleats / Sneakers / Skates */}
      {sId === 'hockey' ? (
        <>
          <rect x="36" y="124" width="16" height="10" rx="4" fill="#111827" stroke="#fff" strokeWidth="1.5" />
          <rect x="34" y="134" width="20" height="3" rx="1" fill="#cbd5e1" />
          <rect x="68" y="124" width="16" height="10" rx="4" fill="#111827" stroke="#fff" strokeWidth="1.5" />
          <rect x="66" y="134" width="20" height="3" rx="1" fill="#cbd5e1" />
        </>
      ) : (
        <>
          <ellipse cx="44" cy="132" rx="11" ry="6" fill="#111827" stroke="#fff" strokeWidth="1.5" />
          <ellipse cx="76" cy="132" rx="11" ry="6" fill="#111827" stroke="#fff" strokeWidth="1.5" />
        </>
      )}

      {/* Legs / Pants / Goalie Pads */}
      {sId === 'hockey' && card.pos === 'G' ? (
        <>
          <rect x="33" y="98" width="22" height="30" rx="5" fill="#f8fafc" stroke={primaryColor} strokeWidth="3" />
          <rect x="65" y="98" width="22" height="30" rx="5" fill="#f8fafc" stroke={primaryColor} strokeWidth="3" />
        </>
      ) : (
        <>
          <rect
            x="39"
            y="102"
            width="13"
            height="26"
            rx="5"
            fill={sId === 'basketball' ? skin : '#f8fafc'}
            stroke="#0f172a"
            strokeWidth="2"
          />
          <rect
            x="68"
            y="102"
            width="13"
            height="26"
            rx="5"
            fill={sId === 'basketball' ? skin : '#f8fafc'}
            stroke="#0f172a"
            strokeWidth="2"
          />
          {sId === 'basketball' && (
            <path d="M36 98 L84 98 L82 114 L64 114 L60 107 L56 114 L38 114 Z" fill={primaryColor} stroke="#fff" strokeWidth="1.5" />
          )}
        </>
      )}

      {/* Chunky Torso / Shoulder Pads / Jersey */}
      <path
        d={
          sId === 'football' || sId === 'hockey'
            ? 'M22 72 C22 60, 98 60, 98 72 L90 106 L30 106 Z'
            : 'M32 72 C34 62, 86 62, 88 72 L84 105 L36 105 Z'
        }
        fill={primaryColor}
        stroke="#0f172a"
        strokeWidth="2.5"
      />
      {/* Jersey Trim Stripe */}
      <rect x="33" y="96" width="54" height="5" fill={secondaryColor} />

      {/* Arms */}
      <circle cx="24" cy="86" r="8" fill={sId === 'hockey' ? primaryColor : skin} stroke="#0f172a" strokeWidth="2" />
      <circle cx="96" cy="86" r="8" fill={sId === 'hockey' ? primaryColor : skin} stroke="#0f172a" strokeWidth="2" />

      {/* Big Bold Jersey Number */}
      <text
        x="60"
        y="92"
        textAnchor="middle"
        fill="#ffffff"
        stroke="#0f172a"
        strokeWidth="3"
        paintOrder="stroke"
        fontSize="20"
        fontWeight="900"
        fontFamily="Luckiest Guy, Impact, sans-serif"
      >
        {card.jersey}
      </text>

      {/* Sport Prop in Hand! */}
      {sId === 'football' && (
        <g transform="translate(88, 82) rotate(-25)">
          <ellipse cx="8" cy="6" rx="11" ry="7" fill="#92400e" stroke="#451a03" strokeWidth="2" />
          <line x1="3" y1="6" x2="13" y2="6" stroke="#fff" strokeWidth="1.8" />
        </g>
      )}
      {sId === 'basketball' && (
        <g transform="translate(88, 82)">
          <circle cx="8" cy="8" r="10" fill="#ea580c" stroke="#431407" strokeWidth="2" />
          <path d="M0 8 L16 8 M8 0 L8 16" stroke="#431407" strokeWidth="1.4" />
        </g>
      )}
      {sId === 'hockey' && (
        <path
          d="M96 72 L106 134 L86 137"
          fill="none"
          stroke="#fde68a"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {sId === 'baseball' && (
        <line
          x1="96"
          y1="92"
          x2="112"
          y2="46"
          stroke="#d97706"
          strokeWidth="6"
          strokeLinecap="round"
        />
      )}

      {/* OVERSIZED EXPRESSIVE BIG WIN BOBBLE HEAD! */}
      <g>
        {/* Ears */}
        <circle cx="30" cy="40" r="6" fill={skin} stroke="#0f172a" strokeWidth="2" />
        <circle cx="90" cy="40" r="6" fill={skin} stroke="#0f172a" strokeWidth="2" />

        {/* Head Base */}
        <rect x="32" y="12" width="56" height="52" rx="24" fill={skin} stroke="#0f172a" strokeWidth="2.5" />

        {/* Sport Helmet / Hair / Mask */}
        {sId === 'football' && (
          <>
            <path d="M29 36 C29 6, 91 6, 91 36 L88 45 L32 45 Z" fill={primaryColor} stroke="#0f172a" strokeWidth="2.5" />
            <rect x="56" y="10" width="8" height="22" rx="2" fill={secondaryColor} />
            {acc === 'visor' && (
              <rect x="38" y="34" width="44" height="11" rx="4" fill="#38bdf8" fillOpacity="0.8" stroke="#0f172a" strokeWidth="1.5" />
            )}
            {/* Chunky Facemask */}
            <path
              d="M35 45 L85 45 M38 53 L82 53 M48 43 L48 57 M72 43 L72 57"
              stroke="#e2e8f0"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </>
        )}

        {sId === 'basketball' && (
          <>
            {acc !== 'bald' && (
              <path d="M32 30 C33 7, 87 7, 88 30 Z" fill={hair} stroke="#0f172a" strokeWidth="2" />
            )}
            {acc === 'headband' && (
              <rect x="31" y="23" width="58" height="7" rx="3" fill="#ffffff" stroke={primaryColor} strokeWidth="2" />
            )}
          </>
        )}

        {sId === 'hockey' && (
          <>
            {acc === 'mask' ? (
              <>
                <rect x="31" y="11" width="58" height="53" rx="24" fill="#f8fafc" stroke={primaryColor} strokeWidth="3" />
                <path d="M41 34 L79 34 M41 42 L79 42 M50 28 L50 48 M70 28 L70 48" stroke="#334155" strokeWidth="2.5" />
              </>
            ) : (
              <>
                {acc === 'mullet' && <path d="M29 42 L22 62 L35 56 M91 42 L98 62 L85 56" fill={hair} stroke="#0f172a" strokeWidth="1.5" />}
                <path d="M30 33 C30 8, 90 8, 90 33 Z" fill={primaryColor} stroke="#0f172a" strokeWidth="2.5" />
                {(acc === 'visor' || acc === 'tinted') && (
                  <rect x="36" y="31" width="48" height="11" rx="4" fill={acc === 'tinted' ? '#0284c7' : '#e0f2fe'} fillOpacity="0.6" stroke="#fff" strokeWidth="1.2" />
                )}
              </>
            )}
          </>
        )}

        {sId === 'baseball' && (
          <>
            <path d="M31 30 C31 8, 89 8, 89 30 Z" fill={primaryColor} stroke="#0f172a" strokeWidth="2.5" />
            {acc === 'backcap' ? (
              <path d="M84 26 L105 29 L86 33 Z" fill={secondaryColor} stroke="#0f172a" strokeWidth="2" />
            ) : (
              <path d="M29 29 Q60 22 98 30 L88 34 Q60 29 31 32 Z" fill={secondaryColor} stroke="#0f172a" strokeWidth="2" />
            )}
          </>
        )}

        {/* Cartoon Eyes, Thick Brows & Game-Face Grin! */}
        {acc !== 'mask' && (
          <>
            {/* Thick Determined Eyebrows */}
            <path d="M40 34 L53 37" stroke="#111" strokeWidth="3.2" strokeLinecap="round" />
            <path d="M80 34 L67 37" stroke="#111" strokeWidth="3.2" strokeLinecap="round" />

            {/* White Sclera + Pupils */}
            <ellipse cx="47" cy="41" rx="5.5" ry="6" fill="#fff" stroke="#111" strokeWidth="1.6" />
            <circle cx="48" cy="41" r="2.8" fill="#111" />
            <ellipse cx="73" cy="41" rx="5.5" ry="6" fill="#fff" stroke="#111" strokeWidth="1.6" />
            <circle cx="72" cy="41" r="2.8" fill="#111" />

            {acc === 'eyeblack' && (
              <>
                <rect x="39" y="48" width="11" height="3.2" rx="1" fill="#111" />
                <rect x="70" y="48" width="11" height="3.2" rx="1" fill="#111" />
              </>
            )}

            {acc === 'beard' && (
              <path d="M34 48 Q60 72 86 48 L82 60 Q60 70 38 60 Z" fill={hair} fillOpacity="0.9" />
            )}
            {acc === 'stache' && (
              <path d="M46 52 Q60 47 74 52" stroke={hair} strokeWidth="4.5" strokeLinecap="round" fill="none" />
            )}

            {/* Confident Big Win Tooth Grin */}
            <path d="M48 54 Q60 61 72 54 Z" fill="#ffffff" stroke="#111" strokeWidth="1.8" />
          </>
        )}
      </g>
    </svg>
  );
}
