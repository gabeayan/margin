/**
 * Send feedback straight to the maintainer's inbox through FormSubmit's AJAX endpoint
 * (DECISIONS D-019). The sender never leaves the page or opens a mail program. Their email
 * address is optional and only used as the Reply-To.
 */
import config from '../margin.config.json';

export const FEEDBACK_TOPICS = [
  'Something looks wrong in a result',
  'Something was confusing',
  'Something broke',
  'An idea or request',
  'Other',
] as const;

export interface FeedbackInput {
  message: string;
  email?: string;
  topic?: string;
  /** Where it was sent from, e.g. "Site: feedback page" or "Tool: #/gears" */
  page: string;
  /** Optional design JSON, only when the sender ticks the box */
  design?: string;
  /** Honeypot field; real people leave it empty */
  honey?: string;
}

export type FeedbackResult = { ok: true } | { ok: false; error: string };

export const MAX_MESSAGE = 5000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Plain-language problems with the form, or [] when it can be sent. */
export function feedbackProblems(f: Pick<FeedbackInput, 'message' | 'email'>): string[] {
  const out: string[] = [];
  const m = f.message.trim();
  if (m.length < 3) out.push('Write a short message first.');
  if (m.length > MAX_MESSAGE) out.push(`Keep the message under ${MAX_MESSAGE} characters.`);
  const e = (f.email ?? '').trim();
  if (e && !EMAIL_RE.test(e))
    out.push('That email address doesn’t look complete. Leave it blank if you prefer.');
  return out;
}

export async function sendFeedback(f: FeedbackInput): Promise<FeedbackResult> {
  if (f.honey) return { ok: true }; // a bot filled the hidden field: drop it quietly
  const problems = feedbackProblems(f);
  if (problems.length) return { ok: false, error: problems.join(' ') };
  const to = config.FEEDBACK_EMAIL.trim();
  if (!to) return { ok: false, error: 'Feedback is not set up on this copy of the site.' };
  const email = (f.email ?? '').trim();
  const body: Record<string, string> = {
    _subject: `${config.productName} feedback${f.topic ? `: ${f.topic}` : ''}`,
    _template: 'table',
    _captcha: 'false',
    Topic: f.topic ?? '',
    Message: f.message.trim(),
    'Sent from': f.page,
    'Reply to': email || '(not given)',
  };
  if (email) body.email = email; // FormSubmit uses this field as Reply-To
  if (f.design) body['Design JSON'] = f.design.slice(0, 20000);
  try {
    const r = await fetch(`https://formsubmit.co/ajax/${encodeURIComponent(to)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
    });
    const j = (await r.json().catch(() => ({}))) as { success?: string | boolean };
    if (r.ok && (j.success === true || j.success === 'true')) return { ok: true };
  } catch {
    /* network error: fall through */
  }
  return {
    ok: false,
    error: `It didn’t send. Check your connection and try again, or open an issue at ${config.repoUrl}/issues.`,
  };
}
