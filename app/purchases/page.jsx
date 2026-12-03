"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  Package,
  Search,
  Eye,
  Pencil,
  Trash2,
  Wallet,
  CreditCard,
  RefreshCw,
  ShoppingCart,
  X,
  AlertTriangle,
} from "lucide-react";

import { supabase } from "@/app/lib/supabase";
import WorkspaceShell from "@/app/components/workspace-shell";

const CURRENCY = "INR";

const money = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: CURRENCY,
    maximumFractionDigits: 2,
  }).format(Number(value || 0));

const today = () => new Date().toISOString().slice(0, 10);

const emptyItem = () => ({
  product_id: "",
  quantity: "1",
  unit_price: "",
  gst_rate: "0",
});

export default function PurchasesPage() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [profile, setProfile] = useState(null);
  const [products, setProducts] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [items, setItems] = useState([]);
  const [payments, setPayments] = useState([]);

  const [search, setSearch] = useState("");

  const [showCreate, setShowCreate] = useState(false);
  const [showPayment, setShowPayment] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [editingInvoiceId, setEditingInvoiceId] = useState(null);

  const [supplierName, setSupplierName] = useState("");
  const [supplierInvoiceNumber, setSupplierInvoiceNumber] = useState("");
  const [invoiceDate, setInvoiceDate] = useState(today());
  const [notes, setNotes] = useState("");
  const [invoiceItems, setInvoiceItems] = useState([emptyItem()]);

  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentReference, setPaymentReference] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("Bank Transfer");
  const [paymentDate, setPaymentDate] = useState(today());

  const canCreate = [
    "owner",
    "accountant",
    "godown_manager",
  ].includes(profile?.role);

  const canPay = ["owner", "accountant"].includes(profile?.role);

  // --------------------------------------------------
  // LOAD DATA
  // --------------------------------------------------

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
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

      const [productsResult, invoicesResult] = await Promise.all([
        supabase
          .from("products")
          .select("id, product_code, product_name, category, unit, is_active")
          .eq("company_id", userProfile.company_id)
          .eq("is_active", true)
          .order("product_name"),

        supabase
          .from("purchase_invoices")
          .select("*")
          .eq("company_id", userProfile.company_id)
          .order("created_at", { ascending: false }),
      ]);

      if (productsResult.error) throw productsResult.error;
      if (invoicesResult.error) throw invoicesResult.error;

      const invoiceRows = invoicesResult.data || [];
      const invoiceIds = invoiceRows.map((invoice) => invoice.id);

      setProducts(productsResult.data || []);
      setInvoices(invoiceRows);

      if (invoiceIds.length > 0) {
        const [itemsResult, paymentsResult] = await Promise.all([
          supabase
            .from("purchase_items")
            .select("*")
            .in("invoice_id", invoiceIds),

          supabase
            .from("purchase_invoice_payments")
            .select("*")
            .in("invoice_id", invoiceIds)
            .order("payment_date", { ascending: false }),
        ]);

        if (itemsResult.error) throw itemsResult.error;
        if (paymentsResult.error) throw paymentsResult.error;

        setItems(itemsResult.data || []);
        setPayments(paymentsResult.data || []);
      } else {
        setItems([]);
        setPayments([]);
      }
    } catch (err) {
      console.error("Purchases loading error:", err);
      setError(err.message || "Unable to load purchases.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // --------------------------------------------------
  // CALCULATIONS
  // --------------------------------------------------

  const productMap = useMemo(
    () => Object.fromEntries(products.map((product) => [product.id, product])),
    [products]
  );

  const itemTotals = useMemo(
    () =>
      invoiceItems.map((item) => {
        const quantity = Number(item.quantity) || 0;
        const price = Number(item.unit_price) || 0;
        const gst = Number(item.gst_rate) || 0;

        const taxable = quantity * price;
        const gstAmount = (taxable * gst) / 100;

        return {
          taxable,
          gstAmount,
          total: taxable + gstAmount,
        };
      }),
    [invoiceItems]
  );

  const invoiceTotal = itemTotals.reduce(
    (sum, item) => sum + item.total,
    0
  );

  const totalTaxable = itemTotals.reduce(
    (sum, item) => sum + item.taxable,
    0
  );

  const totalGst = itemTotals.reduce(
    (sum, item) => sum + item.gstAmount,
    0
  );

  const paidByInvoice = useMemo(() => {
    const result = {};

    payments.forEach((payment) => {
      result[payment.invoice_id] =
        (result[payment.invoice_id] || 0) + Number(payment.amount || 0);
    });

    return result;
  }, [payments]);

  const getPaid = (invoiceId) => paidByInvoice[invoiceId] || 0;

  const getOutstanding = (invoice) =>
    Math.max(
      Number(invoice.total_amount || 0) - getPaid(invoice.id),
      0
    );

  const totalPurchases = invoices.reduce(
    (sum, invoice) => sum + Number(invoice.total_amount || 0),
    0
  );

  const totalPaid = invoices.reduce(
    (sum, invoice) => sum + getPaid(invoice.id),
    0
  );

  const totalOutstanding = Math.max(totalPurchases - totalPaid, 0);

  const filteredInvoices = invoices.filter((invoice) => {
    const term = search.toLowerCase();

    return (
      (invoice.supplier_name || "").toLowerCase().includes(term) ||
      (invoice.internal_invoice_number || "").toLowerCase().includes(term) ||
      (invoice.invoice_number || "").toLowerCase().includes(term)
    );
  });

  const invoiceItemsFor = (invoiceId) =>
    items.filter((item) => item.invoice_id === invoiceId);

  const paymentsFor = (invoiceId) =>
    payments.filter((payment) => payment.invoice_id === invoiceId);

  function paymentStatus(invoice) {
    const paid = getPaid(invoice.id);
    const outstanding = getOutstanding(invoice);

    if (paid <= 0) return "Unpaid";
    if (outstanding <= 0.01) return "Paid";

    return "Partially Paid";
  }

  // --------------------------------------------------
  // FORM HELPERS
  // --------------------------------------------------

  function updateItem(index, field, value) {
    setInvoiceItems((current) =>
      current.map((item, i) =>
        i === index ? { ...item, [field]: value } : item
      )
    );
  }

  function addItem() {
    setInvoiceItems((current) => [...current, emptyItem()]);
  }

  function removeItem(index) {
    setInvoiceItems((current) =>
      current.length === 1
        ? current
        : current.filter((_, i) => i !== index)
    );
  }

  function resetForm() {
    setSupplierName("");
    setSupplierInvoiceNumber("");
    setInvoiceDate(today());
    setNotes("");
    setInvoiceItems([emptyItem()]);
    setEditingInvoiceId(null);
  }

  function openCreate() {
    resetForm();
    setError("");
    setMessage("");
    setShowCreate(true);
  }

  // --------------------------------------------------
  // EDIT PURCHASE INVOICE
  // --------------------------------------------------

  function openEdit(invoice) {
    if (!canCreate) {
      setError("You do not have permission to edit purchase invoices.");
      return;
    }

    if (getPaid(invoice.id) > 0.01) {
      setError("An invoice with recorded payments cannot be edited.");
      return;
    }

    const existingItems = invoiceItemsFor(invoice.id);

    if (!existingItems.length) {
      setError("No purchase items were found for this invoice.");
      return;
    }

    setError("");
    setMessage("");

    setSelectedInvoice(null);
    setShowPayment(false);

    setEditingInvoiceId(invoice.id);
    setSupplierName(invoice.supplier_name || "");
    setSupplierInvoiceNumber(invoice.invoice_number || "");
    setInvoiceDate(invoice.invoice_date || today());
    setNotes(invoice.notes || "");

    setInvoiceItems(
      existingItems.map((item) => ({
        product_id: item.product_id || "",
        quantity: String(item.quantity ?? "1"),
        unit_price: String(item.unit_price ?? ""),
        gst_rate: String(item.gst_rate ?? "0"),
      }))
    );

    setShowCreate(true);
  }

  // --------------------------------------------------
  // CREATE OR UPDATE PURCHASE INVOICE
  // --------------------------------------------------

  async function createInvoice(event) {
    event.preventDefault();

    setError("");
    setMessage("");

    if (!canCreate) {
      setError("You do not have permission to manage purchase invoices.");
      return;
    }

    if (!supplierName.trim()) {
      setError("Please enter the supplier name.");
      return;
    }

    if (!invoiceDate) {
      setError("Please select the invoice date.");
      return;
    }

    const validItems = invoiceItems.filter(
      (item) =>
        item.product_id &&
        Number.isFinite(Number(item.quantity)) &&
        Number(item.quantity) > 0 &&
        Number.isFinite(Number(item.unit_price)) &&
        Number(item.unit_price) >= 0
    );

    if (!validItems.length || validItems.length !== invoiceItems.length) {
      setError("Complete every product row or remove incomplete rows.");
      return;
    }

    if (
      validItems.some(
        (item) =>
          !Number.isFinite(Number(item.gst_rate)) ||
          Number(item.gst_rate) < 0 ||
          Number(item.gst_rate) > 100
      )
    ) {
      setError("GST must be between 0 and 100 percent.");
      return;
    }

    const uniqueProducts = new Set(validItems.map((item) => item.product_id));

    if (uniqueProducts.size !== validItems.length) {
      setError(
        "A product can only appear once in an invoice. Combine its quantity into one row."
      );
      return;
    }

    setSaving(true);

    try {
      const payload = validItems.map((item) => ({
        product_id: item.product_id,
        quantity: Number(item.quantity),
        unit_price: Number(item.unit_price),
        gst_rate: Number(item.gst_rate),
      }));

      const isEditing = Boolean(editingInvoiceId);

      const rpcName = isEditing
        ? "update_purchase_invoice"
        : "create_purchase_invoice";

      const rpcParams = isEditing
        ? {
            p_invoice_id: editingInvoiceId,
            p_supplier_name: supplierName.trim(),
            p_supplier_invoice_number:
              supplierInvoiceNumber.trim() || null,
            p_invoice_date: invoiceDate,
            p_notes: notes.trim() || null,
            p_items: payload,
          }
        : {
            p_supplier_name: supplierName.trim(),
            p_supplier_invoice_number:
              supplierInvoiceNumber.trim() || null,
            p_invoice_date: invoiceDate,
            p_notes: notes.trim() || null,
            p_items: payload,
          };

      const { data, error: rpcError } = await supabase.rpc(
        rpcName,
        rpcParams
      );

      if (rpcError) throw rpcError;

      setMessage(
        isEditing
          ? "Purchase invoice updated successfully."
          : `Purchase invoice created successfully: ${data}`
      );

      setShowCreate(false);
      resetForm();

      await loadData();
    } catch (err) {
      console.error("Purchase invoice save error:", err);
      setError(err.message || "Could not save purchase invoice.");
    } finally {
      setSaving(false);
    }
  }

  // --------------------------------------------------
  // DELETE PURCHASE INVOICE
  // --------------------------------------------------

  async function deleteInvoice(invoice) {
    if (!canCreate) {
      setError("You do not have permission to delete purchase invoices.");
      return;
    }

    if (getPaid(invoice.id) > 0.01) {
      setError("An invoice with recorded payments cannot be deleted.");
      return;
    }

    const invoiceNumber =
      invoice.internal_invoice_number || invoice.invoice_number || "this invoice";

    const confirmed = window.confirm(
      `Are you sure you want to delete ${invoiceNumber}?\n\nThis will reverse the stock added by this purchase invoice. This action cannot be undone.`
    );

    if (!confirmed) return;

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const { error: rpcError } = await supabase.rpc(
        "delete_purchase_invoice",
        {
          p_invoice_id: invoice.id,
        }
      );

      if (rpcError) throw rpcError;

      setSelectedInvoice(null);
      setMessage("Purchase invoice deleted successfully.");

      await loadData();
    } catch (err) {
      console.error("Delete purchase invoice error:", err);
      setError(err.message || "Could not delete purchase invoice.");
    } finally {
      setSaving(false);
    }
  }

  // --------------------------------------------------
  // SUPPLIER PAYMENT
  // --------------------------------------------------

  function openPayment(invoice) {
    if (!canPay) {
      setError("Only the owner or accountant can record supplier payments.");
      return;
    }

    setSelectedInvoice(invoice);
    setPaymentAmount(getOutstanding(invoice).toFixed(2));
    setPaymentReference("");
    setPaymentMethod("Bank Transfer");
    setPaymentDate(today());

    setShowPayment(true);
    setError("");
    setMessage("");
  }

  async function recordPayment(event) {
    event.preventDefault();

    if (!selectedInvoice) return;

    setError("");
    setMessage("");

    if (!canPay) {
      setError("Only the owner or accountant can record supplier payments.");
      return;
    }

    const amount = Number(paymentAmount);
    const outstanding = getOutstanding(selectedInvoice);

    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Enter a valid payment amount.");
      return;
    }

    if (amount > outstanding + 0.001) {
      setError("Payment cannot exceed the outstanding balance.");
      return;
    }

    if (!paymentDate) {
      setError("Please select a payment date.");
      return;
    }

    setSaving(true);

    try {
      const { error: rpcError } = await supabase.rpc(
        "record_purchase_invoice_payment",
        {
          p_invoice_id: selectedInvoice.id,
          p_amount: amount,
          p_payment_reference: paymentReference.trim() || null,
          p_payment_method: paymentMethod,
          p_payment_date: new Date(
            `${paymentDate}T12:00:00`
          ).toISOString(),
        }
      );

      if (rpcError) throw rpcError;

      setMessage("Supplier payment recorded successfully.");
      setShowPayment(false);
      setSelectedInvoice(null);

      await loadData();
    } catch (err) {
      console.error("Supplier payment error:", err);
      setError(err.message || "Could not record supplier payment.");
    } finally {
      setSaving(false);
    }
  }

  // --------------------------------------------------
  // LOADING SCREEN
  // --------------------------------------------------

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-green-100 border-t-green-700" />
          <p className="text-sm text-slate-500">Loading purchases...</p>
        </div>
      </main>
    );
  }

  // --------------------------------------------------
  // PAGE
  // --------------------------------------------------

  return (
    <WorkspaceShell
      profile={profile}
      activePage="Purchases"
      description="Manage supplier invoices, received stock and payments."
      actions={
        canCreate ? (
          <button className="primary-button" onClick={openCreate}>
            <Plus size={16} />
            New purchase
          </button>
        ) : null
      }
    >
      {/* NOTIFICATIONS */}

      {error && (
        <div className="mb-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertTriangle size={18} className="mt-0.5 shrink-0" />
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError("")}
            className="ml-auto"
            title="Dismiss"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {message && (
        <div className="mb-5 flex items-center gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">
          <span>{message}</span>
          <button
            type="button"
            onClick={() => setMessage("")}
            className="ml-auto"
            title="Dismiss"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* SUMMARY CARDS */}

      <section className="stats-grid">
        <SummaryCard
          title="Purchase invoices"
          value={invoices.length}
          subtitle="Total recorded invoices"
          icon={Package}
          tone="green"
        />

        <SummaryCard
          title="Total purchases"
          value={money(totalPurchases)}
          subtitle="Including GST"
          icon={ShoppingCart}
          tone="blue"
        />

        <SummaryCard
          title="Amount paid"
          value={money(totalPaid)}
          subtitle="Supplier payments"
          icon={CreditCard}
          tone="purple"
        />

        <SummaryCard
          title="Outstanding"
          value={money(totalOutstanding)}
          subtitle="Supplier balance remaining"
          icon={RefreshCw}
          tone="orange"
        />
      </section>

      {/* PURCHASE HISTORY */}

      <section className="panel mt-5">
        <div className="panel-heading">
          <div>
            <h2>Purchase history</h2>
            <p>All supplier invoices for your company</p>
          </div>

          <label className="search-box">
            <Search size={17} />
            <input
              placeholder="Search supplier or invoice..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
        </div>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>INTERNAL INVOICE</th>
                <th>SUPPLIER</th>
                <th>DATE</th>
                <th>TOTAL</th>
                <th>PAID</th>
                <th>OUTSTANDING</th>
                <th>STATUS</th>
                <th>ACTIONS</th>
              </tr>
            </thead>

            <tbody>
              {filteredInvoices.map((invoice) => {
                const status = paymentStatus(invoice);
                const outstanding = getOutstanding(invoice);
                const hasPayments = getPaid(invoice.id) > 0.01;

                return (
                  <tr key={invoice.id}>
                    <td className="reference-cell">
                      {invoice.internal_invoice_number || "—"}

                      {invoice.invoice_number && (
                        <small className="block font-normal text-slate-400">
                          Ref: {invoice.invoice_number}
                        </small>
                      )}
                    </td>

                    <td>{invoice.supplier_name}</td>

                    <td>{invoice.invoice_date || "—"}</td>

                    <td className="amount-cell">
                      {money(invoice.total_amount)}
                    </td>

                    <td>{money(getPaid(invoice.id))}</td>

                    <td>{money(outstanding)}</td>

                    <td>
                      <StatusBadge status={status} />
                    </td>

                    <td>
                      <div className="flex items-center gap-1.5">
                        {/* VIEW */}

                        <IconButton
                          title="View invoice details"
                          onClick={() => {
                            setShowPayment(false);
                            setSelectedInvoice(invoice);
                            setError("");
                          }}
                        >
                          <Eye size={16} />
                        </IconButton>

                        {/* EDIT - ONLY UNPAID */}

                        {canCreate && !hasPayments && (
                          <IconButton
                            title="Edit invoice"
                            onClick={() => openEdit(invoice)}
                          >
                            <Pencil size={15} />
                          </IconButton>
                        )}

                        {/* DELETE - ONLY UNPAID */}

                        {canCreate && !hasPayments && (
                          <IconButton
                            title="Delete invoice"
                            danger
                            disabled={saving}
                            onClick={() => deleteInvoice(invoice)}
                          >
                            <Trash2 size={15} />
                          </IconButton>
                        )}

                        {/* PAYMENT */}

                        {canPay && outstanding > 0.01 && (
                          <IconButton
                            title="Record supplier payment"
                            green
                            onClick={() => openPayment(invoice)}
                          >
                            <Wallet size={16} />
                          </IconButton>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {filteredInvoices.length === 0 && (
            <div className="py-12 text-center">
              <Package
                size={32}
                className="mx-auto mb-3 text-slate-300"
              />

              <strong className="text-sm">
                No purchase invoices found
              </strong>

              <p className="mt-2 text-xs text-slate-400">
                Create a purchase invoice to get started.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* CREATE / EDIT INVOICE MODAL */}

      {showCreate && (
        <Modal
          title={
            editingInvoiceId
              ? "Edit purchase invoice"
              : "Create purchase invoice"
          }
          wide
          onClose={() => {
            if (!saving) {
              setShowCreate(false);
              resetForm();
            }
          }}
        >
          <form onSubmit={createInvoice} className="space-y-5">
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Supplier name *">
                <input
                  required
                  value={supplierName}
                  onChange={(e) => setSupplierName(e.target.value)}
                  placeholder="Enter supplier name"
                  className="purchase-field"
                />
              </Field>

              <Field label="Supplier invoice number">
                <input
                  value={supplierInvoiceNumber}
                  onChange={(e) =>
                    setSupplierInvoiceNumber(e.target.value)
                  }
                  placeholder="Supplier invoice reference"
                  className="purchase-field"
                />
              </Field>

              <Field label="Invoice date *">
                <input
                  required
                  type="date"
                  value={invoiceDate}
                  onChange={(e) => setInvoiceDate(e.target.value)}
                  className="purchase-field"
                />
              </Field>

              <Field label="Notes">
                <input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional notes"
                  className="purchase-field"
                />
              </Field>
            </div>

            {/* PRODUCTS */}

            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold">
                  Products purchased
                </h3>

                <p className="mt-1 text-xs text-slate-500">
                  {editingInvoiceId
                    ? "Changes will update the invoice and its stock movements."
                    : "Received quantities will be added to stock automatically."}
                </p>
              </div>

              <button
                type="button"
                className="secondary-button"
                onClick={addItem}
              >
                <Plus size={15} />
                Add product
              </button>
            </div>

            {invoiceItems.map((item, index) => {
              const total = itemTotals[index];

              return (
                <div
                  key={index}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-4"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <strong className="text-sm">
                      Product {index + 1}
                    </strong>

                    <button
                      type="button"
                      title="Remove product"
                      disabled={invoiceItems.length === 1}
                      onClick={() => removeItem(index)}
                      className="rounded-lg p-2 text-red-500 transition hover:bg-red-50 disabled:opacity-30"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>

                  <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                    <Field label="Product *">
                      <select
                        required
                        value={item.product_id}
                        onChange={(e) =>
                          updateItem(index, "product_id", e.target.value)
                        }
                        className="purchase-field"
                      >
                        <option value="">Select product</option>

                        {products.map((product) => (
                          <option key={product.id} value={product.id}>
                            {product.product_code
                              ? `${product.product_code} - `
                              : ""}
                            {product.product_name}
                          </option>
                        ))}
                      </select>
                    </Field>

                    <Field label="Quantity *">
                      <input
                        required
                        type="number"
                        min="0.001"
                        step="0.001"
                        value={item.quantity}
                        onChange={(e) =>
                          updateItem(index, "quantity", e.target.value)
                        }
                        className="purchase-field"
                      />
                    </Field>

                    <Field label="Unit price *">
                      <input
                        required
                        type="number"
                        min="0"
                        step="0.01"
                        value={item.unit_price}
                        onChange={(e) =>
                          updateItem(index, "unit_price", e.target.value)
                        }
                        className="purchase-field"
                      />
                    </Field>

                    <Field label="GST (%)">
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="0.01"
                        value={item.gst_rate}
                        onChange={(e) =>
                          updateItem(index, "gst_rate", e.target.value)
                        }
                        className="purchase-field"
                      />
                    </Field>
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-3 border-t border-slate-200 pt-3 text-sm">
                    <div>
                      <span className="text-xs text-slate-500">
                        Taxable
                      </span>
                      <strong className="mt-1 block">
                        {money(total.taxable)}
                      </strong>
                    </div>

                    <div>
                      <span className="text-xs text-slate-500">
                        GST
                      </span>
                      <strong className="mt-1 block">
                        {money(total.gstAmount)}
                      </strong>
                    </div>

                    <div>
                      <span className="text-xs text-slate-500">
                        Total
                      </span>
                      <strong className="mt-1 block text-green-700">
                        {money(total.total)}
                      </strong>
                    </div>
                  </div>
                </div>
              );
            })}

            {/* TOTALS */}

            <div className="ml-auto max-w-sm rounded-xl border border-slate-200 bg-white p-4">
              <TotalRow
                label="Taxable amount"
                value={money(totalTaxable)}
              />

              <TotalRow
                label="Total GST"
                value={money(totalGst)}
              />

              <div className="mt-3 flex justify-between border-t border-slate-200 pt-3 text-base font-bold">
                <span>Invoice total</span>
                <span className="text-green-700">
                  {money(invoiceTotal)}
                </span>
              </div>
            </div>

            {products.length === 0 && (
              <p className="text-sm text-amber-700">
                Add an active product in Products before creating a purchase.
              </p>
            )}

            <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
              <button
                type="button"
                className="secondary-button"
                disabled={saving}
                onClick={() => {
                  setShowCreate(false);
                  resetForm();
                }}
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={saving || products.length === 0}
                className="primary-button"
              >
                {saving
                  ? "Saving..."
                  : editingInvoiceId
                    ? "Update purchase invoice"
                    : "Save purchase invoice"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* PAYMENT MODAL */}

      {showPayment && selectedInvoice && (
        <Modal
          title="Record supplier payment"
          onClose={() => !saving && setShowPayment(false)}
        >
          <form onSubmit={recordPayment} className="space-y-4">
            <div className="rounded-xl bg-green-50 p-4">
              <p className="text-xs text-slate-500">Supplier</p>
              <strong>{selectedInvoice.supplier_name}</strong>

              <p className="mt-3 text-xs text-slate-500">Invoice</p>
              <strong>
                {selectedInvoice.internal_invoice_number || "—"}
              </strong>

              <p className="mt-3 text-xs text-slate-500">Outstanding</p>
              <strong className="text-lg text-green-700">
                {money(getOutstanding(selectedInvoice))}
              </strong>
            </div>

            <Field label="Payment amount *">
              <input
                required
                type="number"
                min="0.01"
                max={getOutstanding(selectedInvoice)}
                step="0.01"
                value={paymentAmount}
                onChange={(e) => setPaymentAmount(e.target.value)}
                className="purchase-field"
              />
            </Field>

            <Field label="Payment date *">
              <input
                required
                type="date"
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="purchase-field"
              />
            </Field>

            <Field label="Payment method">
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="purchase-field"
              >
                <option>Bank Transfer</option>
                <option>Cash</option>
                <option>UPI</option>
                <option>Cheque</option>
                <option>Card</option>
                <option>Other</option>
              </select>
            </Field>

            <Field label="Payment reference">
              <input
                value={paymentReference}
                onChange={(e) => setPaymentReference(e.target.value)}
                placeholder="Transaction or cheque reference"
                className="purchase-field"
              />
            </Field>

            <button
              type="submit"
              disabled={saving}
              className="primary-button w-full"
            >
              {saving ? "Recording payment..." : "Record payment"}
            </button>
          </form>
        </Modal>
      )}

      {/* INVOICE DETAILS */}

      {selectedInvoice && !showPayment && (
        <Modal
          title="Purchase invoice details"
          wide
          onClose={() => setSelectedInvoice(null)}
        >
          <div className="space-y-5">
            <div className="grid gap-4 rounded-xl bg-slate-50 p-4 sm:grid-cols-2">
              <Detail
                label="Internal invoice"
                value={selectedInvoice.internal_invoice_number || "—"}
              />

              <Detail
                label="Supplier"
                value={selectedInvoice.supplier_name}
              />

              <Detail
                label="Supplier reference"
                value={selectedInvoice.invoice_number || "—"}
              />

              <Detail
                label="Invoice date"
                value={selectedInvoice.invoice_date || "—"}
              />
            </div>

            <h3 className="text-sm font-bold">Purchased products</h3>

            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>PRODUCT</th>
                    <th>QUANTITY</th>
                    <th>UNIT PRICE</th>
                    <th>GST</th>
                    <th>TOTAL</th>
                  </tr>
                </thead>

                <tbody>
                  {invoiceItemsFor(selectedInvoice.id).map((item) => {
                    const product = productMap[item.product_id];

                    return (
                      <tr key={item.id}>
                        <td>
                          {product?.product_name || item.product_id}
                        </td>

                        <td>
                          {item.quantity} {product?.unit || ""}
                        </td>

                        <td>{money(item.unit_price)}</td>

                        <td>{item.gst_rate}%</td>

                        <td className="amount-cell">
                          {money(
                            item.total_with_gst ?? item.line_total
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <DetailCard
                label="Invoice total"
                value={money(selectedInvoice.total_amount)}
              />

              <DetailCard
                label="Paid"
                value={money(getPaid(selectedInvoice.id))}
              />

              <DetailCard
                label="Outstanding"
                value={money(getOutstanding(selectedInvoice))}
              />
            </div>

            <h3 className="text-sm font-bold">Payment history</h3>

            {paymentsFor(selectedInvoice.id).length === 0 ? (
              <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-500">
                No supplier payments recorded yet.
              </p>
            ) : (
              paymentsFor(selectedInvoice.id).map((payment) => (
                <div
                  key={payment.id}
                  className="flex flex-wrap justify-between gap-2 rounded-lg border border-slate-200 p-3"
                >
                  <div>
                    <strong className="text-green-700">
                      {money(payment.amount)}
                    </strong>

                    <p className="mt-1 text-xs text-slate-500">
                      {payment.payment_method || "Payment"} ·{" "}
                      {payment.payment_reference || "No reference"}
                    </p>
                  </div>

                  <span className="text-xs text-slate-500">
                    {payment.payment_date
                      ? new Date(
                          payment.payment_date
                        ).toLocaleDateString()
                      : "—"}
                  </span>
                </div>
              ))
            )}

            {selectedInvoice.notes && (
              <Detail label="Notes" value={selectedInvoice.notes} />
            )}

            <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 pt-4">
              {canCreate && getPaid(selectedInvoice.id) <= 0.01 && (
                <>
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => openEdit(selectedInvoice)}
                  >
                    <Pencil size={15} />
                    Edit invoice
                  </button>

                  <button
                    type="button"
                    className="rounded-xl border border-red-200 px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-50"
                    onClick={() => deleteInvoice(selectedInvoice)}
                  >
                    <Trash2 size={15} />
                    Delete
                  </button>
                </>
              )}

              {canPay && getOutstanding(selectedInvoice) > 0.01 && (
                <button
                  type="button"
                  className="primary-button"
                  onClick={() => openPayment(selectedInvoice)}
                >
                  <CreditCard size={15} />
                  Record payment
                </button>
              )}

              <button
                type="button"
                className="secondary-button"
                onClick={() => setSelectedInvoice(null)}
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* PAGE STYLES */}

      <style jsx global>{`
        .purchase-field {
          width: 100%;
          min-height: 41px;
          border: 1px solid #e1e9e2;
          border-radius: 9px;
          background: #fff;
          padding: 9px 11px;
          color: #192b22;
          font-size: 12px;
          outline: none;
        }

        .purchase-field:focus {
          border-color: #176b45;
          box-shadow: 0 0 0 3px rgba(23, 107, 69, 0.08);
        }

        .purchase-field::placeholder {
          color: #9aa59d;
        }

        .purchase-field option {
          background: #fff;
          color: #192b22;
        }

        .status-label {
          display: inline-flex;
          align-items: center;
          border-radius: 20px;
          padding: 5px 9px;
          font-size: 9px;
          font-weight: 800;
        }

        .status-paid {
          color: #21804d;
          background: #e9f5ed;
        }

        .status-unpaid {
          color: #b94b42;
          background: #fff0ef;
        }

        .status-partial {
          color: #a8752e;
          background: #fff4e5;
        }

        .purchase-summary-card {
          background: white;
          border: 1px solid var(--border);
          border-radius: 13px;
          padding: 17px;
          min-width: 0;
        }

        .purchase-summary-card .summary-icon {
          width: 39px;
          height: 39px;
          display: grid;
          place-items: center;
          border-radius: 11px;
          margin-bottom: 15px;
        }

        .purchase-summary-card .summary-title {
          color: #78867d;
          font-size: 11px;
          font-weight: 650;
        }

        .purchase-summary-card .summary-value {
          display: block;
          margin: 7px 0;
          font-size: clamp(18px, 2vw, 25px);
          font-weight: 800;
          overflow-wrap: anywhere;
        }

        .purchase-summary-card .summary-subtitle {
          color: #99a49c;
          font-size: 9px;
        }

        .purchase-action-button {
          width: 37px;
          height: 33px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          border: 1px solid #d8dee8;
          border-radius: 8px;
          background: #fff;
          color: #475569;
          transition: all 0.15s ease;
          cursor: pointer;
        }

        .purchase-action-button:hover {
          background: #f8fafc;
          border-color: #94a3b8;
          color: #172033;
        }

        .purchase-action-button:disabled {
          opacity: 0.45;
          cursor: not-allowed;
        }

        .purchase-action-button.danger {
          color: #ef4444;
          border-color: #fecaca;
        }

        .purchase-action-button.danger:hover {
          background: #fef2f2;
          border-color: #f87171;
        }

        .purchase-action-button.green {
          background: #176b45;
          border-color: #176b45;
          color: white;
        }

        .purchase-action-button.green:hover {
          background: #125638;
          border-color: #125638;
        }

        .purchase-action-button:focus-visible {
          outline: 3px solid rgba(23, 107, 69, 0.2);
          outline-offset: 2px;
        }
      `}</style>
    </WorkspaceShell>
  );
}

// --------------------------------------------------
// REUSABLE COMPONENTS
// --------------------------------------------------

function IconButton({
  children,
  title,
  onClick,
  danger = false,
  green = false,
  disabled = false,
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      disabled={disabled}
      onClick={onClick}
      className={`purchase-action-button ${
        danger ? "danger" : green ? "green" : ""
      }`}
    >
      {children}
    </button>
  );
}

function SummaryCard({ title, value, subtitle, icon: Icon, tone }) {
  return (
    <div className="purchase-summary-card">
      <div className={`summary-icon ${tone}`}>
        <Icon size={20} />
      </div>

      <span className="summary-title">{title}</span>
      <strong className="summary-value">{value}</strong>
      <span className="summary-subtitle">{subtitle}</span>
    </div>
  );
}

function StatusBadge({ status }) {
  const className =
    status === "Paid"
      ? "status-paid"
      : status === "Unpaid"
        ? "status-unpaid"
        : "status-partial";

  return (
    <span className={`status-label ${className}`}>
      {status}
    </span>
  );
}

function Field({ label, children }) {
  return (
    <label className="block space-y-2">
      <span className="block text-xs font-semibold text-slate-600">
        {label}
      </span>
      {children}
    </label>
  );
}

function TotalRow({ label, value }) {
  return (
    <div className="flex justify-between py-2 text-sm text-slate-500">
      <span>{label}</span>
      <span className="font-semibold text-slate-800">{value}</span>
    </div>
  );
}

function Detail({ label, value }) {
  return (
    <div>
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-1 text-sm font-semibold text-slate-800">
        {value}
      </p>
    </div>
  );
}

function DetailCard({ label, value }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <p className="text-xs text-slate-500">{label}</p>
      <strong className="mt-2 block text-lg text-green-700">
        {value}
      </strong>
    </div>
  );
}

function Modal({ title, children, onClose, wide = false }) {
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-3 backdrop-blur-sm sm:p-6">
      <div
        className={`my-auto w-full ${
          wide ? "max-w-5xl" : "max-w-xl"
        } rounded-2xl border border-slate-200 bg-white shadow-2xl`}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between rounded-t-2xl border-b border-slate-100 bg-white p-5">
          <h2 className="text-lg font-bold text-slate-800">
            {title}
          </h2>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            title="Close"
          >
            <X size={19} />
          </button>
        </div>

        <div className="p-5 md:p-6">{children}</div>
      </div>
    </div>
  );
}