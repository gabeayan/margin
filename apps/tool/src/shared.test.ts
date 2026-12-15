import { afterEach, describe, expect, it, vi } from 'vitest';
import { countVisit, utcDay } from '../../../shared/analytics';
import { feedbackProblems, sendFeedback } from '../../../shared/feedback';

afterEach(() => vi.unstubAllGlobals());

describe('feedback form', () => {
  it('needs a message; email is optional but must look complete', () => {
    expect(feedbackProblems({ message: '' })).toHaveLength(1);
    expect(feedbackProblems({ message: 'The J factor looks off' })).toEqual([]);
    expect(feedbackProblems({ message: 'ok then', email: 'me@uni.edu' })).toEqual([]);
    expect(feedbackProblems({ message: 'ok then', email: 'me@uni' })).toHaveLength(1);
  });
  it('posts JSON to FormSubmit with Reply-To only when an email is given', async () => {
    const fetch = vi.fn(async () => new Response(JSON.stringify({ success: 'true' })));
    vi.stubGlobal('fetch', fetch);
    const r = await sendFeedback({ message: 'Bearing life seems low', page: 'test' });
    expect(r.ok).toBe(true);
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toMatch(/^https:\/\/formsubmit\.co\/ajax\//);
    const body = JSON.parse(String(init.body)) as Record<string, string>;
    expect(body.Message).toBe('Bearing life seems low');
    expect(body.email).toBeUndefined();
    await sendFeedback({ message: 'Follow up please', email: 'a@b.co', page: 'test' });
    const body2 = JSON.parse(
      String((fetch.mock.calls[1] as unknown as [string, RequestInit])[1].body),
    ) as Record<string, string>;
    expect(body2.email).toBe('a@b.co');
  });
  it('reports a failure in plain language and drops honeypot submissions', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ success: 'false' }))),
    );
    const r = await sendFeedback({ message: 'hello there', page: 'test' });
    expect(r.ok).toBe(false);
    const spy = vi.fn();
    vi.stubGlobal('fetch', spy);
    expect((await sendFeedback({ message: 'spam', page: 'x', honey: 'bot' })).ok).toBe(true);
    expect(spy).not.toHaveBeenCalled();
  });
});

describe('analytics', () => {
  it('formats the UTC day', () => {
    expect(utcDay(new Date('2026-12-15T23:30:00Z'))).toBe('2026-12-15');
  });
  it('sends nothing off the production host', () => {
    const spy = vi.fn();
    vi.stubGlobal('fetch', spy);
    countVisit('tool');
    expect(spy).not.toHaveBeenCalled();
  });
});
