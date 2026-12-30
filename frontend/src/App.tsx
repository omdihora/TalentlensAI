import { useEffect } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { useAuthStore } from "@/stores/authStore";
import { SplashScreen } from "@/components/SplashScreen";
import { AppLayout } from "@/layouts/AppLayout";
import { CandidateLayout } from "@/layouts/CandidateLayout";
import { LandingPage } from "@/pages/LandingPage";
import {
  ForgotPasswordPage,
  ResetPasswordPage,
  VerifyEmailPage,
} from "@/pages/AuthPages";
import {
  AdminLoginPage,
  CandidateLoginPage,
  CandidateRegisterPage,
  RecruiterLoginPage,
} from "@/pages/PortalAuthPages";
import {
  CandidateApplicationsPage,
  CandidateInterviewsPage,
  CandidateJobsPage,
  CandidatePortalDashboard,
  CandidateProfilePage,
  CandidateResumesPage,
} from "@/pages/CandidatePortalPage";
import { DashboardPage } from "@/pages/DashboardPage";
import { UploadPage } from "@/pages/UploadPage";
import { CandidatesPage } from "@/pages/CandidatesPage";
import { CandidateDetailPage } from "@/pages/CandidateDetailPage";
import { AtsOptimizerPage } from "@/pages/AtsOptimizerPage";
import { JobsPage } from "@/pages/JobsPage";
import { MatchingPage } from "@/pages/MatchingPage";
import { ComparePage } from "@/pages/ComparePage";
import { ReportsPage } from "@/pages/ReportsPage";
import { RecruitmentInboxPage } from "@/pages/RecruitmentInboxPage";
import { AutomationSettingsPage } from "@/pages/AutomationSettingsPage";
import { ActivityHistoryPage, NotificationsPage } from "@/pages/NotificationsActivityPage";
import { SettingsPage } from "@/pages/SettingsPage";
import { AdminDashboardPage } from "@/pages/AdminDashboardPage";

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

        {/* 2. Administrator Portal (strictly admin only) */}
        <Route
          element={
            <RoleGuard allowed={["admin"]} redirectTo="/admin/login">
              <AppLayout />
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
    </>
  );
}
export default App;
