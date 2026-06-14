import type { DashboardSession } from '../services/authService.js';

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

export function renderLayout(input: {
  readonly body: string;
  readonly session?: DashboardSession | undefined;
  readonly title: string;
}): string {
  const sessionMarkup = input.session
    ? `<div class="user">${input.session.avatar ? `<img src="${escapeHtml(input.session.avatar)}" alt="">` : ''}<span>${escapeHtml(input.session.username)}</span><a href="/logout">Logout</a></div>`
    : '<a href="/auth/discord" class="button">Login with Discord</a>';

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${escapeHtml(input.title)} - Discord Network</title>
    <style>${dashboardStyles}</style>
  </head>
  <body>
    <aside>
      <div class="brand">Network Console</div>
      <nav>
        <a href="/dashboard">Overview</a>
        <a href="/dashboard/bans">Global Bans</a>
        <a href="/dashboard/tickets">Tickets</a>
        <a href="/dashboard/analytics">Analytics</a>
        <a href="/dashboard/announcements">Announcements</a>
      </nav>
    </aside>
    <main>
      <header>
        <h1>${escapeHtml(input.title)}</h1>
        ${sessionMarkup}
      </header>
      ${input.body}
    </main>
  </body>
</html>`;
}

export function renderTable(
  headers: readonly string[],
  rows: readonly (readonly string[])[],
): string {
  return `<div class="table-wrap"><table><thead><tr>${headers
    .map((header) => `<th>${escapeHtml(header)}</th>`)
    .join('')}</tr></thead><tbody>${rows
    .map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`)
    .join('')}</tbody></table></div>`;
}

const dashboardStyles = `
:root {
  color-scheme: dark;
  --bg: #0d1117;
  --panel: #151b23;
  --panel-2: #1d2633;
  --text: #e6edf3;
  --muted: #8b949e;
  --line: #30363d;
  --accent: #2f80ed;
  --good: #27ae60;
  --warn: #f2c94c;
}
* { box-sizing: border-box; }
body {
  margin: 0;
  min-height: 100vh;
  background: var(--bg);
  color: var(--text);
  display: grid;
  grid-template-columns: 260px 1fr;
  font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
}
aside {
  border-right: 1px solid var(--line);
  background: #10161f;
  padding: 24px 18px;
}
.brand {
  font-size: 18px;
  font-weight: 800;
  margin-bottom: 28px;
}
nav { display: grid; gap: 8px; }
nav a, .button, header a {
  color: var(--text);
  text-decoration: none;
}
nav a {
  border-radius: 8px;
  color: var(--muted);
  padding: 10px 12px;
}
nav a:hover {
  background: var(--panel);
  color: var(--text);
}
main { padding: 28px; overflow: auto; }
header {
  align-items: center;
  display: flex;
  justify-content: space-between;
  gap: 20px;
  margin-bottom: 28px;
}
h1 { font-size: 24px; margin: 0; }
.user { align-items: center; display: flex; gap: 10px; color: var(--muted); }
.user img { border-radius: 50%; height: 32px; width: 32px; }
.grid {
  display: grid;
  gap: 16px;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
}
.metric, .panel {
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 18px;
}
.metric span { color: var(--muted); display: block; font-size: 13px; }
.metric strong { display: block; font-size: 30px; margin-top: 8px; }
.panel { margin-top: 16px; }
.table-wrap {
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: 8px;
  overflow: auto;
}
table { border-collapse: collapse; min-width: 760px; width: 100%; }
th, td {
  border-bottom: 1px solid var(--line);
  padding: 12px 14px;
  text-align: left;
  vertical-align: top;
}
th { color: var(--muted); font-size: 12px; text-transform: uppercase; }
td { color: var(--text); font-size: 14px; }
.button {
  background: var(--accent);
  border-radius: 8px;
  display: inline-flex;
  font-weight: 700;
  padding: 10px 14px;
}
@media (max-width: 780px) {
  body { grid-template-columns: 1fr; }
  aside { border-right: 0; border-bottom: 1px solid var(--line); }
  nav { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  header { align-items: flex-start; flex-direction: column; }
}
`;
