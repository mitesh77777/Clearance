const paths = {
  menu: "M3 6h18M3 12h18M3 18h18",
  close: "m6 6 12 12M18 6 6 18",
  chevron: "m9 18 6-6-6-6",
  down: "m6 9 6 6 6-6",
  arrow: "M4 12h15m-6-6 6 6-6 6",
  back: "M20 12H5m6-6-6 6 6 6",
  chat: "M21 11.5a9 9 0 0 1-9 9 9 9 0 0 1-3.8-.9L3 21l1.4-4.6A9 9 0 1 1 21 11.5Z",
  layers: "m12 3 10 5-10 5L2 8l10-5ZM2 12l10 5 10-5M2 16l10 5 10-5",
  file: "M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Zm0 0v7h7M8 13h8m-8 4h6",
  people:
    "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-4M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm4-4a4 4 0 0 1 0 8",
  person:
    "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m12-14a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
  lock: "M6 10h12a2 2 0 0 1 2 2v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-8a2 2 0 0 1 2-2Zm2 0V6a4 4 0 0 1 8 0v4m-4 5v2",
  link: "M10 13a4 4 0 0 0 6 .4l4-4a4 4 0 0 0-6-6l-2 2m2 6a4 4 0 0 0-6-.4l-4 4a4 4 0 0 0 6 6l2-2",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6",
  send: "m22 2-7 20-4-9-9-4 20-7ZM11 13 22 2",
  square: "M6 6h12v12H6z",
  sparkle:
    "M12 2c1.3 6.2 3.8 8.7 10 10-6.2 1.3-8.7 3.8-10 10-1.3-6.2-3.8-8.7-10-10 6.2-1.3 8.7-3.8 10-10Z",
  check: "m6 12 4 4 8-8",
  checklist:
    "M20 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h11M8 10l4 4 9-9",
  info: "M12 11v6m0-10v.1M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z",
  book: "M12 6C8 3 5 3 2 4v15c3-1 7-1 10 2 3-3 7-3 10-2V4c-3-1-6-1-10 2v15",
  building: "M3 21V9h5M8 21V3h8v18m0-12h5v12H3m8-14h2m-2 4h2m-2 4h2",
  shield:
    "M12 2c3 2 6 3 9 4v5c0 5-3 9-9 11-6-2-9-6-9-11V6c3-1 6-2 9-4Zm-4 10 3 3 5-5",
  calendar: "M4 5h16v16H4zM4 10h16M8 2v6m8-6v6",
  settings:
    "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4-3a7.4 7.4 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7.5 7.5 0 0 0-2-1.2L14.5 3h-5l-.4 2.6a7.5 7.5 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1a7.5 7.5 0 0 0 2 1.2l.4 2.6h5l.4-2.6a7.5 7.5 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2Z",
};

export function Icon({
  name,
  className,
}: {
  name: keyof typeof paths;
  className?: string;
}) {
  return (
    <svg
      className={className}
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill={name === "sparkle" ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}
