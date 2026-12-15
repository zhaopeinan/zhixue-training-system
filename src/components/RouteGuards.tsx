import { Navigate, Outlet, useLocation } from "react-router";
import { useCurrentUser } from "@/hooks/useCurrentUser";

export function RequireAuth() {
  const { user, isLoading } = useCurrentUser();
  const location = useLocation();
  if (isLoading) return <div className="flex min-h-dvh items-center justify-center bg-background text-sm text-muted-foreground" role="status">正在恢复登录状态…</div>;
  if (!user) return <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}${location.hash}` }} />;
  return <Outlet />;
}

export function RequireAdmin() {
  const { user } = useCurrentUser();
  if (user?.role !== "admin") return <Navigate to="/classes" replace />;
  return <Outlet />;
}
