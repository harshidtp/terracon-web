
"use client";

import {
  useCallback,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";

import { useRouter } from "next/navigation";
import { supabase } from "@/app/lib/supabase";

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
  ArrowUpRight,
  ArrowDownRight,
  Boxes,
  Warehouse,
  TrendingUp,
  Clock,
  Plus,
  MoreHorizontal,
  Menu,
  X,
  FileText,
  Activity,
  LogOut,
} from "lucide-react";

// NAVIGATION
const navigation = [
  { label: "Dashboard", icon: LayoutDashboard },
  { label: "Products", icon: Package },
  { label: "Purchases", icon: ShoppingCart },
  { label: "Sales", icon: Receipt },
  { label: "Reservations", icon: CalendarDays },
  { label: "Customers", icon: Users },
  { label: "Reports", icon: BarChart3 },
];

const pageDescriptions = {
  Dashboard: "Your company's business at a glance.",
  Products: "Manage your product catalogue and stock.",
  Purchases: "Manage supplier purchases and incoming stock.",
  Sales: "Manage customer invoices and outgoing stock.",
  Reservations: "Manage customer reservations and blocked materials.",
  Customers: "Manage your customer records.",
  Reports: "View and export your business reports.",
  Settings: "Manage your company settings.",
};

// FORMATTERS
const money = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value || 0));

const number = (value) =>
  Number(value || 0).toLocaleString("en-IN");

