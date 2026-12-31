import { lazy, Suspense, useEffect } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { useAuthStore } from "@/stores/authStore";
import { SplashScreen } from "@/components/SplashScreen";
import { AppLayout } from "@/layouts/AppLayout";
import { AdminLayout } from "@/layouts/AdminLayout";
import { CandidateLayout } from "@/layouts/CandidateLayout";
import { LandingPage } from "@/pages/LandingPage";

const ForgotPasswordPage = lazy(() => import("@/pages/AuthPages").then((m) => ({ default: m.ForgotPasswordPage })));
const ResetPasswordPage = lazy(() => import("@/pages/AuthPages").then((m) => ({ default: m.ResetPasswordPage })));
const VerifyEmailPage = lazy(() => import("@/pages/AuthPages").then((m) => ({ default: m.VerifyEmailPage })));

const AdminLoginPage = lazy(() => import("@/pages/PortalAuthPages").then((m) => ({ default: m.AdminLoginPage })));
const CandidateLoginPage = lazy(() => import("@/pages/PortalAuthPages").then((m) => ({ default: m.CandidateLoginPage })));
const CandidateRegisterPage = lazy(() => import("@/pages/PortalAuthPages").then((m) => ({ default: m.CandidateRegisterPage })));
const RecruiterLoginPage = lazy(() => import("@/pages/PortalAuthPages").then((m) => ({ default: m.RecruiterLoginPage })));

const CandidateApplicationsPage = lazy(() => import("@/pages/CandidatePortalPage").then((m) => ({ default: m.CandidateApplicationsPage })));
const CandidateInterviewsPage = lazy(() => import("@/pages/CandidatePortalPage").then((m) => ({ default: m.CandidateInterviewsPage })));
const CandidateJobsPage = lazy(() => import("@/pages/CandidatePortalPage").then((m) => ({ default: m.CandidateJobsPage })));
const CandidatePortalDashboard = lazy(() => import("@/pages/CandidatePortalPage").then((m) => ({ default: m.CandidatePortalDashboard })));
const CandidateProfilePage = lazy(() => import("@/pages/CandidatePortalPage").then((m) => ({ default: m.CandidateProfilePage })));
const CandidateResumesPage = lazy(() => import("@/pages/CandidatePortalPage").then((m) => ({ default: m.CandidateResumesPage })));

const DashboardPage = lazy(() => import("@/pages/DashboardPage").then((m) => ({ default: m.DashboardPage })));
const UploadPage = lazy(() => import("@/pages/UploadPage").then((m) => ({ default: m.UploadPage })));
const CandidatesPage = lazy(() => import("@/pages/CandidatesPage").then((m) => ({ default: m.CandidatesPage })));
const CandidateDetailPage = lazy(() => import("@/pages/CandidateDetailPage").then((m) => ({ default: m.CandidateDetailPage })));
const AtsOptimizerPage = lazy(() => import("@/pages/AtsOptimizerPage").then((m) => ({ default: m.AtsOptimizerPage })));
const JobsPage = lazy(() => import("@/pages/JobsPage").then((m) => ({ default: m.JobsPage })));
const MatchingPage = lazy(() => import("@/pages/MatchingPage").then((m) => ({ default: m.MatchingPage })));
const ComparePage = lazy(() => import("@/pages/ComparePage").then((m) => ({ default: m.ComparePage })));
const ReportsPage = lazy(() => import("@/pages/ReportsPage").then((m) => ({ default: m.ReportsPage })));
const RecruitmentInboxPage = lazy(() => import("@/pages/RecruitmentInboxPage").then((m) => ({ default: m.RecruitmentInboxPage })));
const AutomationSettingsPage = lazy(() => import("@/pages/AutomationSettingsPage").then((m) => ({ default: m.AutomationSettingsPage })));
const ActivityHistoryPage = lazy(() => import("@/pages/NotificationsActivityPage").then((m) => ({ default: m.ActivityHistoryPage })));
const NotificationsPage = lazy(() => import("@/pages/NotificationsActivityPage").then((m) => ({ default: m.NotificationsPage })));
const SettingsPage = lazy(() => import("@/pages/SettingsPage").then((m) => ({ default: m.SettingsPage })));
const AdminDashboardPage = lazy(() => import("@/pages/AdminDashboardPage").then((m) => ({ default: m.AdminDashboardPage })));

function PageLoader() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center">
      <div className="h-6 w-6 animate-spin rounded-full border-2 border-indigo-500 border-t-transparent" />
    </div>
  );
}

