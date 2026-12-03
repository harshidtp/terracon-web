"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Package,
  RefreshCw,
  TrendingUp,
  TrendingDown,
  Lock,
  History,
  CalendarDays,
  User,
  FileText,
  Loader2,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";

import { supabase } from "@/app/lib/supabase";

const money = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value || 0));

function formatDate(value) {
  if (!value) return "—";

  return new Date(value).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function movementLabel(type) {
  const labels = {
    purchase_in: "Purchase received",
    sale_out: "Sale",
    purchase_edit_reversal: "Purchase edit adjustment",
    purchase_delete_reversal: "Purchase deletion adjustment",
    sale_edit_reversal: "Sales edit adjustment",
    sale_delete_reversal: "Sales deletion adjustment",
    adjustment_in: "Stock added",
    adjustment_out: "Stock removed",
    reservation: "Reservation",
    reservation_release: "Reservation released",
  };

  if (labels[type]) return labels[type];

  return String(type || "Stock movement")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function quantityText(value, unit) {
  const number = Number(value || 0);

  return `${number > 0 ? "+" : ""}${number.toLocaleString("en-IN")} ${unit || ""}`.trim();
}

function ProductHistoryContent() {
  const router = useRouter();
  const params = useParams();
  const productId = params.id;

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const [profile, setProfile] = useState(null);
  const [product, setProduct] = useState(null);
  const [stock, setStock] = useState(null);
  const [movements, setMovements] = useState([]);
  const [reservations, setReservations] = useState([]);

  const loadHistory = useCallback(async (isRefresh = false) => {
    if (!productId) return;

    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError("");

    try {
      // AUTHENTICATION
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        router.replace("/login");
        return;
      }

      const { data: userProfile, error: profileError } = await supabase
        .from("profiles")
        .select("id, company_id, full_name, role, is_active")
        .eq("id", user.id)
        .single();

      if (profileError || !userProfile || !userProfile.is_active) {
        throw new Error("Your active company profile could not be found.");
      }

      setProfile(userProfile);

      // LOAD PRODUCT
      const { data: productData, error: productError } = await supabase
        .from("products")
        .select("*")
        .eq("id", productId)
        .eq("company_id", userProfile.company_id)
        .single();

      if (productError) throw productError;

      setProduct(productData);

      // LOAD STOCK SUMMARY, MOVEMENTS AND RESERVATIONS
      const [stockResult, movementResult, reservationResult] =
        await Promise.all([
          supabase
            .from("stock_summary")
            .select("*")
            .eq("company_id", userProfile.company_id)
            .eq("product_id", productId)
            .maybeSingle(),

          supabase
            .from("stock_movements")
            .select("*")
            .eq("company_id", userProfile.company_id)
            .eq("product_id", productId)
            .order("created_at", { ascending: false }),

          supabase
            .from("stock_reservations")
            .select("*")
            .eq("company_id", userProfile.company_id)
            .eq("product_id", productId)
            .order("blocked_at", { ascending: false }),
        ]);

      if (stockResult.error) throw stockResult.error;
      if (movementResult.error) throw movementResult.error;
      if (reservationResult.error) throw reservationResult.error;

      setStock(stockResult.data || null);
      setMovements(movementResult.data || []);
      setReservations(reservationResult.data || []);
    } catch (err) {
      console.error("Product history loading error:", err);
      setError(err.message || "Unable to load product transaction history.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [productId, router]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const physicalStock = Number(stock?.physical_stock || 0);
  const blockedStock = Number(stock?.blocked_stock || 0);
  const availableStock = Number(stock?.available_stock || 0);

  const activeReservations = reservations.filter(
    (reservation) => reservation.status === "active"
  );

  const totalMovementIn = movements.reduce((total, movement) => {
    const quantity = Number(movement.quantity_delta || 0);
    return total + (quantity > 0 ? quantity : 0);
  }, 0);

  const totalMovementOut = movements.reduce((total, movement) => {
    const quantity = Number(movement.quantity_delta || 0);
    return total + (quantity < 0 ? Math.abs(quantity) : 0);
  }, 0);

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-[#f4f7f5]">
        <div className="text-center">
          <Loader2
            size={34}
            className="mx-auto mb-3 animate-spin text-green-700"
          />
          <p className="text-sm text-slate-500">
            Loading product transaction history...
          </p>
        </div>
      </main>
    );
  }

  if (error && !product) {
    return (
      <main className="min-h-screen bg-[#f4f7f5] p-5">
        <div className="max-w-3xl mx-auto">
          <button
            onClick={() => router.push("/products")}
            className="mb-5 flex items-center gap-2 text-sm text-slate-600"
          >
            <ArrowLeft size={17} />
            Back to products
          </button>

          <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-red-700">
            <AlertCircle size={22} className="mb-2" />
            {error}
          </div>
        </div>
      </main>
    );
  }

  if (!product) return null;

  return (
    <main className="min-h-screen bg-[#f4f7f5] text-[#193126]">
      {/* HEADER */}
      <header className="sticky top-0 z-20 border-b border-[#e6ede8] bg-white px-5 py-4 md:px-8">
        <div className="mx-auto flex max-w-[1500px] items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push("/products")}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 hover:bg-slate-50"
              title="Back to products"
            >
              <ArrowLeft size={19} />
            </button>

            <div>
              <p className="text-xs text-slate-500">
                Workspace / Products / Transaction history
              </p>

              <h1 className="mt-1 text-xl font-bold md:text-2xl">
                Product history
              </h1>
            </div>
          </div>

          <button
            onClick={() => loadHistory(true)}
            disabled={refreshing}
            className="flex h-10 items-center gap-2 rounded-xl border border-slate-200 px-3 text-sm hover:bg-slate-50"
          >
            <RefreshCw
              size={16}
              className={refreshing ? "animate-spin" : ""}
            />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-[1500px] p-5 md:p-8">
        {error && (
          <div className="mb-5 flex gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle size={18} />
            {error}
          </div>
        )}

        {/* PRODUCT INFORMATION */}
        <section className="mb-6 rounded-2xl border border-[#e6ede8] bg-white p-5 shadow-sm md:p-7">
          <div className="flex flex-col justify-between gap-5 md:flex-row md:items-center">
            <div className="flex items-start gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-green-50 text-green-700">
                <Package size={28} />
              </div>

              <div>
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-bold text-green-700">
                    {product.category}
                  </span>

                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      product.is_active
                        ? "bg-green-50 text-green-700"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {product.is_active ? "Active" : "Inactive"}
                  </span>
                </div>

                <h2 className="text-2xl font-bold">
                  {product.product_name}
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Product code: {product.product_code}
                </p>
              </div>
            </div>

            <button
              onClick={() => router.push("/products")}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold hover:bg-slate-50"
            >
              Back to catalogue
            </button>
          </div>

          <div className="mt-6 grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2 lg:grid-cols-4">
            <ProductInfo label="Material" value={product.material} />
            <ProductInfo label="Colour" value={product.colour} />
            <ProductInfo label="Dimensions" value={product.dimensions} />
            <ProductInfo label="Finish" value={product.finish} />
          </div>
        </section>

        {/* STOCK SUMMARY */}
        <section className="mb-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StockCard
            title="Physical stock"
            value={physicalStock}
            unit={product.unit}
            subtitle="Total recorded stock"
            icon={Package}
            color="green"
          />

          <StockCard
            title="Blocked stock"
            value={blockedStock}
            unit={product.unit}
            subtitle="Reserved for customers"
            icon={Lock}
            color="orange"
          />

          <StockCard
            title="Available stock"
            value={availableStock}
            unit={product.unit}
            subtitle="Available to sell"
            icon={CheckCircle2}
            color="blue"
          />

          <StockCard
            title="Minimum stock"
            value={Number(product.min_stock || 0)}
            unit={product.unit}
            subtitle="Reorder threshold"
            icon={AlertCircle}
            color="purple"
          />
        </section>

        {/* MOVEMENT TOTALS */}
        <section className="mb-7 grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-[#e6ede8] bg-white p-5">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-green-50 text-green-700">
                <TrendingUp size={20} />
              </div>

              <div>
                <p className="text-xs text-slate-500">
                  Total positive movements
                </p>

                <strong className="mt-1 block text-2xl">
                  {totalMovementIn.toLocaleString("en-IN")} {product.unit}
                </strong>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#e6ede8] bg-white p-5">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-50 text-red-600">
                <TrendingDown size={20} />
              </div>

              <div>
                <p className="text-xs text-slate-500">
                  Total negative movements
                </p>

                <strong className="mt-1 block text-2xl">
                  {totalMovementOut.toLocaleString("en-IN")} {product.unit}
                </strong>
              </div>
            </div>
          </div>
        </section>

        {/* TRANSACTION HISTORY */}
        <section className="mb-7 overflow-hidden rounded-2xl border border-[#e6ede8] bg-white shadow-sm">
          <div className="flex flex-col justify-between gap-3 border-b border-slate-100 p-5 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-green-50 text-green-700">
                <History size={20} />
              </div>

              <div>
                <h3 className="font-bold text-lg">
                  Stock transaction history
                </h3>

                <p className="mt-1 text-xs text-slate-500">
                  Every recorded stock movement for this product
                </p>
              </div>
            </div>

            <span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600">
              {movements.length} transactions
            </span>
          </div>

          {movements.length === 0 ? (
            <EmptyState message="No stock transactions have been recorded for this product yet." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-left">
                <thead className="bg-[#f8faf8] text-[11px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-4">Date</th>
                    <th className="px-5 py-4">Transaction</th>
                    <th className="px-5 py-4">Reference</th>
                    <th className="px-5 py-4">Quantity change</th>
                    <th className="px-5 py-4">Notes</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {movements.map((movement) => {
                    const quantity = Number(movement.quantity_delta || 0);
                    const positive = quantity > 0;

                    return (
                      <tr
                        key={movement.id}
                        className="transition hover:bg-slate-50"
                      >
                        <td className="px-5 py-4 text-sm text-slate-600">
                          {formatDate(movement.created_at)}
                        </td>

                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2">
                            <span
                              className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                                positive
                                  ? "bg-green-50 text-green-700"
                                  : quantity < 0
                                    ? "bg-red-50 text-red-600"
                                    : "bg-slate-100 text-slate-500"
                              }`}
                            >
                              {positive ? (
                                <TrendingUp size={16} />
                              ) : (
                                <TrendingDown size={16} />
                              )}
                            </span>

                            <span className="text-sm font-semibold">
                              {movementLabel(movement.movement_type)}
                            </span>
                          </div>
                        </td>

                        <td className="px-5 py-4 text-sm text-slate-600">
                          {movement.reference_number || "—"}
                        </td>

                        <td
                          className={`px-5 py-4 text-sm font-bold ${
                            positive
                              ? "text-green-700"
                              : quantity < 0
                                ? "text-red-600"
                                : "text-slate-600"
                          }`}
                        >
                          {quantityText(quantity, product.unit)}
                        </td>

                        <td className="max-w-xs px-5 py-4 text-sm text-slate-500">
                          {movement.notes || "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* RESERVATION HISTORY */}
        <section className="overflow-hidden rounded-2xl border border-[#e6ede8] bg-white shadow-sm">
          <div className="flex flex-col justify-between gap-3 border-b border-slate-100 p-5 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-orange-700">
                <Lock size={20} />
              </div>

              <div>
                <h3 className="font-bold text-lg">
                  Reservation history
                </h3>

                <p className="mt-1 text-xs text-slate-500">
                  Customers who blocked or reserved this product
                </p>
              </div>
            </div>

            <span className="rounded-full bg-orange-50 px-3 py-1.5 text-xs font-semibold text-orange-700">
              {activeReservations.length} active reservations
            </span>
          </div>

          {reservations.length === 0 ? (
            <EmptyState message="No reservations have been recorded for this product." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-left">
                <thead className="bg-[#f8faf8] text-[11px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-4">Blocked date</th>
                    <th className="px-5 py-4">Customer ID</th>
                    <th className="px-5 py-4">Quantity</th>
                    <th className="px-5 py-4">Status</th>
                    <th className="px-5 py-4">Notes</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {reservations.map((reservation) => (
                    <tr
                      key={reservation.id}
                      className="transition hover:bg-slate-50"
                    >
                      <td className="px-5 py-4 text-sm text-slate-600">
                        {formatDate(reservation.blocked_at)}
                      </td>

                      <td className="px-5 py-4 text-sm text-slate-600">
                        {reservation.customer_id || "—"}
                      </td>

                      <td className="px-5 py-4 text-sm font-semibold">
                        {Number(reservation.quantity || 0).toLocaleString(
                          "en-IN"
                        )}{" "}
                        {product.unit}
                      </td>

                      <td className="px-5 py-4">
                        <ReservationBadge status={reservation.status} />
                      </td>

                      <td className="px-5 py-4 text-sm text-slate-500">
                        {reservation.notes || "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <p className="mt-5 text-xs text-slate-400">
          Product history is based on the stock movement and reservation
          records currently stored in your TERRACON database.
        </p>
      </div>
    </main>
  );
}
export default function ProductHistoryPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen flex items-center justify-center bg-[#f4f7f5]">
          <div className="text-center">
            <Loader2
              size={34}
              className="mx-auto mb-3 animate-spin text-green-700"
            />
            <p className="text-sm text-slate-500">
              Loading product history...
            </p>
          </div>
        </main>
      }
    >
      <ProductHistoryContent />
    </Suspense>
  );
}
function ProductInfo({ label, value }) {
  return (
    <div>
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-1 text-sm font-semibold">
        {value || "Not specified"}
      </p>
    </div>
  );
}

function StockCard({ title, value, unit, subtitle, icon: Icon, color }) {
  const colors = {
    green: "bg-green-50 text-green-700",
    orange: "bg-orange-50 text-orange-700",
    blue: "bg-blue-50 text-blue-700",
    purple: "bg-purple-50 text-purple-700",
  };

  return (
    <div className="rounded-2xl border border-[#e6ede8] bg-white p-5">
      <div className="mb-4 flex items-center justify-between">
        <span className="text-sm text-slate-500">{title}</span>

        <div
          className={`flex h-10 w-10 items-center justify-center rounded-xl ${colors[color]}`}
        >
          <Icon size={20} />
        </div>
      </div>

      <strong className="block text-2xl font-bold">
        {Number(value || 0).toLocaleString("en-IN")}{" "}
        <span className="text-sm font-medium text-slate-500">{unit}</span>
      </strong>

      <p className="mt-2 text-xs text-slate-400">{subtitle}</p>
    </div>
  );
}

function ReservationBadge({ status }) {
  const styles = {
    active: "bg-orange-50 text-orange-700",
    completed: "bg-green-50 text-green-700",
    cancelled: "bg-slate-100 text-slate-600",
  };

  return (
    <span
      className={`rounded-full px-3 py-1 text-xs font-semibold ${
        styles[status] || "bg-slate-100 text-slate-600"
      }`}
    >
      {status || "Unknown"}
    </span>
  );
}

function EmptyState({ message }) {
  return (
    <div className="p-10 text-center">
      <FileText size={30} className="mx-auto mb-3 text-slate-300" />
      <p className="text-sm text-slate-500">{message}</p>
    </div>
  );
}