"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/app/lib/supabase";

export default function TestSupabase() {
  const [status, setStatus] = useState("Connecting...");
  const [products, setProducts] = useState<any[]>([]);

  useEffect(() => {
    async function testConnection() {
      const { data, error } = await supabase
        .from("products")
        .select("*")
        .limit(5);

      if (error) {
        setStatus("Error: " + error.message);
        return;
      }

      setProducts(data || []);
      setStatus("Supabase connected successfully!");
    }

    testConnection();
  }, []);

  return (
    <main className="min-h-screen bg-slate-950 text-white p-10">
      <h1 className="text-3xl font-bold">TERRACON Supabase Test</h1>

      <p className="mt-5">{status}</p>

      <pre className="mt-5 rounded-xl bg-slate-900 p-5 overflow-auto">
        {JSON.stringify(products, null, 2)}
      </pre>
    </main>
  );
}
