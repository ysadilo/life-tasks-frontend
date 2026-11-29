/** 16px line icons for the board actions menu (v7 Settings › Boards). */

const svg = { width: 16, height: 16, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true } as const;

export function RenameIcon() {
  return (
    <svg {...svg}>
      <path d="M10.5 2.8l2.7 2.7-7.6 7.6H2.9v-2.7z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}

export function PictureIcon() {
  return (
    <svg {...svg}>
      <rect x="2" y="3" width="12" height="10" rx="2" stroke="currentColor" strokeWidth="1.4" />
      <circle cx="6" cy="6.5" r="1.3" stroke="currentColor" strokeWidth="1.2" />
      <path d="M3 12l3.5-3.5 2.5 2.5 2-2L14 12" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
    </svg>
  );
}

export function MuteIcon() {
  return (
    <svg {...svg}>
      <path
        d="M4 11V7a4 4 0 0 1 6.8-2.9M12 7v4l1.2 1.5H5"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M6.5 14h3M2.5 2.5l11 11" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

export function DeleteIcon() {
  return (
    <svg {...svg}>
      <path
        d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.7 9h5.6l.7-9"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
