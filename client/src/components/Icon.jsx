// Small inline SVG icons; they replace a 100 kB icon-font stylesheet.
const PATHS = {
  edit: "M16.9 3.3a2.1 2.1 0 0 1 3 3L8 18.2 3 19.5l1.3-5L16.9 3.3z",
  trash: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3",
  check: "M5 12.5l4.5 4.5L19 7.5",
  close: "M6 6l12 12M18 6L6 18",
  up: "M6 15l6-6 6 6",
  down: "M6 9l6 6 6-6",
  list: "M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01",
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4",
  plus: "M12 5v14M5 12h14",
  inbox: "M4 13l2-8h12l2 8v6H4v-6zM4 13h5l1 2h4l1-2h5",
  today: "M5 5h14v15H5zM5 10h14M9 3v4M15 3v4M12 14h.01",
  calendar: "M5 5h14v15H5zM5 10h14M9 3v4M15 3v4M9 15h6",
  alert: "M12 4l9 16H3L12 4zM12 10v4M12 17h.01",
  done: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 12.5l3 3 5-6",
  tag: "M4 4h8l8 8-8 8-8-8V4zM8 8h.01",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20c1-4 4-6 8-6s7 2 8 6",
  download: "M12 4v11M7 11l5 5 5-5M5 20h14",
  upload: "M12 16V5M7 9l5-5 5 5M5 20h14",
  logout: "M9 4H5v16h4M16 8l4 4-4 4M20 12H9",
  sun: "M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5",
  offline: "M3 3l18 18M7 18a4 4 0 0 1-.5-8M10 6.3A6 6 0 0 1 18 11a3.6 3.6 0 0 1 2.7 5.5M7 18h10",
  users:
    "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 19c.5-3 3-5 6-5s5.5 2 6 5M16 5.3a3 3 0 0 1 0 5.4M17 14c2.5.3 3.8 2 4.2 5",
  moon: "M20 14A8 8 0 0 1 10 4a8 8 0 1 0 10 10z",
};

const Icon = ({ name, className = "w-4 h-4" }) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d={PATHS[name]} />
  </svg>
);

export default Icon;
