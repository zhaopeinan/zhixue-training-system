/* eslint-disable react-refresh/only-export-components -- app-wide tRPC provider and API singleton live together by design */
import { createTRPCReact } from "@trpc/react-query";
import { httpBatchLink } from "@trpc/client";
import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import superjson from "superjson";
import type { AppRouter } from "../../api/router";
import { useEffect, useRef, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router";
import { toast } from "sonner";
import { getSessionToken, isSessionExpiredError, notifySessionExpired, setSessionToken, SESSION_EXPIRED_EVENT } from "@/lib/session";

export const trpc = createTRPCReact<AppRouter>();

function reportIfSessionExpired(error: unknown) {
  if (isSessionExpiredError(error)) notifySessionExpired();
}

const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError: reportIfSessionExpired }),
  mutationCache: new MutationCache({ onError: reportIfSessionExpired }),
});

const trpcClient = trpc.createClient({
  links: [
    httpBatchLink({
      url: "/api/trpc",
      transformer: superjson,
      headers() {
        const token = getSessionToken();
        return token ? { authorization: `Bearer ${token}` } : {};
      },
      fetch(input, init) {
        return globalThis.fetch(input, {
          ...(init ?? {}),
          credentials: "include",
        });
      },
    }),
  ],
});

/**
 * Any 401 from an authenticated procedure means the server session is gone.
 * Without this, pages other than the class list just showed a generic load
 * error and the user had to discover that a fresh login was needed.
 *
 * `classes.unlock` deliberately answers FORBIDDEN for a wrong class password,
 * so entering the wrong class password never reaches this handler.
 */
function SessionExpiryRedirect() {
  const navigate = useNavigate();
  const location = useLocation();
  const redirecting = useRef(false);

  useEffect(() => {
    if (location.pathname === "/login") redirecting.current = false;
  }, [location.pathname]);

  useEffect(() => {
    const handle = () => {
      if (redirecting.current || location.pathname === "/login") return;
      redirecting.current = true;
      setSessionToken("");
      queryClient.clear();
      toast.error("登录状态已过期，请重新登录");
      navigate("/login", {
        replace: true,
        state: { from: `${location.pathname}${location.search}${location.hash}` },
      });
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, handle);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, handle);
  }, [location.hash, location.pathname, location.search, navigate]);

  return null;
}

export function TRPCProvider({ children }: { children: ReactNode }) {
  return (
    <trpc.Provider client={trpcClient} queryClient={queryClient}>
      <QueryClientProvider client={queryClient}>
        <SessionExpiryRedirect />
        {children}
      </QueryClientProvider>
    </trpc.Provider>
  );
}
