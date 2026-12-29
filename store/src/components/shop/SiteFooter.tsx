import { EmailSignup } from "../EmailSignup";

/** Logo and email sign-up, then the owner's footer blocks, then one thin closing line. */
export function SiteFooter({ siteName, children }: { siteName: string; children: React.ReactNode }) {
  return (
    <footer className="site-footer">
      <div className="wrap foot-top">
        <a href="/" className="foot-brand" aria-label={`${siteName} home`}>
          <img src="/seed/emblem.webp" alt="" width={219} height={240} />
          {siteName === "ØWAVEOR" ? <img className="word" src="/seed/wordmark.webp" alt={siteName} width={640} height={73} /> : <span>{siteName}</span>}
        </a>
        <div className="foot-signup"><EmailSignup title="Email updates" note="New pieces, straight to your inbox." button="Sign up" /></div>
      </div>
      <div className="foot-links">{children}</div>
      <div className="wrap foot-base">
        <span>© {new Date().getFullYear()} {siteName}</span>
        <a href="#main">Back to top ↑</a>
      </div>
    </footer>
  );
}
