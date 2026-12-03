
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  Receipt,
  CalendarDays,
  Users,
  BarChart3,
  Settings,
  Search,
  Bell,
  ChevronDown,
  Warehouse,
  Activity,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { supabase } from "@/app/lib/supabase";

const navigation = [
  { label: "Dashboard", icon: LayoutDashboard, path: "/" },
  { label: "Products", icon: Package, path: "/products" },
  { label: "Purchases", icon: ShoppingCart, path: "/purchases" },
  { label: "Sales", icon: Receipt, path: "/sales" },
  { label: "Reservations", icon: CalendarDays, path: "/reservations" },
  { label: "Customers", icon: Users, path: "/customers" },
  { label: "Reports", icon: BarChart3, path: "/reports" },
];

export default function WorkspaceShell({
  profile,
  activePage = "Dashboard",
  children,
  description = "",
  actions,
}) {
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [logoutLoading, setLogoutLoading] = useState(false);

  async function handleLogout() {
    setLogoutLoading(true);

    const { error } = await supabase.auth.signOut();

    if (error) {
      console.error("Logout error:", error.message);
      setLogoutLoading(false);
      return;
    }

    router.replace("/login");
    router.refresh();
  }

  function navigate(path) {
    setMobileOpen(false);
    router.push(path);
  }

  return (
    <main className="app-shell">
      {mobileOpen && (
        <button
          className="mobile-backdrop"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-symbol">T</div>
          <div>
            <div className="brand-name">TERRACON</div>
            <div className="brand-subtitle">
              INVENTORY MANAGEMENT
            </div>
          </div>

          <button
            className="mobile-close"
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
          >
            <X size={20} />
          </button>
        </div>

        <div className="workspace">
          <div className="workspace-icon">
            <Warehouse size={20} />
          </div>
          <div className="workspace-info">
            <span>COMPANY WORKSPACE</span>
            <strong>TERRACON</strong>
          </div>
          <ChevronDown size={16} />
        </div>

        <div className="nav-heading">WORKSPACE</div>

        <nav className="navigation">
          {navigation.map(({ label, icon: Icon, path }) => (
            <button
              key={label}
              className={`nav-item ${
                activePage === label ? "nav-active" : ""
              }`}
              onClick={() => navigate(path)}
            >
              <Icon size={19} />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        <div className="nav-heading settings-heading">
          PREFERENCES
        </div>

        <button
          className={`nav-item ${
            activePage === "Settings" ? "nav-active" : ""
          }`}
          onClick={() => navigate("/settings")}
        >
          <Settings size={19} />
          <span>Settings</span>
        </button>

        <div className="sidebar-bottom">
          <div className="support-card">
            <div className="support-icon">
              <Activity size={19} />
            </div>
            <strong>Inventory system</strong>
            <p>Your workspace is ready to manage stock.</p>
            <span className="online-indicator">
              <span />
              SYSTEM ONLINE
            </span>
          </div>

          <div className="profile">
            <div className="avatar">
              {profile?.full_name?.charAt(0)?.toUpperCase() || "U"}
            </div>

            <div className="profile-info">
              <strong>{profile?.full_name || "User"}</strong>
              <span>{profile?.role?.replaceAll("_", " ")}</span>
            </div>

            <button
              onClick={handleLogout}
              disabled={logoutLoading}
              title="Logout"
              aria-label="Logout"
            >
              {logoutLoading ? "..." : <LogOut size={19} />}
            </button>
          </div>
        </div>
      </aside>

      <section className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="mobile-menu"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={22} />
            </button>

            <div className="breadcrumb">
              <span>Workspace</span>
              <span className="breadcrumb-divider">/</span>
              <strong>{activePage}</strong>
            </div>
          </div>

          <div className="topbar-right">
            <label className="search-box">
              <Search size={17} />
              <input
                placeholder="Search anything..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <kbd>⌘ K</kbd>
            </label>

            <button
              className="notification-button"
              aria-label="Notifications"
            >
              <Bell size={19} />
              <span className="notification-dot" />
            </button>

            <div className="top-profile">
              <div className="avatar">
                {profile?.full_name?.charAt(0)?.toUpperCase() || "U"}
              </div>
              <div>
                <strong>{profile?.full_name || "User"}</strong>
                <span>{profile?.role?.replaceAll("_", " ")}</span>
              </div>
              <ChevronDown size={15} />
            </div>
          </div>
        </header>

        <div className="content">
          <div className="page-heading">
            <div>
              <div className="eyebrow">
                <span className="eyebrow-dot" />
                TERRACON WORKSPACE
              </div>
              <h1>{activePage}</h1>
              <p>{description}</p>
            </div>

            {actions && (
              <div className="heading-actions">
                {actions}
              </div>
            )}
          </div>

          {children}

          <footer className="footer">
            <span>© 2026 TERRACON Inventory Management</span>
            <span>
              <span className="footer-dot" />
              Workspace online
            </span>
          </footer>
        </div>
      </section>
    </main>
  );
}
