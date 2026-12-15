import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { BookOpenText, Eye, EyeOff, LockKeyhole, RefreshCw, ShieldCheck } from "lucide-react";
import { Navigate, useLocation, useNavigate } from "react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { errorMessage } from "@/lib/format";
import { handleTabListKeyDown } from "@/lib/tabKeyboard";
import { cn } from "@/lib/utils";
import { trpc } from "@/providers/trpc";
import { setSessionToken, safeReturnPath } from "@/lib/session";
import { PASSWORD_REQUIREMENTS, phoneSchema, strongPasswordSchema } from "@contracts/auth";

type Mode = "login" | "register";

export default function AuthPage() {
  const { user, isLoading } = useCurrentUser();
  const navigate = useNavigate();
  const location = useLocation();
  const utils = trpc.useUtils();
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<Mode>("login");
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState({ name: "", phone: "", username: "", password: "", confirmation: "" });
  const [captchaAnswer, setCaptchaAnswer] = useState("");
  const [error, setError] = useState("");

  const login = trpc.auth.login.useMutation({ onSuccess: (data) => finish(data) });
  const register = trpc.auth.register.useMutation({ onSuccess: (data) => finish(data) });
  const captcha = trpc.auth.captcha.useMutation();
  const captchaRequestedRef = useRef(false);
  const { mutateAsync: generateCaptcha, reset: resetCaptcha } = captcha;
  const refreshCaptcha = useCallback(async () => {
    resetCaptcha();
    setCaptchaAnswer("");
    await generateCaptcha();
  }, [generateCaptcha, resetCaptcha]);

  useEffect(() => {
    if (isLoading || user || mode !== "login" || captcha.data || captcha.isPending || captcha.error || captchaRequestedRef.current) return;
    captchaRequestedRef.current = true;
    void generateCaptcha().catch(() => {
      captchaRequestedRef.current = false;
      setError("验证码加载失败，请点击图片重试；若持续失败，请稍后再试");
    });
  }, [captcha.data, captcha.error, captcha.isPending, generateCaptcha, isLoading, mode, user]);
  type AuthResult = NonNullable<typeof user>;
  function finish(data: AuthResult & { sessionToken: string }) {
    queryClient.clear();
    setSessionToken(data.sessionToken);
    utils.auth.me.setData(undefined, data);
    const state = location.state as { from?: unknown } | null;
    navigate(safeReturnPath(state?.from), { replace: true });
  }

  if (!isLoading && user) return <Navigate to="/classes" replace />;

  function switchMode(next: Mode) {
    setMode(next);
    setError("");
    setForm({ name: "", phone: "", username: "", password: "", confirmation: "" });
    setCaptchaAnswer("");
    captchaRequestedRef.current = false;
    captcha.reset();
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (mode === "register") {
      const phoneResult = phoneSchema.safeParse(form.phone);
      if (!phoneResult.success) {
        setError(phoneResult.error.issues[0]?.message ?? "请输入正确的手机号");
        return;
      }
      const passwordResult = strongPasswordSchema.safeParse(form.password);
      if (!passwordResult.success) {
        setError(passwordResult.error.issues[0]?.message ?? PASSWORD_REQUIREMENTS);
        return;
      }
    }
    if (mode === "register" && form.password !== form.confirmation) {
      setError("两次输入的密码不一致");
      return;
    }
    if (mode === "login") {
      if (!captcha.data) {
        setError("请先获取并输入验证码");
        return;
      }
      login.mutate({
        username: form.username,
        password: form.password,
        captchaId: captcha.data.challengeId,
        captchaAnswer,
      }, {
        onError: (cause) => {
          setError(errorMessage(cause));
          void refreshCaptcha().catch(() => undefined);
        },
      });
    } else register.mutate({ name: form.name.trim(), phone: form.phone.trim(), password: form.password, confirmation: form.confirmation }, { onError: (e) => setError(errorMessage(e)) });
  }

  const pending = login.isPending || register.isPending;

  return (
    <div className="min-h-dvh bg-card">
      <div className="mx-auto grid min-h-dvh max-w-[1440px] lg:grid-cols-[0.9fr_1.1fr]">
        <section className="flex flex-col border-b bg-background px-6 py-8 sm:px-12 lg:border-b-0 lg:border-r lg:px-16 lg:py-12">
          <div className="flex items-center gap-3">
            <BookOpenText className="size-8 text-primary" aria-hidden="true" />
            <span className="text-2xl font-bold tracking-[0.16em]">知学</span>
          </div>
          <div className="my-auto max-w-lg py-10 lg:py-16">
            <p className="mb-4 text-sm font-semibold text-primary">企业内部培训工作台</p>
            <h1 className="text-3xl font-bold !leading-[1.3] tracking-tight sm:text-4xl lg:text-[44px]">把每一个培训班，<br />变成清晰的学习路径。</h1>
            <p className="mt-5 hidden max-w-md text-base leading-7 text-muted-foreground sm:block">统一维护培训班与 PDF 课件，通过独立访问密码保护课程内容，让管理员省心，让学员专注。</p>
            <div className="mt-8 hidden gap-8 border-t pt-6 sm:flex">
              <div><p className="font-semibold">按班管理</p><p className="mt-1 text-sm text-muted-foreground">材料始终归属培训班</p></div>
              <div><p className="font-semibold">在线翻页</p><p className="mt-1 text-sm text-muted-foreground">桌面与手机均可阅读</p></div>
            </div>
          </div>
          <p className="hidden text-xs text-muted-foreground lg:block">知学培训系统 · 安全学习，从每一次登录开始</p>
        </section>

        <section className="flex items-start justify-center px-5 py-10 sm:px-8 lg:items-center lg:px-12">
          <div className="w-full max-w-md">
            <div className="mb-8">
              <h2 className="text-2xl font-bold">{mode === "login" ? "欢迎回来" : "创建学员账号"}</h2>
              <p className="mt-2 text-sm text-muted-foreground">{mode === "login" ? "登录后查看培训班与课程资料。" : "注册后即可登录，培训班密码由管理员另行提供。"}</p>
            </div>
            <div className="mb-7 grid grid-cols-2 border-b" role="tablist" aria-label="登录或注册" onKeyDown={handleTabListKeyDown}>
              {(["login", "register"] as Mode[]).map((item) => (
                <button
                  key={item}
                  type="button"
                  role="tab"
                  aria-selected={mode === item}
                  tabIndex={mode === item ? 0 : -1}
                  onClick={() => switchMode(item)}
                  className={cn("relative min-h-12 cursor-pointer text-sm font-semibold transition-colors", mode === item ? "text-primary after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-primary" : "text-muted-foreground hover:text-foreground")}
                >{item === "login" ? "登录" : "注册"}</button>
              ))}
            </div>
            <form onSubmit={submit} className="space-y-5">
              {mode === "register" && (
                <div>
                  <label htmlFor="name" className="field-label">姓名</label>
                  <Input id="name" className="form-input" placeholder="请输入真实姓名" autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required maxLength={50} />
                </div>
              )}
              {mode === "register" ? (
                <div>
                  <label htmlFor="phone" className="field-label">手机号</label>
                  <Input id="phone" className="form-input" type="tel" inputMode="numeric" placeholder="请输入 11 位手机号" autoComplete="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, "").slice(0, 11) })} required minLength={11} maxLength={11} />
                </div>
              ) : (
                <div>
                  <label htmlFor="username" className="field-label">手机号或用户名</label>
                  <Input id="username" className="form-input" placeholder="新用户请输入手机号" autoComplete="username" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} required minLength={3} maxLength={32} />
                </div>
              )}
              <div>
                <label htmlFor="password" className="field-label">密码</label>
                <div className="relative">
                  <Input id="password" className="form-input pr-12" type={showPassword ? "text" : "password"} placeholder={mode === "register" ? "至少 8 位强密码" : "请输入密码"} autoComplete={mode === "login" ? "current-password" : "new-password"} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required minLength={mode === "register" ? 8 : 1} maxLength={72} />
                  <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute inset-y-0 right-0 flex w-12 cursor-pointer items-center justify-center text-muted-foreground hover:text-foreground" aria-label={showPassword ? "隐藏密码" : "显示密码"}>
                    {showPassword ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
                  </button>
                </div>
                {mode === "register" && <p className="mt-2 text-xs leading-5 text-muted-foreground">{PASSWORD_REQUIREMENTS}</p>}
              </div>
              {mode === "register" && (
                <div>
                  <label htmlFor="confirmation" className="field-label">确认密码</label>
                  <Input id="confirmation" className="form-input" type="password" autoComplete="new-password" placeholder="请再次输入密码" value={form.confirmation} onChange={(e) => setForm({ ...form, confirmation: e.target.value })} required minLength={8} maxLength={72} />
                </div>
              )}
              {mode === "login" && (
                <div>
                  <label htmlFor="captcha" className="field-label">验证码</label>
                  <div className="flex gap-2">
                    <Input
                      id="captcha"
                      className="form-input min-w-0 flex-1 uppercase tracking-[0.2em]"
                      placeholder="4 位字符"
                      autoComplete="off"
                      autoCapitalize="characters"
                      autoCorrect="off"
                      spellCheck={false}
                      inputMode="text"
                      value={captchaAnswer}
                      onChange={(event) => setCaptchaAnswer(event.target.value.replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 4))}
                      required
                      minLength={4}
                      maxLength={4}
                    />
                    <button
                      type="button"
                      className="flex h-11 w-[152px] shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-lg border bg-secondary/35 transition-colors hover:border-primary/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30 disabled:cursor-wait disabled:opacity-70"
                      onClick={() => { setError(""); void refreshCaptcha().catch(() => setError("验证码加载失败，请再次点击图片重试；若持续失败，请稍后再试")); }}
                      disabled={captcha.isPending}
                      aria-label="刷新验证码"
                      title="看不清？点击换一张"
                    >
                      {captcha.data && !captcha.isPending ? (
                        <img src={captcha.data.image} alt="登录验证码，点击图片可刷新" className="h-full w-full object-cover" draggable={false} />
                      ) : <RefreshCw className={cn("size-5 text-primary", captcha.isPending && "animate-spin")} aria-hidden="true" />}
                    </button>
                  </div>
                  <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground"><ShieldCheck className="size-3.5 shrink-0" aria-hidden="true" />不区分大小写，5 分钟内有效；点击图片换一张。</p>
                </div>
              )}
              {error && <div role="alert" className="border-l-2 border-destructive bg-destructive/5 px-3 py-2 text-sm text-destructive">{error}</div>}
              <Button type="submit" size="lg" className="w-full" disabled={pending || isLoading || (mode === "login" && (!captcha.data || captcha.isPending))}>
                {pending ? "正在处理…" : mode === "login" ? "登录知学" : "注册并进入"}
              </Button>
            </form>
            <div className="mt-7 flex items-start gap-2 text-xs leading-5 text-muted-foreground">
              <LockKeyhole className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <p>账号密码仅用于系统登录。进入具体培训班时，还需输入管理员设置的班级访问密码。</p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
