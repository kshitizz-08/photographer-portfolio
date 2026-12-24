import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

export default function NotFound() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center text-center px-6">
      <p className="text-xs tracking-[0.3em] uppercase text-[var(--text-muted)] mb-4">404</p>
      <h1 className="font-serif text-5xl md:text-6xl text-[var(--text-primary)] mb-6">Page Not Found</h1>
      <p className="text-[var(--text-muted)] max-w-sm mb-10">
        The page you are looking for does not exist or may have been moved.
      </p>
      <Link
        to="/"
        className="flex items-center gap-2 text-sm tracking-widest uppercase border border-[var(--border-strong)] text-[var(--text-primary)] px-7 py-3 hover:bg-[var(--text-primary)] hover:text-[var(--bg-primary)] transition-all duration-200"
      >
        <ArrowLeft size={14} /> Back to Home
      </Link>
    </main>
  );
}
