"use client";

import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { createContext, useContext, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import ProductNavigation from "./product-navigation";
import { AuthScreen } from "./auth-screens";
import { isLocalPreviewEnabled } from "../lib/local-preview.mjs";

type ClientSetup = { client: SupabaseClient | null; error: string };
const AccessTokenContext = createContext<string | null>(null);
const localPreviewEnabled = isLocalPreviewEnabled(
  process.env.NODE_ENV,
  process.env.NEXT_PUBLIC_ENABLE_LOCAL_PREVIEW,
);

export function useSupabaseAccessToken(): string | null {
  return useContext(AccessTokenContext);
}

function createSupabaseClient(): ClientSetup {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!url || !key) {
    return {
      client: null,
      error:
        "Supabase is not configured. Add the project URL and anon or publishable key to frontend/.env.local, then restart the frontend.",
    };
  }

  try {
    const parsedUrl = new URL(url);
    if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
      throw new Error("Invalid URL protocol.");
    }
    return { client: createClient(url, key), error: "" };
  } catch {
    return {
      client: null,
      error: "Supabase configuration is invalid. Check the project URL and public key in frontend/.env.local.",
    };
  }
}

export default function AuthGate({ children }: { children: React.ReactNode }) {
  const [setup] = useState(createSupabaseClient);
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState("");
  const [loading, setLoading] = useState(Boolean(setup.client) && !localPreviewEnabled);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!setup.client || localPreviewEnabled) return;

    let active = true;
    const {
      data: { subscription },
    } = setup.client.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setUser(session?.user ?? null);
      setAccessToken(session?.access_token ?? "");
      setLoading(false);
      setError("");
    });

    setup.client.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) return;
      if (sessionError) setError(sessionError.message);
      else {
        setUser(data.session?.user ?? null);
        setAccessToken(data.session?.access_token ?? "");
      }
      setLoading(false);
    }).catch((caught: unknown) => {
      if (!active) return;
      setError(caught instanceof Error ? caught.message : "Could not check the current session.");
      setLoading(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [setup.client]);

  useEffect(() => {
    if (
      localPreviewEnabled &&
      ["/sign-up", "/forgot-password", "/reset-password"].includes(pathname)
    ) {
      router.replace("/");
    }
  }, [pathname, router]);

  useEffect(() => {
    if (user && (pathname === "/sign-up" || pathname === "/forgot-password")) {
      router.replace("/");
    }
  }, [pathname, router, user]);

  async function signOut() {
    if (!setup.client) return;
    setError("");
    try {
      const { error: signOutError } = await setup.client.auth.signOut();
      if (signOutError) setError(signOutError.message);
      else router.replace("/");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not sign out.");
    }
  }

  if (localPreviewEnabled) {
    return (
      <AccessTokenContext.Provider value={null}>
        <aside className="local-preview-banner" role="status">
          <strong>Local preview — authentication disabled.</strong>{" "}
          This bypasses only the frontend login gate. Protected API routes still require a valid
          Supabase sign-in and organization membership. To restore compulsory authentication, set
          {" "}<code>NEXT_PUBLIC_ENABLE_LOCAL_PREVIEW=false</code>{" "}or remove the setting from
          {" "}<code>frontend/.env.local</code>, then restart Next.js.
        </aside>
        <ProductNavigation email="" onSignOut={signOut} previewMode />
        {children}
      </AccessTokenContext.Provider>
    );
  }

  if (loading) {
    return <main className="auth-shell"><p role="status">Checking sign-in…</p></main>;
  }

  if (!user || !setup.client) {
    const mode =
      pathname === "/sign-up"
        ? "sign-up"
        : pathname === "/forgot-password"
          ? "forgot-password"
          : pathname === "/reset-password"
            ? "reset-password"
            : "sign-in";

    return (
      <main className="auth-shell">
        {setup.error && <p className="notice error" role="alert">{setup.error}</p>}
        {setup.client && (
          <AuthScreen
            client={setup.client}
            mode={mode}
            submitting={submitting}
            onSubmittingChange={setSubmitting}
            onSignInError={setError}
          />
        )}
      </main>
    );
  }

  if (pathname === "/sign-up" || pathname === "/forgot-password") {
    return <main className="auth-shell"><p role="status">Opening product selection…</p></main>;
  }

  if (pathname === "/reset-password" && setup.client) {
    return (
      <main className="auth-shell">
        <AuthScreen
          client={setup.client}
          mode="reset-password"
          submitting={submitting}
          onSubmittingChange={setSubmitting}
          onSignInError={setError}
        />
      </main>
    );
  }

  return (
    <AccessTokenContext.Provider value={accessToken}>
      <ProductNavigation email={user.email ?? ""} onSignOut={signOut} />
      {error && <p className="notice error auth-error" role="alert">{error}</p>}
      {children}
    </AccessTokenContext.Provider>
  );
}
