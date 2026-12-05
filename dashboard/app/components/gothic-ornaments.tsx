"use client";

export function GothicCrest({
  className = "gothic-crest",
}: {
  className?: string;
}) {
  return (
    <svg
      className={className}
      viewBox="0 0 180 42"
      fill="none"
      aria-hidden="true"
    >
      {/* Architectural blueprint hairlines */}
      <line
        x1="0"
        y1="21"
        x2="62"
        y2="21"
        stroke="currentColor"
        strokeOpacity="0.4"
      />
      <line
        x1="118"
        y1="21"
        x2="180"
        y2="21"
        stroke="currentColor"
        strokeOpacity="0.4"
      />
      <line
        x1="18"
        y1="16"
        x2="54"
        y2="16"
        stroke="currentColor"
        strokeOpacity="0.22"
      />
      <line
        x1="126"
        y1="16"
        x2="162"
        y2="16"
        stroke="currentColor"
        strokeOpacity="0.22"
      />
      <line
        x1="18"
        y1="26"
        x2="54"
        y2="26"
        stroke="currentColor"
        strokeOpacity="0.22"
      />
      <line
        x1="126"
        y1="26"
        x2="162"
        y2="26"
        stroke="currentColor"
        strokeOpacity="0.22"
      />

      {/* Left & right gothic filigree wings */}
      <path
        d="M66 21 C58 10, 44 7, 30 12 C40 14, 48 18, 52 21 C48 24, 40 28, 30 30 C44 35, 58 32, 66 21 Z"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeOpacity="0.72"
      />
      <path
        d="M114 21 C122 10, 136 7, 150 12 C140 14, 132 18, 128 21 C132 24, 140 28, 150 30 C136 35, 122 32, 114 21 Z"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeOpacity="0.72"
      />

      {/* Center cyber-gothic diamond & orchid core */}
      <polygon
        points="90,4 107,21 90,38 73,21"
        stroke="#29C7D9"
        strokeWidth="1.3"
        fill="#0A0F1A"
      />
      <polygon
        points="90,10 101,21 90,32 79,21"
        stroke="#D98CB3"
        strokeWidth="1"
        strokeOpacity="0.85"
      />
      <circle cx="90" cy="21" r="2.8" fill="#5DE2F0" />
      <circle cx="64" cy="21" r="1.5" fill="#9BA6B8" />
      <circle cx="116" cy="21" r="1.5" fill="#9BA6B8" />
    </svg>
  );
}

export function OrchidDivider({
  className = "orchid-divider",
}: {
  className?: string;
}) {
  return (
    <svg
      className={className}
      viewBox="0 0 320 20"
      fill="none"
      aria-hidden="true"
    >
      <line
        x1="0"
        y1="10"
        x2="132"
        y2="10"
        stroke="#5A6577"
        strokeOpacity="0.55"
      />
      <line
        x1="188"
        y1="10"
        x2="320"
        y2="10"
        stroke="#5A6577"
        strokeOpacity="0.55"
      />
      <line
        x1="24"
        y1="13"
        x2="120"
        y2="13"
        stroke="#2C3442"
        strokeOpacity="0.8"
      />
      <line
        x1="200"
        y1="13"
        x2="296"
        y2="13"
        stroke="#2C3442"
        strokeOpacity="0.8"
      />
      <path
        d="M160 2 C164 6, 171 7, 176 10 C171 13, 164 14, 160 18 C156 14, 149 13, 144 10 C149 7, 156 6, 160 2 Z"
        stroke="#D98CB3"
        strokeWidth="1.1"
        fill="#11101B"
      />
      <circle cx="160" cy="10" r="2.1" fill="#29C7D9" />
      <circle cx="136" cy="10" r="1.4" fill="#9BA6B8" />
      <circle cx="184" cy="10" r="1.4" fill="#9BA6B8" />
    </svg>
  );
}

export type NavSectionKey =
  | "overview"
  | "tenants"
  | "bots"
  | "events"
  | "usage"
  | "jobs"
  | "configuration"
  | "knowledge";

