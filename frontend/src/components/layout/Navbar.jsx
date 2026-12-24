import { useState, useEffect } from "react";
import { NavLink, Link } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { useProfile } from "../../context/ProfileContext";
import ThemeToggle from "../ui/ThemeToggle";

const NAV_LINKS = [
  { to: "/",          label: "Home"      },
  { to: "/portfolio", label: "Portfolio" },
  { to: "/services",  label: "Services"  },
  { to: "/about",     label: "About"     },
  { to: "/contact",   label: "Contact"   },
];

export default function Navbar() {
  const { profile } = useProfile();
  const [scrolled,   setScrolled]   = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Lock body scroll when mobile menu is open
  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [mobileOpen]);

  const linkClass = ({ isActive }) =>
    `text-sm tracking-widest uppercase transition-colors duration-200 ${
      isActive
        ? "text-[var(--text-primary)] border-b border-[#C4A882] pb-0.5"
        : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
    }`;

  return (
    <>
      <header
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
          scrolled
            ? "bg-[var(--bg-navbar)] backdrop-blur-sm border-b border-[var(--border-color)] py-4"
            : "bg-transparent py-6"
        }`}
      >
        <nav className="max-w-7xl mx-auto px-6 flex items-center justify-between gap-4">
          {/* Brand */}
          <Link
            to="/"
            className="font-serif text-xl text-[var(--text-primary)] tracking-wide hover:opacity-75 transition-opacity shrink-0"
          >
            {profile.name}
          </Link>

          {/* Desktop links */}
          <ul className="hidden md:flex items-center md:gap-6 lg:gap-10">
            {NAV_LINKS.map((link) => (
              <li key={link.to}>
                <NavLink to={link.to} end={link.to === "/"} className={linkClass}>
                  {link.label}
                </NavLink>
              </li>
            ))}
          </ul>

          {/* Desktop right controls: theme toggle + CTA */}
          <div className="hidden md:flex items-center gap-3 shrink-0">
            <ThemeToggle />
            <Link
              to="/contact"
              className="inline-flex items-center gap-2 text-sm tracking-widest uppercase border border-[var(--border-strong)] text-[var(--text-primary)] px-5 py-2 hover:bg-[var(--text-primary)] hover:text-[var(--bg-primary)] transition-all duration-200 whitespace-nowrap"
            >
              Book a Shoot
            </Link>
          </div>

          {/* Mobile controls: compact theme toggle + hamburger */}
          <div className="md:hidden flex items-center gap-2">
            <ThemeToggle variant="compact" />
            <button
              id="mobile-menu-toggle"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="p-1 text-[var(--text-primary)]"
            >
              {mobileOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </nav>
      </header>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 bg-[var(--bg-primary)] text-[var(--text-primary)] flex flex-col pt-24 pb-10 px-8">
          <ul className="flex flex-col gap-8 mt-4">
            {NAV_LINKS.map((link) => (
              <li key={link.to}>
                <NavLink
                  to={link.to}
                  end={link.to === "/"}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `font-serif text-3xl transition-colors ${
                      isActive
                        ? "text-[var(--text-primary)]"
                        : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    }`
                  }
                >
                  {link.label}
                </NavLink>
              </li>
            ))}
          </ul>

          <div className="mt-auto flex flex-wrap items-center justify-between gap-4 pt-6 border-t border-[var(--border-color)]">
            <Link
              to="/contact"
              onClick={() => setMobileOpen(false)}
              className="text-sm tracking-widest uppercase border border-[var(--border-strong)] text-[var(--text-primary)] px-6 py-3 hover:bg-[var(--text-primary)] hover:text-[var(--bg-primary)] transition-all duration-200"
            >
              Book a Shoot
            </Link>
            <ThemeToggle showLabels />
          </div>
        </div>
      )}
    </>
  );
}
