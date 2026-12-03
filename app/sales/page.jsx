
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Search,
  Plus,
  RefreshCw,
  Receipt,
  ShoppingCart,
  Wallet,
  X,
  Trash2,
  Eye,
  Pencil,
  CreditCard,
  CheckCircle2,
  AlertCircle,
  Download,
} from "lucide-react";

import { supabase } from "@/app/lib/supabase";
import WorkspaceShell from "@/app/components/workspace-shell";

const styles = {
  page: { display: "flex", flexDirection: "column", gap: 22 },
  cards: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
    gap: 16,
  },
  card: {
    background: "#fff",
    border: "1px solid #e5e7eb",
    borderRadius: 14,
    padding: 20,
  },
  cardLabel: { color: "#64748b", fontSize: 13, marginBottom: 9 },
  cardValue: { color: "#10251b", fontSize: 25, fontWeight: 750 },
  panel: {
    background: "#fff",
    border: "1px solid #e5e7eb",
    borderRadius: 14,
    padding: 20,
  },
  input: {
    width: "100%",
    padding: "11px 12px",
    border: "1px solid #d1d5db",
    borderRadius: 8,
    fontSize: 14,
    background: "#fff",
    color: "#111827",
    boxSizing: "border-box",
  },
  label: {
    display: "block",
    fontSize: 13,
    fontWeight: 650,
    color: "#374151",
    marginBottom: 7,
  },
  button: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    padding: "10px 15px",
    border: "none",
    borderRadius: 8,
    background: "#176b45",
    color: "#fff",
    fontWeight: 650,
    cursor: "pointer",
    fontSize: 13,
  },
  secondary: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    padding: "9px 13px",
    border: "1px solid #d1d5db",
    borderRadius: 8,
    background: "#fff",
    color: "#374151",
    cursor: "pointer",
    fontSize: 13,
    fontWeight: 600,
  },
  tableWrap: { overflowX: "auto", width: "100%" },
  table: {
    width: "100%",
    borderCollapse: "collapse",
    minWidth: 760,
    fontSize: 13,
  },
  th: {
    padding: "13px 12px",
    textAlign: "left",
    color: "#64748b",
    background: "#f8fafc",
    borderBottom: "1px solid #e5e7eb",
    fontWeight: 650,
    whiteSpace: "nowrap",
  },
  td: {
    padding: "14px 12px",
    borderBottom: "1px solid #f1f5f9",
    color: "#334155",
    verticalAlign: "middle",
  },
  overlay: {
    position: "fixed",
    inset: 0,
    zIndex: 1000,
    background: "rgba(15,23,42,.55)",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    padding: 16,
  },
  modal: {
    background: "#fff",
    borderRadius: 16,
    width: "100%",
    maxWidth: 950,
    maxHeight: "92vh",
    overflowY: "auto",
    padding: 24,
    boxShadow: "0 20px 60px rgba(0,0,0,.2)",
  },
  smallModal: {
    background: "#fff",
    borderRadius: 16,
    width: "100%",
    maxWidth: 540,
    maxHeight: "90vh",
    overflowY: "auto",
    padding: 24,
  },
  grid2: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
    gap: 14,
  },
  muted: { color: "#64748b", fontSize: 12 },
};

const money = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value || 0));

const today = () => new Date().toISOString().slice(0, 10);

function getErrorMessage(error) {
  return error?.message || "Something went wrong. Please try again.";
}

