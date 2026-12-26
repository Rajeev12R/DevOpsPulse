import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Server,
  Settings,
  X,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { useAuth } from '../context/AuthContext';
import { notificationsApi } from '../services/api';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/services', label: 'Services', icon: Server },
  { to: '/incidents', label: 'Incidents', icon: AlertTriangle },
  { to: '/notifications', label: 'Notifications', icon: Bell, showBadge: true },
  { to: '/settings', label: 'Settings', icon: Settings },
];

function getPageMeta(pathname) {
  if (pathname === '/dashboard') {
    return {
      title: 'Operations Overview',
      description: 'Real-time service health, check-based availability, and incident telemetry',
      crumbs: [{ label: 'Overview' }],
    };
  }
  if (pathname === '/services') {
    return {
      title: 'Monitored Services',
      description: 'Register endpoints, configure health-check criteria, and inspect availability',
      crumbs: [{ label: 'Overview', to: '/dashboard' }, { label: 'Services' }],
    };
  }
  if (pathname === '/services/new') {
    return {
      title: 'Register Service',
      description: 'Configure health-check endpoint, thresholds, and SSRF-validated URL',
      crumbs: [
        { label: 'Services', to: '/services' },
        { label: 'New Service' },
      ],
    };
  }
  if (pathname.endsWith('/edit') && pathname.startsWith('/services/')) {
    return {
      title: 'Edit Service',
      description: 'Update endpoint monitoring thresholds and schedule',
      crumbs: [
        { label: 'Services', to: '/services' },
        { label: 'Edit' },
      ],
    };
  }
  if (pathname.startsWith('/services/')) {
    return {
      title: 'Service Details',
      description: 'Historical uptime, response-time trends, check logs, and incidents',
      crumbs: [
        { label: 'Services', to: '/services' },
        { label: 'Details' },
      ],
    };
  }
  if (pathname === '/incidents') {
    return {
      title: 'Incident Management',
      description: 'Track automated outage detections, acknowledgements, and resolutions',
      crumbs: [{ label: 'Overview', to: '/dashboard' }, { label: 'Incidents' }],
    };
  }
  if (pathname.startsWith('/incidents/')) {
    return {
      title: 'Incident Details',
      description: 'Lifecycle timeline, root cause, and operator actions',
      crumbs: [
        { label: 'Incidents', to: '/incidents' },
        { label: 'Details' },
      ],
    };
  }
  if (pathname === '/notifications') {
    return {
      title: 'Notifications',
      description: 'System alerts for incidents, acknowledgements, and service recoveries',
      crumbs: [{ label: 'Overview', to: '/dashboard' }, { label: 'Notifications' }],
    };
  }
  if (pathname === '/settings') {
    return {
      title: 'Profile & Settings',
      description: 'Manage your operator account and workspace security',
      crumbs: [{ label: 'Overview', to: '/dashboard' }, { label: 'Settings' }],
    };
  }
  return { title: 'DevOpsPulse', description: '', crumbs: [] };
}

