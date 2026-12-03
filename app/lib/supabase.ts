import { createBrowserClient } from "@supabase/ssr";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

console.log("[Supabase diagnostic]", {
  urlPresent: Boolean(supabaseUrl?.trim()),
  keyPresent: Boolean(supabaseKey?.trim()),
  urlLength: supabaseUrl?.trim().length ?? 0,
  keyLength: supabaseKey?.trim().length ?? 0,
});

export const supabase = createBrowserClient(
  supabaseUrl!,
  supabaseKey!
);