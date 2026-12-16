import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Activity, BookOpenText, KeyRound, Layers3, LayoutDashboard, LogOut, ScrollText, UsersRound } from "lucide-react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ChangePasswordDialog } from "@/components/ChangePasswordDialog";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { cn } from "@/lib/utils";
import { trpc } from "@/providers/trpc";
import { setSessionToken } from "@/lib/session";

const navClass = ({ isActive }: { isActive: boolean }) => cn(
  "flex min-h-12 items-center gap-3 rounded-lg px-3 text-[15px] font-medium transition-colors duration-150",
  isActive ? "bg-secondary text-primary" : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground",
);

const adminLinks = [
  { to: "/admin/overview", label: "数据概览", shortLabel: "概览", icon: LayoutDashboard },
  { to: "/classes", label: "班次管理", shortLabel: "班次", icon: BookOpenText },
  { to: "/admin/cases", label: "案例管理", shortLabel: "案例", icon: Layers3 },
  { to: "/admin/users", label: "用户管理", shortLabel: "用户", icon: UsersRound },
  { to: "/admin/audit", label: "审计日志", shortLabel: "审计", icon: ScrollText },
  { to: "/admin/monitoring", label: "系统监控", shortLabel: "监控", icon: Activity },
];

export function AppShell() {
  const { user } = useCurrentUser();
  const navigate = useNavigate();
  const location = useLocation();
  const mainRef = useRef<HTMLElement>(null);
  const utils = trpc.useUtils();
  const queryClient = useQueryClient();
  const [passwordOpen, setPasswordOpen] = useState(false);

  useEffect(() => {
    mainRef.current?.focus({ preventScroll: true });
  }, [location.pathname]);

  const logout = trpc.auth.logout.useMutation({
    onSuccess: () => {
      setSessionToken("");
      queryClient.clear();
      utils.auth.me.setData(undefined, null);
      navigate("/login", { replace: true });
    },
    onError: (error) => toast.error(error.message),
  });
  if (!user) return null;
  const isAdmin = user.role === "admin";
  const homePath = isAdmin ? "/admin/overview" : "/classes";
  const links = isAdmin ? adminLinks : [{ to: "/classes", label: "我的培训", shortLabel: "我的培训", icon: BookOpenText }];

  return (
    <div className="min-h-dvh bg-background">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground">跳到主要内容</a>
      <div className="mx-auto flex min-h-dvh max-w-[1680px]">
        <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r bg-card px-4 py-6 print:hidden lg:flex">
          <NavLink to={homePath} className="mb-10 flex min-h-11 items-center gap-3 px-3" aria-label="知学培训系统首页">
            <BookOpenText className="size-7 text-primary" aria-hidden="true" />
            <span className="text-xl font-bold tracking-[0.14em]">知学</span>
          </NavLink>
          <nav className="space-y-2" aria-label="主导航">
            {links.map((link) => <NavLink key={link.to} to={link.to} className={navClass}><link.icon aria-hidden="true" className="size-5" />{link.label}</NavLink>)}
          </nav>
          <div className="mt-auto border-t pt-5">
            <p className="px-3 text-sm font-semibold">{user.name}</p>
            <p className="px-3 text-xs text-muted-foreground">{isAdmin ? "管理员" : "学员"} · @{user.username}</p>
            <div className="mt-3 grid grid-cols-2 gap-1">
              <Button variant="ghost" className="px-2 text-xs" onClick={() => setPasswordOpen(true)}><KeyRound />修改密码</Button>
              <Button variant="ghost" className="px-2 text-xs" onClick={() => logout.mutate()} disabled={logout.isPending}><LogOut />退出</Button>
            </div>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <header className="flex min-h-16 items-center justify-between border-b bg-card px-4 print:hidden lg:hidden">
            <NavLink to={homePath} className="flex min-h-11 items-center gap-2" aria-label="知学培训系统首页">
              <BookOpenText className="size-6 text-primary" aria-hidden="true" />
              <span className="font-bold tracking-[0.12em]">知学</span>
            </NavLink>
            <div className="flex items-center gap-1">
              <Button variant="ghost" size="icon" onClick={() => setPasswordOpen(true)} aria-label="修改密码"><KeyRound /></Button>
              <Button variant="ghost" size="icon" onClick={() => logout.mutate()} disabled={logout.isPending} aria-label="退出登录"><LogOut /></Button>
            </div>
          </header>
          <main ref={mainRef} id="main-content" tabIndex={-1} className="outline-none"><Outlet /></main>
        </div>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-40 flex justify-around overflow-x-auto border-t bg-card px-1 pb-[max(8px,env(safe-area-inset-bottom))] pt-1 print:hidden lg:hidden" aria-label="移动端主导航">
        {links.map((link) => <NavLink key={link.to} to={link.to} className={({ isActive }) => cn("flex min-h-12 min-w-[72px] shrink-0 flex-col items-center justify-center gap-0.5 px-1 text-xs", isActive ? "text-primary" : "text-muted-foreground")}><link.icon className="size-5" />{link.shortLabel}</NavLink>)}
      </nav>
      <ChangePasswordDialog open={passwordOpen} onOpenChange={setPasswordOpen} />
    </div>
  );
}