export function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem('devopspulse_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const [unreadCount, setUnreadCount] = useState(0);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileRef = useRef(null);

  const pageMeta = getPageMeta(location.pathname);

  useEffect(() => {
    let mounted = true;
    const fetchUnread = () => {
      notificationsApi
        .list({ unreadOnly: true, limit: 1 })
        .then((res) => {
          if (mounted) setUnreadCount(res.data?.unreadCount || 0);
        })
        .catch(() => {});
    };
    fetchUnread();
    const timer = setInterval(fetchUnread, 20000);
    return () => {
      mounted = false;
      clearInterval(timer);
    };
  }, [location.pathname]);

  useEffect(() => {
    const onDocClick = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const toggleCollapse = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('devopspulse_sidebar_collapsed', String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const renderSidebar = (isMobile = false) => {
    const isCompact = !isMobile && collapsed;
    return (
      <div className="flex h-full flex-col justify-between bg-[#080d1a] border-r border-slate-800/80">
        <div>
          <div
            className={`flex items-center border-b border-slate-800/80 px-4 py-4 ${
              isCompact ? 'justify-center' : 'justify-between'
            }`}
          >
            <Link
              to="/dashboard"
              onClick={() => setSidebarOpen(false)}
              title="DevOpsPulse Overview"
            >
              <BrandLogo compact={isCompact} />
            </Link>
            {isMobile ? (
              <button
                type="button"
                className="text-slate-400 hover:text-slate-200"
                onClick={() => setSidebarOpen(false)}
              >
                <X className="h-5 w-5" />
              </button>
            ) : (
              !isCompact && (
                <button
                  type="button"
                  onClick={toggleCollapse}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-800/60 hover:text-slate-200"
                  title="Collapse sidebar"
                >
                  <PanelLeftClose className="h-4 w-4" />
                </button>
              )
            )}
          </div>

          {isCompact && (
            <div className="flex justify-center pt-3">
              <button
                type="button"
                onClick={toggleCollapse}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-800/60 hover:text-slate-200"
                title="Expand sidebar"
              >
                <PanelLeftOpen className="h-4 w-4" />
              </button>
            </div>
          )}

          <nav className="mt-4 space-y-1 px-2.5">
            {NAV_ITEMS.map(({ to, label, icon: Icon, end, showBadge }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                title={isCompact ? label : undefined}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `relative flex items-center rounded-lg px-3 py-2.5 text-xs font-medium transition-colors ${
                    isCompact ? 'justify-center' : 'justify-between'
                  } ${
                    isActive
                      ? 'bg-blue-600/15 text-blue-400 border border-blue-500/25'
                      : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200 border border-transparent'
                  }`
                }
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0" />
                  {!isCompact && <span>{label}</span>}
                </span>
                {showBadge && unreadCount > 0 && (
                  <span
                    className={`rounded-full bg-violet-600/30 border border-violet-500/40 font-semibold text-violet-300 ${
                      isCompact
                        ? 'absolute top-1.5 right-1.5 h-2 w-2 p-0'
                        : 'px-2 py-0.5 text-[10px]'
                    }`}
                  >
                    {!isCompact && (unreadCount > 99 ? '99+' : unreadCount)}
                  </span>
                )}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="border-t border-slate-800/80 p-3 space-y-2">
          {!isCompact && (
            <div className="flex items-center gap-2.5 rounded-lg bg-slate-900/50 border border-slate-800/60 px-2.5 py-2">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-600/20 border border-blue-500/30 text-xs font-semibold text-blue-300">
                {user?.name?.charAt(0)?.toUpperCase() || 'U'}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium text-slate-200">{user?.name}</p>
                <p className="truncate text-[11px] text-slate-500">{user?.email}</p>
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={handleLogout}
            title={isCompact ? 'Sign out' : undefined}
            className={`flex w-full items-center gap-2 rounded-lg border border-slate-800/80 bg-slate-900/40 px-3 py-2 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-white ${
              isCompact ? 'justify-center' : ''
            }`}
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" />
            {!isCompact && <span>Sign out</span>}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#060913] text-slate-200 flex">
      {/* Desktop collapsible sidebar */}
      <aside
        className={`hidden lg:block lg:shrink-0 lg:sticky lg:top-0 lg:h-screen transition-[width] duration-200 ${
          collapsed ? 'lg:w-[72px]' : 'lg:w-64'
        }`}
      >
        {renderSidebar(false)}
      </aside>

      {/* Mobile sidebar drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-xs" onClick={() => setSidebarOpen(false)} />
          <div className="relative w-64 max-w-xs h-full z-50">{renderSidebar(true)}</div>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Sticky Top Bar */}
        <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#060913]/90 backdrop-blur-md">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden rounded-lg border border-slate-800 p-1.5 text-slate-300 hover:bg-slate-800"
                aria-label="Open menu"
              >
                <Menu className="h-5 w-5" />
              </button>

              <div className="min-w-0">
                {pageMeta.crumbs.length > 0 && (
                  <div className="hidden sm:flex items-center gap-1 text-[11px] text-slate-500 mb-0.5">
                    {pageMeta.crumbs.map((c, idx) => (
                      <span key={c.label} className="inline-flex items-center gap-1">
                        {idx > 0 && <ChevronRight className="h-3 w-3 text-slate-600" />}
                        {c.to ? (
                          <Link to={c.to} className="hover:text-slate-300 transition-colors">
                            {c.label}
                          </Link>
                        ) : (
                          <span className="text-slate-400">{c.label}</span>
                        )}
                      </span>
                    ))}
                  </div>
                )}
                <h1 className="truncate text-sm sm:text-base font-semibold text-slate-100">
                  {pageMeta.title}
                </h1>
              </div>
            </div>

            {/* Right Quick Actions */}
            <div className="flex items-center gap-2.5 shrink-0">
              <Link
                to="/services/new"
                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white shadow-sm shadow-blue-600/20 transition-colors hover:bg-blue-500"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Service
              </Link>

              <Link
                to="/notifications"
                className="relative rounded-lg border border-slate-800 bg-[#0b1120] p-2 text-slate-400 transition-colors hover:border-slate-700 hover:text-slate-200"
                title="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-violet-400 ring-2 ring-[#0b1120]" />
                )}
              </Link>

              <div className="relative" ref={profileRef}>
                <button
                  type="button"
                  onClick={() => setProfileMenuOpen((v) => !v)}
                  className="flex items-center gap-2 rounded-lg border border-slate-800 bg-[#0b1120] px-2.5 py-1.5 text-xs text-slate-200 transition-colors hover:border-slate-700"
                >
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-blue-600/20 text-[11px] font-semibold text-blue-300">
                    {user?.name?.charAt(0)?.toUpperCase() || 'U'}
                  </span>
                  <span className="hidden md:inline max-w-[110px] truncate">{user?.name}</span>
                  <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
                </button>

                {profileMenuOpen && (
                  <div className="absolute right-0 mt-2 w-52 rounded-xl border border-slate-800 bg-[#0b1120] p-1.5 shadow-xl">
                    <div className="px-3 py-2 border-b border-slate-800/80 mb-1">
                      <p className="truncate text-xs font-medium text-slate-200">{user?.name}</p>
                      <p className="truncate text-[11px] text-slate-500">{user?.email}</p>
                    </div>
                    <Link
                      to="/settings"
                      onClick={() => setProfileMenuOpen(false)}
                      className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-slate-300 hover:bg-slate-800/70"
                    >
                      <Settings className="h-3.5 w-3.5" />
                      Profile &amp; Settings
                    </Link>
                    <Link
                      to="/"
                      onClick={() => setProfileMenuOpen(false)}
                      className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-slate-300 hover:bg-slate-800/70"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Public Landing Page
                    </Link>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs text-rose-300 hover:bg-rose-950/40"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Sign out
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
