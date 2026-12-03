
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
} from "recharts";
import {
  TrendingUp,
  ShoppingCart,
  Receipt,
  Package,
  CalendarDays,
  Download,
  RefreshCw,
  Boxes,
} from "lucide-react";

import { supabase } from "@/app/lib/supabase";
import WorkspaceShell from "@/app/components/workspace-shell";

const CURRENCY = "INR";

const money = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: CURRENCY,
    maximumFractionDigits: 0,
  }).format(Number(value || 0));

const number = (value) =>
  Number(value || 0).toLocaleString("en-IN");

function getDateRange(filter) {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  if (filter === "month") {
    return new Date(now.getFullYear(), now.getMonth(), 1);
  }

  if (filter === "30days") {
    start.setDate(start.getDate() - 29);
    return start;
  }

  if (filter === "year") {
    return new Date(now.getFullYear(), 0, 1);
  }

  return null;
}

function monthKey(dateValue) {
  const date = new Date(dateValue);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function monthLabel(key) {
  const [year, month] = key.split("-").map(Number);
  return new Date(year, month - 1, 1).toLocaleDateString("en-IN", {
    month: "short",
    year: "2-digit",
  });
}

function downloadCSV(filename, rows) {
  if (!rows.length) return;

  const headers = Object.keys(rows[0]);
  const escape = (value) =>
    `"${String(value ?? "").replaceAll('"', '""')}"`;

  const csv = [
    headers.map(escape).join(","),
    ...rows.map((row) =>
      headers.map((header) => escape(row[header])).join(",")
    ),
  ].join("\n");

  const blob = new Blob(["\uFEFF" + csv], {
    type: "text/csv;charset=utf-8;",
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export default function ReportsPage() {
  const router = useRouter();

  const [profile, setProfile] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("month");

  const [sales, setSales] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [products, setProducts] = useState([]);
  const [stock, setStock] = useState([]);
  const [reservations, setReservations] = useState([]);

  const loadReports = useCallback(async (companyId, selectedFilter) => {
    if (!companyId) return;

    setLoading(true);
    setError("");

    try {
      const startDate = getDateRange(selectedFilter);
      const startString = startDate
        ? [
            startDate.getFullYear(),
            String(startDate.getMonth() + 1).padStart(2, "0"),
            String(startDate.getDate()).padStart(2, "0"),
          ].join("-")
        : null;

      let salesQuery = supabase
        .from("sales_invoices")
        .select(
          "id, customer_name, invoice_number, internal_invoice_number, invoice_date, total_amount, created_at"
        )
        .eq("company_id", companyId)
        .order("invoice_date", { ascending: true });

      let purchasesQuery = supabase
        .from("purchase_invoices")
        .select(
          "id, supplier_name, invoice_number, internal_invoice_number, invoice_date, total_amount, created_at"
        )
        .eq("company_id", companyId)
        .order("invoice_date", { ascending: true });

      if (startString) {
        salesQuery = salesQuery.gte("invoice_date", startString);
        purchasesQuery = purchasesQuery.gte("invoice_date", startString);
      }

      const [
        salesResult,
        purchasesResult,
        productsResult,
        stockResult,
        reservationsResult,
      ] = await Promise.all([
        salesQuery,
        purchasesQuery,
        supabase
          .from("products")
          .select("id, product_name, product_code, category, is_active")
          .eq("company_id", companyId)
          .eq("is_active", true),
        supabase
          .from("stock_summary")
          .select(
            "product_id, product_name, product_code, category, unit, physical_stock, blocked_stock, available_stock"
          )
          .eq("company_id", companyId),
        supabase
          .from("stock_reservations")
          .select("id, status, quantity")
          .eq("company_id", companyId),
      ]);

      if (salesResult.error) throw salesResult.error;
      if (purchasesResult.error) throw purchasesResult.error;
      if (productsResult.error) throw productsResult.error;
      if (stockResult.error) throw stockResult.error;
      if (reservationsResult.error) throw reservationsResult.error;

      setSales(salesResult.data || []);
      setPurchases(purchasesResult.data || []);
      setProducts(productsResult.data || []);
      setStock(stockResult.data || []);
      setReservations(reservationsResult.data || []);
    } catch (err) {
      console.error("Reports loading error:", err);
      setError(err.message || "Unable to load reports.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    async function initialize() {
      try {
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError || !user) {
          router.replace("/login");
          return;
        }

        const { data, error: profileError } = await supabase
          .from("profiles")
          .select("id, company_id, full_name, email, role, is_active")
          .eq("id", user.id)
          .single();

        if (profileError || !data || !data.is_active) {
          router.replace("/login");
          return;
        }

        if (!mounted) return;

        setProfile(data);
        setAuthLoading(false);
        await loadReports(data.company_id, filter);
      } catch (err) {
        console.error(err);
        if (mounted) router.replace("/login");
      }
    }

    initialize();

    return () => {
      mounted = false;
    };
  }, [router, loadReports]);

  function changeFilter(value) {
    setFilter(value);
    if (profile?.company_id) {
      loadReports(profile.company_id, value);
    }
  }

  const totalSales = sales.reduce(
    (sum, invoice) => sum + Number(invoice.total_amount || 0),
    0
  );

  const totalPurchases = purchases.reduce(
    (sum, invoice) => sum + Number(invoice.total_amount || 0),
    0
  );

  const physicalStock = stock.reduce(
    (sum, item) => sum + Number(item.physical_stock || 0),
    0
  );

  const reservedStock = stock.reduce(
    (sum, item) => sum + Number(item.blocked_stock || 0),
    0
  );

  const availableStock = stock.reduce(
    (sum, item) => sum + Number(item.available_stock || 0),
    0
  );

  const activeReservations = reservations.filter((item) => {
    const status = String(item.status || "").toLowerCase();
    return ![
      "completed",
      "cancelled",
      "canceled",
      "converted",
      "released",
    ].includes(status);
  }).length;

  // MONTHLY PURCHASE AND SALES BAR CHART
  const monthlyData = useMemo(() => {
    const grouped = {};

    [...sales, ...purchases].forEach((invoice) => {
      if (!invoice.invoice_date) return;

      const key = monthKey(invoice.invoice_date);

      if (!grouped[key]) {
        grouped[key] = {
          month: key,
          sales: 0,
          purchases: 0,
        };
      }
    });

    sales.forEach((invoice) => {
      if (!invoice.invoice_date) return;
      const key = monthKey(invoice.invoice_date);
      grouped[key].sales += Number(invoice.total_amount || 0);
    });

    purchases.forEach((invoice) => {
      if (!invoice.invoice_date) return;
      const key = monthKey(invoice.invoice_date);
      grouped[key].purchases += Number(invoice.total_amount || 0);
    });

    return Object.values(grouped)
      .sort((a, b) => a.month.localeCompare(b.month))
      .map((item) => ({
        ...item,
        month: monthLabel(item.month),
      }));
  }, [sales, purchases]);

  // SALES REVENUE LINE CHART
  const salesTrend = useMemo(
    () =>
      monthlyData.map((item) => ({
        month: item.month,
        revenue: item.sales,
      })),
    [monthlyData]
  );

  // STOCK PIE CHART
  const stockDistribution = [
    { name: "Available", value: Math.max(availableStock, 0) },
    { name: "Reserved", value: Math.max(reservedStock, 0) },
  ].filter((item) => item.value > 0);

  // CATEGORY STOCK REPORT
  const categoryData = useMemo(() => {
    const grouped = {};

    stock.forEach((item) => {
      const category = item.category || "Uncategorised";

      if (!grouped[category]) {
        grouped[category] = {
          category,
          physical: 0,
          reserved: 0,
          available: 0,
        };
      }

      grouped[category].physical += Number(item.physical_stock || 0);
      grouped[category].reserved += Number(item.blocked_stock || 0);
      grouped[category].available += Number(item.available_stock || 0);
    });

    return Object.values(grouped).sort(
      (a, b) => b.physical - a.physical
    );
  }, [stock]);

  function exportReport() {
    const rows = [
      ...sales.map((item) => ({
        Type: "Sale",
        Reference: item.internal_invoice_number || item.invoice_number || "",
        CustomerOrSupplier: item.customer_name || "",
        Date: item.invoice_date || "",
        Amount: Number(item.total_amount || 0),
      })),
      ...purchases.map((item) => ({
        Type: "Purchase",
        Reference: item.internal_invoice_number || item.invoice_number || "",
        CustomerOrSupplier: item.supplier_name || "",
        Date: item.invoice_date || "",
        Amount: Number(item.total_amount || 0),
      })),
    ].sort((a, b) => String(a.Date).localeCompare(String(b.Date)));

    downloadCSV("terracon-business-report.csv", rows);
  }

  if (authLoading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-[#f4f7f5]">
        <p className="text-sm text-slate-500">Checking account...</p>
      </main>
    );
  }

  return (
    <WorkspaceShell
      profile={profile}
      activePage="Reports"
      description="Analyse your sales, purchases, products and inventory."
      actions={
        <button
          className="primary-button"
          onClick={exportReport}
          disabled={loading}
        >
          <Download size={16} />
          Export CSV
        </button>
      }
    >
      {error && (
        <div className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
          <button
            className="ml-3 font-semibold underline"
            onClick={() => loadReports(profile?.company_id, filter)}
          >
            Retry
          </button>
        </div>
      )}

      {/* FILTERS */}
      <section className="panel mb-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-bold text-slate-800">
              Report period
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Filter sales and purchase invoices by date
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              ["month", "This month"],
              ["30days", "Last 30 days"],
              ["year", "This year"],
              ["all", "All time"],
            ].map(([value, label]) => (
              <button
                key={value}
                onClick={() => changeFilter(value)}
                className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                  filter === value
                    ? "border-green-700 bg-green-700 text-white"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* SUMMARY CARDS */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <ReportCard
          title="Total sales"
          value={loading ? "..." : money(totalSales)}
          subtitle={`${sales.length} sales invoices`}
          icon={Receipt}
          color="green"
        />
        <ReportCard
          title="Total purchases"
          value={loading ? "..." : money(totalPurchases)}
          subtitle={`${purchases.length} purchase invoices`}
          icon={ShoppingCart}
          color="blue"
        />
        <ReportCard
          title="Active products"
          value={loading ? "..." : number(products.length)}
          subtitle="Registered products"
          icon={Package}
          color="orange"
        />
        <ReportCard
          title="Reserved stock"
          value={loading ? "..." : number(reservedStock)}
          subtitle={`${activeReservations} active reservations`}
          icon={CalendarDays}
          color="purple"
        />
      </section>

      {/* BAR CHART */}
      <section className="panel mt-5">
        <ChartHeading
          title="Sales vs purchases"
          description="Monthly comparison of sales revenue and purchase costs"
        />

        <div className="h-[320px] w-full">
          {loading ? (
            <ChartLoading />
          ) : monthlyData.length === 0 ? (
            <EmptyChart />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={monthlyData}
                margin={{ top: 15, right: 15, left: 5, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e9eee9" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(value) =>
                    new Intl.NumberFormat("en-IN", {
                      notation: "compact",
                    }).format(value)
                  }
                />
                <Tooltip formatter={(value) => money(value)} />
                <Legend />
                <Bar
                  dataKey="sales"
                  name="Sales"
                  fill="#176b45"
                  radius={[5, 5, 0, 0]}
                />
                <Bar
                  dataKey="purchases"
                  name="Purchases"
                  fill="#76a8d5"
                  radius={[5, 5, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </section>

      {/* PIE AND LINE CHARTS */}
      <section className="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-2">
        <div className="panel">
          <ChartHeading
            title="Stock distribution"
            description="Available and reserved inventory quantities"
          />

          <div className="h-[300px] w-full">
            {loading ? (
              <ChartLoading />
            ) : stockDistribution.length === 0 ? (
              <EmptyChart />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={stockDistribution}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="48%"
                    innerRadius={65}
                    outerRadius={100}
                    paddingAngle={4}
                    label={({ name, percent }) =>
                      `${name} ${(percent * 100).toFixed(1)}%`
                    }
                  >
                    <Cell fill="#176b45" />
                    <Cell fill="#e7a54a" />
                  </Pie>
                  <Tooltip formatter={(value) => number(value)} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>

          <div className="grid grid-cols-3 gap-3 border-t border-slate-100 pt-4">
            <SmallMetric label="Physical" value={number(physicalStock)} />
            <SmallMetric label="Available" value={number(availableStock)} />
            <SmallMetric label="Reserved" value={number(reservedStock)} />
          </div>
        </div>

        <div className="panel">
          <ChartHeading
            title="Sales performance"
            description="Monthly sales invoice value"
          />

          <div className="h-[300px] w-full">
            {loading ? (
              <ChartLoading />
            ) : salesTrend.length === 0 ? (
              <EmptyChart />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={salesTrend}
                  margin={{ top: 15, right: 15, left: 5, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e9eee9" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(value) =>
                      new Intl.NumberFormat("en-IN", {
                        notation: "compact",
                      }).format(value)
                    }
                  />
                  <Tooltip formatter={(value) => money(value)} />
                  <Line
                    type="monotone"
                    dataKey="revenue"
                    name="Sales revenue"
                    stroke="#176b45"
                    strokeWidth={3}
                    dot={{ r: 4, fill: "#176b45" }}
                    activeDot={{ r: 7 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </section>

      {/* CATEGORY TABLE */}
      <section className="panel mt-5">
        <ChartHeading
          title="Inventory by category"
          description="Physical, reserved and available stock grouped by product category"
        />

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>CATEGORY</th>
                <th>PHYSICAL STOCK</th>
                <th>RESERVED</th>
                <th>AVAILABLE</th>
              </tr>
            </thead>
            <tbody>
              {categoryData.map((item) => (
                <tr key={item.category}>
                  <td className="font-semibold">{item.category}</td>
                  <td>{number(item.physical)}</td>
                  <td>{number(item.reserved)}</td>
                  <td className="font-semibold text-green-700">
                    {number(item.available)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {!loading && categoryData.length === 0 && (
            <EmptyChart />
          )}

          {loading && <ChartLoading />}
        </div>
      </section>

      {/* REPORT FOOTNOTE */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
        <span>
          Reports are calculated from TERRACON company records in Supabase.
        </span>
        <button
          onClick={() => loadReports(profile?.company_id, filter)}
          disabled={loading}
          className="inline-flex items-center gap-2 font-semibold text-green-700"
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          Refresh reports
        </button>
      </div>
    </WorkspaceShell>
  );
}

function ReportCard({ title, value, subtitle, icon: Icon, color }) {
  const colors = {
    green: "bg-green-50 text-green-700",
    blue: "bg-blue-50 text-blue-700",
    orange: "bg-orange-50 text-orange-700",
    purple: "bg-purple-50 text-purple-700",
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between">
        <div className={`grid h-10 w-10 place-items-center rounded-xl ${colors[color]}`}>
          <Icon size={20} />
        </div>
        <TrendingUp size={17} className="text-slate-300" />
      </div>
      <p className="text-xs font-semibold text-slate-500">{title}</p>
      <strong className="mt-2 block break-words text-xl font-extrabold text-slate-800">
        {value}
      </strong>
      <p className="mt-2 text-xs text-slate-400">{subtitle}</p>
    </div>
  );
}

function ChartHeading({ title, description }) {
  return (
    <div className="mb-4">
      <h2 className="text-base font-bold text-slate-800">{title}</h2>
      <p className="mt-1 text-xs text-slate-500">{description}</p>
    </div>
  );
}

function SmallMetric({ label, value }) {
  return (
    <div>
      <p className="text-xs text-slate-400">{label}</p>
      <strong className="mt-1 block text-sm text-slate-800">{value}</strong>
    </div>
  );
}

function ChartLoading() {
  return (
    <div className="flex h-full items-center justify-center text-sm text-slate-400">
      Loading chart data...
    </div>
  );
}

function EmptyChart() {
  return (
    <div className="flex h-full min-h-[150px] items-center justify-center text-sm text-slate-400">
      No data available for this period.
    </div>
  );
}
