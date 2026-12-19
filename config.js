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
  pinned: ["apps", "add"],

  theme: {
    accent: "#00f0ff",
    accent2: "#ff2ea6",
    bg: "#06050c",
    fontScale: 1,
    overlayOpacity: 0.85,
  },

  location: { city: "Buenos Aires", lat: -34.6, lon: -58.4, useIp: false },

  weather: { ttlMin: 15, showAge: true, unit: "c", timeoutMs: 10000, forecast: { hours: 12, days: 5 } },
};
