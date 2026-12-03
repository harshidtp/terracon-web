"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/app/lib/supabase";

import {
  Package,
  Plus,
  Search,
  Pencil,
  Archive,
  RefreshCw,
  ArrowLeft,
  X,
  Filter,
  CheckCircle2,
  AlertCircle,
  ChevronDown,
  Loader2,
  Eye,
} from "lucide-react";

const emptyForm = {
  product_code: "",
  product_name: "",
  category: "Roof tile",
  material: "",
  colour: "",
  dimensions: "",
  finish: "",
  unit: "pieces",
  min_stock: "0",
};

const categories = [
  "Roof tile",
  "Floor tile",
  "Brick",
  "Concrete",
  "Marble",
  "Other",
];

const units = [
  "pieces",
  "boxes",
  "kg",
  "tonnes",
  "metres",
  "sqm",
];

const canManage = (role) =>
  ["owner", "godown_manager"].includes(role);

export default function ProductsPage() {
  const router = useRouter();

  const [profile, setProfile] = useState(null);
  const [products, setProducts] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [showInactive, setShowInactive] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [form, setForm] = useState(emptyForm);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [confirmProduct, setConfirmProduct] = useState(null);

  // AUTHENTICATION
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
          await supabase.auth.signOut();
          router.replace("/login");
          return;
        }

        if (!mounted) return;

        setProfile(data);
        await loadProducts(data.company_id);
      } catch (err) {
        console.error("Product initialization error:", err);

        if (mounted) {
          setError("Unable to initialize products workspace.");
          setLoading(false);
        }
      }
    }

    initialize();

    return () => {
      mounted = false;
    };
  }, [router]);

  // LOAD PRODUCTS
  async function loadProducts(companyId) {
    setLoading(true);
    setError("");

    try {
      const { data, error: fetchError } = await supabase
        .from("products")
        .select(`
          id,
          company_id,
          product_code,
          product_name,
          category,
          material,
          colour,
          dimensions,
          finish,
          unit,
          min_stock,
          created_at,
          is_active
        `)
        .eq("company_id", companyId)
        .order("created_at", { ascending: false });

      if (fetchError) throw fetchError;

      setProducts(data || []);
    } catch (err) {
      console.error("Products loading error:", err);
      setError(err.message || "Unable to load products.");
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }

  const canEdit = canManage(profile?.role);

  // OPEN ADD FORM
  function openAddModal() {
    if (!canEdit) return;

    setEditingProduct(null);
    setForm({ ...emptyForm });
    setError("");
    setSuccess("");
    setModalOpen(true);
  }

  // OPEN EDIT FORM
  function openEditModal(product) {
    if (!canEdit) return;

    setEditingProduct(product);

    setForm({
      product_code: product.product_code || "",
      product_name: product.product_name || "",
      category: product.category || "Other",
      material: product.material || "",
      colour: product.colour || "",
      dimensions: product.dimensions || "",
      finish: product.finish || "",
      unit: product.unit || "pieces",
      min_stock: String(product.min_stock ?? 0),
    });

    setError("");
    setSuccess("");
    setModalOpen(true);
  }

  // VIEW PRODUCT TRANSACTION HISTORY
  function openProductHistory(product) {
    router.push(`/products/${product.id}`);
  }

  // FORM INPUT
  function updateForm(field, value) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  // SAVE PRODUCT
  async function handleSave(event) {
    event.preventDefault();

    if (!profile || !canEdit) return;

    setError("");
    setSuccess("");

    const productCode = form.product_code.trim();
    const productName = form.product_name.trim();

    if (!productCode || !productName) {
      setError("Product code and product name are required.");
      return;
    }

    const minimumStock = Number(form.min_stock);

    if (!Number.isFinite(minimumStock) || minimumStock < 0) {
      setError("Minimum stock must be a valid non-negative number.");
      return;
    }

    setSaving(true);

    const productData = {
      company_id: profile.company_id,
      product_code: productCode,
      product_name: productName,
      category: form.category,
      material: form.material.trim() || null,
      colour: form.colour.trim() || null,
      dimensions: form.dimensions.trim() || null,
      finish: form.finish.trim() || null,
      unit: form.unit,
      min_stock: minimumStock,
    };

    try {
      if (editingProduct) {
        const { error: updateError } = await supabase
          .from("products")
          .update(productData)
          .eq("id", editingProduct.id)
          .eq("company_id", profile.company_id);

        if (updateError) throw updateError;

        setSuccess("Product updated successfully.");
      } else {
        const { error: insertError } = await supabase
          .from("products")
          .insert({
            ...productData,
            is_active: true,
          });

        if (insertError) throw insertError;

        setSuccess("Product added successfully.");
      }

      setModalOpen(false);
      setEditingProduct(null);
      setForm({ ...emptyForm });

      await loadProducts(profile.company_id);
    } catch (err) {
      console.error("Save product error:", err);
      setError(err.message || "Unable to save product.");
    } finally {
      setSaving(false);
    }
  }

  // DEACTIVATE PRODUCT
  async function handleDeactivate() {
    if (!confirmProduct || !profile || !canEdit) return;

    setSaving(true);
    setError("");

    try {
      const { error: updateError } = await supabase
        .from("products")
        .update({ is_active: false })
        .eq("id", confirmProduct.id)
        .eq("company_id", profile.company_id);

      if (updateError) throw updateError;

      setConfirmProduct(null);
      setSuccess("Product deactivated successfully. Historical records are preserved.");

      await loadProducts(profile.company_id);
    } catch (err) {
      console.error("Deactivate product error:", err);
      setError(err.message || "Unable to deactivate product.");
    } finally {
      setSaving(false);
    }
  }

  // REACTIVATE PRODUCT
  async function handleReactivate(product) {
    if (!profile || !canEdit) return;

    setSaving(true);
    setError("");

    try {
      const { error: updateError } = await supabase
        .from("products")
        .update({ is_active: true })
        .eq("id", product.id)
        .eq("company_id", profile.company_id);

      if (updateError) throw updateError;

      setSuccess("Product reactivated successfully.");

      await loadProducts(profile.company_id);
    } catch (err) {
      console.error("Reactivate product error:", err);
      setError(err.message || "Unable to reactivate product.");
    } finally {
      setSaving(false);
    }
  }

  // FILTER PRODUCTS
  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      const isActive = product.is_active !== false;

      if (!showInactive && !isActive) return false;
      if (showInactive && isActive) return false;

      const matchesSearch = [
        product.product_code,
        product.product_name,
        product.category,
        product.material,
        product.colour,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase());

      const matchesCategory =
        categoryFilter === "All" ||
        product.category === categoryFilter;

      return matchesSearch && matchesCategory;
    });
  }, [products, search, categoryFilter, showInactive]);

  const activeCount = products.filter(
    (product) => product.is_active !== false
  ).length;

  const inactiveCount = products.length - activeCount;

  return (
    <main className="min-h-screen bg-[#f4f7f5] text-[#193126]">
      {/* HEADER */}
      <header className="bg-white border-b border-[#e6ede8] px-5 md:px-8 py-4">
        <div className="max-w-[1500px] mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push("/")}
              className="w-10 h-10 rounded-xl border border-slate-200 flex items-center justify-center hover:bg-slate-50"
              aria-label="Back to dashboard"
            >
              <ArrowLeft size={19} />
            </button>

            <div>
              <div className="text-xs text-slate-500">
                Workspace / Products
              </div>

              <h1 className="text-xl md:text-2xl font-bold mt-1">
                Products
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => profile && loadProducts(profile.company_id)}
              disabled={loading}
              className="h-10 w-10 border border-slate-200 rounded-xl flex items-center justify-center hover:bg-slate-50"
              title="Refresh products"
            >
              <RefreshCw
                size={17}
                className={loading ? "animate-spin" : ""}
              />
            </button>

            {canEdit && (
              <button
                onClick={openAddModal}
                className="bg-[#176c49] hover:bg-[#12583c] text-white px-4 py-2.5 rounded-xl flex items-center gap-2 text-sm font-semibold"
              >
                <Plus size={18} />
                <span className="hidden sm:inline">Add product</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <div className="max-w-[1500px] mx-auto p-5 md:p-8">
        {/* INTRODUCTION */}
        <div className="mb-7">
          <div className="flex items-center gap-2 text-xs text-[#17734d] font-bold tracking-wider mb-2">
            <span className="w-2 h-2 rounded-full bg-green-500" />
            TERRACON INVENTORY
          </div>

          <h2 className="text-2xl font-bold">Product management</h2>

          <p className="text-sm text-slate-500 mt-1">
            Manage products, stock information and transaction history.
          </p>
        </div>

        {/* MESSAGES */}
        {error && (
          <div className="mb-5 p-4 bg-red-50 border border-red-200 rounded-xl flex gap-3 text-red-700 text-sm">
            <AlertCircle size={19} className="shrink-0" />
            {error}
          </div>
        )}

        {success && (
          <div className="mb-5 p-4 bg-green-50 border border-green-200 rounded-xl flex gap-3 text-green-700 text-sm">
            <CheckCircle2 size={19} />
            {success}
          </div>
        )}

        {/* STATISTICS */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-7">
          <SummaryCard
            title="Total products"
            value={loading ? "..." : products.length}
            icon={Package}
            color="green"
          />

          <SummaryCard
            title="Active products"
            value={loading ? "..." : activeCount}
            icon={CheckCircle2}
            color="blue"
          />

          <SummaryCard
            title="Inactive products"
            value={loading ? "..." : inactiveCount}
            icon={Archive}
            color="orange"
          />
        </div>

        {/* PRODUCTS PANEL */}
        <section className="bg-white rounded-2xl border border-[#e6ede8] overflow-hidden shadow-sm">
          {/* FILTER BAR */}
          <div className="p-5 border-b border-slate-100">
            <div className="flex flex-col lg:flex-row justify-between gap-4">
              <div>
                <h3 className="font-bold text-lg">Product catalogue</h3>

                <p className="text-xs text-slate-500 mt-1">
                  {filteredProducts.length} products displayed
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative min-w-0 sm:w-72">
                  <Search
                    size={17}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />

                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search products..."
                    className="w-full h-11 pl-10 pr-3 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-green-600/20 focus:border-green-600 text-sm"
                  />
                </div>

                <div className="relative">
                  <Filter
                    size={15}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none"
                  />

                  <select
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    className="w-full sm:w-44 h-11 pl-9 pr-8 border border-slate-200 rounded-xl bg-white outline-none text-sm appearance-none"
                  >
                    <option value="All">All categories</option>

                    {categories.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>

                  <ChevronDown
                    size={15}
                    className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-500"
                  />
                </div>

                <button
                  onClick={() => setShowInactive(!showInactive)}
                  className={`h-11 px-4 rounded-xl text-sm font-medium border ${
                    showInactive
                      ? "bg-orange-50 border-orange-200 text-orange-700"
                      : "border-slate-200 text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {showInactive ? "Inactive products" : "Active products"}
                </button>
              </div>
            </div>
          </div>

          {/* PRODUCT TABLE */}
          <div className="overflow-x-auto">
            <table className="w-full text-left min-w-[1000px]">
              <thead className="bg-[#f8faf8] text-[11px] text-slate-500 uppercase tracking-wider">
                <tr>
                  <th className="px-5 py-4">Product</th>
                  <th className="px-5 py-4">Category</th>
                  <th className="px-5 py-4">Material</th>
                  <th className="px-5 py-4">Colour</th>
                  <th className="px-5 py-4">Unit</th>
                  <th className="px-5 py-4">Minimum stock</th>
                  <th className="px-5 py-4">Status</th>
                  <th className="px-5 py-4 text-right">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan="8" className="text-center py-16">
                      <Loader2
                        size={25}
                        className="animate-spin mx-auto text-green-700 mb-3"
                      />
                      <p className="text-sm text-slate-500">
                        Loading products from Supabase...
                      </p>
                    </td>
                  </tr>
                ) : filteredProducts.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="text-center py-16">
                      <Package
                        size={35}
                        className="mx-auto text-slate-300 mb-3"
                      />

                      <p className="font-semibold text-slate-600">
                        No products found
                      </p>

                      <p className="text-xs text-slate-400 mt-1">
                        Try changing your search or filters.
                      </p>
                    </td>
                  </tr>
                ) : (
                  filteredProducts.map((product) => (
                    <tr
                      key={product.id}
                      className="hover:bg-[#f9fbf9] transition"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-[#eaf4ed] rounded-xl flex items-center justify-center text-[#17734d]">
                            <Package size={20} />
                          </div>

                          <div>
                            <strong className="text-sm block">
                              {product.product_name}
                            </strong>

                            <span className="text-xs text-slate-500">
                              {product.product_code}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-4 text-sm">
                        {product.category}
                      </td>

                      <td className="px-5 py-4 text-sm text-slate-600">
                        {product.material || "—"}
                      </td>

                      <td className="px-5 py-4 text-sm text-slate-600">
                        {product.colour || "—"}
                      </td>

                      <td className="px-5 py-4 text-sm">
                        {product.unit}
                      </td>

                      <td className="px-5 py-4 text-sm">
                        {Number(product.min_stock || 0).toLocaleString()}
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`px-3 py-1 rounded-full text-xs font-semibold ${
                            product.is_active === false
                              ? "bg-slate-100 text-slate-600"
                              : "bg-green-50 text-green-700"
                          }`}
                        >
                          {product.is_active === false ? "Inactive" : "Active"}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex items-center justify-end gap-2">
                          {/* VIEW HISTORY */}
                          <button
                            onClick={() => openProductHistory(product)}
                            title="View product and transaction history"
                            aria-label="View product history"
                            className="w-9 h-9 rounded-lg border border-slate-200 flex items-center justify-center hover:bg-blue-50 hover:text-blue-700"
                          >
                            <Eye size={16} />
                          </button>

                          {canEdit && (
                            <>
                              {product.is_active === false ? (
                                <button
                                  onClick={() => handleReactivate(product)}
                                  disabled={saving}
                                  className="px-3 py-2 text-xs rounded-lg bg-green-50 text-green-700 hover:bg-green-100"
                                >
                                  Reactivate
                                </button>
                              ) : (
                                <>
                                  <button
                                    onClick={() => openEditModal(product)}
                                    title="Edit product"
                                    aria-label="Edit product"
                                    className="w-9 h-9 rounded-lg border border-slate-200 flex items-center justify-center hover:bg-green-50 hover:text-green-700"
                                  >
                                    <Pencil size={16} />
                                  </button>

                                  <button
                                    onClick={() => setConfirmProduct(product)}
                                    title="Deactivate product"
                                    aria-label="Deactivate product"
                                    className="w-9 h-9 rounded-lg border border-slate-200 flex items-center justify-center hover:bg-red-50 hover:text-red-600"
                                  >
                                    <Archive size={16} />
                                  </button>
                                </>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* FOOTER */}
          <div className="px-5 py-4 border-t border-slate-100 flex justify-between items-center">
            <span className="text-xs text-slate-500">
              Showing {filteredProducts.length} of {products.length} products
            </span>

            <button
              onClick={() => profile && loadProducts(profile.company_id)}
              className="flex items-center gap-2 text-xs text-green-700 font-semibold"
            >
              <RefreshCw size={14} />
              Refresh
            </button>
          </div>
        </section>

        {!canEdit && (
          <p className="mt-4 text-xs text-slate-500">
            You have read-only access to product management.
          </p>
        )}
      </div>

      {/* ADD / EDIT MODAL */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[92vh] overflow-y-auto shadow-2xl">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white z-10">
              <div>
                <h2 className="text-xl font-bold">
                  {editingProduct ? "Edit product" : "Add new product"}
                </h2>

                <p className="text-xs text-slate-500 mt-1">
                  Enter the product information below.
                </p>
              </div>

              <button
                onClick={() => setModalOpen(false)}
                className="w-9 h-9 rounded-lg hover:bg-slate-100 flex items-center justify-center"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5">
              {error && (
                <div className="mb-4 bg-red-50 text-red-700 p-3 rounded-lg text-sm">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label="Product code *">
                  <input
                    required
                    value={form.product_code}
                    onChange={(e) =>
                      updateForm("product_code", e.target.value)
                    }
                    placeholder="e.g. CL266"
                    className="form-input"
                  />
                </FormField>

                <FormField label="Product name *">
                  <input
                    required
                    value={form.product_name}
                    onChange={(e) =>
                      updateForm("product_name", e.target.value)
                    }
                    placeholder="Enter product name"
                    className="form-input"
                  />
                </FormField>

                <FormField label="Category *">
                  <select
                    required
                    value={form.category}
                    onChange={(e) =>
                      updateForm("category", e.target.value)
                    }
                    className="form-input"
                  >
                    {categories.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                </FormField>

                <FormField label="Material">
                  <input
                    value={form.material}
                    onChange={(e) =>
                      updateForm("material", e.target.value)
                    }
                    placeholder="e.g. Clay"
                    className="form-input"
                  />
                </FormField>

                <FormField label="Colour">
                  <input
                    value={form.colour}
                    onChange={(e) =>
                      updateForm("colour", e.target.value)
                    }
                    placeholder="e.g. Red"
                    className="form-input"
                  />
                </FormField>

                <FormField label="Dimensions">
                  <input
                    value={form.dimensions}
                    onChange={(e) =>
                      updateForm("dimensions", e.target.value)
                    }
                    placeholder="e.g. 30 x 40 cm"
                    className="form-input"
                  />
                </FormField>

                <FormField label="Finish">
                  <input
                    value={form.finish}
                    onChange={(e) =>
                      updateForm("finish", e.target.value)
                    }
                    placeholder="e.g. Matt"
                    className="form-input"
                  />
                </FormField>

                <FormField label="Unit *">
                  <select
                    required
                    value={form.unit}
                    onChange={(e) => updateForm("unit", e.target.value)}
                    className="form-input"
                  >
                    {units.map((unit) => (
                      <option key={unit} value={unit}>
                        {unit}
                      </option>
                    ))}
                  </select>
                </FormField>

                <FormField label="Minimum stock">
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={form.min_stock}
                    onChange={(e) =>
                      updateForm("min_stock", e.target.value)
                    }
                    className="form-input"
                  />
                </FormField>
              </div>

              <div className="flex justify-end gap-3 mt-7 pt-5 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-5 py-2.5 border border-slate-200 rounded-xl text-sm font-medium"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 bg-[#176c49] hover:bg-[#12583c] text-white rounded-xl text-sm font-semibold flex items-center gap-2 disabled:opacity-50"
                >
                  {saving && (
                    <Loader2 size={16} className="animate-spin" />
                  )}

                  {editingProduct ? "Save changes" : "Create product"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DEACTIVATION CONFIRMATION */}
      {confirmProduct && (
        <div className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-xl">
            <div className="w-12 h-12 bg-orange-50 text-orange-600 rounded-xl flex items-center justify-center mb-4">
              <Archive size={23} />
            </div>

            <h2 className="text-lg font-bold">Deactivate product?</h2>

            <p className="text-sm text-slate-500 mt-2">
              Are you sure you want to deactivate{" "}
              <strong className="text-slate-800">
                {confirmProduct.product_name}
              </strong>
              ? It will no longer appear in the active product list.
              Existing historical records will be preserved.
            </p>

            <div className="flex justify-end gap-3 mt-6">
              <button
                onClick={() => setConfirmProduct(null)}
                className="px-4 py-2 border border-slate-200 rounded-xl text-sm"
              >
                Cancel
              </button>

              <button
                onClick={handleDeactivate}
                disabled={saving}
                className="px-4 py-2 bg-red-600 text-white rounded-xl text-sm font-semibold disabled:opacity-50"
              >
                {saving ? "Please wait..." : "Deactivate"}
              </button>
            </div>
          </div>
        </div>
      )}

      <style jsx>{`
        .form-input {
          width: 100%;
          height: 44px;
          border: 1px solid #e2e8f0;
          border-radius: 10px;
          padding: 0 12px;
          outline: none;
          background: white;
          color: #193126;
          font-size: 13px;
        }

        .form-input:focus {
          border-color: #176c49;
          box-shadow: 0 0 0 3px rgba(23, 108, 73, 0.1);
        }
      `}</style>
    </main>
  );
}

function SummaryCard({ title, value, icon: Icon, color }) {
  const colors = {
    green: "bg-green-50 text-green-700",
    blue: "bg-blue-50 text-blue-700",
    orange: "bg-orange-50 text-orange-700",
  };

  return (
    <div className="bg-white rounded-2xl border border-[#e6ede8] p-5">
      <div className="flex justify-between items-center">
        <div>
          <p className="text-sm text-slate-500">{title}</p>
          <h3 className="text-3xl font-bold mt-2">{value}</h3>
        </div>

        <div
          className={`w-12 h-12 rounded-xl flex items-center justify-center ${colors[color]}`}
        >
          <Icon size={22} />
        </div>
      </div>
    </div>
  );
}

function FormField({ label, children }) {
  return (
    <label className="block">
      <span className="block text-xs font-semibold text-slate-600 mb-2">
        {label}
      </span>
      {children}
    </label>
  );
}