// Line icons in the site's style (24px grid, 1.6 stroke, round caps; see src/icons.ts).
const paths = {
  crop: ["M6 2v14a2 2 0 0 0 2 2h14", "M18 22V8a2 2 0 0 0-2-2H2"],
  adjust: ["M4 7h10", "M18 7h2", "M4 17h4", "M12 17h8", "M16 5v4", "M10 15v4"],
  resize: ["M15 3h6v6", "M9 21H3v-6", "M21 3l-7 7", "M3 21l7-7"],
  background: ["M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z", "M8 8h8v8H8Z"],
  export: ["M12 3v12", "m7 10 5 5 5-5", "M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"],
  image: ["M4 4h16v16H4Z", "m4 16 5-5 4 4 2-2 5 5", "M15 8.5a1.5 1.5 0 1 0 0 .01"],
  upload: ["M12 15V3", "m7 8 5-5 5 5", "M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"],
  undo: ["M9 14 4 9l5-5", "M4 9h11a5 5 0 0 1 0 10h-3"],
  redo: ["m15 14 5-5-5-5", "M20 9H9a5 5 0 0 0 0 10h3"],
  reset: ["M3 12a9 9 0 1 0 3-6.7", "M3 3v6h6"],
  compare: ["M12 3v18", "M8 6H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3", "M16 6h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-3"],
  rotateLeft: ["M3 4v5h5", "M3.5 9A8.5 8.5 0 1 1 6 17"],
  rotateRight: ["M21 4v5h-5", "M20.5 9A8.5 8.5 0 1 0 18 17"],
  flipH: ["M12 3v18", "M8 7 3 12l5 5Z", "M16 7l5 5-5 5Z"],
  flipV: ["M3 12h18", "M7 8l5-5 5 5Z", "M7 16l5 5 5-5Z"],
  lock: ["M6 11h12v9H6Z", "M8.5 11V8a3.5 3.5 0 0 1 7 0v3"],
  unlock: ["M6 11h12v9H6Z", "M8.5 11V8a3.5 3.5 0 0 1 6.8-1.2"],
  copy: ["M9 9h11v11H9Z", "M5 15H4V4h11v1"],
  check: ["m5 12 5 5 9-10"],
  close: ["M6 6l12 12", "M18 6 6 18"],
  sparkle: ["m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8Z", "M19 3v3m-1.5-1.5h3"],
  shield: ["M12 3 5 6v5c0 4.5 7 8.5 7 8.5s7-4 7-8.5V6Z", "m9 11.5 2 2 4-4"],
  pin: ["M12 21s-6-5.6-6-11a6 6 0 0 1 12 0c0 5.4-6 11-6 11Z", "M12 10.5a1.5 1.5 0 1 0 0-.01"],
  swap: ["M7 4v16", "m4 7 3-3 3 3", "M17 20V4", "m14 17 3 3 3-3"],
  eye: ["M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z", "M12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z"],
  plus: ["M12 5v14", "M5 12h14"],
} as const;

export type IconName = keyof typeof paths;

export function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return <svg className="ie-icon" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {paths[name].map(d => <path key={d} d={d}/>)}
  </svg>;
}
