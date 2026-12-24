import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Camera, Award, Globe } from "lucide-react";
import SafeImage from "../components/common/SafeImage";
import { useProfile } from "../context/ProfileContext";
import { PHOTOGRAPHER_PORTRAIT } from "../data/sampleData";

const PHILOSOPHY = [
  {
    icon: Camera,
    title: "Documentary at Heart",
    body: "I do not direct; I observe. My role is to be present — sensitive to the light, the mood, and the story unfolding in front of me.",
  },
  {
    icon: Award,
    title: "Craft Over Quantity",
    body: "I take on a limited number of clients each year. This is not a volume business. Every client deserves my complete attention.",
  },
  {
    icon: Globe,
    title: "Available Worldwide",
    body: (loc) => `Based in ${loc || "Khadambe, Rahuri, Ahilyanagar"}, I travel wherever stories take me — from destination weddings to intimate celebrations worldwide.`,
  },
];

export default function About() {
  const { profile: p } = useProfile();
  const portrait = p.profileImage?.imageUrl || p.profileImage?.src || PHOTOGRAPHER_PORTRAIT;

  const stats = p.stats && p.stats.length > 0 ? p.stats : [
    { value: "10+", label: "Years of experience" },
    { value: "600+", label: "Sessions completed" },
    { value: "3", label: "Continents covered" },
    { value: "12", label: "Editorial features" },
  ];

  return (
    <main className="pt-32 pb-28">
      {/* ── Hero split ── */}
      <section className="max-w-7xl mx-auto px-6 mb-28" aria-labelledby="about-heading">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-16 items-center">
          {/* Portrait */}
          <div className="aspect-[3/4] overflow-hidden bg-[var(--bg-card)]">
            <SafeImage
              src={portrait}
              alt={`${p.name} — photographer`}
              loading="eager"
              fetchPriority="high"
              decoding="async"
              targetWidth={900}
              widths={[450, 900, 1400]}
              sizes="(max-width: 768px) 100vw, 50vw"
              className="w-full h-full object-cover"
            />
          </div>

          {/* Bio */}
          <div className="flex flex-col gap-6">
            <p className="text-xs tracking-[0.3em] uppercase text-[var(--text-muted)]">The Photographer</p>
            <h1 id="about-heading" className="font-serif text-5xl md:text-6xl text-[var(--text-primary)] leading-tight">
              {p.name}
            </h1>
            <div className="w-12 h-px bg-[#C4A882]" />
            <p className="text-[var(--text-muted)] leading-relaxed">
              {p.bio}
            </p>
            {p.bioExtra && (
              <p className="text-[var(--text-muted)] leading-relaxed">
                {p.bioExtra}
              </p>
            )}
            <Link
              to="/contact"
              className="self-start inline-flex items-center gap-2 bg-[var(--text-primary)] text-[var(--bg-primary)] text-xs tracking-widest uppercase px-7 py-3.5 hover:opacity-85 transition-opacity mt-2"
            >
              Get in Touch <ArrowRight size={13} />
            </Link>
          </div>
        </div>
      </section>

      {/* ── Stats ── */}
      <section className="bg-[var(--bg-secondary)] py-20 mb-28 transition-colors duration-200" aria-label="Key statistics">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-10">
            {stats.map((s, idx) => (
              <div key={idx} className="flex flex-col gap-2">
                <p className="font-serif text-5xl md:text-6xl text-[var(--text-primary)]">{s.value}</p>
                <p className="text-xs tracking-widest uppercase text-[var(--text-muted)]">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Philosophy ── */}
      <section className="max-w-7xl mx-auto px-6 mb-28" aria-labelledby="philosophy-heading">
        <div className="text-center mb-16">
          <p className="text-xs tracking-[0.3em] uppercase text-[var(--text-muted)] mb-3">Approach</p>
          <h2 id="philosophy-heading" className="font-serif text-4xl md:text-5xl text-[var(--text-primary)]">
            My Philosophy
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
          {PHILOSOPHY.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="flex flex-col gap-5 border-t border-[var(--border-color)] pt-8">
                <div className="w-10 h-10 border border-[var(--border-color)] flex items-center justify-center text-[#C4A882]">
                  <Icon size={18} />
                </div>
                <h3 className="font-serif text-2xl text-[var(--text-primary)]">{item.title}</h3>
                <p className="text-sm text-[var(--text-muted)] leading-relaxed">
                  {typeof item.body === "function" ? item.body(p.location) : item.body}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* ── Inspiring Quote ── */}
      <section className="max-w-4xl mx-auto px-6 text-center" aria-label="Photography quote">
        <div className="w-12 h-px bg-[#C4A882] mx-auto mb-10" />
        <blockquote className="font-serif text-2xl md:text-3xl text-[var(--text-primary)] italic leading-relaxed mb-6">
          &ldquo;Photography is a way of feeling, of touching, of loving. What you have caught on film is captured forever... it remembers little things, long after you have forgotten everything.&rdquo;
        </blockquote>
        <p className="text-xs tracking-widest uppercase text-[var(--text-muted)]">
          Aaron Siskind
        </p>
      </section>
    </main>
  );
}
