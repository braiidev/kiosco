const themes = {
  cyber: {
    accent: "#00f0ff", accent2: "#ff2ea6", accent3: "#a06bff",
    bg: "#06050c", glowA: "#2a0b4a", glowB: "#032c3a",
  },
  midnight: {
    accent: "#4da3ff", accent2: "#7c5cff", accent3: "#9fb4ff",
    bg: "#04070f", glowA: "#0a1c3a", glowB: "#052030",
  },
  ember: {
    accent: "#ff8a3d", accent2: "#ff3d5a", accent3: "#ffb020",
    bg: "#0c0605", glowA: "#3a120a", glowB: "#2a0b1a",
  },
  matrix: {
    accent: "#3dffa8", accent2: "#a8ff3d", accent3: "#00ffcc",
    bg: "#030805", glowA: "#052a14", glowB: "#032018",
  },
  synthwave: {
    accent: "#ff2ea6", accent2: "#00f0ff", accent3: "#a06bff",
    bg: "#0b0514", glowA: "#3a0a4a", glowB: "#1a0a3a",
  },
  paper: {
    accent: "#0a66ff", accent2: "#d63384", accent3: "#7c4dff",
    bg: "#f2f3f7", glowA: "#dbe6ff", glowB: "#e8dcff",
    surface1: "#ffffff", surface2: "#eef0f6", surface3: "rgba(255, 255, 255, .94)",
    surfaceBar: "rgba(255, 255, 255, .8)", surfaceGlass: "rgba(255, 255, 255, .85)",
    surfaceInput: "#ffffff", line: "#c9cede", lineSoft: "#dde1ec",
    text: "#12141c", soft: "#333a4d", icon: "#333a4d", muted: "#6b7280",
    faint: "#8a90a3", dim: "#8a90a3", dot: "#c9cede",
    hover: "rgba(0, 0, 0, .05)", surfaceFaint: "rgba(0, 0, 0, .03)",
    overlay: "240 242 248",
  },
};

export const config = {
  shortcuts: [
    { id: "youtube", label: "YouTube", type: "url", url: "https://youtube.com" },
    { id: "google", label: "Google", type: "url", url: "https://google.com" },
    { id: "drive", label: "Drive", type: "url", url: "https://drive.google.com" },
    { id: "gmail", label: "Gmail", type: "url", url: "https://mail.google.com" },
    { id: "calendar", label: "Calendar", type: "url", url: "https://calendar.google.com" },
    { id: "whatsapp", label: "WhatsApp", type: "url", url: "https://web.whatsapp.com" },
    { id: "telegram", label: "Telegram", type: "url", url: "https://web.telegram.org" },
    {
      id: "apps", icon: "lucide:layout-grid", label: "Apps", type: "folder",
      children: [
        { id: "notes", icon: "lucide:notebook-pen", label: "Notas", type: "panel", panel: "notes" },
        { id: "todo", icon: "lucide:list-checks", label: "To-do", type: "panel", panel: "todo" },
        { id: "weather", icon: "lucide:cloud-sun", label: "Clima", type: "panel", panel: "weather" },
      ],
    },
    { id: "add", icon: "lucide:plus", label: "Añadir atajo", type: "action", action: "add" },
  ],

  searchEngines: [
    { id: "google", label: "Google", icon: "🔍", template: "https://www.google.com/search?q={q}" },
    { id: "duckduckgo", label: "DuckDuckGo", icon: "🦆", template: "https://duckduckgo.com/?q={q}" },
    { id: "youtube", label: "YouTube", icon: "▶️", template: "https://www.youtube.com/results?search_query={q}" },
    { id: "wikipedia", label: "Wikipedia", icon: "📚", template: "https://es.wikipedia.org/w/index.php?search={q}" },
    { id: "github", label: "GitHub", icon: "🐙", template: "https://github.com/search?q={q}" },
    { id: "drive", label: "Drive", icon: "💾", template: "https://drive.google.com/drive/search?q={q}" },
  ],
  defaultEngine: "google",

  layout: { columns: 4, rows: 2 },
  background: { effect: "aurora" },
  widgets: { history: true, weather: true },
  pinned: ["apps", "add"],

  themes,
  theme: { preset: "cyber", ...themes.cyber, fontScale: 1, overlayOpacity: 0.85 },

  location: { city: "Buenos Aires", lat: -34.6, lon: -58.4, useIp: false },

  weather: { ttlMin: 15, showAge: true, unit: "c", timeoutMs: 10000, forecast: { hours: 12, days: 5 } },
};
