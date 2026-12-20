import { StrictMode, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { CUSTOMS_URL, REPO_URL } from "./copy";
import { Home } from "./Home";
import { Evidence, Report } from "./Pages";
import "./styles.css";

// Three routes, chosen by path on load. Links between them are full page
// loads: the app is small, and it keeps routing out of the code entirely.
function App() {
  const path = location.pathname;
  const page = path.startsWith("/r/") ? <Report /> : path === "/evidence" ? <Evidence /> : <Home />;
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Nav path={path} />
      <main id="main">{page}</main>
      <Footer />
    </>
  );
}

const NAV_LINKS = [
  { href: "/#how", label: "How it works" },
  { href: "/#customs", label: "Customs" },
  { href: "/evidence", label: "Evidence" },
  { href: "/#try", label: "Try a test VIN" },
];

function Nav({ path }: { path: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setIsOpen(false);
      button.current?.focus();
    };
    const onHash = () => setIsOpen(false);
    addEventListener("keydown", onKey);
    addEventListener("hashchange", onHash);
    return () => {
      removeEventListener("keydown", onKey);
      removeEventListener("hashchange", onHash);
    };
  }, [isOpen]);

  const links = NAV_LINKS.map((link) => (
    <a key={link.href} href={link.href} aria-current={link.href === path ? "page" : undefined} onClick={() => setIsOpen(false)}>
      {link.label}
    </a>
  ));

  return (
    <header className="nav">
      <div className="wrap">
        <a className="brand" href="/">
          <BrandMark />
          Tokunbo Check
        </a>
        <nav className="nav-links" aria-label="Main">
          {links}
        </nav>
        <button
          ref={button}
          type="button"
          className="menu-button"
          aria-expanded={isOpen}
          aria-controls="menu"
          aria-label={isOpen ? "Close menu" : "Open menu"}
          onClick={() => setIsOpen(!isOpen)}
        >
          <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true" stroke="currentColor" strokeWidth="2.2">
            {isOpen ? <path d="M4 4l14 14M18 4 4 18" /> : <path d="M2 6h18M2 11h18M2 16h18" />}
          </svg>
        </button>
      </div>
      {isOpen && (
        <nav className="menu" id="menu" aria-label="Main">
          <div className="wrap">{links}</div>
        </nav>
      )}
    </header>
  );
}

function BrandMark() {
  return (
    <svg className="brand-mark" viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" fill="var(--ink)" />
      <rect x="5" y="11" width="22" height="10" fill="none" stroke="var(--paper)" strokeWidth="2" />
      <rect x="14" y="11" width="4" height="10" fill="var(--signal)" />
    </svg>
  );
}

function External({ href, children }: { href: string; children: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
      <span aria-hidden="true">&nbsp;↗</span>
      <span className="visually-hidden"> (opens in a new tab)</span>
    </a>
  );
}

function Footer() {
  return (
    <footer className="footer">
      <div className="wrap">
        <div className="footer-grid">
          <div className="footer-brand">
            <a className="brand" href="/">
              <BrandMark />
              Tokunbo Check
            </a>
            <p>A free VIN check for used and tokunbo cars in Nigeria, run before any deposit. No sign-up, nothing saved.</p>
          </div>
          <div>
            <h2>Check</h2>
            <ul>
              <li>
                <a href="/#check">Check a VIN</a>
              </li>
              <li>
                <a href="/#try">Test VINs</a>
              </li>
              <li>
                <a href="/evidence">Evidence</a>
              </li>
            </ul>
          </div>
          <div>
            <h2>Sources</h2>
            <ul>
              <li>
                <External href="https://vpic.nhtsa.dot.gov/api/">NHTSA vPIC</External>
              </li>
              <li>
                <External href="https://www.nhtsa.gov/recalls">NHTSA Recalls</External>
              </li>
              <li>
                <External href={CUSTOMS_URL}>Customs VIN check</External>
              </li>
            </ul>
          </div>
          <div>
            <h2>Project</h2>
            <ul>
              <li>
                <External href={REPO_URL}>Source code</External>
              </li>
              <li>
                <External href={`${REPO_URL}#scope`}>What it cannot check</External>
              </li>
              <li>
                <External href="https://www.zura.com.ng/hackathon">Zura Hack</External>
              </li>
            </ul>
          </div>
        </div>
        <div className="footer-bottom">
          <p>Built for Zura Hack: Beta Edition. Not affiliated with the Nigeria Customs Service or NHTSA.</p>
          <a href="#main">Back to top</a>
        </div>
      </div>
    </footer>
  );
}

const root = document.getElementById("root");
if (root === null) throw new Error("index.html is missing #root");
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
