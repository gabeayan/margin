import { useEffect, useId, useRef, useState } from 'react';
import { countEvent } from '../../../../shared/analytics';
import {
  FEEDBACK_TOPICS,
  MAX_MESSAGE,
  feedbackProblems,
  sendFeedback,
} from '../../../../shared/feedback';
import { useStore } from '../state/store';

/** Feedback form in a modal dialog. Sends without leaving the tool (shared/feedback.ts). */
export function FeedbackDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { design } = useStore();
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [topic, setTopic] = useState<string>(FEEDBACK_TOPICS[0]);
  const [message, setMessage] = useState('');
  const [email, setEmail] = useState('');
  const [attach, setAttach] = useState(false);
  const [honey, setHoney] = useState('');
  const [state, setState] = useState<{
    kind: 'idle' | 'sending' | 'sent' | 'error';
    text: string;
    mailto?: string;
  }>({ kind: 'idle', text: '' });

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      setState({ kind: 'idle', text: '' });
      d.showModal();
    } else if (!open && d.open) d.close();
  }, [open]);

  const submit = async () => {
    const problems = feedbackProblems({ message, email });
    if (problems.length) return setState({ kind: 'error', text: problems.join(' ') });
    setState({ kind: 'sending', text: 'Sending…' });
    const r = await sendFeedback({
      message,
      email,
      topic,
      honey,
      page: `Tool: ${window.location.hash || '#/'}`,
      design: attach ? JSON.stringify(design) : undefined,
    });
    if (r.ok) {
      countEvent('ev-feedback');
      setMessage('');
      setAttach(false);
      setState({ kind: 'sent', text: 'Sent. Thank you.' });
    } else setState({ kind: 'error', text: r.error, mailto: r.mailto });
  };

  return (
    <dialog
      ref={ref}
      className="fb-dialog"
      aria-labelledby={`${id}-h`}
      onClose={onClose}
      data-testid="feedback-dialog"
    >
      <form
        method="dialog"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
        noValidate
      >
        <div className="fb-head">
          <h2 id={`${id}-h`}>Send feedback</h2>
          <button type="button" className="btn ghost" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        <p className="help">Goes straight to the person who builds Margin.</p>
        <div className="field">
          <label htmlFor={`${id}-t`}>What’s it about?</label>
          <select id={`${id}-t`} value={topic} onChange={(e) => setTopic(e.target.value)}>
            {FEEDBACK_TOPICS.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor={`${id}-m`}>Message</label>
          <textarea
            id={`${id}-m`}
            rows={6}
            maxLength={MAX_MESSAGE}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            data-testid="fb-message"
          />
        </div>
        <div className="field">
          <label htmlFor={`${id}-e`}>
            Your email <span className="opt">(optional)</span>
          </label>
          <input
            id={`${id}-e`}
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-describedby={`${id}-eh`}
            data-testid="fb-email"
          />
          <p className="help" id={`${id}-eh`}>
            Only if you’re happy to be asked a follow-up question.
          </p>
        </div>
        <div className="fb-attach">
          <input
            id={`${id}-a`}
            type="checkbox"
            checked={attach}
            onChange={(e) => setAttach(e.target.checked)}
          />
          <label htmlFor={`${id}-a`}>Attach my current design (“{design.name}”)</label>
        </div>
        <div className="hp" aria-hidden="true">
          <label htmlFor={`${id}-hp`}>Leave this empty</label>
          <input
            id={`${id}-hp`}
            tabIndex={-1}
            autoComplete="off"
            value={honey}
            onChange={(e) => setHoney(e.target.value)}
          />
        </div>
        <div className="fb-actions">
          <button
            type="submit"
            className="btn primary"
            disabled={state.kind === 'sending'}
            data-testid="fb-send"
          >
            Send
          </button>
          <p
            className={`fb-status ${state.kind === 'error' ? 'bad' : state.kind === 'sent' ? 'good' : ''}`}
            role="status"
            aria-live="polite"
            data-testid="fb-status"
          >
            {state.text}
            {state.mailto && (
              <>
                {' '}
                <a href={state.mailto} data-testid="fb-mailto">
                  Open a prefilled email
                </a>
              </>
            )}
          </p>
        </div>
      </form>
    </dialog>
  );
}
