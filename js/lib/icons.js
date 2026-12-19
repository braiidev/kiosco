export const ICON_SETS = ["simple-icons", "lucide"];

const ALIASES = {
  // marcas de sitios
  youtube: "simple-icons:youtube",
  google: "simple-icons:google",
  gmail: "simple-icons:gmail",
  mail: "simple-icons:gmail",
  drive: "simple-icons:googledrive",
  googledrive: "simple-icons:googledrive",
  calendar: "simple-icons:googlecalendar",
  googlecalendar: "simple-icons:googlecalendar",
  docs: "simple-icons:googledocs",
  maps: "simple-icons:googlemaps",
  whatsapp: "simple-icons:whatsapp",
  telegram: "simple-icons:telegram",
  github: "simple-icons:github",
  duckduckgo: "simple-icons:duckduckgo",
  wikipedia: "simple-icons:wikipedia",
  // apps internas
  apps: "lucide:layout-grid",
  add: "lucide:plus",
  anadir: "lucide:plus",
  notes: "lucide:notebook-pen",
  notas: "lucide:notebook-pen",
  todo: "lucide:list-checks",
  "to-do": "lucide:list-checks",
  weather: "lucide:cloud-sun",
  clima: "lucide:cloud-sun",
};

export const KNOWN_ICONS = [...new Set(Object.values(ALIASES))];

export function slugify(text) {
  return String(text ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function hostSlugs(url) {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    const labels = host.split(".");
    const slugs = [slugify(labels[0])];
    if (labels.length > 2) slugs.push(slugify(labels[labels.length - 2]));
    return [...new Set(slugs)];
  } catch {
    return [];
  }
}

export function guessIcon(item) {
  if (item.icon) return item.icon;
  const labelSlug = slugify(item.label);
  const candidates = [
    ...hostSlugs(item.url),
    labelSlug,
    labelSlug.replace(/-/g, ""),
    ...labelSlug.split("-"),
  ];
  for (const candidate of candidates) {
    if (candidate && ALIASES[candidate]) return ALIASES[candidate];
  }
  return "lucide:globe";
}

export function iconUrl(name) {
  const [set, icon] = String(name ?? "").split(":");
  if (!set || !icon) return null;
  return `https://api.iconify.design/${set}/${icon}.svg`;
}

export function filterCatalog(names, query) {
  const q = slugify(query);
  if (!q) return names;
  return names.filter((name) => slugify(name).includes(q));
}
