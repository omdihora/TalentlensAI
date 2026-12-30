import { useState } from "react";
import { toast } from "sonner";
import { Lock, Moon, Sun, User } from "lucide-react";
import { api } from "@/api/client";
import { PremiumCard } from "@/components/ui/PremiumCards";
import { Button, Input } from "@/components/ui/primitives";
import { useAuthStore, useThemeStore } from "@/stores/authStore";

export function SettingsPage({ mode = "settings" }: { mode?: "settings" | "profile" } = {}) {
  const { user, setUser } = useAuthStore();
  const { theme, setTheme } = useThemeStore();
  const isCandidate = user?.role === "candidate";
  const [fullName, setFullName] = useState(user?.full_name || "");
  const [jobTitle, setJobTitle] = useState(user?.profile?.job_title || "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const { data } = await api.patch("/auth/profile/", {
        full_name: fullName,
        job_title: jobTitle,
        theme_preference: theme,
      });
      setUser(data);
      toast.success("Profile updated");
    } catch {
      toast.error("Failed to update profile");
    }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post("/auth/change-password/", {
        current_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast.success("Password updated");
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || "Password change failed");
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">
          {mode === "profile" ? "My Profile" : "Settings"}
        </h1>
        <p className="text-sm text-muted-foreground">
          {isCandidate
            ? "Manage your personal details, preferred role, appearance, and account security."
            : "Manage your personal profile, appearance theme, and account security."}
        </p>
      </div>

      <PremiumCard className="p-6" hover={false}>
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-foreground/8 text-foreground dark:bg-white/10 dark:text-white">
            <User className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-display text-base font-bold">Personal Profile</h3>
            <p className="text-xs text-muted-foreground">
              {isCandidate
                ? "Update your display name and target job role."
                : "Update your display name and recruitment role."}
            </p>
          </div>
        </div>
        <form onSubmit={saveProfile} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="profile-full-name" className="mb-1 block text-xs font-medium">Full Name</label>
              <Input id="profile-full-name" name="full_name" autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} className="rounded-xl" />
            </div>
            <div>
              <label htmlFor="profile-job-title" className="mb-1 block text-xs font-medium">
                {isCandidate ? "Target Role / Headline" : "Job Title"}
              </label>
              <Input
                id="profile-job-title"
                name="job_title"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder={isCandidate ? "e.g. React Developer / AI Intern" : "Technical Recruiter"}
                className="rounded-xl"
              />
            </div>
          </div>
          <div>
            <label htmlFor="profile-email" className="mb-1 block text-xs font-medium">Email</label>
            <Input id="profile-email" name="email" value={user?.email || ""} disabled className="rounded-xl" />
          </div>

          <div>
            <span className="mb-2 block text-xs font-medium">Appearance</span>
            <div className="grid grid-cols-2 gap-3 max-w-md">
              <button
                type="button"
                onClick={() => setTheme("light")}
                className={`flex items-center gap-3 rounded-2xl border p-3.5 text-left transition-all ${
                  theme === "light" ? "border-foreground bg-foreground/8" : "border-border hover:border-foreground/40"
                }`}
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F6F7FB] text-foreground border border-border">
                  <Sun className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-xs font-bold">Light Mode</div>
                  <div className="text-[10px] text-muted-foreground">#F6F7FB Surface</div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setTheme("dark")}
                className={`flex items-center gap-3 rounded-2xl border p-3.5 text-left transition-all ${
                  theme === "dark" ? "border-white bg-white/10" : "border-border hover:border-white/40"
                }`}
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#050505] text-white border border-white/15">
                  <Moon className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-xs font-bold">Dark Mode</div>
                  <div className="text-[10px] text-muted-foreground">#050505 Obsidian</div>
                </div>
              </button>
            </div>
          </div>

          <Button type="submit" className="rounded-xl bg-foreground text-background hover:opacity-90 dark:bg-white dark:text-black">Save Profile</Button>
        </form>
      </PremiumCard>

      <PremiumCard className="p-6" hover={false}>
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#10B981]/12 text-[#10B981]">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-display text-base font-bold">Account Security</h3>
            <p className="text-xs text-muted-foreground">Change your password anytime (minimum 10 characters).</p>
          </div>
        </div>
        <form onSubmit={changePassword} className="space-y-3">
          <Input id="current-password" name="current_password" autoComplete="current-password" type="password" required placeholder="Current password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className="rounded-xl" />
          <Input id="new-password" name="new_password" autoComplete="new-password" type="password" required minLength={10} placeholder="New password (min 10 chars)" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="rounded-xl" />
          <Input id="confirm-password" name="confirm_password" autoComplete="new-password" type="password" required minLength={10} placeholder="Confirm new password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="rounded-xl" />
          <Button type="submit" variant="outline" className="rounded-xl">Update Password</Button>
        </form>
      </PremiumCard>
    </div>
  );
}
