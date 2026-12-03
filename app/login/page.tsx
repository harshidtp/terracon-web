"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/app/lib/supabase";
import {
  LockKeyhole,
  Mail,
  Eye,
  EyeOff,
  Warehouse,
  ArrowRight,
} from "lucide-react";

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const { data, error: loginError } =
        await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

      if (loginError) throw loginError;

      if (!data.user) {
        throw new Error("Unable to identify your account.");
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("id, company_id, full_name, role, is_active")
        .eq("id", data.user.id)
        .single();

      if (profileError) throw profileError;

      if (!profile.is_active) {
        await supabase.auth.signOut();
        throw new Error(
          "Your account is inactive. Contact your company owner.",
        );
      }

      router.replace("/");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Login failed. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#f4f7f5] flex items-center justify-center p-5">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-[#087b50] rounded-2xl flex items-center justify-center text-white mx-auto mb-4 shadow-lg">
            <Warehouse size={32} />
          </div>

          <h1 className="text-3xl font-bold text-slate-900">TERRACON</h1>

          <p className="text-xs tracking-[0.25em] text-slate-500 mt-1">
            INVENTORY MANAGEMENT
          </p>
        </div>

        <div className="bg-white rounded-3xl shadow-xl border border-slate-100 p-8">
          <h2 className="text-2xl font-bold text-slate-900">Welcome back</h2>

          <p className="text-slate-500 mt-2 mb-7">
            Sign in to your company workspace.
          </p>

          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">
                Email address
              </label>

              <div className="relative">
                <Mail
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                  size={19}
                />

                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="w-full border border-slate-200 rounded-xl pl-12 pr-4 py-3.5 outline-none focus:border-[#087b50] focus:ring-2 focus:ring-green-100"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">
                Password
              </label>

              <div className="relative">
                <LockKeyhole
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                  size={19}
                />

                <input
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full border border-slate-200 rounded-xl pl-12 pr-12 py-3.5 outline-none focus:border-[#087b50] focus:ring-2 focus:ring-green-100"
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </div>
            </div>

            {error && (
              <div className="bg-red-50 text-red-700 border border-red-100 rounded-xl p-3 text-sm">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#087b50] hover:bg-[#066641] disabled:opacity-60 text-white font-semibold rounded-xl py-4 flex items-center justify-center gap-2 transition"
            >
              {loading ? "Signing in..." : "Sign in"}
              {!loading && <ArrowRight size={18} />}
            </button>
          </form>

          <div className="text-center mt-7 text-sm text-slate-500">
            New company?{" "}
            <a href="/register" className="text-[#087b50] font-semibold">
              Create an account
            </a>
          </div>
        </div>

        <p className="text-center text-xs text-slate-400 mt-7">
          © 2026 TERRACON Inventory Management
        </p>
      </div>
    </main>
  );
}
