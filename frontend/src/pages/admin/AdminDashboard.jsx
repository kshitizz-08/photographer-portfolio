/**
 * pages/admin/AdminDashboard.jsx
 * ─────────────────────────────────────────────────────────────────────────────
 * Photographer Studio Overview Dashboard.
 * Displays real-time database counts, quick management links, recent inquiries,
 * and portfolio overview.
 */

import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  Images,
  FolderOpen,
  Sparkles,
  Inbox,
  Plus,
  ArrowRight,
  Clock,
  Mail,
  Phone,
  CheckCircle2,
  Calendar,
  ExternalLink,
  Star
} from "lucide-react";
import SafeImage from "../../components/common/SafeImage";
import { useAuth } from "../../context/AuthContext";
import { getAdminStats } from "../../services/api";

export default function AdminDashboard() {
  const { photographer } = useAuth();
  const [statsData, setStatsData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchStats = async () => {
    try {
      setLoading(true);
      const res = await getAdminStats();
      if (res.success) {
        setStatsData(res);
      }
    } catch (err) {
      console.error("Dashboard stats error:", err);
      setError("Failed to load dashboard analytics. Please refresh.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  const stats = statsData?.stats;
  const recentInquiries = statsData?.recentInquiries || [];
  const recentPhotos = statsData?.recentPhotos || [];

  return (
    <div className="space-y-8">
      {/* ── Greeting & Header ─────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[var(--admin-border)]">
        <div>
          <span className="text-xs uppercase tracking-widest text-[var(--accent-text)] font-semibold">
            Executive Studio Overview
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[var(--text-primary)] mt-1">
            Welcome, {photographer?.name || "Photographer"}
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            Manage your fine art portfolio, galleries, investment packages, and client leads.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            to="/admin/portfolio"
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#C4A882] hover:bg-[#a8895f] text-[#0A0A0A] font-semibold text-xs tracking-wider uppercase rounded-md transition-all shadow-md shadow-[#C4A882]/10"
          >
            <Plus size={16} />
            Add Photograph
          </Link>
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-2 border border-[var(--admin-border)] hover:border-[#C4A882] text-xs text-[var(--text-primary)] rounded-md transition-colors"
          >
            <ExternalLink size={14} />
            Live Site
          </a>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/50 text-red-700 dark:text-red-300 text-sm">
          {error}
        </div>
      )}

      {/* ── Metric Cards ─────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Photos Card */}
        <div className="p-5 rounded-xl bg-[var(--admin-surface)] border border-[var(--admin-border)] hover:border-[#C4A882]/50 transition-all relative overflow-hidden group shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs uppercase tracking-wider text-[var(--text-muted)] font-medium">
              Portfolio Photos
            </span>
            <div className="p-2 rounded-lg bg-[#C4A882]/15 text-[var(--accent-text)]">
              <Images size={18} />
            </div>
          </div>
          <div className="mt-4 flex items-baseline gap-2">
            <span className="font-serif text-3xl font-bold text-[var(--text-primary)]">
              {loading ? "…" : stats?.photos?.total ?? 0}
            </span>
            <span className="text-xs text-[var(--text-faint)]">total in archive</span>
          </div>
          <div className="mt-3 pt-3 border-t border-[var(--admin-border-subtle)] flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>{stats?.photos?.published ?? 0} published</span>
            <span className="text-[var(--accent-text)]">{stats?.photos?.featured ?? 0} featured</span>
          </div>
        </div>

        {/* Galleries Card */}
        <div className="p-5 rounded-xl bg-[var(--admin-surface)] border border-[var(--admin-border)] hover:border-[#C4A882]/50 transition-all relative overflow-hidden group shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs uppercase tracking-wider text-[var(--text-muted)] font-medium">
              Galleries
            </span>
            <div className="p-2 rounded-lg bg-[#C4A882]/15 text-[var(--accent-text)]">
              <FolderOpen size={18} />
            </div>
          </div>
          <div className="mt-4 flex items-baseline gap-2">
            <span className="font-serif text-3xl font-bold text-[var(--text-primary)]">
              {loading ? "…" : stats?.galleries?.total ?? 0}
            </span>
            <span className="text-xs text-[var(--text-faint)]">collections</span>
          </div>
          <div className="mt-3 pt-3 border-t border-[var(--admin-border-subtle)] flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>{stats?.galleries?.published ?? 0} live collections</span>
            <Link to="/admin/galleries" className="hover:text-[var(--accent-text)] transition-colors">
              Manage →
            </Link>
          </div>
        </div>

        {/* Services Card */}
        <div className="p-5 rounded-xl bg-[var(--admin-surface)] border border-[var(--admin-border)] hover:border-[#C4A882]/50 transition-all relative overflow-hidden group shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs uppercase tracking-wider text-[var(--text-muted)] font-medium">
              Services & Packages
            </span>
            <div className="p-2 rounded-lg bg-[#C4A882]/15 text-[var(--accent-text)]">
              <Sparkles size={18} />
            </div>
          </div>
          <div className="mt-4 flex items-baseline gap-2">
            <span className="font-serif text-3xl font-bold text-[var(--text-primary)]">
              {loading ? "…" : stats?.services?.total ?? 0}
            </span>
            <span className="text-xs text-[var(--text-faint)]">offerings</span>
          </div>
          <div className="mt-3 pt-3 border-t border-[var(--admin-border-subtle)] flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>{stats?.services?.published ?? 0} active packages</span>
            <Link to="/admin/services" className="hover:text-[var(--accent-text)] transition-colors">
              Edit →
            </Link>
          </div>
        </div>

        {/* Inquiries Card */}
        <div className="p-5 rounded-xl bg-[var(--admin-surface)] border border-[var(--admin-border)] hover:border-[#C4A882]/50 transition-all relative overflow-hidden group shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs uppercase tracking-wider text-[var(--text-muted)] font-medium">
              Client Inquiries
            </span>
            <div className="p-2 rounded-lg bg-[#C4A882]/15 text-[var(--accent-text)]">
              <Inbox size={18} />
            </div>
          </div>
          <div className="mt-4 flex items-baseline gap-2">
            <span className="font-serif text-3xl font-bold text-[var(--text-primary)]">
              {loading ? "…" : stats?.inquiries?.total ?? 0}
            </span>
            {stats?.inquiries?.new > 0 ? (
              <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-[#C4A882] text-[#0A0A0A]">
                {stats.inquiries.new} New
              </span>
            ) : (
              <span className="text-xs text-[var(--text-faint)]">all reviewed</span>
            )}
          </div>
          <div className="mt-3 pt-3 border-t border-[var(--admin-border-subtle)] flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span className="text-emerald-600 dark:text-emerald-400">Database connected</span>
            <Link to="/admin/inquiries" className="hover:text-[var(--accent-text)] transition-colors">
              Open Inbox →
            </Link>
          </div>
        </div>
      </div>

      {/* ── Content Grid: Recent Inquiries & Recent Photos ─────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Recent Client Inquiries (2 cols) */}
        <div className="lg:col-span-2 p-6 rounded-xl bg-[var(--admin-surface)] border border-[var(--admin-border)] flex flex-col justify-between shadow-sm">
          <div>
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-[var(--admin-border-subtle)]">
              <div className="flex items-center gap-2">
                <Inbox size={18} className="text-[var(--accent-text)]" />
                <h2 className="font-serif text-lg font-bold text-[var(--text-primary)]">
                  Recent Client Inquiries
                </h2>
              </div>
              <Link
                to="/admin/inquiries"
                className="text-xs text-[var(--accent-text)] hover:underline flex items-center gap-1"
              >
                View all ({stats?.inquiries?.total ?? 0})
                <ArrowRight size={13} />
              </Link>
            </div>

            {loading ? (
              <div className="py-12 text-center text-sm text-[var(--text-faint)]">
                Loading inquiries from MongoDB…
              </div>
            ) : recentInquiries.length === 0 ? (
              <div className="py-12 text-center text-sm text-[var(--text-faint)]">
                No client inquiries recorded yet. Test submissions from the public Contact page will appear here.
              </div>
            ) : (
              <div className="divide-y divide-[var(--admin-border-subtle)]">
                {recentInquiries.map((inq) => {
                  const statusColors = {
                    new: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
                    read: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30",
                    replied: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
                    booked: "bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/30",
                    archived: "bg-stone-500/15 text-stone-700 dark:text-stone-300 border-stone-500/30",
                  };
                  return (
                    <div
                      key={inq._id}
                      className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[var(--admin-hover)] px-2 rounded-lg transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-sm text-[var(--text-primary)] truncate">
                            {inq.name}
                          </span>
                          <span
                            className={`text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                              statusColors[inq.status] || "bg-stone-500/15 text-stone-600 dark:text-stone-300"
                            }`}
                          >
                            {inq.status}
                          </span>
                        </div>
                        <div className="flex items-center gap-4 text-xs text-[var(--text-subtle)] mt-1 flex-wrap">
                          <span>{inq.shootType || "Session"}</span>
                          {inq.preferredDate && (
                            <span className="flex items-center gap-1">
                              <Calendar size={12} />
                              {inq.preferredDate}
                            </span>
                          )}
                          <span className="text-[var(--text-faint)] truncate">{inq.email}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <a
                          href={`mailto:${inq.email}?subject=${encodeURIComponent(`${photographer?.name ?? "Photography"} - Regarding your ${inq.shootType || "shoot"} inquiry`)}`}
                          className="p-1.5 rounded bg-[var(--admin-surface-nested)] hover:bg-[var(--admin-hover)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
                          title="Send Email"
                        >
                          <Mail size={14} />
                        </a>
                        <Link
                          to="/admin/inquiries"
                          className="px-2.5 py-1 text-xs border border-[var(--admin-border)] hover:border-[#C4A882] text-[var(--accent-text)] rounded transition-colors"
                        >
                          Details
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Quick Studio Actions & Portfolio Preview */}
        <div className="space-y-6">
          {/* Quick Actions Card */}
          <div className="p-6 rounded-xl bg-[var(--admin-surface)] border border-[var(--admin-border)] shadow-sm">
            <h3 className="font-serif text-base font-bold text-[var(--text-primary)] mb-3 pb-2 border-b border-[var(--admin-border-subtle)]">
              Quick Shortcuts
            </h3>
            <div className="space-y-2">
              <Link
                to="/admin/portfolio"
                className="flex items-center justify-between p-2.5 rounded-lg bg-[var(--admin-surface-nested)] hover:bg-[var(--admin-hover)] text-sm text-[var(--text-primary)] hover:text-[var(--accent-text)] transition-all"
              >
                <div className="flex items-center gap-2.5">
                  <Images size={16} className="text-[var(--accent-text)]" />
                  <span>Manage Portfolio</span>
                </div>
                <ArrowRight size={14} className="text-[var(--text-faint)]" />
              </Link>

              <Link
                to="/admin/galleries"
                className="flex items-center justify-between p-2.5 rounded-lg bg-[var(--admin-surface-nested)] hover:bg-[var(--admin-hover)] text-sm text-[var(--text-primary)] hover:text-[var(--accent-text)] transition-all"
              >
                <div className="flex items-center gap-2.5">
                  <FolderOpen size={16} className="text-[var(--accent-text)]" />
                  <span>Manage Galleries</span>
                </div>
                <ArrowRight size={14} className="text-[var(--text-faint)]" />
              </Link>

              <Link
                to="/admin/services"
                className="flex items-center justify-between p-2.5 rounded-lg bg-[var(--admin-surface-nested)] hover:bg-[var(--admin-hover)] text-sm text-[var(--text-primary)] hover:text-[var(--accent-text)] transition-all"
              >
                <div className="flex items-center gap-2.5">
                  <Sparkles size={16} className="text-[var(--accent-text)]" />
                  <span>Update Services</span>
                </div>
                <ArrowRight size={14} className="text-[var(--text-faint)]" />
              </Link>

              <Link
                to="/admin/settings"
                className="flex items-center justify-between p-2.5 rounded-lg bg-[var(--admin-surface-nested)] hover:bg-[var(--admin-hover)] text-sm text-[var(--text-primary)] hover:text-[var(--accent-text)] transition-all"
              >
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 size={16} className="text-[var(--accent-text)]" />
                  <span>Photographer Profile</span>
                </div>
                <ArrowRight size={14} className="text-[var(--text-faint)]" />
              </Link>
            </div>
          </div>

          {/* Recent Portfolio Additions Preview */}
          <div className="p-6 rounded-xl bg-[var(--admin-surface)] border border-[var(--admin-border)] shadow-sm">
            <div className="flex items-center justify-between mb-3 pb-2 border-b border-[var(--admin-border-subtle)]">
              <h3 className="font-serif text-base font-bold text-[var(--text-primary)]">
                Recent Uploads
              </h3>
              <Link to="/admin/portfolio" className="text-xs text-[var(--accent-text)] hover:underline">
                View all
              </Link>
            </div>

            {loading ? (
              <div className="py-6 text-center text-xs text-[var(--text-faint)]">Loading…</div>
            ) : recentPhotos.length === 0 ? (
              <div className="py-6 text-center text-xs text-[var(--text-faint)]">No photos added yet.</div>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                {recentPhotos.map((photo) => (
                  <div
                    key={photo._id}
                    className="group relative aspect-square rounded overflow-hidden bg-[var(--bg-card)]"
                    title={photo.title}
                  >
                    <SafeImage
                      src={photo.imageUrl || photo.src}
                      alt={photo.altText || photo.alt || photo.title}
                      className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
                    />
                    {photo.isFeatured && (
                      <span className="absolute top-1 right-1 p-0.5 rounded bg-black/60 text-amber-400">
                        <Star size={10} fill="currentColor" />
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
