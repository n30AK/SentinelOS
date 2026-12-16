// Ekspor tabel hasil simulasi. Tidak ada data yang dikirim ke server; file dibuat di browser.

/** Mencegah formula spreadsheet: sel yang diawali = + - @ atau tab/CR diberi apostrof. */
export function safeCell(value: string | number): string {
  const s = String(value);
  return /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
}

/** CSV dengan pemisah koma dan kutip ganda sesuai RFC 4180. Dibaca langsung oleh Excel. */
export function toCsv(rows: (string | number)[][]): string {
  return rows
    .map((row) => row.map((cell) => {
      const s = safeCell(cell);
      return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    }).join(','))
    .join('\r\n');
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Dokumen HTML yang dibuka Word sebagai .doc. Tabel dengan baris pertama sebagai header. */
export function toWordHtml(title: string, sections: { heading: string; rows: (string | number)[][] }[]): string {
  const body = sections
    .map((sec) => {
      const [head, ...rest] = sec.rows;
      const th = head ? `<tr>${head.map((c) => `<th>${escapeHtml(String(c))}</th>`).join('')}</tr>` : '';
      const tr = rest.map((r) => `<tr>${r.map((c) => `<td>${escapeHtml(String(c))}</td>`).join('')}</tr>`).join('');
      return `<h2>${escapeHtml(sec.heading)}</h2><table border="1" cellspacing="0" cellpadding="4">${th}${tr}</table>`;
    })
    .join('');
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title></head><body><h1>${escapeHtml(title)}</h1>${body}</body></html>`;
}
