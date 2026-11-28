import type { LoaderFunctionArgs } from "react-router";
import fs from "fs";
import path from "path";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const url = new URL(request.url);
  const secret = url.searchParams.get("secret") || url.searchParams.get("key");

  // Security secret key check
  const logSecret = process.env.LOG_SECRET;
  if (!logSecret || secret !== logSecret) {
    return new Response("Unauthorized", { status: 401 });
  }

  const pathname = url.pathname;
  let dateParam = url.searchParams.get("date"); // e.g. 2026-08-17 or 17-08-2026
  let typeParam = url.searchParams.get("type") || "all"; // error, combined, crash, out, all
  const numLines = parseInt(url.searchParams.get("lines") || "300", 10);
  const downloadParam = url.searchParams.get("download");
  let fileParam = url.searchParams.get("file");
  let isDirectLogRequest = false;

  // If accessed via /logs/<filename_or_date>
  const logsPathMatch = pathname.match(/\/logs\/(.+)/);
  if (logsPathMatch && logsPathMatch[1]) {
    const rawSegment = decodeURIComponent(logsPathMatch[1]).replace(/[`'"]/g, "").trim();
    if (rawSegment) {
      if (rawSegment.endsWith(".log")) {
        isDirectLogRequest = true;
        fileParam = fileParam || rawSegment;
      }
      const dateInSeg = rawSegment.match(/(\d{4}-\d{2}-\d{2})|(\d{2}-\d{2}-\d{4})/);
      if (dateInSeg) {
        dateParam = dateParam || dateInSeg[0];
      }
    }
  }

  // Normalize date format: DD-MM-YYYY (e.g. 17-08-2026) -> YYYY-MM-DD (2026-08-17)
  if (dateParam && /^\d{2}-\d{2}-\d{4}$/.test(dateParam)) {
    const [dd, mm, yyyy] = dateParam.split("-");
    dateParam = `${yyyy}-${mm}-${dd}`;
  }

  const rawParam = isDirectLogRequest || url.searchParams.get("raw") === "1" || url.searchParams.get("format") === "text";

  const logDir = path.resolve(process.cwd(), "logs");
  const debugLogPath = path.resolve(process.cwd(), "debug.log");

  // If exact log file exists directly
  if (fileParam && fs.existsSync(path.join(logDir, fileParam))) {
    const fileContent = fs.readFileSync(path.join(logDir, fileParam), "utf-8");
    if (downloadParam) {
      return new Response(fileContent, {
        headers: {
          "Content-Type": "text/plain",
          "Content-Disposition": `attachment; filename="${fileParam}"`,
        },
      });
    }
    if (isDirectLogRequest || rawParam) {
      return new Response(fileContent, {
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "no-store, no-cache, must-revalidate",
        },
      });
    }
  }

  // Collect all available log files and dates in /logs
  let allLogFiles: string[] = [];
  let availableDates: string[] = [];

  if (fs.existsSync(logDir)) {
    allLogFiles = fs.readdirSync(logDir).filter((f) => f.endsWith(".log")).sort().reverse();
    const dateSet = new Set<string>();
    allLogFiles.forEach((file) => {
      const match = file.match(/\d{4}-\d{2}-\d{2}/);
      if (match) dateSet.add(match[0]);
    });
    availableDates = Array.from(dateSet).sort().reverse();
  }

  let filteredFiles = [...allLogFiles];

  // Filter by Type
  if (typeParam === "error") {
    filteredFiles = filteredFiles.filter((f) => f.startsWith("error-"));
  } else if (typeParam === "combined") {
    filteredFiles = filteredFiles.filter((f) => f.startsWith("combined-"));
  } else if (typeParam === "crash") {
    filteredFiles = filteredFiles.filter((f) => f.startsWith("crash-"));
  } else if (typeParam !== "all" && typeParam !== "out") {
    filteredFiles = filteredFiles.filter((f) => f.includes(typeParam));
  }

  // Filter by Date
  if (dateParam) {
    filteredFiles = filteredFiles.filter((f) => f.includes(dateParam));
  }

  let outputText = `========================================================================\n`;
  outputText += `  PRIME SECTION HUB - WINSTON SERVER LOG VIEWER (30 DAYS RETENTION)  \n`;
  outputText += `  Generated: ${new Date().toISOString()}\n`;
  outputText += `  Active Filter: Date = "${dateParam || "All Available"}" | Type = "${typeParam}" | Lines = ${numLines}\n`;
  outputText += `========================================================================\n\n`;

  if (availableDates.length > 0) {
    outputText += `[ Available Log Dates in past 30 days: ]\n`;
    outputText += `  ${availableDates.join(" | ")}\n\n`;
  }

  if (filteredFiles.length === 0) {
    outputText += `[!] No log files found for Date="${dateParam || "any"}" and Type="${typeParam}".\n`;
    outputText += `    Tip: Remove the &date= parameter or pick one of the available dates above.\n\n`;
  }

  // Read root debug.log if no date is specified and it exists
  if (!dateParam && (typeParam === "all" || typeParam === "combined") && fs.existsSync(debugLogPath)) {
    try {
      const debugContent = fs.readFileSync(debugLogPath, "utf-8");
      const lastLines = debugContent.split("\n").filter((l) => l.trim().length > 0).slice(-numLines).join("\n");
      if (lastLines) {
        outputText += `------------------------------------------------------------------------\n`;
        outputText += `>>> [ ROOT debug.log ] (Last ${numLines} lines)\n`;
        outputText += `------------------------------------------------------------------------\n`;
        outputText += `${lastLines}\n\n`;
      }
    } catch (e: any) {
      outputText += `Error reading debug.log: ${e.message}\n\n`;
    }
  }

  // Read matched Winston daily log files
  for (const file of filteredFiles.slice(0, 10)) {
    try {
      const filePath = path.join(logDir, file);
      const content = fs.readFileSync(filePath, "utf-8");
      const lines = content
        .split("\n")
        .filter((l) => l.trim().length > 0)
        .slice(-numLines)
        .join("\n");

      outputText += `------------------------------------------------------------------------\n`;
      outputText += `>>> [ FILE: ${file} ] (Last ${numLines} lines)\n`;
      outputText += `------------------------------------------------------------------------\n`;
      outputText += `${lines || "(File is currently empty)"}\n\n`;
    } catch (err: any) {
      outputText += `Error reading ${file}: ${err.message}\n\n`;
    }
  }

  // Return raw text format if requested
  if (rawParam) {
    return new Response(outputText, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    });
  }

  // Render Interactive Dark Terminal HTML UI for Browser
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Prime Section Hub — Server Logs</title>
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      background: #0f172a;
      color: #f8fafc;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 13px;
      line-height: 1.5;
      padding: 20px;
    }
    .header {
      background: #1e293b;
      border: 1px solid #334155;
      border-radius: 12px;
      padding: 16px 20px;
      margin-bottom: 16px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .header-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 10px;
    }
    .title {
      font-size: 16px;
      font-weight: 700;
      color: #38bdf8;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .badge {
      background: #0ea5e9;
      color: #0f172a;
      padding: 2px 8px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 800;
    }
    .filters {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      align-items: center;
    }
    .pill {
      background: #334155;
      color: #e2e8f0;
      border: 1px solid #475569;
      padding: 5px 12px;
      border-radius: 6px;
      text-decoration: none;
      font-size: 12px;
      font-weight: 600;
      transition: all 0.15s;
    }
    .pill:hover {
      background: #475569;
      color: #ffffff;
    }
    .pill.active {
      background: #38bdf8;
      color: #0f172a;
      border-color: #38bdf8;
      font-weight: 800;
    }
    .dates-container {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
      align-items: center;
      margin-top: 4px;
    }
    .date-label {
      font-size: 11px;
      font-weight: 700;
      color: #94a3b8;
      text-transform: uppercase;
      margin-right: 4px;
    }
    .terminal {
      background: #090d16;
      border: 1px solid #1e293b;
      border-radius: 12px;
      padding: 20px;
      overflow-x: auto;
      white-space: pre-wrap;
      word-break: break-all;
      box-shadow: inset 0 2px 8px rgba(0,0,0,0.5);
      color: #cbd5e1;
    }
    .btn {
      background: #0284c7;
      color: #ffffff;
      padding: 6px 14px;
      border-radius: 6px;
      text-decoration: none;
      font-size: 12px;
      font-weight: 700;
      border: none;
      cursor: pointer;
    }
    .btn:hover { background: #0369a1; }
  </style>
</head>
<body>
  <div class="header">
    <div class="header-top">
      <div class="title">
        <span>⚡ Prime Section Hub — Winston Server Logs</span>
        <span class="badge">30 Days Retention</span>
      </div>
      <div style="display: flex; gap: 8px;">
        <a href="/api/logs?secret=${encodeURIComponent(secret)}&date=${dateParam || ""}&type=${typeParam}&lines=${numLines}&raw=1" target="_blank" class="btn" style="background: #334155;">Raw Plaintext ↗</a>
        <button onclick="window.location.reload()" class="btn">↻ Refresh Logs</button>
      </div>
    </div>

    <!-- Type Filters -->
    <div class="filters">
      <span class="date-label">Type:</span>
      <a href="/api/logs?secret=${encodeURIComponent(secret)}&date=${dateParam || ""}&type=all&lines=${numLines}" class="pill ${typeParam === "all" ? "active" : ""}">All Logs</a>
      <a href="/api/logs?secret=${encodeURIComponent(secret)}&date=${dateParam || ""}&type=error&lines=${numLines}" class="pill ${typeParam === "error" ? "active" : ""}">Errors Only ⚠️</a>
      <a href="/api/logs?secret=${encodeURIComponent(secret)}&date=${dateParam || ""}&type=combined&lines=${numLines}" class="pill ${typeParam === "combined" ? "active" : ""}">Combined Info</a>
      <a href="/api/logs?secret=${encodeURIComponent(secret)}&date=${dateParam || ""}&type=crash&lines=${numLines}" class="pill ${typeParam === "crash" ? "active" : ""}">Crash &amp; Exceptions 💥</a>
    </div>

    <!-- Date Filters -->
    <div class="dates-container">
      <span class="date-label">Date (Past 30 Days):</span>
      <a href="/api/logs?secret=${encodeURIComponent(secret)}&type=${typeParam}&lines=${numLines}" class="pill ${!dateParam ? "active" : ""}">All Dates</a>
      ${
        availableDates.length > 0
          ? availableDates
              .map(
                (d) =>
                  `<a href="/api/logs?secret=${encodeURIComponent(secret)}&date=${d}&type=${typeParam}&lines=${numLines}" class="pill ${dateParam === d ? "active" : ""}">${d}</a>`
              )
              .join("")
          : `<span style="color: #64748b; font-size: 12px;">No dated log files yet.</span>`
      }
    </div>
  </div>

  <div class="terminal">${escapeHtml(outputText)}</div>
</body>
</html>`;

  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store, no-cache, must-revalidate",
    },
  });
};

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
