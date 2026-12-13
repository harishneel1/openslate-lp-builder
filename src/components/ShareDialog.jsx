import { useEffect, useRef } from 'react';
import { Check, Copy, Mail, X } from 'lucide-react';
import { useCopy } from '../screens/OfferingsHome';
import { whatsappShareHref } from '../utils/whatsapp';
import './ShareDialog.css';

// ------------------------------------------------------------
// Share pop-up, like YouTube's: what's being shared, a row of apps, then
// the link with Copy. The browser's own <dialog> (as ConfirmDialog), so it
// dims the page, keeps the keyboard inside, and closes on Escape, ✕ or a
// click outside.
//
//   Share webinar                                   ✕
//   Fix the Vasthu mistakes that block money…
//   Mon 9 Nov, 7:00 pm IST · Free
//
//    (●)
//   WhatsApp
//
//   [ localhost:5173/fix-the-vasthu-mistakes | Copy ]
//
// WhatsApp and Email. By default each opens its own picker (WhatsApp's
// chats, a blank email); a 1:1 call sends straight to its one student.
//
// heading: the pop-up's title ('Share webinar')
// name: what's being shared; meta: one line under it (date · price), optional
// url: the link to share; message: the text the apps get (with the link in it)
// note: a line under the link, optional ('No login needed to join.')
// whatsapp: a ready wa.me link to one person, optional (else WhatsApp's picker)
// email: { to, bcc, subject }, optional; null hides Email (nobody to send to)
// onClose()
// ------------------------------------------------------------

// WhatsApp's mark (Tabler's brand-whatsapp, MIT), white on its green circle
function WhatsAppGlyph({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 21l1.65-3.8a9 9 0 1 1 3.4 2.9l-5.05 .9" />
      <path d="M9 10a.5 .5 0 0 0 1 0V9a.5 .5 0 0 0-1 0v1a5 5 0 0 0 5 5h1a.5 .5 0 0 0 0-1h-1a.5 .5 0 0 0 0 1" />
    </svg>
  );
}

const MailGlyph = ({ size = 26 }) => <Mail size={size} aria-hidden="true" />;

function mailtoHref({ to = '', bcc = [], subject = '' } = {}, message) {
  const query = [
    bcc.length > 0 && `bcc=${encodeURIComponent(bcc.join(','))}`,
    subject && `subject=${encodeURIComponent(subject)}`,
    `body=${encodeURIComponent(String(message ?? ''))}`,
  ].filter(Boolean);
  return `mailto:${encodeURIComponent(to).replace(/%40/g, '@')}?${query.join('&')}`;
}

export default function ShareDialog({ heading = 'Share', name, meta = null, url, message, note = null, whatsapp = null, email, onClose }) {
  const apps = [
    { id: 'whatsapp', label: 'WhatsApp', icon: WhatsAppGlyph, href: whatsapp ?? whatsappShareHref(message), external: true },
    email !== null && { id: 'email', label: 'Email', icon: MailGlyph, href: mailtoHref({ subject: name, ...email }, message) },
  ].filter(Boolean);
  const ref = useRef(null);
  const [copy, copyLink] = useCopy();
  const copied = copy === 'copied';
  const shown = url.replace(/^https?:\/\//, '');

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.open && dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className="share-dialog"
      aria-labelledby="share-dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => e.target === ref.current && onClose()}
    >
      <div className="share-dialog__head">
        <h2 className="share-dialog__title" id="share-dialog-title">
          {heading}
        </h2>
        <button type="button" className="share-dialog__close" onClick={onClose} aria-label="Close">
          <X size={20} aria-hidden="true" />
        </button>
      </div>

      <div className="share-dialog__what">
        <p className="share-dialog__name">{name}</p>
        {meta && <p className="share-dialog__meta">{meta}</p>}
      </div>

      <ul className="share-dialog__apps" aria-label="Share to">
        {apps.map(({ id, label, icon: Icon, href, external }) => (
          <li key={id}>
            <a
              className={`share-dialog__app share-dialog__app--${id}`}
              href={href}
              {...(external ? { target: '_blank', rel: 'noopener' } : {})}
              aria-label={external ? `Share on ${label} (opens in a new tab)` : `Share by ${label}`}
            >
              <span className="share-dialog__app-icon" aria-hidden="true">
                <Icon size={26} />
              </span>
              <span className="share-dialog__app-label">{label}</span>
            </a>
          </li>
        ))}
      </ul>

      <div className="share-dialog__link" role="group" aria-label="Link">
        <span className="share-dialog__url" title={url}>
          {shown}
        </span>
        <button
          type="button"
          className={`share-dialog__copy ${copied ? 'share-dialog__copy--done' : ''}`}
          onClick={() => copyLink(url)}
          aria-label={copied ? 'Link copied' : 'Copy link'}
          autoFocus
        >
          {copied ? <Check size={15} strokeWidth={3} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      {note && <p className="share-dialog__note">{note}</p>}
      <span className="share-dialog__sr" aria-live="polite">
        {copied && 'Link copied'}
      </span>
      {copy === 'failed' && (
        <p className="share-dialog__error" role="alert">
          Couldn’t copy. Select the link and copy it yourself.
        </p>
      )}
    </dialog>
  );
}