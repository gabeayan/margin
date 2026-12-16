/**
 * Send feedback straight to the maintainer's inbox through Web3Forms' submit endpoint
 * (DECISIONS D-019, D-025). The sender never leaves the page or opens a mail program. Their
 * email address is optional and only used as the Reply-To. Until `WEB3FORMS_KEY` is set in
 * margin.config.json, the form offers a prefilled email to `FEEDBACK_EMAIL` instead.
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

export type FeedbackResult =
  | { ok: true }
  /** `mailto` is a prefilled email the sender can use instead, when an address is configured */
  | { ok: false; error: string; mailto?: string };

export const WEB3FORMS_URL = 'https://api.web3forms.com/submit';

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

function subjectFor(f: FeedbackInput): string {
  return `${config.productName} feedback${f.topic ? `: ${f.topic}` : ''}`;
}

/** A prefilled email to the maintainer, or undefined when no address is configured. */
export function feedbackMailto(f: FeedbackInput): string | undefined {
  const to = config.FEEDBACK_EMAIL.trim();
  if (!to) return undefined;
  const lines = [f.message.trim(), '', `Sent from: ${f.page}`];
  if (f.design) lines.push('', 'Design JSON:', f.design.slice(0, 1500));
  return `mailto:${to}?subject=${encodeURIComponent(subjectFor(f))}&body=${encodeURIComponent(
    lines.join('\n'),
  )}`;
}

export async function sendFeedback(
  f: FeedbackInput,
  key: string = config.WEB3FORMS_KEY,
): Promise<FeedbackResult> {
  if (f.honey) return { ok: true }; // a bot filled the hidden field: drop it quietly
  const problems = feedbackProblems(f);
  if (problems.length) return { ok: false, error: problems.join(' ') };
  const mailto = feedbackMailto(f);
  if (!key.trim()) {
    return mailto
      ? { ok: false, error: 'Direct sending isn’t switched on yet. Email it instead:', mailto }
      : { ok: false, error: 'Feedback is not set up on this copy of the site.' };
  }
  const email = (f.email ?? '').trim();
  const body: Record<string, string | boolean> = {
    access_key: key.trim(),
    subject: subjectFor(f),
    from_name: `${config.productName} feedback form`,
    botcheck: false,
    Topic: f.topic ?? '',
    Message: f.message.trim(),
    'Sent from': f.page,
    'Reply to': email || '(not given)',
  };
  if (email) body.email = email; // Web3Forms uses this field as Reply-To
  if (f.design) body['Design JSON'] = f.design.slice(0, 20000);
  try {
    const r = await fetch(WEB3FORMS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
    });
    const j = (await r.json().catch(() => ({}))) as { success?: boolean };
    if (r.ok && j.success === true) return { ok: true };
  } catch {
    /* network error: fall through */
  }
  return {
    ok: false,
    error: mailto
      ? 'It didn’t send. Check your connection and try again, or email it instead:'
      : `It didn’t send. Check your connection and try again, or open an issue at ${config.repoUrl}/issues.`,
    mailto,
  };
}