const formatDate = (value) => {
  if (!value) return "—";

  const date = new Date(
    value.length === 10 ? `${value}T00:00:00` : value
  );

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const isActiveReservation = (status) => {
  const value = String(status || "").toLowerCase();

  return ![
    "completed",
    "cancelled",
    "canceled",
    "converted",
    "released",
  ].includes(value);
};

// DATE HANDLING
// The server renders an empty date.
// The browser reads the real date after hydration.
// No setState or useEffect is needed for the date.

const subscribeToDate = () => () => {};

const getToday = () =>
  new Date().toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

const getServerToday = () => "";

// DASHBOARD
export default function Dashboard() {
  const router = useRouter();

  const today = useSyncExternalStore(
    subscribeToDate,
    getToday,
    getServerToday
  );

  const currentYear = today ? today.slice(-4) : "";

  const [profile, setProfile] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [logoutLoading, setLogoutLoading] = useState(false);

  const [mobileOpen, setMobileOpen] = useState(false);
  const [active] = useState("Dashboard");
  const [search, setSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [dashboardError, setDashboardError] = useState("");

  // BUSINESS OVERVIEW
  const [businessOverview, setBusinessOverview] = useState({
    sales: 0,
    purchases: 0,
    products: 0,
    reserved: 0,
  });

  // LIVE DATABASE DATA
  const [stockRows, setStockRows] = useState([]);
  const [recentTransactions, setRecentTransactions] = useState([]);
  const [activeReservationCount, setActiveReservationCount] = useState(0);

  // LOAD DASHBOARD DATA
  const loadDashboard = useCallback(async (companyId) => {
    if (!companyId) return;

    setLoading(true);
    setDashboardError("");

    try {
      const [
        productsResult,
        stockResult,
        purchasesResult,
        salesResult,
        reservationsResult,
      ] = await Promise.all([
        // ACTIVE PRODUCTS
        supabase
          .from("products")
          .select("id", { count: "exact", head: true })
          .eq("company_id", companyId)
          .eq("is_active", true),

        // STOCK SUMMARY
        supabase
          .from("stock_summary")
          .select(
            "product_id, product_code, product_name, category, unit, physical_stock, blocked_stock, available_stock"
          )
          .eq("company_id", companyId)
          .order("product_name"),

        // PURCHASE INVOICES
        supabase
          .from("purchase_invoices")
          .select(
            "id, supplier_name, internal_invoice_number, invoice_number, invoice_date, total_amount, created_at"
          )
          .eq("company_id", companyId)
          .order("created_at", { ascending: false }),

        // SALES INVOICES
        supabase
          .from("sales_invoices")
          .select(
            "id, customer_name, internal_invoice_number, invoice_number, invoice_date, total_amount, created_at"
          )
          .eq("company_id", companyId)
          .order("created_at", { ascending: false }),

        // RESERVATIONS
        supabase
          .from("stock_reservations")
          .select("id, status")
          .eq("company_id", companyId),
      ]);

      if (productsResult.error) throw productsResult.error;
      if (stockResult.error) throw stockResult.error;
      if (purchasesResult.error) throw purchasesResult.error;
      if (salesResult.error) throw salesResult.error;
      if (reservationsResult.error) throw reservationsResult.error;

      const productsCount = productsResult.count || 0;
      const stock = stockResult.data || [];
      const purchases = purchasesResult.data || [];
      const sales = salesResult.data || [];
      const reservations = reservationsResult.data || [];

      // SALES TOTAL
      const salesTotal = sales.reduce(
        (sum, invoice) =>
          sum + Number(invoice.total_amount || 0),
        0
      );

      // PURCHASE TOTAL
      const purchasesTotal = purchases.reduce(
        (sum, invoice) =>
          sum + Number(invoice.total_amount || 0),
        0
      );

      // RESERVED STOCK
      const reservedTotal = stock.reduce(
        (sum, item) =>
          sum + Number(item.blocked_stock || 0),
        0
      );

      // ACTIVE RESERVATIONS
      const activeReservations = reservations.filter((item) =>
        isActiveReservation(item.status)
      );

      setBusinessOverview({
        sales: salesTotal,
        purchases: purchasesTotal,
        products: productsCount,
        reserved: reservedTotal,
      });

      setStockRows(stock);
      setActiveReservationCount(activeReservations.length);

      // RECENT PURCHASES
      const purchaseTransactions = purchases.slice(0, 10).map((invoice) => ({
        id:
          invoice.internal_invoice_number ||
          invoice.invoice_number ||
          invoice.id,
        name: invoice.supplier_name || "Unknown supplier",
        type: "Purchase",
        date: invoice.invoice_date,
        created_at: invoice.created_at,
        amount: Number(invoice.total_amount || 0),
      }));

      // RECENT SALES
      const salesTransactions = sales.slice(0, 10).map((invoice) => ({
        id:
          invoice.internal_invoice_number ||
          invoice.invoice_number ||
          invoice.id,
        name: invoice.customer_name || "Unknown customer",
        type: "Sale",
        date: invoice.invoice_date,
        created_at: invoice.created_at,
        amount: Number(invoice.total_amount || 0),
      }));

      // COMBINE AND SORT
      const combined = [
        ...purchaseTransactions,
        ...salesTransactions,
      ]
        .sort(
          (a, b) =>
            new Date(b.created_at || b.date).getTime() -
            new Date(a.created_at || a.date).getTime()
        )
        .slice(0, 5);

      setRecentTransactions(combined);
    } catch (error) {
      console.error("Dashboard loading error:", error);

      setDashboardError(
        error.message || "Unable to load dashboard information."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  // AUTHENTICATION
  useEffect(() => {
    let mounted = true;

    async function checkUser() {
      try {
        const {
          data: { user },
          error,
        } = await supabase.auth.getUser();

        if (error || !user) {
          router.replace("/login");
          return;
        }

        const { data, error: profileError } = await supabase
          .from("profiles")
          .select("id, company_id, full_name, email, role, is_active")
          .eq("id", user.id)
          .single();

        if (profileError || !data || !data.is_active) {
          await supabase.auth.signOut();
          router.replace("/login");
          return;
        }

        if (!mounted) return;

        setProfile(data);
        setAuthChecking(false);

        await loadDashboard(data.company_id);
      } catch (error) {
        console.error("Authentication error:", error);

        if (mounted) {
          router.replace("/login");
        }
      }
    }

    checkUser();

    return () => {
      mounted = false;
    };
  }, [router, loadDashboard]);

  // LOGOUT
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

  // ROUTING
  function selectPage(label) {
    setMobileOpen(false);

    const routes = {
      Dashboard: "/",
      Products: "/products",
      Purchases: "/purchases",
      Sales: "/sales",
      Reservations: "/reservations",
      Customers: "/customers",
      Reports: "/reports",
      Settings: "/settings",
    };

    const destination = routes[label];

    if (destination) {
      router.push(destination);
    }
  }

  // AUTHENTICATION LOADING
  if (authChecking) {
    return (
      <main className="min-h-screen bg-[#f4f7f5] flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-green-200 border-t-green-700 rounded-full animate-spin mx-auto mb-4" />

          <p className="text-slate-600 font-medium">
            Checking TERRACON account...
          </p>
        </div>
      </main>
    );
  }

  // DASHBOARD
  return (
    <main className="app-shell">
      {/* MOBILE BACKDROP */}
      {mobileOpen && (
        <button
          className="mobile-backdrop"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* SIDEBAR */}
      <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}>
        {/* BRAND */}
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

        {/* COMPANY */}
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

        {/* NAVIGATION */}
        <nav className="navigation">
          {navigation.map(({ label, icon: Icon }) => (
            <button
              key={label}
              className={`nav-item ${
                active === label ? "nav-active" : ""
              }`}
              onClick={() => selectPage(label)}
            >
              <Icon size={19} />
              <span>{label}</span>

              {label === "Reservations" && (
                <span className="nav-count">
                  {loading ? "…" : activeReservationCount}
                </span>
              )}
            </button>
          ))}
        </nav>

        {/* SETTINGS */}
        <div className="nav-heading settings-heading">
          PREFERENCES
        </div>

        <button
          className="nav-item"
          onClick={() => selectPage("Settings")}
        >
          <Settings size={19} />
          <span>Settings</span>
        </button>

        {/* SIDEBAR BOTTOM */}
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

          {/* USER PROFILE */}
          <div className="profile">
            <div className="avatar">
              {profile?.full_name?.charAt(0)?.toUpperCase() || "U"}
            </div>

            <div className="profile-info">
              <strong>{profile?.full_name}</strong>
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

      {/* MAIN AREA */}
      <section className="main-area">
        {/* TOPBAR */}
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
              <strong>Dashboard</strong>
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
                <strong>{profile?.full_name}</strong>
                <span>{profile?.role?.replaceAll("_", " ")}</span>
              </div>

              <ChevronDown size={15} />
            </div>
          </div>
        </header>

        {/* CONTENT */}
        <div className="content">
          {/* PAGE HEADING */}
          <div className="page-heading">
            <div>
              <div className="eyebrow">
                <span className="eyebrow-dot" />
                TERRACON WORKSPACE
              </div>

              <h1>Dashboard</h1>
              <p>{pageDescriptions.Dashboard}</p>
            </div>

            <div className="heading-actions">
              <button className="secondary-button">
                <CalendarDays size={16} />
                {today}
              </button>

              <button
                className="primary-button"
                onClick={() => selectPage("Purchases")}
              >
                <Plus size={17} />
                Quick action
              </button>
            </div>
          </div>

          {/* DATA ERROR */}
          {dashboardError && (
            <div className="module-notice">
              <Activity size={19} />

              <div>
                <strong>Dashboard data could not be fully loaded</strong>
                <p>{dashboardError}</p>

                <button
                  className="text-button mt-2"
                  onClick={() => loadDashboard(profile?.company_id)}
                >
                  Try again <ArrowUpRight size={15} />
                </button>
              </div>
            </div>
          )}

          {/* WELCOME CARD */}
          <div className="welcome-card">
            <div>
              <span className="welcome-label">
                COMPANY OVERVIEW
              </span>

              <h2>Welcome to TERRACON Inventory</h2>

              <p>
                Manage your products, sales, purchases and customer
                reservations from one place.
              </p>

              <button
                className="welcome-button"
                onClick={() => selectPage("Products")}
              >
                Explore inventory
                <ArrowUpRight size={16} />
              </button>
            </div>

            <div className="welcome-art">
              <div className="art-circle circle-one" />
              <div className="art-circle circle-two" />

              <div className="art-box">
                <Boxes size={66} strokeWidth={1.2} />
              </div>

              <div className="art-mini">
                <TrendingUp size={20} />
                <span>Inventory workspace</span>
              </div>
            </div>
          </div>

          {/* BUSINESS OVERVIEW */}
          <div className="section-title">
            <div>
              <h2>Business overview</h2>
              <p>Live business figures from your database</p>
            </div>

            <button
              className="text-button"
              onClick={() => selectPage("Reports")}
            >
              View reports
              <ArrowUpRight size={15} />
            </button>
          </div>

          {/* CLICKABLE BUSINESS CARDS */}
          <div className="stats-grid">
            <StatCard
              title="Total sales"
              value={loading ? "..." : money(businessOverview.sales)}
              subtitle="Recorded sales invoices"
              icon={Receipt}
              tone="green"
              change="Live database"
              positive
              onClick={() => selectPage("Sales")}
            />

            <StatCard
              title="Total purchases"
              value={loading ? "..." : money(businessOverview.purchases)}
              subtitle="Recorded purchase invoices"
              icon={ShoppingCart}
              tone="blue"
              change="Live database"
              onClick={() => selectPage("Purchases")}
            />

            <StatCard
              title="Total products"
              value={loading ? "..." : number(businessOverview.products)}
              subtitle="Active registered products"
              icon={Package}
              tone="orange"
              change="Product catalogue"
              onClick={() => selectPage("Products")}
            />

            <StatCard
              title="Reserved stock"
              value={loading ? "..." : number(businessOverview.reserved)}
              subtitle="Units blocked for customers"
              icon={CalendarDays}
              tone="purple"
              change={`${activeReservationCount} active reservations`}
              onClick={() => selectPage("Reservations")}
            />
          </div>

          {/* MIDDLE GRID */}
          <div className="middle-grid">
            {/* STOCK OVERVIEW */}
            <section className="panel stock-panel">
              <div className="panel-heading">
                <div>
                  <h2>Stock overview</h2>
                  <p>Product quantities and availability</p>
                </div>

                <button
                  className="icon-button"
                  onClick={() => selectPage("Products")}
                  aria-label="View products"
                >
                  <ArrowUpRight size={18} />
                </button>
              </div>

              <div className="stock-list">
                {loading ? (
                  <p className="p-5 text-sm text-slate-500">
                    Loading inventory...
                  </p>
                ) : stockRows.length === 0 ? (
                  <p className="p-5 text-sm text-slate-500">
                    No inventory records found.
                  </p>
                ) : (
                  stockRows.slice(0, 5).map((item) => {
                    const physical = Number(item.physical_stock || 0);
                    const blocked = Number(item.blocked_stock || 0);
                    const available = Number(item.available_stock || 0);

                    const percentage =
                      physical > 0
                        ? Math.max(
                            0,
                            Math.min(100, (available / physical) * 100)
                          )
                        : 0;

                    return (
                      <div
                        className="stock-row"
                        key={item.product_id}
                        role="link"
                        tabIndex={0}
                        aria-label={`View ${item.product_name} stock and transaction history`}
                        onClick={() =>
                          router.push(`/products/${item.product_id}`)
                        }
                        onKeyDown={(event) => {
                          if (
                            event.key === "Enter" ||
                            event.key === " "
                          ) {
                            event.preventDefault();
                            router.push(`/products/${item.product_id}`);
                          }
                        }}
                        style={{ cursor: "pointer" }}
                      >
                        <div className="product-icon">
                          <Package size={19} />
                        </div>

                        <div className="stock-product">
                          <strong>{item.product_name}</strong>

                          <span>
                            {item.product_code || "No product code"}
                          </span>
                        </div>

                        <div className="stock-values">
                          <strong>{number(physical)}</strong>
                          <span>{number(available)} available</span>
                        </div>

                        <div className="stock-progress">
                          <div className="progress-track">
                            <div
                              className="progress-fill"
                              style={{ width: `${percentage}%` }}
                            />
                          </div>

                          <span>{number(blocked)} reserved</span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <button
                className="panel-footer-button"
                onClick={() => selectPage("Products")}
              >
                View all products
                <ArrowUpRight size={15} />
              </button>
            </section>

            {/* QUICK ACTIONS */}
            <section className="panel activity-panel">
              <div className="panel-heading">
                <div>
                  <h2>Quick actions</h2>
                  <p>Frequently used operations</p>
                </div>
              </div>

              <div className="quick-actions">
                <QuickAction
                  icon={ShoppingCart}
                  title="New purchase"
                  description="Record incoming stock"
                  tone="green"
                  onClick={() => selectPage("Purchases")}
                />

                <QuickAction
                  icon={Receipt}
                  title="New sale"
                  description="Create customer invoice"
                  tone="blue"
                  onClick={() => selectPage("Sales")}
                />

                <QuickAction
                  icon={CalendarDays}
                  title="Block material"
                  description="Reserve stock for a customer"
                  tone="orange"
                  onClick={() => selectPage("Reservations")}
                />

                <QuickAction
                  icon={FileText}
                  title="Generate report"
                  description="View business reports"
                  tone="purple"
                  onClick={() => selectPage("Reports")}
                />
              </div>

              <div className="reservation-summary">
                <div className="reservation-summary-icon">
                  <Clock size={19} />
                </div>

                <div>
                  <strong>Active reservations</strong>

                  <span>
                    {loading
                      ? "Loading reservations..."
                      : `${number(activeReservationCount)} reservations awaiting completion`}
                  </span>
                </div>

                <button
                  onClick={() => selectPage("Reservations")}
                  aria-label="View reservations"
                >
                  <ArrowUpRight size={18} />
                </button>
              </div>
            </section>
          </div>

          {/* RECENT TRANSACTIONS */}
          <section className="panel transactions-panel">
            <div className="panel-heading">
              <div>
                <h2>Recent transactions</h2>
                <p>Latest purchases and sales activity</p>
              </div>

              <button
                className="text-button"
                onClick={() => selectPage("Reports")}
              >
                View all
                <ArrowUpRight size={15} />
              </button>
            </div>

            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>REFERENCE</th>
                    <th>CUSTOMER / SUPPLIER</th>
                    <th>TYPE</th>
                    <th>DATE</th>
                    <th>AMOUNT</th>
                    <th>STATUS</th>
                  </tr>
                </thead>

                <tbody>
                  {recentTransactions
                    .filter((item) =>
                      `${item.id} ${item.name} ${item.type}`
                        .toLowerCase()
                        .includes(search.toLowerCase())
                    )
                    .map((item) => (
                      <tr key={`${item.type}-${item.id}`}>
                        <td className="reference-cell">{item.id}</td>

                        <td>{item.name}</td>

                        <td>
                          <span
                            className={`type-label ${item.type.toLowerCase()}`}
                          >
                            {item.type === "Purchase" ? (
                              <ArrowDownRight size={14} />
                            ) : (
                              <ArrowUpRight size={14} />
                            )}

                            {item.type}
                          </span>
                        </td>

                        <td className="date-cell">
                          {formatDate(item.date)}
                        </td>

                        <td className="amount-cell">
                          {money(item.amount)}
                        </td>

                        <td>
                          <span className="status-pill completed">
                            Recorded
                          </span>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>

              {!loading &&
                recentTransactions.filter((item) =>
                  `${item.id} ${item.name} ${item.type}`
                    .toLowerCase()
                    .includes(search.toLowerCase())
                ).length === 0 && (
                  <p className="text-center text-slate-500 p-6">
                    No matching transactions found.
                  </p>
                )}

              {loading && (
                <p className="text-center text-slate-500 p-6">
                  Loading transactions...
                </p>
              )}
            </div>
          </section>

          {/* FOOTER */}
          <footer className="footer">
            <span>
              © {currentYear} TERRACON Inventory Management
            </span>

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

// CLICKABLE STAT CARD
function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  tone,
  change,
  positive,
  onClick,
}) {
  return (
    <div
      className="stat-card"
      role="link"
      tabIndex={0}
      aria-label={`Open ${title}`}
      onClick={onClick}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onClick?.();
        }
      }}
      style={{ cursor: "pointer" }}
    >
      <div className="stat-top">
        <div className={`stat-icon ${tone}`}>
          <Icon size={21} />
        </div>

        <span className="stat-more" aria-hidden="true">
          <MoreHorizontal size={19} />
        </span>
      </div>

      <span className="stat-title">{title}</span>

      <strong className="stat-value">{value}</strong>

      <div className="stat-bottom">
        <span>{subtitle}</span>

        <span className={positive ? "stat-positive" : "stat-neutral"}>
          {change}
        </span>
      </div>
    </div>
  );
}

// QUICK ACTION CARD
function QuickAction({
  icon: Icon,
  title,
  description,
  tone,
  onClick,
}) {
  return (
    <button className="quick-action" onClick={onClick}>
      <div className={`quick-icon ${tone}`}>
        <Icon size={20} />
      </div>

      <div>
        <strong>{title}</strong>
        <span>{description}</span>
      </div>

      <ArrowUpRight className="quick-arrow" size={17} />
    </button>
  );
}
