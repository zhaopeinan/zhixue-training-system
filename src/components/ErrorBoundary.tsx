import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, Home, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { log } from "@/lib/logger";

type Props = { children: ReactNode };
type State = { hasError: boolean };

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    log.error("react error boundary", {
      error: error.message,
      stack: error.stack,
      componentStack: info.componentStack,
    });
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <div className="flex min-h-dvh items-center justify-center bg-background px-5 py-16">
        <div className="max-w-lg text-center">
          <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
            <AlertTriangle className="size-7" aria-hidden="true" />
          </span>
          <h1 className="mt-6 text-2xl font-bold">页面遇到了一点问题</h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">你的培训数据仍然保存在账号中。可以重新加载页面，或返回培训班首页继续。</p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Button onClick={() => window.location.reload()}><RefreshCw />重新加载</Button>
            <Button variant="outline" asChild><a href="/classes"><Home />返回首页</a></Button>
          </div>
        </div>
      </div>
    );
  }
}
