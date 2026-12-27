// Receives the contact form (POST /api/contact, proxied by nginx) and emails it to the studio through Gmail.
// Settings come from environment variables; GMAIL_APP_PASSWORD is the only one that must be set.
import { createServer } from 'node:http';
import nodemailer from 'nodemailer';
import { enquiryHtml } from './template.mjs';

const env = process.env;
const USER = env.GMAIL_USER || 'arcsteadstudio@gmail.com';
const PASS = (env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, ''); // Google shows it in groups of four
const TO = env.CONTACT_TO || USER;
const HOST = env.SMTP_HOST || 'smtp.gmail.com';
const SMTP_PORT = Number(env.SMTP_PORT || 465);
const PORT = Number(env.MAIL_PORT || 3001);
const MAX_BODY = 64 * 1024;

const TIMELINES = { asap: 'As soon as possible', '1-3m': '1–3 months', '3-6m': '3–6 months', flexible: 'Flexible' };
const EMAIL = /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]{2,}$/;

const mailer = PASS
  ? nodemailer.createTransport({
      host: HOST,
      port: SMTP_PORT,
      secure: SMTP_PORT === 465,
      requireTLS: true,
      auth: { user: USER, pass: PASS },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    })
  : null;

/** Reads the request body, giving up once it passes MAX_BODY. */
async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > MAX_BODY) throw Object.assign(new Error('Too large'), { code: 413 });
    chunks.push(c);
  }
  return Buffer.concat(chunks);
}

function parseEnquiry(fd) {
  const line = (k, max) => String(fd.get(k) ?? '').replace(/[\r\n\0]+/g, ' ').trim().slice(0, max);
  return {
    // The script sends one joined value; a plain form post sends one value per ticked box.
    services: fd.getAll('services').map(String).join(', ').replace(/[\r\n\0]+/g, ' ').trim().slice(0, 300),
    description: String(fd.get('description') ?? '').replace(/\r\n?/g, '\n').replace(/\0/g, '').trim().slice(0, 2000),
    timeline: TIMELINES[line('timeline', 40)] ?? 'Not given',
    name: line('name', 120),
    email: line('email', 200),
    company: line('company', 200),
    country: line('country', 120),
    honeypot: line('website', 200),
  };
}

const isValid = (e) =>
  e.name.length >= 2 && EMAIL.test(e.email) && e.country !== '' && e.services !== '' && e.description.length >= 20;

async function handle(req) {
  if (req.url?.split('?')[0] !== '/api/contact') return [404, 'Not found.'];
  if (req.method !== 'POST') return [405, 'POST only.'];

  let e;
  try {
    const body = await readBody(req);
    const fd = await new Response(body, { headers: { 'content-type': req.headers['content-type'] ?? '' } }).formData();
    e = parseEnquiry(fd);
  } catch (err) {
    return err.code === 413 ? [413, 'That message is too long.'] : [400, 'The form could not be read.'];
  }
  if (e.honeypot) return [200, '']; // a bot filled the hidden field: pretend it worked
  if (!isValid(e)) return [422, 'Please complete all required fields.'];
  if (!mailer) {
    console.error('[mail] GMAIL_APP_PASSWORD is not set, so an enquiry could not be sent.');
    return [503, 'The form is not connected yet.'];
  }

  try {
    await mailer.sendMail({
      from: { name: 'Arcstead Studio website', address: USER },
      to: TO,
      replyTo: { name: e.name, address: e.email },
      subject: `New project enquiry — ${e.name}`,
      text: [
        `Name: ${e.name}`,
        `Email: ${e.email}`,
        `Company: ${e.company || 'Not given'}`,
        `Country: ${e.country}`,
        `Services: ${e.services}`,
        `Timeline: ${e.timeline}`,
        '',
        e.description,
      ].join('\n'),
      html: enquiryHtml(e),
    });
    console.log('[mail] Enquiry sent.');
    return [200, ''];
  } catch (err) {
    console.error(`[mail] Sending failed: ${err.code ?? ''} ${err.message}`);
    return [502, 'Your message could not be sent.'];
  }
}

const server = createServer(async (req, res) => {
  const [status, error] = await handle(req).catch((err) => {
    console.error('[mail] Unexpected error:', err);
    return [500, 'Something went wrong.'];
  });
  const headers = { 'Cache-Control': 'no-store' };
  if (status === 413) headers.Connection = 'close';
  // Without JavaScript the browser shows this reply as a page, so give it readable text.
  if ((req.headers.accept ?? '').includes('text/html')) {
    const text = error || "Thank you. We've got your enquiry and will reply within one working day.";
    res.writeHead(status, { ...headers, 'Content-Type': 'text/plain; charset=utf-8' }).end(text);
  } else {
    res.writeHead(status, { ...headers, 'Content-Type': 'application/json; charset=utf-8' })
      .end(JSON.stringify(error ? { ok: false, error } : { ok: true }));
  }
});

server.listen(PORT, '127.0.0.1', async () => {
  if (!mailer) return console.warn('[mail] GMAIL_APP_PASSWORD is not set. The contact form will not send until it is.');
  try {
    await mailer.verify();
    console.log(`[mail] Ready: signed in to ${HOST}:${SMTP_PORT} as ${USER}.`);
  } catch (err) {
    console.error(`[mail] Could not sign in to ${HOST}:${SMTP_PORT}: ${err.code ?? ''} ${err.message}`);
  }
});
