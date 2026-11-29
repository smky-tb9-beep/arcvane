export type Timeline = 'asap' | '1-3m' | '3-6m' | 'flexible';
export type Enquiry = {
  services: string[];
  description: string;
  timeline: Timeline;
  name: string;
  email: string;
  company?: string;
  country: string;
  /** Honeypot: hidden from people; bots fill it. */
  website?: string;
};
export type Step = 1 | 2 | 3 | 4;
export type Errors = Record<string, string>;
export type SubmitResult = { ok: true } | { ok: false; error: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Field errors for one step of the form; an empty object means the step is valid. */
export function validateStep(step: Step, d: Partial<Enquiry>): Errors {
  const e: Errors = {};
  if (step === 1 && !(d.services && d.services.length)) e.services = 'Pick at least one service.';
  if (step === 2) {
    const len = (d.description ?? '').trim().length;
    if (len < 20) e.description = 'Tell us a little more — at least 20 characters.';
    else if (len > 2000) e.description = 'Please keep it under 2000 characters.';
  }
  if (step === 3 && !d.timeline) e.timeline = 'Choose a timeline.';
  if (step === 4) {
    if ((d.name ?? '').trim().length < 2) e.name = 'Please enter your name.';
    if (!EMAIL.test((d.email ?? '').trim())) e.email = 'Please enter a valid email address.';
    if (!(d.country ?? '').trim()) e.country = 'Please enter your country.';
  }
  return e;
}

/** Sends the enquiry as multipart form data. A filled honeypot is accepted silently and never sent. */
export async function submitEnquiry(data: Enquiry, endpoint: string): Promise<SubmitResult> {
  if (data.website) return { ok: true };
  if (!endpoint) return { ok: false, error: 'The form is not connected yet.' };
  const body = new FormData();
  body.set('services', data.services.join(', '));
  body.set('description', data.description.trim());
  body.set('timeline', data.timeline);
  body.set('name', data.name.trim());
  body.set('email', data.email.trim());
  body.set('company', (data.company ?? '').trim());
  body.set('country', data.country.trim());
  body.set('_subject', `New project enquiry — ${data.name.trim()}`);
  try {
    const res = await fetch(endpoint, { method: 'POST', body, headers: { Accept: 'application/json' } });
    return res.ok ? { ok: true } : { ok: false, error: `The server replied with ${res.status}.` };
  } catch {
    return { ok: false, error: 'We could not reach the server. Check your connection and try again.' };
  }
}
