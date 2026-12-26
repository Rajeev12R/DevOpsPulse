import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Clock,
  GitBranch,
  LayoutDashboard,
  Menu,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  X,
  Zap,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { IncidentStatusBadge, ServiceStatusBadge, SeverityBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';

const FEATURES = [
  {
    icon: Activity,
    title: 'Real-Time Service Monitoring',
    description:
      'Independent background workers probe your HTTP/HTTPS endpoints on configurable intervals with high-resolution latency timers and strict timeouts.',
    accent: 'text-blue-400 bg-blue-500/10 border-blue-500/20',
  },
  {
    icon: ShieldAlert,
    title: 'Automated Incident Detection',
    description:
      'Consecutive failure thresholds eliminate false positives, automatically opening incidents without duplicate alerts during sustained outages.',
    accent: 'text-rose-400 bg-rose-500/10 border-rose-500/20',
  },
  {
    icon: BarChart3,
    title: 'Performance Analytics',
    description:
      'Compute check-based uptime, average and P95 response times, MTTR, MTTA, and downtime directly from persisted MongoDB telemetry.',
    accent: 'text-violet-400 bg-violet-500/10 border-violet-500/20',
  },
  {
    icon: Clock,
    title: 'Incident Lifecycle Management',
    description:
      'Track every outage from OPEN to ACKNOWLEDGED to RESOLVED with operator notes, automatic recovery detection, and full activity timelines.',
    accent: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
  },
  {
    icon: ShieldCheck,
    title: 'Service Availability Tracking',
    description:
      'Validate HTTP status codes, response body substrings, and latency thresholds—with built-in SSRF protection blocking private networks and redirects.',
    accent: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
  },
  {
    icon: LayoutDashboard,
    title: 'Centralized Monitoring Dashboard',
    description:
      'Inspect service health distribution, historical check logs, worker heartbeats, and real-time notifications from one unified workspace.',
    accent: 'text-blue-400 bg-blue-500/10 border-blue-500/20',
  },
];

const STEPS = [
  {
    step: '01',
    title: 'Add your application and health-check endpoint',
    description:
      'Register your service URL, HTTP method, expected status or body criteria, polling interval, and failure/recovery thresholds.',
    icon: Terminal,
  },
  {
    step: '02',
    title: 'DevOpsPulse continuously monitors its availability',
    description:
      'Our standalone worker acquires atomic locks, executes SSRF-guarded health checks, and records exact response times in UTC.',
    icon: Zap,
  },
  {
    step: '03',
    title: 'Detect failures, investigate incidents, and track recovery',
    description:
      'Crossed thresholds trigger incidents and alerts automatically. Acknowledge issues, inspect root causes, and auto-resolve when healthy.',
    icon: CheckCircle2,
  },
];

const PREVIEW_SERVICES = [
  { name: 'Auth Gateway API', url: 'https://auth.prod.internal/health', status: 'UP', latency: '42 ms', uptime: '99.98%' },
  { name: 'Checkout Service', url: 'https://checkout.api.io/ready', status: 'DEGRADED', latency: '618 ms', uptime: '99.41%' },
  { name: 'Billing Webhook', url: 'https://hooks.billing.io/ping', status: 'DOWN', latency: '5001 ms', uptime: '96.12%' },
];

export function LandingPage() {
  const { user } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const primaryHref = user ? '/dashboard' : '/register';
  const exploreHref = user ? '/dashboard' : '/login';

  return (
    <div className="min-h-screen bg-[#060913] text-slate-200 selection:bg-blue-500/30">
      {/* Sticky Navigation */}
      <header className="sticky top-0 z-40 border-b border-slate-800/70 bg-[#060913]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
          <Link to="/" aria-label="DevOpsPulse Home">
            <BrandLogo subtitle="Monitoring & Incidents" />
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-xs font-medium text-slate-400">
            <a href="#preview" className="hover:text-slate-100 transition-colors">
              Product
            </a>
            <a href="#features" className="hover:text-slate-100 transition-colors">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-slate-100 transition-colors">
              How It Works
            </a>
            <a href="#architecture" className="hover:text-slate-100 transition-colors">
              Architecture
            </a>
          </nav>

          <div className="hidden md:flex items-center gap-3">
            {user ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-500"
              >
                Open Dashboard
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-lg px-3.5 py-2 text-xs font-medium text-slate-300 transition-colors hover:text-white"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white shadow-sm shadow-blue-600/20 transition-colors hover:bg-blue-500"
                >
                  Get Started
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="md:hidden rounded-lg border border-slate-800 p-2 text-slate-300 hover:bg-slate-800"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-slate-800/70 bg-[#0b1120] px-4 py-4 md:hidden space-y-3">
            <div className="flex flex-col gap-2 text-xs font-medium text-slate-300">
              <a href="#preview" onClick={() => setMobileMenuOpen(false)} className="py-1.5">
                Product
              </a>
              <a href="#features" onClick={() => setMobileMenuOpen(false)} className="py-1.5">
                Features
              </a>
              <a href="#how-it-works" onClick={() => setMobileMenuOpen(false)} className="py-1.5">
                How It Works
              </a>
              <a href="#architecture" onClick={() => setMobileMenuOpen(false)} className="py-1.5">
                Architecture
              </a>
            </div>
            <div className="flex flex-col gap-2 pt-2 border-t border-slate-800">
              <Link
                to="/login"
                className="rounded-lg border border-slate-700 px-4 py-2 text-center text-xs font-medium text-slate-200"
              >
                Sign In
              </Link>
              <Link
                to={primaryHref}
                className="rounded-lg bg-blue-600 px-4 py-2 text-center text-xs font-medium text-white"
              >
                {user ? 'Open Dashboard' : 'Get Started'}
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-800/60">
        <div
          className="pointer-events-none absolute inset-x-0 -top-40 h-96 opacity-30 blur-3xl"
          style={{
            background:
              'radial-gradient(ellipse 60% 50% at 50% 20%, rgba(59,130,246,0.35), rgba(139,92,246,0.15), transparent)',
          }}
        />

        <div className="relative mx-auto max-w-7xl px-4 pt-16 pb-20 sm:px-6 lg:px-8 lg:pt-24 lg:pb-24">
          <div className="mx-auto max-w-3xl text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-500/25 bg-blue-500/10 px-3 py-1 text-[11px] font-medium text-blue-300 mb-6">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Service Health Monitoring &amp; Incident Management
            </div>

            <h1 className="text-3xl font-bold tracking-tight text-slate-50 sm:text-5xl lg:text-[54px] lg:leading-[1.1]">
              Know When Your Services Go Down.{' '}
              <span className="text-blue-400">Before Your Users Do.</span>
            </h1>

            <p className="mx-auto mt-5 max-w-2xl text-sm text-slate-400 sm:text-base leading-relaxed">
              Monitor your applications, detect outages, track incidents, and understand service
              reliability — all from one simple dashboard.
            </p>

            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link
                to={primaryHref}
                className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-lg bg-blue-600 px-6 py-3 text-sm font-medium text-white shadow-lg shadow-blue-600/20 transition-all hover:bg-blue-500"
              >
                Start Monitoring
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to={exploreHref}
                className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-lg border border-slate-700/80 bg-[#0b1120] px-6 py-3 text-sm font-medium text-slate-200 transition-colors hover:border-slate-600 hover:bg-slate-800/70"
              >
                Explore Dashboard
              </Link>
            </div>
          </div>

          {/* Product Preview Window */}
          <div id="preview" className="mt-14 scroll-mt-24">
            <div className="rounded-2xl border border-slate-800/90 bg-[#0b1120] shadow-2xl shadow-black/60 overflow-hidden">
              {/* Browser Chrome */}
              <div className="flex items-center justify-between border-b border-slate-800/80 bg-[#080d1a] px-4 py-2.5">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-slate-700" />
                  <span className="h-2.5 w-2.5 rounded-full bg-slate-700" />
                  <span className="h-2.5 w-2.5 rounded-full bg-slate-700" />
                </div>
                <span className="text-[11px] font-mono text-slate-500">
                  Product Preview · DevOpsPulse Operations Overview
                </span>
                <span className="inline-flex items-center gap-1.5 text-[11px] text-emerald-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  Worker Active
                </span>
              </div>

              <div className="p-5 sm:p-6 space-y-5">
                {/* Preview KPI Row */}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-xl border border-slate-800/80 bg-[#060913] p-3.5">
                    <p className="text-[11px] text-slate-500">Monitored Services</p>
                    <p className="mt-1 text-xl font-semibold text-slate-100 tabular-nums">12</p>
                    <p className="text-[11px] text-emerald-400 mt-0.5">10 up · 1 degraded · 1 down</p>
                  </div>
                  <div className="rounded-xl border border-slate-800/80 bg-[#060913] p-3.5">
                    <p className="text-[11px] text-slate-500">Check-Based Uptime</p>
                    <p className="mt-1 text-xl font-semibold text-slate-100 tabular-nums">99.64%</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">24h UTC window</p>
                  </div>
                  <div className="rounded-xl border border-slate-800/80 bg-[#060913] p-3.5">
                    <p className="text-[11px] text-slate-500">P95 Response Time</p>
                    <p className="mt-1 text-xl font-semibold text-violet-300 tabular-nums">184 ms</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">Avg: 68 ms</p>
                  </div>
                  <div className="rounded-xl border border-slate-800/80 bg-[#060913] p-3.5">
                    <p className="text-[11px] text-slate-500">Active Incidents</p>
                    <p className="mt-1 text-xl font-semibold text-rose-400 tabular-nums">1</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">MTTR: 6m 20s</p>
                  </div>
                </div>

                {/* Preview Split: Response Trend + Service Status & Incident */}
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                  {/* Latency Sparkline Card */}
                  <div className="lg:col-span-5 rounded-xl border border-slate-800/80 bg-[#060913] p-4 flex flex-col justify-between">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs font-semibold text-slate-200">Response Time Trend</p>
                        <p className="text-[11px] text-slate-500">High-resolution worker telemetry</p>
                      </div>
                      <span className="rounded-md bg-violet-500/10 border border-violet-500/20 px-2 py-0.5 text-[11px] text-violet-300">
                        24h
                      </span>
                    </div>
                    <svg viewBox="0 0 360 110" className="mt-4 w-full h-28 overflow-visible" aria-hidden="true">
                      <defs>
                        <linearGradient id="previewArea" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.35" />
                          <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
                        </linearGradient>
                      </defs>
                      <path
                        d="M0 78 L30 72 L60 75 L90 64 L120 68 L150 58 L180 62 L210 34 L240 52 L270 59 L300 54 L330 48 L360 46 L360 110 L0 110 Z"
                        fill="url(#previewArea)"
                      />
                      <path
                        d="M0 78 L30 72 L60 75 L90 64 L120 68 L150 58 L180 62 L210 34 L240 52 L270 59 L300 54 L330 48 L360 46"
                        fill="none"
                        stroke="#3b82f6"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                    <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                      <span>00:00 UTC</span>
                      <span>12:00 UTC</span>
                      <span>Now</span>
                    </div>
                  </div>

                  {/* Services & Incidents Preview */}
                  <div className="lg:col-span-7 space-y-3">
                    <div className="rounded-xl border border-slate-800/80 bg-[#060913] p-4">
                      <p className="text-xs font-semibold text-slate-200 mb-3">Service Health Status</p>
                      <div className="divide-y divide-slate-800/70">
                        {PREVIEW_SERVICES.map((svc) => (
                          <div key={svc.name} className="flex items-center justify-between py-2 text-xs">
                            <div className="min-w-0 pr-3">
                              <p className="font-medium text-slate-200 truncate">{svc.name}</p>
                              <p className="text-[11px] font-mono text-slate-500 truncate">{svc.url}</p>
                            </div>
                            <div className="flex items-center gap-3 shrink-0">
                              <span className="hidden sm:inline text-[11px] text-slate-400 tabular-nums">
                                {svc.latency}
                              </span>
                              <ServiceStatusBadge status={svc.status} />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-rose-900/50 bg-rose-950/20 px-4 py-3 text-xs">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] text-rose-300">INC-20261226-A4F1</span>
                          <SeverityBadge severity="CRITICAL" />
                          <IncidentStatusBadge status="OPEN" />
                        </div>
                        <p className="text-slate-200 font-medium mt-1 truncate">
                          Billing Webhook is DOWN — Request timed out after 5000ms
                        </p>
                      </div>
                      <span className="text-[11px] text-slate-400 shrink-0">Auto-detected</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-20 sm:py-24 border-b border-slate-800/60 scroll-mt-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-400">Capabilities</p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-100 sm:text-3xl">
              Built for deterministic reliability engineering
            </h2>
            <p className="mt-3 text-sm text-slate-400 leading-relaxed">
              Every check, state transition, and metric is backed by persisted telemetry and strict
              concurrency invariants.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, description, accent }) => (
              <div
                key={title}
                className="group rounded-xl border border-slate-800/80 bg-[#0b1120] p-6 transition-colors hover:border-slate-700"
              >
                <div className={`inline-flex rounded-lg border p-2.5 ${accent}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-sm font-semibold text-slate-100">{title}</h3>
                <p className="mt-2 text-xs text-slate-400 leading-relaxed">{description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-20 sm:py-24 border-b border-slate-800/60 scroll-mt-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto">
            <p className="text-xs font-semibold uppercase tracking-wider text-violet-400">Workflow</p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-100 sm:text-3xl">
              From endpoint registration to automated recovery
            </h2>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-3">
            {STEPS.map(({ step, title, description, icon: Icon }) => (
              <div
                key={step}
                className="relative rounded-xl border border-slate-800/80 bg-[#0b1120] p-6"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-semibold text-blue-400">STEP {step}</span>
                  <div className="rounded-lg border border-slate-800 bg-[#060913] p-2 text-slate-300">
                    <Icon className="h-4 w-4" />
                  </div>
                </div>
                <h3 className="mt-4 text-sm font-semibold text-slate-100 leading-snug">{title}</h3>
                <p className="mt-2 text-xs text-slate-400 leading-relaxed">{description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Architecture Highlights */}
      <section id="architecture" className="py-16 border-b border-slate-800/60 scroll-mt-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-slate-800/80 bg-[#0b1120] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="max-w-xl">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-blue-400">
                <GitBranch className="h-4 w-4" />
                Production-Grade Architecture
              </div>
              <h3 className="mt-2 text-lg font-semibold text-slate-100">
                Decoupled API, standalone worker, and SSRF-hardened execution
              </h3>
              <p className="mt-2 text-xs text-slate-400 leading-relaxed">
                Built on React, Tailwind CSS, Node.js, Express, and MongoDB with atomic service
                locks, partial unique incident indexes, and aggregation-driven analytics.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs shrink-0">
              <div className="rounded-lg border border-slate-800 bg-[#060913] px-4 py-3">
                <span className="text-slate-500 block">Worker Locking</span>
                <span className="font-semibold text-slate-200">Atomic Lease</span>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#060913] px-4 py-3">
                <span className="text-slate-500 block">SSRF Defense</span>
                <span className="font-semibold text-slate-200">DNS + IPv4/v6</span>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#060913] px-4 py-3">
                <span className="text-slate-500 block">Incident Guard</span>
                <span className="font-semibold text-slate-200">Partial Unique</span>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#060913] px-4 py-3">
                <span className="text-slate-500 block">Telemetry</span>
                <span className="font-semibold text-slate-200">UTC + TTL Index</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="py-20 sm:py-24">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
          <h2 className="text-3xl font-bold tracking-tight text-slate-50 sm:text-4xl">
            Stop Guessing. Start Monitoring.
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-slate-400">
            Create an account in seconds, register your first health-check endpoint, and get
            real-time visibility into your service reliability.
          </p>
          <div className="mt-8 flex justify-center gap-3">
            <Link
              to={primaryHref}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-6 py-3 text-sm font-medium text-white shadow-lg shadow-blue-600/20 transition-colors hover:bg-blue-500"
            >
              Get Started
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-800/80 bg-[#050811] py-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <BrandLogo subtitle="Service Health & Incident Platform" />
            <p className="mt-2 text-xs text-slate-500">
              &copy; {new Date().getFullYear()} DevOpsPulse. All rights reserved.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs text-slate-400">
            <a href="#features" className="hover:text-slate-200">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-slate-200">
              How It Works
            </a>
            <Link to="/login" className="hover:text-slate-200">
              Sign In
            </Link>
            <Link to="/register" className="hover:text-slate-200">
              Register
            </Link>
            <a
              href="https://github.com"
              target="_blank"
              rel="noreferrer"
              className="hover:text-slate-200"
            >
              GitHub
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