function RoleGuard({
  children,
  allowed,
  redirectTo,
}: {
  children: React.ReactNode;
  allowed: ("admin" | "recruiter" | "candidate")[];
  redirectTo: string;
}) {
  const { isAuthenticated, user } = useAuthStore();
  if (!isAuthenticated || !user) return <Navigate to={redirectTo} replace />;
  if (!allowed.includes(user.role)) {
    if (user.role === "admin") return <Navigate to="/admin/dashboard" replace />;
    if (user.role === "candidate") return <Navigate to="/candidate/dashboard" replace />;
    return <Navigate to="/recruiter/dashboard" replace />;
  }
  return <>{children}</>;
}

export function App() {
  const hydrate = useAuthStore((s) => s.hydrate);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  return (
    <>
      <SplashScreen />
      <Suspense fallback={<PageLoader />}>
      <Routes>
        {/* Public */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />

        {/* Dedicated Portal Auth Pages */}
        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route path="/recruiter/login" element={<RecruiterLoginPage />} />
        <Route path="/recruiter/register" element={<Navigate to="/recruiter/login" replace />} />
        <Route path="/candidate/login" element={<CandidateLoginPage />} />
        <Route path="/candidate/register" element={<CandidateRegisterPage />} />

        {/* Legacy auth redirects */}
        <Route path="/login" element={<Navigate to="/recruiter/login" replace />} />
        <Route path="/register" element={<Navigate to="/candidate/register" replace />} />

        {/* 1. Recruiter Portal */}
        <Route
          element={
            <RoleGuard allowed={["recruiter", "admin"]} redirectTo="/recruiter/login">
              <AppLayout />
            </RoleGuard>
          }
        >
          <Route path="/recruiter/dashboard" element={<DashboardPage />} />
          <Route path="/recruiter/upload" element={<UploadPage />} />
          <Route path="/recruiter/candidates" element={<CandidatesPage />} />
          <Route path="/recruiter/candidates/:id" element={<CandidateDetailPage />} />
          <Route path="/recruiter/shortlisted" element={<CandidatesPage shortlistedOnly />} />
          <Route path="/recruiter/jobs" element={<JobsPage />} />
          <Route path="/recruiter/matching" element={<MatchingPage />} />
          <Route path="/recruiter/ats-optimizer" element={<AtsOptimizerPage mode="recruiter" />} />
          <Route path="/recruiter/compare" element={<ComparePage />} />
          <Route path="/recruiter/reports" element={<ReportsPage />} />
          <Route path="/recruiter/inbox" element={<RecruitmentInboxPage />} />
          <Route path="/recruiter/automation" element={<AutomationSettingsPage />} />
          <Route path="/recruiter/settings" element={<SettingsPage />} />

          {/* Backwards-compatible workspace routes */}
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/upload" element={<UploadPage />} />
          <Route path="/candidates" element={<CandidatesPage />} />
          <Route path="/candidates/:id" element={<CandidateDetailPage />} />
          <Route path="/shortlisted" element={<CandidatesPage shortlistedOnly />} />
          <Route path="/jobs" element={<JobsPage />} />
          <Route path="/matching" element={<MatchingPage />} />
          <Route path="/ats-optimizer" element={<AtsOptimizerPage mode="recruiter" />} />
          <Route path="/compare" element={<ComparePage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/activity" element={<ActivityHistoryPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>

        {/* 2. Administrator Portal (strictly admin only — dedicated Command Center layout) */}
        <Route
          element={
            <RoleGuard allowed={["admin"]} redirectTo="/admin/login">
              <AdminLayout />
            </RoleGuard>
          }
        >
          <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
          <Route path="/admin/users" element={<AdminDashboardPage />} />
          <Route path="/admin/recruiters" element={<AdminDashboardPage />} />
          <Route path="/admin/candidates" element={<AdminDashboardPage />} />
          <Route path="/admin/jobs" element={<AdminDashboardPage />} />
          <Route path="/admin/resumes" element={<AdminDashboardPage />} />
          <Route path="/admin/analytics" element={<AdminDashboardPage />} />
          <Route path="/admin/settings" element={<AdminDashboardPage />} />
        </Route>

        {/* 3. Candidate Portal (strictly candidate only) */}
        <Route
          element={
            <RoleGuard allowed={["candidate"]} redirectTo="/candidate/login">
              <CandidateLayout />
            </RoleGuard>
          }
        >
          <Route path="/candidate/dashboard" element={<CandidatePortalDashboard />} />
          <Route path="/candidate/jobs" element={<CandidateJobsPage />} />
          <Route path="/candidate/applications" element={<CandidateApplicationsPage />} />
          <Route path="/candidate/resumes" element={<CandidateResumesPage />} />
          <Route path="/candidate/ats-optimizer" element={<AtsOptimizerPage mode="candidate" />} />
          <Route path="/candidate/interviews" element={<CandidateInterviewsPage />} />
          <Route path="/candidate/profile" element={<CandidateProfilePage />} />
          <Route path="/candidate/notifications" element={<NotificationsPage />} />
          <Route path="/candidate/settings" element={<SettingsPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </Suspense>
    </>
  );
}
export default App;