export default function SalesPage() {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [invoices, setInvoices] = useState([]);
  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [payments, setPayments] = useState([]);

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");

  const [showCreate, setShowCreate] = useState(false);
  const [editingInvoiceId, setEditingInvoiceId] = useState(null);
  const [showPayment, setShowPayment] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [invoiceItems, setInvoiceItems] = useState([]);
  const [selectedPayments, setSelectedPayments] = useState([]);

  const [customerName, setCustomerName] = useState("");
  const [customerInvoiceNumber, setCustomerInvoiceNumber] = useState("");
const [invoiceDate, setInvoiceDate] = useState("");
  const [notes, setNotes] = useState("");
  const [gstRate, setGstRate] = useState("18");
  const [invoiceLines, setInvoiceLines] = useState([
    { product_id: "", quantity: "1", unit_price: "0" },
  ]);

  const [paymentInvoice, setPaymentInvoice] = useState(null);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentReference, setPaymentReference] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("Bank Transfer");
 const [paymentDate, setPaymentDate] = useState("");

  const role = profile?.role;

  const canCreate = [
    "owner",
    "accountant",
    "godown_manager",
    "sales",
  ].includes(role);

  const canPay = [
    "owner",
    "accountant",
    "sales",
  ].includes(role);

  // LOAD DATA
  // Important: Do not synchronously set loading/error here.
  // This function is also called by the initial useEffect.

  const loadData = useCallback(async () => {
    try {
      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError) throw authError;

      if (!authData?.user) {
        window.location.href = "/login";
        return;
      }

      const { data: userProfile, error: profileError } =
        await supabase
          .from("profiles")
          .select("*")
          .eq("id", authData.user.id)
          .eq("is_active", true)
          .single();

      if (profileError) throw profileError;

      setProfile(userProfile);

      const companyId = userProfile.company_id;

      const [
        invoiceResult,
        productResult,
        customerResult,
        paymentResult,
      ] = await Promise.all([
        supabase
          .from("sales_invoices")
          .select("*")
          .eq("company_id", companyId)
          .order("invoice_date", { ascending: false }),

        supabase
          .from("products")
          .select(
            "id, product_code, product_name, category, unit, is_active"
          )
          .eq("company_id", companyId)
          .eq("is_active", true)
          .order("product_name"),

        supabase
          .from("customers")
          .select("id, customer_name, phone, email")
          .eq("company_id", companyId)
          .order("customer_name"),

        supabase
          .from("sales_invoice_payments")
          .select("*")
          .eq("company_id", companyId)
          .order("payment_date", { ascending: false }),
      ]);

      if (invoiceResult.error) throw invoiceResult.error;
      if (productResult.error) throw productResult.error;
      if (customerResult.error) throw customerResult.error;
      if (paymentResult.error) throw paymentResult.error;

      setInvoices(invoiceResult.data || []);
      setProducts(productResult.data || []);
      setCustomers(customerResult.data || []);
      setPayments(paymentResult.data || []);

      setError("");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // MANUAL REFRESH

  function refreshData() {
    setLoading(true);
    setError("");
    loadData();
  }

  const paymentTotal = (invoiceId) =>
    payments
      .filter((payment) => payment.invoice_id === invoiceId)
      .reduce(
        (sum, payment) => sum + Number(payment.amount || 0),
        0
      );

  const outstanding = (invoice) =>
    Math.max(
      Number(invoice.total_amount || 0) -
        paymentTotal(invoice.id),
      0
    );

  const totals = useMemo(() => {
    const totalSales = invoices.reduce(
      (sum, invoice) =>
        sum + Number(invoice.total_amount || 0),
      0
    );

    const totalReceived = payments.reduce(
      (sum, payment) =>
        sum + Number(payment.amount || 0),
      0
    );

    return {
      totalSales,
      totalReceived,
      outstanding: Math.max(totalSales - totalReceived, 0),
      invoiceCount: invoices.length,
    };
  }, [invoices, payments]);

  const filteredInvoices = useMemo(() => {
    return invoices.filter((invoice) => {
      const term = search.toLowerCase();

      const matchesSearch =
        String(invoice.internal_invoice_number || "")
          .toLowerCase()
          .includes(term) ||
        String(invoice.invoice_number || "")
          .toLowerCase()
          .includes(term) ||
        String(invoice.customer_name || "")
          .toLowerCase()
          .includes(term);

      const balance = outstanding(invoice);

      const matchesFilter =
        filter === "all" ||
        (filter === "paid" && balance <= 0.01) ||
        (filter === "pending" && balance > 0.01);

      return matchesSearch && matchesFilter;
    });
  }, [invoices, search, filter, payments]);

  const lineTotals = invoiceLines.map((line) => {
    const taxable =
      Number(line.quantity || 0) *
      Number(line.unit_price || 0);

    const gst =
      taxable * (Number(gstRate || 0) / 100);

    return {
      taxable,
      gst,
      total: taxable + gst,
    };
  });

  const invoiceSummary = lineTotals.reduce(
    (result, line) => ({
      taxable: result.taxable + line.taxable,
      gst: result.gst + line.gst,
      total: result.total + line.total,
    }),
    { taxable: 0, gst: 0, total: 0 }
  );

  function updateLine(index, field, value) {
    setInvoiceLines((current) =>
      current.map((line, i) =>
        i === index
          ? { ...line, [field]: value }
          : line
      )
    );
  }

  function addLine() {
    setInvoiceLines((current) => [
      ...current,
      {
        product_id: "",
        quantity: "1",
        unit_price: "0",
      },
    ]);
  }

  function removeLine(index) {
    setInvoiceLines((current) =>
      current.length === 1
        ? current
        : current.filter((_, i) => i !== index)
    );
  }

  function openCreate() {
    setEditingInvoiceId(null);
    setCustomerName("");
    setCustomerInvoiceNumber("");
    setInvoiceDate(today());
    setNotes("");
    setGstRate("18");

    setInvoiceLines([
      {
        product_id: "",
        quantity: "1",
        unit_price: "0",
      },
    ]);

    setError("");
    setSuccess("");
    setShowCreate(true);
  }

  // CREATE / UPDATE INVOICE

  async function createInvoice(event) {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!customerName.trim()) {
      setError("Please enter the customer name.");
      return;
    }

    if (!invoiceDate) {
      setError("Please select the invoice date.");
      return;
    }

    if (
      !invoiceLines.length ||
      invoiceLines.some(
        (line) =>
          !line.product_id ||
          Number(line.quantity) <= 0 ||
          Number(line.unit_price) < 0
      )
    ) {
      setError(
        "Please select a product and enter valid quantity and price for every line."
      );
      return;
    }

    const uniqueProducts = new Set(
      invoiceLines.map((line) => line.product_id)
    );

    if (uniqueProducts.size !== invoiceLines.length) {
      setError(
        "A product can only appear once per invoice. Combine its quantity into one line."
      );
      return;
    }

    if (
      Number(gstRate) < 0 ||
      Number(gstRate) > 100
    ) {
      setError("GST must be between 0 and 100 percent.");
      return;
    }

    setSaving(true);

    try {
      const items = invoiceLines.map((line) => ({
        product_id: line.product_id,
        quantity: Number(line.quantity),
        unit_price: Number(line.unit_price),
        gst_rate: Number(gstRate),
      }));

      const rpcName = editingInvoiceId
        ? "update_sales_invoice"
        : "create_sales_invoice";

      const rpcArgs = {
        p_customer_name: customerName.trim(),
        p_customer_invoice_number:
          customerInvoiceNumber.trim() || null,
        p_invoice_date: invoiceDate,
        p_notes: notes.trim() || null,
        p_items: items,
      };

      if (editingInvoiceId) {
        rpcArgs.p_invoice_id = editingInvoiceId;
      }

      const { error: rpcError } =
        await supabase.rpc(rpcName, rpcArgs);

      if (rpcError) throw rpcError;

      const wasEditing = Boolean(editingInvoiceId);

      setShowCreate(false);
      setEditingInvoiceId(null);

      setSuccess(
        wasEditing
          ? "Sales invoice updated successfully. Stock movements were adjusted."
          : "Sales invoice created successfully. Stock has been deducted by the database function."
      );

      await loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  // EDIT INVOICE

  async function openEdit(invoice) {
    setError("");
    setSuccess("");

    if (paymentTotal(invoice.id) > 0.001) {
      setError(
        "Invoices with recorded payments cannot be edited."
      );
      return;
    }

    setSaving(true);

    try {
      const { data, error: itemsError } =
        await supabase
          .from("sale_items")
          .select("*")
          .eq("invoice_id", invoice.id)
          .order("created_at", { ascending: true });

      if (itemsError) throw itemsError;

      if (!data?.length) {
        throw new Error("No invoice items were found.");
      }

      setEditingInvoiceId(invoice.id);
      setCustomerName(invoice.customer_name || "");
      setCustomerInvoiceNumber(
        invoice.invoice_number || ""
      );
      setInvoiceDate(invoice.invoice_date || today());
      setNotes(invoice.notes || "");

      setGstRate(String(data[0].gst_rate ?? 0));

      setInvoiceLines(
        data.map((item) => ({
          product_id: item.product_id,
          quantity: String(item.quantity),
          unit_price: String(item.unit_price),
        }))
      );

      setShowCreate(true);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  // DELETE INVOICE

  async function deleteInvoice(invoice) {
    if (paymentTotal(invoice.id) > 0.001) {
      setError(
        "Invoices with recorded payments cannot be deleted."
      );
      return;
    }

    const confirmed = window.confirm(
      `Delete invoice ${
        invoice.internal_invoice_number || ""
      } for ${invoice.customer_name}?\n\nThis will restore the sold quantities to stock. This action cannot be undone.`
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");
    setSaving(true);

    try {
      const { error: rpcError } =
        await supabase.rpc("delete_sales_invoice", {
          p_invoice_id: invoice.id,
        });

      if (rpcError) throw rpcError;

      if (selectedInvoice?.id === invoice.id) {
        setSelectedInvoice(null);
      }

      setSuccess(
        "Sales invoice deleted and stock quantities restored."
      );

      await loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  // VIEW INVOICE

  async function openInvoice(invoice) {
    setSelectedInvoice(invoice);
    setInvoiceItems([]);
    setSelectedPayments([]);
    setError("");

    const [itemsResult, paymentResult] =
      await Promise.all([
        supabase
          .from("sale_items")
          .select("*")
          .eq("invoice_id", invoice.id),

        supabase
          .from("sales_invoice_payments")
          .select("*")
          .eq("invoice_id", invoice.id)
          .order("payment_date", { ascending: false }),
      ]);

    if (itemsResult.error) {
      setError(getErrorMessage(itemsResult.error));
    } else {
      setInvoiceItems(itemsResult.data || []);
    }

    if (paymentResult.error) {
      setError(getErrorMessage(paymentResult.error));
    } else {
      setSelectedPayments(paymentResult.data || []);
    }
  }

  // RECORD PAYMENT

  function openPayment(invoice) {
    setPaymentInvoice(invoice);
    setPaymentAmount(
      outstanding(invoice).toFixed(2)
    );
    setPaymentReference("");
    setPaymentMethod("Bank Transfer");
    setPaymentDate(today());
    setError("");
    setShowPayment(true);
  }

  async function recordPayment(event) {
    event.preventDefault();

    setError("");
    setSuccess("");

    const amount = Number(paymentAmount);

    if (!paymentInvoice || amount <= 0) {
      setError("Enter a valid payment amount.");
      return;
    }

    if (
      amount >
      outstanding(paymentInvoice) + 0.001
    ) {
      setError(
        "Payment cannot exceed the outstanding balance."
      );
      return;
    }

    setSaving(true);

    try {
      const { error: rpcError } =
        await supabase.rpc(
          "record_sales_invoice_payment",
          {
            p_invoice_id: paymentInvoice.id,
            p_amount: amount,
            p_payment_reference:
              paymentReference.trim() || null,
            p_payment_method: paymentMethod,
            p_payment_date: new Date(
              paymentDate + "T12:00:00"
            ).toISOString(),
          }
        );

      if (rpcError) throw rpcError;

      setShowPayment(false);
      setPaymentInvoice(null);

      setSuccess(
        "Customer payment recorded successfully."
      );

      await loadData();

      if (selectedInvoice) {
        const updated = invoices.find(
          (item) => item.id === selectedInvoice.id
        );

        if (updated) {
          await openInvoice(updated);
        }
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  // EXPORT CSV

  function exportCSV() {
    const headers = [
      "Internal Invoice",
      "Customer Invoice",
      "Customer",
      "Date",
      "Total",
      "Received",
      "Outstanding",
    ];

    const rows = filteredInvoices.map((invoice) => [
      invoice.internal_invoice_number || "",
      invoice.invoice_number || "",
      invoice.customer_name || "",
      invoice.invoice_date || "",
      Number(invoice.total_amount || 0).toFixed(2),
      paymentTotal(invoice.id).toFixed(2),
      outstanding(invoice).toFixed(2),
    ]);

    const csv = [headers, ...rows]
      .map((row) =>
        row
          .map(
            (value) =>
              `"${String(value).replaceAll('"', '""')}"`
          )
          .join(",")
      )
      .join("\n");

    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");

    anchor.href = url;
    anchor.download = "terracon-sales-invoices.csv";
    anchor.click();

    URL.revokeObjectURL(url);
  }

  const statusLabel = (invoice) =>
    outstanding(invoice) <= 0.01
      ? "Paid"
      : paymentTotal(invoice.id) > 0
        ? "Partially Paid"
        : "Unpaid";

  return (
    <WorkspaceShell
      profile={profile}
      activePage="Sales"
      description="Manage customer invoices, sales and payments"
    >
      <div style={styles.page}>
        {error && (
          <div
            style={{
              padding: 13,
              borderRadius: 9,
              background: "#fef2f2",
              color: "#b91c1c",
              display: "flex",
              gap: 9,
              alignItems: "center",
              fontSize: 13,
            }}
          >
            <AlertCircle size={17} />
            {error}

            <button
              onClick={() => setError("")}
              style={{
                marginLeft: "auto",
                border: 0,
                background: "transparent",
                cursor: "pointer",
              }}
            >
              <X size={16} />
            </button>
          </div>
        )}

        {success && (
          <div
            style={{
              padding: 13,
              borderRadius: 9,
              background: "#ecfdf5",
              color: "#047857",
              display: "flex",
              gap: 9,
              alignItems: "center",
              fontSize: 13,
            }}
          >
            <CheckCircle2 size={17} />
            {success}

            <button
              onClick={() => setSuccess("")}
              style={{
                marginLeft: "auto",
                border: 0,
                background: "transparent",
                cursor: "pointer",
              }}
            >
              <X size={16} />
            </button>
          </div>
        )}

        {/* DASHBOARD CARDS */}

        <div style={styles.cards}>
          <div style={styles.card}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <span style={styles.cardLabel}>
                Total Sales
              </span>
              <Receipt color="#176b45" size={20} />
            </div>

            <div style={styles.cardValue}>
              {money(totals.totalSales)}
            </div>

            <div style={styles.muted}>
              Invoice value including GST
            </div>
          </div>

          <div style={styles.card}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <span style={styles.cardLabel}>
                Payments Received
              </span>
              <Wallet color="#2563eb" size={20} />
            </div>

            <div style={styles.cardValue}>
              {money(totals.totalReceived)}
            </div>

            <div style={styles.muted}>
              Recorded customer payments
            </div>
          </div>

          <div style={styles.card}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <span style={styles.cardLabel}>
                Outstanding
              </span>
              <CreditCard color="#d97706" size={20} />
            </div>

            <div style={styles.cardValue}>
              {money(totals.outstanding)}
            </div>

            <div style={styles.muted}>
              Remaining customer balances
            </div>
          </div>

          <div style={styles.card}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <span style={styles.cardLabel}>
                Total Invoices
              </span>
              <ShoppingCart color="#7c3aed" size={20} />
            </div>

            <div style={styles.cardValue}>
              {totals.invoiceCount}
            </div>

            <div style={styles.muted}>
              Sales invoices created
            </div>
          </div>
        </div>

        {/* SALES INVOICE TABLE */}

        <div style={styles.panel}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 12,
              flexWrap: "wrap",
              marginBottom: 18,
            }}
          >
            <div>
              <h2
                style={{
                  margin: 0,
                  fontSize: 18,
                  color: "#10251b",
                }}
              >
                Sales Invoices
              </h2>

              <p
                style={{
                  margin: "5px 0 0",
                  color: "#64748b",
                  fontSize: 13,
                }}
              >
                View, edit or delete unpaid invoices, and track customer payments
              </p>
            </div>

            <div
              style={{
                display: "flex",
                gap: 9,
                flexWrap: "wrap",
              }}
            >
              <button
                style={styles.secondary}
                onClick={refreshData}
                disabled={loading}
              >
                <RefreshCw size={15} />
                Refresh
              </button>

              <button
                style={styles.secondary}
                onClick={exportCSV}
              >
                <Download size={15} />
                Export CSV
              </button>

              {canCreate && (
                <button
                  style={styles.button}
                  onClick={openCreate}
                >
                  <Plus size={16} />
                  Create Sales Invoice
                </button>
              )}
            </div>
          </div>

          {/* SEARCH AND FILTER */}

          <div
            style={{
              display: "flex",
              gap: 12,
              flexWrap: "wrap",
              marginBottom: 18,
            }}
          >
            <div
              style={{
                position: "relative",
                flex: "1 1 250px",
              }}
            >
              <Search
                size={17}
                style={{
                  position: "absolute",
                  left: 12,
                  top: 12,
                  color: "#94a3b8",
                }}
              />

              <input
                style={{
                  ...styles.input,
                  paddingLeft: 38,
                }}
                placeholder="Search invoice or customer..."
                value={search}
                onChange={(event) =>
                  setSearch(event.target.value)
                }
              />
            </div>

            <select
              style={{
                ...styles.input,
                width: "auto",
                minWidth: 165,
              }}
              value={filter}
              onChange={(event) =>
                setFilter(event.target.value)
              }
            >
              <option value="all">All invoices</option>
              <option value="paid">Paid</option>
              <option value="pending">Outstanding</option>
            </select>
          </div>

          {loading ? (
            <div
              style={{
                padding: 40,
                textAlign: "center",
                color: "#64748b",
              }}
            >
              Loading sales invoices...
            </div>
          ) : filteredInvoices.length === 0 ? (
            <div
              style={{
                padding: 45,
                textAlign: "center",
              }}
            >
              <Receipt size={35} color="#94a3b8" />

              <h3
                style={{
                  color: "#334155",
                  marginBottom: 6,
                }}
              >
                No sales invoices found
              </h3>

              <p style={styles.muted}>
                Create your first sales invoice to get started.
              </p>
            </div>
          ) : (
            <div style={styles.tableWrap}>
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>
                      Invoice Number
                    </th>
                    <th style={styles.th}>Customer</th>
                    <th style={styles.th}>Date</th>
                    <th style={styles.th}>Total</th>
                    <th style={styles.th}>Received</th>
                    <th style={styles.th}>
                      Outstanding
                    </th>
                    <th style={styles.th}>Status</th>
                    <th style={styles.th}>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredInvoices.map((invoice) => {
                    const paid = paymentTotal(invoice.id);
                    const balance = outstanding(invoice);
                    const status = statusLabel(invoice);

                    return (
                      <tr key={invoice.id}>
                        <td style={styles.td}>
                          <strong
                            style={{ color: "#176b45" }}
                          >
                            {invoice.internal_invoice_number || "—"}
                          </strong>

                          {invoice.invoice_number && (
                            <div style={styles.muted}>
                              Customer ref: {invoice.invoice_number}
                            </div>
                          )}
                        </td>

                        <td style={styles.td}>
                          <strong>
                            {invoice.customer_name}
                          </strong>
                        </td>

                        <td style={styles.td}>
                          {invoice.invoice_date
                            ? new Date(
                                invoice.invoice_date + "T00:00:00"
                              ).toLocaleDateString("en-IN")
                            : "—"}
                        </td>

                        <td style={styles.td}>
                          {money(invoice.total_amount)}
                        </td>

                        <td style={styles.td}>
                          {money(paid)}
                        </td>

                        <td style={styles.td}>
                          <strong
                            style={{
                              color:
                                balance > 0.01
                                  ? "#b45309"
                                  : "#047857",
                            }}
                          >
                            {money(balance)}
                          </strong>
                        </td>

                        <td style={styles.td}>
                          <span
                            style={{
                              padding: "5px 9px",
                              borderRadius: 20,
                              fontSize: 11,
                              fontWeight: 700,
                              background:
                                status === "Paid"
                                  ? "#dcfce7"
                                  : status === "Unpaid"
                                    ? "#fee2e2"
                                    : "#fef3c7",
                              color:
                                status === "Paid"
                                  ? "#166534"
                                  : status === "Unpaid"
                                    ? "#991b1b"
                                    : "#92400e",
                            }}
                          >
                            {status}
                          </span>
                        </td>

                        <td style={styles.td}>
                          <div
                            style={{
                              display: "flex",
                              gap: 7,
                            }}
                          >
                            <button
                              style={styles.secondary}
                              title="View invoice"
                              onClick={() =>
                                openInvoice(invoice)
                              }
                            >
                              <Eye size={15} />
                            </button>

                            {paid <= 0.001 && canCreate && (
                              <>
                                <button
                                  style={styles.secondary}
                                  title="Edit invoice"
                                  onClick={() =>
                                    openEdit(invoice)
                                  }
                                  disabled={saving}
                                >
                                  <Pencil size={15} />
                                </button>

                                <button
                                  style={{
                                    ...styles.secondary,
                                    color: "#dc2626",
                                    borderColor: "#fecaca",
                                  }}
                                  title="Delete invoice"
                                  onClick={() =>
                                    deleteInvoice(invoice)
                                  }
                                  disabled={saving}
                                >
                                  <Trash2 size={15} />
                                </button>
                              </>
                            )}

                            {canPay && balance > 0.01 && (
                              <button
                                style={styles.button}
                                title="Record payment"
                                onClick={() =>
                                  openPayment(invoice)
                                }
                              >
                                <Wallet size={14} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* CREATE / EDIT INVOICE MODAL */}

        {showCreate && (
          <div style={styles.overlay}>
            <div style={styles.modal}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 22,
                }}
              >
                <div>
                  <h2
                    style={{
                      margin: 0,
                      fontSize: 21,
                      color: "#10251b",
                    }}
                  >
                    {editingInvoiceId
                      ? "Edit Sales Invoice"
                      : "Create Sales Invoice"}
                  </h2>

                  <p
                    style={{
                      margin: "5px 0 0",
                      ...styles.muted,
                    }}
                  >
                    Add customer, products and GST details
                  </p>
                </div>

                <button
                  onClick={() => {
                    setShowCreate(false);
                    setEditingInvoiceId(null);
                  }}
                  style={{
                    border: 0,
                    background: "transparent",
                    cursor: "pointer",
                  }}
                >
                  <X size={22} />
                </button>
              </div>

              <form onSubmit={createInvoice}>
                <div style={styles.grid2}>
                  <div>
                    <label style={styles.label}>
                      Customer Name *
                    </label>

                    <input
                      list="sales-customer-options"
                      style={styles.input}
                      placeholder="Enter customer name"
                      value={customerName}
                      onChange={(event) =>
                        setCustomerName(event.target.value)
                      }
                      required
                    />

                    <datalist id="sales-customer-options">
                      {customers.map((customer) => (
                        <option
                          key={customer.id}
                          value={customer.customer_name}
                        />
                      ))}
                    </datalist>
                  </div>

                  <div>
                    <label style={styles.label}>
                      Customer Invoice Reference
                    </label>

                    <input
                      style={styles.input}
                      placeholder="Optional reference number"
                      value={customerInvoiceNumber}
                      onChange={(event) =>
                        setCustomerInvoiceNumber(
                          event.target.value
                        )
                      }
                    />
                  </div>

                  <div>
                    <label style={styles.label}>
                      Invoice Date *
                    </label>

                    <input
                      type="date"
                      style={styles.input}
                      value={invoiceDate}
                      onChange={(event) =>
                        setInvoiceDate(event.target.value)
                      }
                      required
                    />
                  </div>

                  <div>
                    <label style={styles.label}>
                      GST Rate (%)
                    </label>

                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      style={styles.input}
                      value={gstRate}
                      onChange={(event) =>
                        setGstRate(event.target.value)
                      }
                    />
                  </div>
                </div>

                {/* PRODUCTS */}

                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    margin: "25px 0 12px",
                    gap: 10,
                  }}
                >
                  <h3
                    style={{
                      margin: 0,
                      fontSize: 16,
                    }}
                  >
                    Products
                  </h3>

                  <button
                    type="button"
                    style={styles.secondary}
                    onClick={addLine}
                  >
                    <Plus size={15} />
                    Add Product
                  </button>
                </div>

                {invoiceLines.map((line, index) => {
                  const product = products.find(
                    (p) => p.id === line.product_id
                  );

                  return (
                    <div
                      key={index}
                      style={{
                        display: "grid",
                        gridTemplateColumns:
                          "minmax(180px, 2fr) minmax(90px, .7fr) minmax(110px, 1fr) auto",
                        gap: 10,
                        alignItems: "end",
                        padding: "13px 0",
                        borderBottom: "1px solid #e5e7eb",
                      }}
                    >
                      <div>
                        <label style={styles.label}>
                          Product
                        </label>

                        <select
                          style={styles.input}
                          value={line.product_id}
                          onChange={(event) =>
                            updateLine(
                              index,
                              "product_id",
                              event.target.value
                            )
                          }
                          required
                        >
                          <option value="">
                            Select product
                          </option>

                          {products.map((p) => (
                            <option
                              key={p.id}
                              value={p.id}
                            >
                              {p.product_code
                                ? `${p.product_code} — `
                                : ""}
                              {p.product_name}
                            </option>
                          ))}
                        </select>

                        {product && (
                          <div style={styles.muted}>
                            {product.category || "Product"} ·{" "}
                            {product.unit || "Unit"}
                          </div>
                        )}
                      </div>

                      <div>
                        <label style={styles.label}>
                          Quantity
                        </label>

                        <input
                          type="number"
                          min="0.001"
                          step="0.001"
                          style={styles.input}
                          value={line.quantity}
                          onChange={(event) =>
                            updateLine(
                              index,
                              "quantity",
                              event.target.value
                            )
                          }
                          required
                        />
                      </div>

                      <div>
                        <label style={styles.label}>
                          Unit Price (₹)
                        </label>

                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          style={styles.input}
                          value={line.unit_price}
                          onChange={(event) =>
                            updateLine(
                              index,
                              "unit_price",
                              event.target.value
                            )
                          }
                          required
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => removeLine(index)}
                        disabled={invoiceLines.length === 1}
                        style={{
                          ...styles.secondary,
                          color: "#dc2626",
                          opacity:
                            invoiceLines.length === 1
                              ? 0.35
                              : 1,
                        }}
                        title="Remove product"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  );
                })}

                {/* NOTES */}

                <div style={{ marginTop: 22 }}>
                  <label style={styles.label}>
                    Notes
                  </label>

                  <textarea
                    style={{
                      ...styles.input,
                      minHeight: 75,
                      resize: "vertical",
                    }}
                    placeholder="Optional invoice notes..."
                    value={notes}
                    onChange={(event) =>
                      setNotes(event.target.value)
                    }
                  />
                </div>

                {/* GST SUMMARY */}

                <div
                  style={{
                    marginTop: 20,
                    marginLeft: "auto",
                    maxWidth: 360,
                    background: "#f8fafc",
                    borderRadius: 10,
                    padding: 16,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      marginBottom: 9,
                      fontSize: 13,
                    }}
                  >
                    <span>Taxable Amount</span>
                    <strong>
                      {money(invoiceSummary.taxable)}
                    </strong>
                  </div>

                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      marginBottom: 9,
                      fontSize: 13,
                    }}
                  >
                    <span>
                      GST ({Number(gstRate || 0)}%)
                    </span>
                    <strong>
                      {money(invoiceSummary.gst)}
                    </strong>
                  </div>

                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      borderTop: "1px solid #d1d5db",
                      paddingTop: 12,
                      marginTop: 10,
                      fontSize: 17,
                      fontWeight: 750,
                      color: "#176b45",
                    }}
                  >
                    <span>Grand Total</span>
                    <span>
                      {money(invoiceSummary.total)}
                    </span>
                  </div>
                </div>

                {/* FORM ACTIONS */}

                <div
                  style={{
                    display: "flex",
                    justifyContent: "flex-end",
                    gap: 10,
                    marginTop: 23,
                    flexWrap: "wrap",
                  }}
                >
                  <button
                    type="button"
                    style={styles.secondary}
                    onClick={() => {
                      setShowCreate(false);
                      setEditingInvoiceId(null);
                    }}
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    style={styles.button}
                    disabled={saving}
                  >
                    <CheckCircle2 size={16} />

                    {saving
                      ? editingInvoiceId
                        ? "Updating..."
                        : "Creating..."
                      : editingInvoiceId
                        ? "Save Changes"
                        : "Create Invoice"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* RECORD PAYMENT MODAL */}

        {showPayment && paymentInvoice && (
          <div style={styles.overlay}>
            <div style={styles.smallModal}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 20,
                }}
              >
                <div>
                  <h2
                    style={{
                      margin: 0,
                      fontSize: 20,
                    }}
                  >
                    Record Payment
                  </h2>

                  <p
                    style={{
                      ...styles.muted,
                      margin: "5px 0 0",
                    }}
                  >
                    {paymentInvoice.internal_invoice_number} ·{" "}
                    {paymentInvoice.customer_name}
                  </p>
                </div>

                <button
                  onClick={() => setShowPayment(false)}
                  style={{
                    border: 0,
                    background: "transparent",
                    cursor: "pointer",
                  }}
                >
                  <X size={21} />
                </button>
              </div>

              <div
                style={{
                  background: "#f8fafc",
                  borderRadius: 10,
                  padding: 15,
                  marginBottom: 20,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    marginBottom: 8,
                  }}
                >
                  <span style={styles.muted}>
                    Invoice Total
                  </span>
                  <strong>
                    {money(paymentInvoice.total_amount)}
                  </strong>
                </div>

                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    marginBottom: 8,
                  }}
                >
                  <span style={styles.muted}>
                    Already Received
                  </span>
                  <strong>
                    {money(paymentTotal(paymentInvoice.id))}
                  </strong>
                </div>

                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    color: "#b45309",
                  }}
                >
                  <strong>Outstanding</strong>
                  <strong>
                    {money(outstanding(paymentInvoice))}
                  </strong>
                </div>
              </div>

              <form onSubmit={recordPayment}>
                <div style={{ marginBottom: 14 }}>
                  <label style={styles.label}>
                    Payment Amount (₹) *
                  </label>

                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    max={outstanding(paymentInvoice)}
                    style={styles.input}
                    value={paymentAmount}
                    onChange={(event) =>
                      setPaymentAmount(event.target.value)
                    }
                    required
                  />
                </div>

                <div style={{ marginBottom: 14 }}>
                  <label style={styles.label}>
                    Payment Method
                  </label>

                  <select
                    style={styles.input}
                    value={paymentMethod}
                    onChange={(event) =>
                      setPaymentMethod(event.target.value)
                    }
                  >
                    <option>Bank Transfer</option>
                    <option>Cash</option>
                    <option>UPI</option>
                    <option>Cheque</option>
                    <option>Card</option>
                    <option>Other</option>
                  </select>
                </div>

                <div style={{ marginBottom: 14 }}>
                  <label style={styles.label}>
                    Payment Reference
                  </label>

                  <input
                    style={styles.input}
                    placeholder="Transaction/reference number"
                    value={paymentReference}
                    onChange={(event) =>
                      setPaymentReference(event.target.value)
                    }
                  />
                </div>

                <div style={{ marginBottom: 20 }}>
                  <label style={styles.label}>
                    Payment Date
                  </label>

                  <input
                    type="date"
                    style={styles.input}
                    value={paymentDate}
                    onChange={(event) =>
                      setPaymentDate(event.target.value)
                    }
                    required
                  />
                </div>

                <div
                  style={{
                    display: "flex",
                    justifyContent: "flex-end",
                    gap: 10,
                  }}
                >
                  <button
                    type="button"
                    style={styles.secondary}
                    onClick={() => setShowPayment(false)}
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    style={styles.button}
                    disabled={saving}
                  >
                    <Wallet size={15} />
                    {saving
                      ? "Saving..."
                      : "Record Payment"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* INVOICE DETAILS MODAL */}

        {selectedInvoice && (
          <div style={styles.overlay}>
            <div style={styles.modal}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 20,
                }}
              >
                <div>
                  <h2
                    style={{
                      margin: 0,
                      fontSize: 21,
                    }}
                  >
                    Invoice Details
                  </h2>

                  <p
                    style={{
                      ...styles.muted,
                      margin: "5px 0 0",
                    }}
                  >
                    {selectedInvoice.internal_invoice_number}
                  </p>
                </div>

                <button
                  onClick={() => setSelectedInvoice(null)}
                  style={{
                    border: 0,
                    background: "transparent",
                    cursor: "pointer",
                  }}
                >
                  <X size={22} />
                </button>
              </div>

              {/* INVOICE SUMMARY */}

              <div style={styles.grid2}>
                <div style={styles.card}>
                  <div style={styles.cardLabel}>
                    Customer
                  </div>
                  <strong>
                    {selectedInvoice.customer_name}
                  </strong>
                </div>

                <div style={styles.card}>
                  <div style={styles.cardLabel}>
                    Invoice Date
                  </div>
                  <strong>
                    {selectedInvoice.invoice_date || "—"}
                  </strong>
                </div>

                <div style={styles.card}>
                  <div style={styles.cardLabel}>
                    Invoice Total
                  </div>
                  <strong>
                    {money(selectedInvoice.total_amount)}
                  </strong>
                </div>

                <div style={styles.card}>
                  <div style={styles.cardLabel}>
                    Outstanding
                  </div>
                  <strong style={{ color: "#b45309" }}>
                    {money(outstanding(selectedInvoice))}
                  </strong>
                </div>
              </div>

              {/* INVOICE PRODUCTS */}

              <h3
                style={{
                  fontSize: 16,
                  margin: "25px 0 12px",
                }}
              >
                Invoice Products
              </h3>

              <div style={styles.tableWrap}>
                <table style={styles.table}>
                  <thead>
                    <tr>
                      <th style={styles.th}>Product</th>
                      <th style={styles.th}>Quantity</th>
                      <th style={styles.th}>Unit Price</th>
                      <th style={styles.th}>Taxable</th>
                      <th style={styles.th}>GST</th>
                      <th style={styles.th}>Line Total</th>
                    </tr>
                  </thead>

                  <tbody>
                    {invoiceItems.map((item) => (
                      <tr key={item.id}>
                        <td style={styles.td}>
                          {products.find(
                            (p) => p.id === item.product_id
                          )?.product_name || item.product_id}
                        </td>

                        <td style={styles.td}>
                          {item.quantity}
                        </td>

                        <td style={styles.td}>
                          {money(item.unit_price)}
                        </td>

                        <td style={styles.td}>
                          {money(item.taxable_amount)}
                        </td>

                        <td style={styles.td}>
                          {money(item.gst_amount)}
                          <div style={styles.muted}>
                            {item.gst_rate}%
                          </div>
                        </td>

                        <td style={styles.td}>
                          <strong>
                            {money(
                              item.total_with_gst ??
                                item.line_total
                            )}
                          </strong>
                        </td>
                      </tr>
                    ))}

                    {invoiceItems.length === 0 && (
                      <tr>
                        <td
                          colSpan={6}
                          style={{
                            ...styles.td,
                            textAlign: "center",
                          }}
                        >
                          No invoice items found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* PAYMENT HISTORY */}

              <h3
                style={{
                  fontSize: 16,
                  margin: "25px 0 12px",
                }}
              >
                Payment History
              </h3>

              {selectedPayments.length === 0 ? (
                <p style={styles.muted}>
                  No payments recorded for this invoice.
                </p>
              ) : (
                <div style={styles.tableWrap}>
                  <table style={styles.table}>
                    <thead>
                      <tr>
                        <th style={styles.th}>Date</th>
                        <th style={styles.th}>Amount</th>
                        <th style={styles.th}>Method</th>
                        <th style={styles.th}>Reference</th>
                      </tr>
                    </thead>

                    <tbody>
                      {selectedPayments.map((payment) => (
                        <tr key={payment.id}>
                          <td style={styles.td}>
                            {payment.payment_date
                              ? new Date(
                                  payment.payment_date
                                ).toLocaleDateString("en-IN")
                              : "—"}
                          </td>

                          <td style={styles.td}>
                            {money(payment.amount)}
                          </td>

                          <td style={styles.td}>
                            {payment.payment_method || "—"}
                          </td>

                          <td style={styles.td}>
                            {payment.payment_reference || "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {selectedInvoice.notes && (
                <div style={{ marginTop: 20 }}>
                  <strong style={{ fontSize: 13 }}>
                    Notes
                  </strong>

                  <p
                    style={{
                      color: "#64748b",
                      fontSize: 13,
                    }}
                  >
                    {selectedInvoice.notes}
                  </p>
                </div>
              )}

              {/* DETAILS ACTIONS */}

              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: 10,
                  marginTop: 22,
                }}
              >
                {canPay &&
                  outstanding(selectedInvoice) > 0.01 && (
                    <button
                      style={styles.button}
                      onClick={() => {
                        const invoice = selectedInvoice;
                        setSelectedInvoice(null);
                        openPayment(invoice);
                      }}
                    >
                      <Wallet size={15} />
                      Record Payment
                    </button>
                  )}

                <button
                  style={styles.secondary}
                  onClick={() => setSelectedInvoice(null)}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </WorkspaceShell>
  );
}
