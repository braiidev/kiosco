export function parseInline(text) {
  const src = String(text ?? "");
  const out = [];
  let buffer = "";
  const flush = () => {
    if (buffer) out.push({ type: "text", text: buffer });
    buffer = "";
  };

  for (let i = 0; i < src.length;) {
    if (src.startsWith("**", i)) {
      const end = src.indexOf("**", i + 2);
      if (end > i + 2) {
        flush();
        out.push({ type: "bold", text: src.slice(i + 2, end) });
        i = end + 2;
        continue;
      }
    }
    if (src[i] === "`") {
      const end = src.indexOf("`", i + 1);
      if (end > i + 1) {
        flush();
        out.push({ type: "code", text: src.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
    }
    if (src[i] === "*" || src[i] === "_") {
      const end = src.indexOf(src[i], i + 1);
      if (end > i + 1) {
        flush();
        out.push({ type: "italic", text: src.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
    }
    buffer += src[i];
    i++;
  }
  flush();
  return out;
}

const HEADING = /^(#{1,3})\s+(.*)$/;
const UL = /^\s*[-*+]\s+(.*)$/;
const OL = /^\s*\d+[.)]\s+(.*)$/;
const QUOTE = /^\s*>\s?(.*)$/;
const CHECK = /^\[( |x|X)\]\s+(.*)$/;
const HR = /^\s*(?:-{3,}|\*{3,})\s*$/;
const FENCE = /^\s*```/;
const BLOCK_START = /^\s*(?:```|#{1,3}\s|[-*+]\s|\d+[.)]\s|>|-{3,}|\*{3,})/;

export function parseMarkdown(text) {
  const lines = String(text ?? "").replace(/\r\n?/g, "\n").split("\n");
  const blocks = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }

    if (FENCE.test(line)) {
      const code = [];
      i++;
      while (i < lines.length && !FENCE.test(lines[i])) code.push(lines[i++]);
      if (i < lines.length) i++;
      blocks.push({ type: "code", text: code.join("\n") });
      continue;
    }

    const heading = line.match(HEADING);
    if (heading) {
      blocks.push({ type: "h", level: heading[1].length, text: heading[2] });
      i++;
      continue;
    }

    if (HR.test(line)) {
      blocks.push({ type: "hr" });
      i++;
      continue;
    }

    if (UL.test(line)) {
      const items = [];
      while (i < lines.length && UL.test(lines[i])) {
        const item = lines[i].match(UL)[1];
        const check = item.match(CHECK);
        items.push(check
          ? { text: check[2], checked: check[1].toLowerCase() === "x" }
          : { text: item, checked: null });
        i++;
      }
      blocks.push({ type: "ul", items });
      continue;
    }

    if (OL.test(line)) {
      const items = [];
      while (i < lines.length && OL.test(lines[i])) items.push(lines[i++].match(OL)[1]);
      blocks.push({ type: "ol", items });
      continue;
    }

    if (QUOTE.test(line)) {
      const quote = [];
      while (i < lines.length && QUOTE.test(lines[i])) quote.push(lines[i++].match(QUOTE)[1]);
      blocks.push({ type: "quote", text: quote.join("\n") });
      continue;
    }

    const para = [];
    while (i < lines.length && lines[i].trim() && !BLOCK_START.test(lines[i])) para.push(lines[i++]);
    if (para.length) blocks.push({ type: "p", text: para.join("\n") });
    else i++;
  }
  return blocks;
}
