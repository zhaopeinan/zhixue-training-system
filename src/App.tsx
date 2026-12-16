import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router";
import { Toaster } from "sonner";
import { AppShell } from "@/components/AppShell";
import { RequireAdmin, RequireAuth } from "@/components/RouteGuards";
import { ScrollToTop } from "@/components/ScrollToTop";

const AuthPage = lazy(() => import("@/pages/AuthPage"));
const ClassDetailPage = lazy(() => import("@/pages/ClassDetailPage"));
const CaseDetailPage = lazy(() => import("@/pages/CaseDetailPage"));
const ClassListPage = lazy(() => import("@/pages/ClassListPage"));
const AdminUsersPage = lazy(() => import("@/pages/AdminUsersPage"));
const AdminOverviewPage = lazy(() => import("@/pages/AdminOverviewPage"));
const AdminCasesPage = lazy(() => import("@/pages/AdminCasesPage"));
const AdminMonitoringPage = lazy(() => import("@/pages/AdminMonitoringPage"));
const AdminAuditPage = lazy(() => import("@/pages/AdminAuditPage"));
const AdminSubmissionsPage = lazy(() => import("@/pages/AdminSubmissionsPage"));
const PdfReaderPage = lazy(() => import("@/pages/PdfReaderPage"));
const NotFoundPage = lazy(() => import("@/pages/NotFoundPage"));

export default function App() {
  return (
    <>
      <Suspense fallback={<div className="flex min-h-dvh items-center justify-center bg-background text-sm text-muted-foreground" role="status">正在加载页面…</div>}>
      <ScrollToTop />
      <Routes>
        <Route path="/login" element={<AuthPage />} />
        <Route element={<RequireAuth />}>
          <Route path="/materials/:materialId/read" element={<PdfReaderPage />} />
          <Route element={<AppShell />}>
            <Route path="/classes" element={<ClassListPage />} />
            <Route path="/classes/:classId" element={<ClassDetailPage />} />
            <Route path="/classes/:classId/cases/:caseId" element={<CaseDetailPage />} />
            <Route element={<RequireAdmin />}>
              <Route path="/classes/:classId/cases/:caseId/submissions" element={<AdminSubmissionsPage />} />
              <Route path="/admin/overview" element={<AdminOverviewPage />} />
              <Route path="/admin/cases" element={<AdminCasesPage />} />
              <Route path="/admin/users" element={<AdminUsersPage />} />
              <Route path="/admin/audit" element={<AdminAuditPage />} />
              <Route path="/admin/monitoring" element={<AdminMonitoringPage />} />
            </Route>
          </Route>
        </Route>
        <Route path="/" element={<Navigate to="/classes" replace />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
      </Suspense>
      <Toaster position="top-center" closeButton toastOptions={{ className: "font-sans" }} />
    </>
  );
}