export function NavSectionIcon({ view }: { view: NavSectionKey }) {
  switch (view) {
    case "overview":
      return (
        <svg
          viewBox="0 0 20 20"
          fill="none"
          className="nav-svg"
          aria-hidden="true"
        >
          <rect
            x="2.5"
            y="2.5"
            width="6"
            height="6"
            stroke="currentColor"
            strokeWidth="1.4"
          />
          <rect
            x="11.5"
            y="2.5"
            width="6"
            height="6"
            stroke="currentColor"
            strokeWidth="1.4"
          />
          <rect
            x="2.5"
            y="11.5"
            width="6"
            height="6"
            stroke="currentColor"
            strokeWidth="1.4"
          />
          <polygon
            points="14.5,11 18,14.5 14.5,18 11,14.5"
            stroke="currentColor"
            strokeWidth="1.4"
          />
        </svg>
      );
    case "tenants":
      return (
        <svg
          viewBox="0 0 20 20"
          fill="none"
          className="nav-svg"
          aria-hidden="true"
        >
          <path
            d="M10 2.5L17 6.5V13.5L10 17.5L3 13.5V6.5L10 2.5Z"
            stroke="currentColor"
            strokeWidth="1.4"
          />
          <circle
            cx="10"
            cy="10"
            r="2.2"
            stroke="currentColor"
            strokeWidth="1.3"
          />
        </svg>
      );
    case "bots":
      return (
        <svg
          viewBox="0 0 20 20"
          fill="none"
          className="nav-svg"
          aria-hidden="true"
        >
          <rect
            x="3"
            y="5"
            width="14"
            height="11"
            rx="1.5"
            stroke="currentColor"
            strokeWidth="1.4"
          />
          <line
            x1="10"
            y1="2"
            x2="10"
            y2="5"
            stroke="currentColor"
            strokeWidth="1.4"
          />
          <circle cx="7.5" cy="10.5" r="1.3" fill="currentColor" />
          <circle cx="12.5" cy="10.5" r="1.3" fill="currentColor" />
        </svg>
      );
    case "events":
      return (
        <svg
          viewBox="0 0 20 20"
          fill="none"
          className="nav-svg"
          aria-hidden="true"
        >
          <polyline
            points="2,11 6,11 8.5,5 11.5,15 14,9 18,9"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="square"
            strokeLinejoin="miter"
          />
        </svg>
      );
    case "usage":
      return (
        <svg
          viewBox="0 0 20 20"
          fill="none"
          className="nav-svg"
          aria-hidden="true"
        >
          <line
            x1="3"
            y1="16.5"
            x2="17"
            y2="16.5"
            stroke="currentColor"
            strokeWidth="1.4"
          />
          <rect
            x="4.5"
            y="10"
            width="2.5"
            height="6.5"
            stroke="currentColor"
            strokeWidth="1.3"
          />
          <rect
            x="8.8"
            y="6.5"
            width="2.5"
            height="10"
            stroke="currentColor"
            strokeWidth="1.3"
          />
          <rect
            x="13"
            y="3.5"
            width="2.5"
            height="13"
            stroke="currentColor"
            strokeWidth="1.3"
          />
        </svg>
      );
    case "jobs":
      return (
        <svg
          viewBox="0 0 20 20"
          fill="none"
          className="nav-svg"
          aria-hidden="true"
        >
          <circle
            cx="10"
            cy="10"
            r="6.5"
            stroke="currentColor"
            strokeWidth="1.4"
          />
          <polyline
            points="10,6.2 10,10.2 13,12"
            stroke="currentColor"
            strokeWidth="1.4"
          />
        </svg>
      );
    case "configuration":
      return (
        <svg
          viewBox="0 0 20 20"
          fill="none"
          className="nav-svg"
          aria-hidden="true"
        >
          <line
            x1="3"
            y1="6"
            x2="17"
            y2="6"
            stroke="currentColor"
            strokeWidth="1.4"
          />
          <circle
            cx="7"
            cy="6"
            r="2"
            fill="#0A0F1A"
            stroke="currentColor"
            strokeWidth="1.4"
          />
          <line
            x1="3"
            y1="14"
            x2="17"
            y2="14"
            stroke="currentColor"
            strokeWidth="1.4"
          />
          <circle
            cx="13"
            cy="14"
            r="2"
            fill="#0A0F1A"
            stroke="currentColor"
            strokeWidth="1.4"
          />
        </svg>
      );
    case "knowledge":
      return (
        <svg
          viewBox="0 0 20 20"
          fill="none"
          className="nav-svg"
          aria-hidden="true"
        >
          <path
            d="M4 3.5H13.5L16.5 6.5V16.5H4V3.5Z"
            stroke="currentColor"
            strokeWidth="1.4"
          />
          <line
            x1="7"
            y1="9"
            x2="13.5"
            y2="9"
            stroke="currentColor"
            strokeWidth="1.3"
          />
          <line
            x1="7"
            y1="12.5"
            x2="12"
            y2="12.5"
            stroke="currentColor"
            strokeWidth="1.3"
          />
        </svg>
      );
  }
}
