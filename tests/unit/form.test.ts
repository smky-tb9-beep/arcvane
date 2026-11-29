import { afterEach, describe, expect, it, vi } from 'vitest';
import { validateStep, submitEnquiry, type Enquiry } from '../../src/lib/form';

const full: Enquiry = {
  services: ['web'], description: 'We need a new website for our clinic.', timeline: '1-3m',
  name: 'Sam Khan', email: 'sam@example.com', company: 'Clinic', country: 'United Kingdom', website: '',
};

describe('validateStep', () => {
  it('step 1 requires at least one service', () => {
    expect(validateStep(1, { services: [] })).toHaveProperty('services');
    expect(validateStep(1, { services: ['ai'] })).toEqual({});
  });
  it('step 2 requires a description of 20–2000 characters', () => {
    expect(validateStep(2, { description: 'x'.repeat(19) })).toHaveProperty('description');
    expect(validateStep(2, { description: 'x'.repeat(20) })).toEqual({});
    expect(validateStep(2, { description: 'x'.repeat(2000) })).toEqual({});
    expect(validateStep(2, { description: 'x'.repeat(2001) })).toHaveProperty('description');
  });
  it('step 2 ignores surrounding whitespace when counting', () => {
    expect(validateStep(2, { description: `   ${'x'.repeat(19)}   ` })).toHaveProperty('description');
  });
  it('step 3 requires a timeline', () => {
    expect(validateStep(3, {})).toHaveProperty('timeline');
    expect(validateStep(3, { timeline: 'asap' })).toEqual({});
  });
  it('step 4 requires name, a valid email and a country', () => {
    const e = validateStep(4, { name: 'S', email: 'nope', country: '' });
    expect(Object.keys(e).sort()).toEqual(['country', 'email', 'name']);
    expect(validateStep(4, { name: 'Sam', email: 'sam@example.com', country: 'UK' })).toEqual({});
  });
});

describe('submitEnquiry', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('posts the enquiry and reports success', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetchMock);
    expect(await submitEnquiry(full, 'https://forms.example/x')).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://forms.example/x');
    expect(init.method).toBe('POST');
    expect(init.headers.Accept).toBe('application/json');
    expect((init.body as FormData).get('services')).toBe('web');
  });

  it('silently succeeds without sending when the honeypot is filled', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    expect(await submitEnquiry({ ...full, website: 'spam.biz' }, 'https://forms.example/x')).toEqual({ ok: true });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('reports a network failure as an error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')));
    const r = await submitEnquiry(full, 'https://forms.example/x');
    expect(r.ok).toBe(false);
  });

  it('reports a non-2xx response as an error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 500 }));
    expect((await submitEnquiry(full, 'https://forms.example/x')).ok).toBe(false);
  });

  it('reports a missing endpoint as an error without sending', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    expect((await submitEnquiry(full, '')).ok).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
