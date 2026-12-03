"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Lock, ShieldCheck } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { changePassword, loginUser, registerUser } from "@/lib/api";

type AuthMode = "login" | "register" | "change-password";

export default function LoginPage() {
  const router = useRouter();
  const { setUser } = useAuth();

  const [mode, setMode] = useState<AuthMode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [role, setRole] = useState<"student" | "faculty">("student");
  const [institution, setInstitution] = useState("");
  const [registrationKey, setRegistrationKey] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const switchMode = (nextMode: AuthMode) => {
    setError(null);
    setSuccessMsg(null);
    setPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setMode(nextMode);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (mode === "change-password" && newPassword !== confirmPassword) {
      setError("New password and confirm password do not match.");
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "change-password") {
        const res = await changePassword({
          email,
          current_password: password,
          new_password: newPassword,
        });
        setPassword("");
        setNewPassword("");
        setConfirmPassword("");
        setMode("login");
        setSuccessMsg(res.message);
        return;
      }

      const profile =
        mode === "login"
          ? await loginUser(email, password)
          : await registerUser({
              email,
              password,
              role,
              institution,
              registration_key: registrationKey,
            });
      setUser(profile);
      router.replace("/");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="animate-fade-up mx-auto flex min-h-[75vh] max-w-md flex-col justify-center py-4">
      <div className="relative">
        <div
          aria-hidden="true"
          className="animate-aura pointer-events-none absolute -inset-1 rounded-[28px] bg-gradient-to-br from-[#bfd1d9]/75 via-[#a6c4d1]/45 to-[#bfd1d9]/75 blur-md"
        />
        <div className="relative rounded-3xl border border-[#bfd1d9] bg-white p-6 shadow-xl shadow-[#bfd1d9]/30 sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <img
            src="/logo.svg"
            alt="PHARMELYX Logo"
            className="h-12 w-12 shrink-0 rounded-2xl bg-black object-contain p-0.5 ring-1 ring-[#bfd1d9]"
          />
          <div>
            <h1 className="text-xl font-bold text-[#0e2229]">
              {mode === "login"
                ? "Sign In to PHARMELYX"
                : mode === "register"
                ? "Register Authorized Account"
                : "Change Account Password"}
            </h1>
            <p className="text-xs text-[#546f7a]">
              {mode === "change-password"
                ? "Verify your current password to set a new bcrypt-hashed password"
                : "Authenticated access required for Pharmacy Domain Models"}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-sm">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#2c4954]">
              Username / Email
            </label>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@institution.edu"
              className="min-h-[44px] w-full rounded-2xl border border-[#bfd1d9] bg-[#f3f7f9] px-3.5 py-2.5 text-base text-[#0e2229] focus:border-[#1b4d5c] focus:bg-white focus:outline-none sm:text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#2c4954]">
              {mode === "change-password" ? "Current Password" : "Password"}
            </label>
            <input
              type="password"
              required
              minLength={8}
              autoComplete={mode === "register" ? "new-password" : "current-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={
                mode === "change-password"
                  ? "Enter current password"
                  : "Minimum 8 characters"
              }
              className="min-h-[44px] w-full rounded-2xl border border-[#bfd1d9] bg-[#f3f7f9] px-3.5 py-2.5 text-base text-[#0e2229] focus:border-[#1b4d5c] focus:bg-white focus:outline-none sm:text-sm"
            />
          </div>

          {mode === "change-password" && (
            <>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#2c4954]">
                  New Password
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="min-h-[44px] w-full rounded-2xl border border-[#bfd1d9] bg-[#f3f7f9] px-3.5 py-2.5 text-base text-[#0e2229] focus:border-[#1b4d5c] focus:bg-white focus:outline-none sm:text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#2c4954]">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className="min-h-[44px] w-full rounded-2xl border border-[#bfd1d9] bg-[#f3f7f9] px-3.5 py-2.5 text-base text-[#0e2229] focus:border-[#1b4d5c] focus:bg-white focus:outline-none sm:text-sm"
                />
              </div>
            </>
          )}

          {mode === "register" && (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#2c4954]">
                    Role
                  </label>
                  <select
                    value={role}
                    onChange={(e) =>
                      setRole(e.target.value as "student" | "faculty")
                    }
                    className="min-h-[44px] w-full rounded-2xl border border-[#bfd1d9] bg-[#f3f7f9] px-3 py-2.5 text-base text-[#0e2229] focus:border-[#1b4d5c] focus:bg-white focus:outline-none sm:text-sm"
                  >
                    <option value="student">Student</option>
                    <option value="faculty">Faculty</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#2c4954]">
                    Institution
                  </label>
                  <input
                    type="text"
                    value={institution}
                    onChange={(e) => setInstitution(e.target.value)}
                    placeholder="e.g. NIPER / ICT"
                    className="min-h-[44px] w-full rounded-2xl border border-[#bfd1d9] bg-[#f3f7f9] px-3.5 py-2.5 text-base text-[#0e2229] focus:border-[#1b4d5c] focus:bg-white focus:outline-none sm:text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-[#2c4954]">
                  <KeyRound className="h-3.5 w-3.5 text-[#1b4d5c]" />
                  Special Registration Key
                </label>
                <input
                  type="password"
                  required
                  value={registrationKey}
                  onChange={(e) => setRegistrationKey(e.target.value)}
                  placeholder="Enter administrator registration key"
                  className="min-h-[44px] w-full rounded-2xl border border-[#bfd1d9] bg-[#f3f7f9] px-3.5 py-2.5 text-base text-[#0e2229] focus:border-[#1b4d5c] focus:bg-white focus:outline-none sm:text-sm"
                />
              </div>
            </>
          )}

          {successMsg && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800">
              {successMsg}
            </div>
          )}

          {error && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#1b4d5c] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#143b47] disabled:opacity-60"
          >
            <Lock className="h-4 w-4" />
            {submitting
              ? "Please wait..."
              : mode === "login"
              ? "Sign In"
              : mode === "register"
              ? "Create Account"
              : "Update Password"}
          </button>
        </form>

        <div className="mt-5 flex flex-col gap-2 border-t border-[#e6eff3] pt-4 text-center">
          {mode === "login" && (
            <>
              <button
                type="button"
                onClick={() => switchMode("change-password")}
                className="text-xs font-semibold text-[#3b5560] hover:text-[#1b4d5c] hover:underline"
              >
                Change password
              </button>
              <button
                type="button"
                onClick={() => switchMode("register")}
                className="text-xs font-semibold text-[#1b4d5c] hover:underline"
              >
                Have a special registration key? Register a new account
              </button>
            </>
          )}

          {mode !== "login" && (
            <button
              type="button"
              onClick={() => switchMode("login")}
              className="text-xs font-semibold text-[#1b4d5c] hover:underline"
            >
              Back to Sign In
            </button>
          )}
        </div>

        <div className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-[#5f7a85]">
          <ShieldCheck className="h-3.5 w-3.5" />
          Protected with bcrypt &amp; HttpOnly JWT session cookies
        </div>
        </div>
      </div>
    </div>
  );
}
