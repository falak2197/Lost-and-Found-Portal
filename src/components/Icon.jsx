const paths = {
  bell: "M4 17h16l-2-4V9a6 6 0 1 0-12 0v4Zm6 3q2 3 4 0",
  chart: "M3 3v18h18M7 16v-5m5 5V4m5 12V8",
  clock: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 6v6l4 2",
  home: "M3 10 12 3l9 7v10H15v-7H9v7H3Z",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6",
  found: "M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0ZM9 10l2 2 4-4",
  admin: "M12 2 3 6v5q1 7 9 11 8-4 9-11V6ZM8 11l3 3 5-6",
  info: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 11v6m0-10v.4",
  contact: "M3 4h18v13H9l-6 4ZM8 9h8m-8 4h4",
  close: "M5 5l14 14M5 19 19 5",
  panel: "M3 4h18v16H3ZM9 4v16",
  arrow: "M5 12h14m-6-6 6 6-6 6",
  user: "M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21a8 7 0 0 1 16 0",
  other: "M3 7l9-5 9 5v10l-9 5-9-5Zm0 0 9 5 9-5m-9 5v10",
};

export default function Icon({ name, size = 21 }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24"
      fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name] || paths.other} />
    </svg>
  );
}
