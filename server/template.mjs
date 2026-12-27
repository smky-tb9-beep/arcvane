// HTML version of the enquiry email. Email apps need tables and inline styles; colours follow src/styles/tokens.css.
const esc = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const LABEL = 'font-size:12px;line-height:18px;color:#6b685f;';
const FONT = "font-family:Inter,'Helvetica Neue',Helvetica,Arial,sans-serif;";

const row = (label, value) => `
<tr>
<td width="110" valign="top" style="${FONT}${LABEL}padding:13px 12px 13px 0;border-top:1px solid #e2ded3;">${label}</td>
<td valign="top" style="${FONT}font-size:15px;line-height:22px;color:#121212;padding:11px 0;border-top:1px solid #e2ded3;word-break:break-word;">${value}</td>
</tr>`;

/** Takes the parsed enquiry from mail.mjs. Every value comes from a stranger, so all of them are escaped. */
export function enquiryHtml(e) {
  const mailto = `mailto:${encodeURIComponent(e.email)}`;
  const reply = `${mailto}?subject=${encodeURIComponent('Re: Your project enquiry to Arcstead Studio')}`;
  const chips = e.services
    .split(', ')
    .map((s) => `<span style="display:inline-block;margin:0 6px 8px 0;padding:6px 14px;border-radius:999px;background:#e9e6dd;font-size:13px;line-height:18px;color:#121212;">${esc(s)}</span>`)
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>New project enquiry</title>
</head>
<body style="margin:0;padding:0;background:#f4f2ec;">
<div style="display:none;max-height:0;overflow:hidden;">${esc(e.description.slice(0, 140))}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f4f2ec">
<tr><td align="center" style="padding:32px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;">
<tr><td bgcolor="#000000" style="padding:18px 28px;border-radius:16px 16px 0 0;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td><img src="https://arcsteadstudio.com/apple-touch-icon.png" width="44" height="44" alt="" style="display:block;border:0;"></td>
<td style="${FONT}padding-left:10px;font-size:18px;font-weight:800;letter-spacing:2px;color:#ffffff;">ARCSTEAD</td>
</tr></table>
</td></tr>
<tr><td bgcolor="#ffffff" style="${FONT}padding:32px 28px;border-radius:0 0 16px 16px;">
<p style="margin:0 0 6px;${LABEL}">New project enquiry</p>
<h1 style="margin:0 0 20px;font-size:28px;line-height:34px;font-weight:700;color:#121212;word-break:break-word;">${esc(e.name)}</h1>
<div style="margin:0 0 16px;">${chips}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 28px;border-bottom:1px solid #e2ded3;">
${row('Email', `<a href="${mailto}" style="color:#3d7400;">${esc(e.email)}</a>`)}
${row('Company', esc(e.company || 'Not given'))}
${row('Country', esc(e.country))}
${row('Timeline', esc(e.timeline))}
</table>
<p style="margin:0 0 8px;${LABEL}">About the project</p>
<div style="margin:0 0 28px;font-size:16px;line-height:26px;color:#121212;word-break:break-word;">${esc(e.description).replace(/\n/g, '<br>')}</div>
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td bgcolor="#9cff33" style="border-radius:999px;"><a href="${reply}" style="${FONT}display:inline-block;padding:14px 28px;font-size:15px;font-weight:600;color:#0d0d0d;text-decoration:none;">Reply by email</a></td>
</tr></table>
</td></tr>
<tr><td align="center" style="${FONT}padding:20px 12px 0;${LABEL}">Sent from the contact form on arcsteadstudio.com</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}
