#!/usr/bin/env node
// PreToolUse hook: block writes/edits to code files until Context7 docs have
// been consulted in the current turn (since the user's latest prompt).
//
// Counts as "checked Context7": any tool call whose name contains "context7"
// (the Context7 MCP server's tools), or a WebFetch / Bash call that hits
// context7.com or the ctx7 CLI.
//
// Fails open: if the hook input or transcript can't be read, the edit is allowed.

const fs = require("fs");
const path = require("path");

const CODE_EXT = new Set([
  ".js", ".mjs", ".cjs", ".jsx", ".ts", ".tsx", ".mts", ".cts",
  ".html", ".htm", ".css", ".scss", ".sass", ".less",
  ".vue", ".svelte", ".astro",
  ".py", ".go", ".rs", ".java", ".kt", ".rb", ".php", ".cs", ".swift",
]);

function allow() {
  process.exit(0);
}

function deny(reason) {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason: reason,
      },
    })
  );
  process.exit(0);
}

function isContext7Call(block) {
  if (!block || block.type !== "tool_use") return false;
  const name = String(block.name || "");
  if (/context7/i.test(name)) return true;
  const input = JSON.stringify(block.input || {});
  if ((name === "WebFetch" || name === "Agent") && /context7\.com/i.test(input)) return true;
  if ((name === "Bash" || name === "PowerShell") && /(context7\.com|\bctx7\b|context7)/i.test(input)) return true;
  return false;
}

function isRealUserPrompt(entry) {
  if (entry.type !== "user" || entry.isMeta || entry.isSidechain) return false;
  const content = entry.message && entry.message.content;
  if (typeof content === "string") return !content.startsWith("<");
  if (Array.isArray(content)) {
    if (content.some((b) => b && b.type === "tool_result")) return false;
    return content.some((b) => b && b.type === "text" && !String(b.text).startsWith("<"));
  }
  return false;
}

let raw = "";
process.stdin.on("data", (c) => (raw += c));
process.stdin.on("end", () => {
  let input;
  try {
    input = JSON.parse(raw);
  } catch {
    return allow();
  }

  const toolInput = input.tool_input || {};
  const filePath = toolInput.file_path || toolInput.notebook_path || "";
  if (!filePath) return allow();

  // Only gate source code; docs, config and Claude's own files are free to edit.
  const normalized = filePath.replace(/\\/g, "/");
  if (/(^|\/)\.claude\//.test(normalized)) return allow();
  const ext = path.extname(normalized).toLowerCase();
  if (!CODE_EXT.has(ext) && ext !== ".ipynb") return allow();

  let lines;
  try {
    lines = fs.readFileSync(input.transcript_path, "utf8").split("\n");
  } catch {
    return allow();
  }

  // Walk backwards to the latest real user prompt, looking for a Context7 call.
  for (let i = lines.length - 1; i >= 0; i--) {
    if (!lines[i].trim()) continue;
    let entry;
    try {
      entry = JSON.parse(lines[i]);
    } catch {
      continue;
    }
    if (isRealUserPrompt(entry)) break;
    const content = entry.message && entry.message.content;
    if (entry.type === "assistant" && Array.isArray(content) && content.some(isContext7Call)) {
      return allow();
    }
  }

  deny(
    `Context7 check required before writing code (${path.basename(normalized)}). ` +
      "Before implementing this, look up current documentation for every library, framework or API " +
      "the change touches using the Context7 MCP tools (resolve-library-id, then get-library-docs / query-docs). " +
      "Base the implementation on what the docs say, then retry this edit. " +
      "For plain HTML/CSS/JS with no library, look up the relevant web platform docs (e.g. MDN) in Context7."
  );
});
