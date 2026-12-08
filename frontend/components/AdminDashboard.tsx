"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { HeaderLogo } from "@frontend/components/HeaderLogo";
import type {
  AccessibilityReport,
  CampusFacility,
  FacilityCategory,
  ReportStatus,
} from "@backend/types";

type AdminTab = "overview" | "reports" | "directory";

const REPORT_STATUSES: ReportStatus[] = [
  "Pending",
  "Acknowledged",
  "In Progress",
  "Resolved",
];

const FACILITY_CATEGORIES: FacilityCategory[] = [
  "Academic",
  "Administration",
  "Library",
  "Washroom",
  "Accessibility",
  "Common Area",
  "Other",
];

const STATUS_BADGE_STYLE: Record<ReportStatus, string> = {
  Pending:
    "border-[var(--lukas-badge-warn-border)] bg-[var(--lukas-badge-warn-bg)] text-[var(--lukas-badge-warn-text)]",
  Acknowledged:
    "border-[var(--lukas-primary)] bg-[var(--lukas-primary-soft)] text-[var(--lukas-text)]",
  "In Progress":
    "border-[var(--lukas-primary)] bg-[var(--lukas-primary-soft)] text-[var(--lukas-text)]",
  Resolved:
    "border-[var(--lukas-badge-verified-border)] bg-[var(--lukas-badge-verified-bg)] text-[var(--lukas-badge-verified-text)]",
};

interface FacilityFormState {
  id?: string;
  name: string;
  category: FacilityCategory;
  building: string;
  floor: string;
  landmark: string;
  description: string;
  accessibilityInfo: string;
  verified: boolean;
}

const EMPTY_FACILITY_FORM: FacilityFormState = {
  name: "",
  category: "Academic",
  building: "",
  floor: "",
  landmark: "",
  description: "",
  accessibilityInfo: "",
  verified: true,
};

export function AdminDashboard() {
  const [authChecked, setAuthChecked] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [demoPasscodeHint, setDemoPasscodeHint] = useState<string | null>(null);
  const [passcodeInput, setPasscodeInput] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>("overview");
  const [reports, setReports] = useState<AccessibilityReport[]>([]);
  const [facilities, setFacilities] = useState<CampusFacility[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [reportFilter, setReportFilter] = useState<ReportStatus | "All">("All");
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [statusDrafts, setStatusDrafts] = useState<
    Record<string, ReportStatus>
  >({});
  const [savingReportId, setSavingReportId] = useState<string | null>(null);

  const [facilityForm, setFacilityForm] =
    useState<FacilityFormState>(EMPTY_FACILITY_FORM);
  const [isSavingFacility, setIsSavingFacility] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const [repRes, facRes] = await Promise.all([
        fetch("/api/reports", { cache: "no-store" }),
        fetch("/api/campus", { cache: "no-store" }),
      ]);

      const repJson = (await repRes.json()) as {
        reports?: AccessibilityReport[];
        error?: string;
      };
      const facJson = (await facRes.json()) as {
        facilities?: CampusFacility[];
        error?: string;
      };

      if (!repRes.ok || !Array.isArray(repJson.reports)) {
        throw new Error(repJson.error ?? "Failed to load reports.");
      }
      if (!facRes.ok || !Array.isArray(facJson.facilities)) {
        throw new Error(facJson.error ?? "Failed to load campus directory.");
      }

      setReports(repJson.reports);
      setFacilities(facJson.facilities);

      const initialNotes: Record<string, string> = {};
      const initialStatuses: Record<string, ReportStatus> = {};
      for (const r of repJson.reports) {
        initialNotes[r.id] = r.adminNote ?? "";
        initialStatuses[r.id] = r.status;
      }
      setNoteDrafts(initialNotes);
      setStatusDrafts(initialStatuses);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to load admin data."
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/auth", { cache: "no-store" })
      .then((res) =>
        res.json() as Promise<{
          authenticated?: boolean;
          demoPasscodeHint?: string | null;
        }>
      )
      .then((data) => {
        if (!active) return;
        setAuthenticated(data.authenticated === true);
        setDemoPasscodeHint(data.demoPasscodeHint ?? null);
        setAuthChecked(true);
        if (data.authenticated) {
          void loadData();
        }
      })
      .catch(() => {
        if (active) setAuthChecked(true);
      });

    return () => {
      active = false;
    };
  }, [loadData]);

  async function handleSignIn(e: FormEvent) {
    e.preventDefault();
    if (!passcodeInput.trim() || isSigningIn) return;
    setIsSigningIn(true);
    setAuthError(null);
    try {
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passcode: passcodeInput }),
      });
      const data = (await res.json()) as {
        authenticated?: boolean;
        error?: string;
      };
      if (!res.ok || !data.authenticated) {
        setAuthError(data.error ?? "Authentication failed.");
        return;
      }
      setAuthenticated(true);
      setPasscodeInput("");
      void loadData();
    } catch {
      setAuthError("Network error while verifying administrator passcode.");
    } finally {
      setIsSigningIn(false);
    }
  }

  async function handleSignOut() {
    await fetch("/api/admin/auth", { method: "DELETE" });
    setAuthenticated(false);
  }

  async function handleUpdateReport(
    reportId: string,
    nextStatus: ReportStatus,
    adminNote: string
  ) {
    setSavingReportId(reportId);
    setErrorMsg(null);
    setStatusMessage(null);
    try {
      const res = await fetch("/api/reports", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: reportId,
          status: nextStatus,
          adminNote: adminNote.trim() || undefined,
        }),
      });
      const data = (await res.json()) as {
        report?: AccessibilityReport;
        error?: string;
      };
      if (!res.ok || !data.report) {
        throw new Error(data.error ?? "Unable to update report status.");
      }
      setReports((prev) =>
        prev.map((item) => (item.id === reportId ? data.report! : item))
      );
      setStatusDrafts((prev) => ({ ...prev, [reportId]: data.report!.status }));
      setStatusMessage(
        `Updated report ${reportId} to status "${data.report.status}".`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to update report."
      );
    } finally {
      setSavingReportId(null);
    }
  }

  async function handleSaveFacility(e: FormEvent) {
    e.preventDefault();
    if (isSavingFacility) return;
    setIsSavingFacility(true);
    setErrorMsg(null);
    setStatusMessage(null);

    try {
      const res = await fetch("/api/campus", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(facilityForm),
      });
      const data = (await res.json()) as {
        facility?: CampusFacility;
        error?: string;
      };
      if (!res.ok || !data.facility) {
        throw new Error(data.error ?? "Unable to save campus facility.");
      }

      setFacilities((prev) => {
        const exists = prev.some((f) => f.id === data.facility!.id);
        return exists
          ? prev.map((f) => (f.id === data.facility!.id ? data.facility! : f))
          : [data.facility!, ...prev];
      });
      setStatusMessage(
        `Saved campus facility "${data.facility.name}" (${
          data.facility.verified ? "Verified" : "Unverified"
        }).`
      );
      setFacilityForm(EMPTY_FACILITY_FORM);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to save facility."
      );
    } finally {
      setIsSavingFacility(false);
    }
  }

  async function handleToggleVerifyFacility(facility: CampusFacility) {
    setErrorMsg(null);
    setStatusMessage(null);
    try {
      const res = await fetch("/api/campus", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: facility.id, verified: !facility.verified }),
      });
      const data = (await res.json()) as {
        facility?: CampusFacility;
        error?: string;
      };
      if (!res.ok || !data.facility) {
        throw new Error(
          data.error ?? "Failed to update facility verification."
        );
      }
      setFacilities((prev) =>
        prev.map((f) => (f.id === facility.id ? data.facility! : f))
      );
      setStatusMessage(
        `"${data.facility.name}" is now marked ${
          data.facility.verified ? "Verified" : "Unverified"
        }.`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to update verification."
      );
    }
  }

  const totalReports = reports.length;
  const openReports = reports.filter((r) => r.status !== "Resolved").length;
  const resolvedReports = reports.filter((r) => r.status === "Resolved").length;
  const pendingReports = reports.filter((r) => r.status === "Pending").length;

  const totalFacilities = facilities.length;
  const verifiedFacilities = facilities.filter((f) => f.verified).length;
  const unverifiedFacilities = totalFacilities - verifiedFacilities;

  const filteredReports =
    reportFilter === "All"
      ? reports
      : reports.filter((r) => r.status === reportFilter);

  return (
    <div className="min-h-dvh bg-[var(--lukas-bg)] text-[var(--lukas-text)]">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
        <HeaderLogo mode="admin" />

        {!authChecked ? (
          <main id="main-content" className="py-8">
            <p role="status" className="text-sm text-[var(--lukas-text-muted)]">
              Checking administrator session…
            </p>
          </main>
        ) : !authenticated ? (
          <main id="main-content" tabIndex={-1} className="focus:outline-none">
            <section
              aria-labelledby="admin-signin-heading"
              className="mx-auto max-w-md rounded-3xl border border-[var(--lukas-border)] bg-[var(--lukas-surface)] p-6 shadow-sm"
            >
              <p className="text-xs font-bold uppercase tracking-widest text-[var(--lukas-primary)]">
                Protected Portal
              </p>
              <h1
                id="admin-signin-heading"
                className="mt-1 text-2xl font-bold text-[var(--lukas-text)]"
              >
                Administrator Sign-In
              </h1>
              <p className="mt-1 text-sm text-[var(--lukas-text-muted)]">
                Enter your campus administrator passcode to review accessibility
                issue reports and verify directory entries.
              </p>

              {demoPasscodeHint && (
                <p
                  role="note"
                  className="mt-3 rounded-xl border border-[var(--lukas-border)] bg-[var(--lukas-surface-muted)] px-3.5 py-2.5 text-xs text-[var(--lukas-text-muted)]"
                >
                  {demoPasscodeHint}
                </p>
              )}

              <form onSubmit={handleSignIn} className="mt-4 flex flex-col gap-3">
                <label
                  htmlFor="admin-passcode-input"
                  className="text-sm font-semibold text-[var(--lukas-text)]"
                >
                  Administrator Passcode
                </label>
                <input
                  id="admin-passcode-input"
                  type="password"
                  required
                  value={passcodeInput}
                  onChange={(e) => setPasscodeInput(e.target.value)}
                  className="min-h-[48px] rounded-xl border border-[var(--lukas-border-strong)] bg-[var(--lukas-bg)] px-4 py-2 text-base text-[var(--lukas-text)]"
                />

                {authError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-[var(--lukas-badge-error-border)] bg-[var(--lukas-badge-error-bg)] px-3.5 py-2 text-sm text-[var(--lukas-badge-error-text)]"
                  >
                    {authError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSigningIn || !passcodeInput.trim()}
                  className="min-h-[52px] rounded-2xl bg-[var(--lukas-primary)] px-5 py-3 text-base font-bold text-[var(--lukas-primary-ink)] hover:bg-[var(--lukas-primary-hover)] disabled:opacity-50"
                >
                  {isSigningIn ? "Verifying…" : "Sign In to Admin Portal"}
                </button>
              </form>
            </section>
          </main>
        ) : (
          <>
            <nav
              aria-label="Campus administration sections"
              className="flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { id: "overview", label: "Dashboard" },
                    {
                      id: "reports",
                      label: `Accessibility Reports (${totalReports})`,
                    },
                    {
                      id: "directory",
                      label: `Campus Directory (${totalFacilities})`,
                    },
                  ] as { id: AdminTab; label: string }[]
                ).map((tab) => {
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      aria-current={isActive ? "page" : undefined}
                      className={`min-h-[48px] rounded-xl border px-4 py-2 text-sm font-semibold transition ${
                        isActive
                          ? "border-[var(--lukas-primary)] bg-[var(--lukas-primary)] text-[var(--lukas-primary-ink)]"
                          : "border-[var(--lukas-border)] bg-[var(--lukas-surface)] text-[var(--lukas-text)] hover:border-[var(--lukas-primary)]"
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => void loadData()}
                  disabled={isLoading}
                  className="min-h-[48px] rounded-xl border border-[var(--lukas-border-strong)] bg-[var(--lukas-surface)] px-4 py-2 text-sm font-semibold text-[var(--lukas-text)] disabled:opacity-50"
                >
                  {isLoading ? "Loading…" : "Refresh Data"}
                </button>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="min-h-[48px] rounded-xl border border-[var(--lukas-border-strong)] bg-[var(--lukas-surface-muted)] px-4 py-2 text-sm font-semibold text-[var(--lukas-text)]"
                >
                  Sign Out
                </button>
              </div>
            </nav>

            {statusMessage && (
              <div
                role="status"
                aria-live="polite"
                className="rounded-2xl border border-[var(--lukas-badge-verified-border)] bg-[var(--lukas-badge-verified-bg)] px-4 py-3 text-sm font-medium text-[var(--lukas-badge-verified-text)]"
              >
                {statusMessage}
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="rounded-2xl border border-[var(--lukas-badge-error-border)] bg-[var(--lukas-badge-error-bg)] px-4 py-3 text-sm font-medium text-[var(--lukas-badge-error-text)]"
              >
                {errorMsg}
              </div>
            )}

            <main id="main-content" tabIndex={-1} className="focus:outline-none">
              {activeTab === "overview" && (
                <section
                  aria-labelledby="admin-overview-heading"
                  className="flex flex-col gap-6"
                >
                  <div className="rounded-3xl border border-[var(--lukas-border)] bg-[var(--lukas-surface)] p-5 sm:p-6 shadow-sm">
                    <p className="text-xs font-bold uppercase tracking-widest text-[var(--lukas-primary)]">
                      Institutional Operations
                    </p>
                    <h1
                      id="admin-overview-heading"
                      className="mt-1 text-2xl font-bold text-[var(--lukas-text)]"
                    >
                      Campus Accessibility Dashboard
                    </h1>
                    <p className="mt-1 text-sm text-[var(--lukas-text-muted)]">
                      All counts below are calculated live from stored
                      accessibility reports and campus directory entries.
                    </p>

                    <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                      <div className="rounded-2xl border border-[var(--lukas-border)] bg-[var(--lukas-surface-muted)] p-4">
                        <p className="text-xs font-semibold uppercase tracking-wide text-[var(--lukas-text-muted)]">
                          Total Reports
                        </p>
                        <p className="mt-2 text-3xl font-extrabold text-[var(--lukas-text)]">
                          {totalReports}
                        </p>
                        <p className="mt-1 text-xs text-[var(--lukas-text-muted)]">
                          {pendingReports} Pending triage
                        </p>
                      </div>

                      <div className="rounded-2xl border border-[var(--lukas-border)] bg-[var(--lukas-surface-muted)] p-4">
                        <p className="text-xs font-semibold uppercase tracking-wide text-[var(--lukas-text-muted)]">
                          Open Issues
                        </p>
                        <p className="mt-2 text-3xl font-extrabold text-[var(--lukas-primary)]">
                          {openReports}
                        </p>
                        <p className="mt-1 text-xs text-[var(--lukas-text-muted)]">
                          Pending, Acknowledged, or In Progress
                        </p>
                      </div>

                      <div className="rounded-2xl border border-[var(--lukas-border)] bg-[var(--lukas-surface-muted)] p-4">
                        <p className="text-xs font-semibold uppercase tracking-wide text-[var(--lukas-text-muted)]">
                          Resolved Issues
                        </p>
                        <p className="mt-2 text-3xl font-extrabold text-[var(--lukas-badge-verified-text)]">
                          {resolvedReports}
                        </p>
                        <p className="mt-1 text-xs text-[var(--lukas-text-muted)]">
                          Marked resolved by an administrator
                        </p>
                      </div>

                      <div className="rounded-2xl border border-[var(--lukas-border)] bg-[var(--lukas-surface-muted)] p-4">
                        <p className="text-xs font-semibold uppercase tracking-wide text-[var(--lukas-text-muted)]">
                          Campus Locations
                        </p>
                        <p className="mt-2 text-3xl font-extrabold text-[var(--lukas-text)]">
                          {totalFacilities}
                        </p>
                        <p className="mt-1 text-xs text-[var(--lukas-text-muted)]">
                          {verifiedFacilities} Verified · {unverifiedFacilities}{" "}
                          Unverified
                        </p>
                      </div>
                    </div>
                  </div>
                </section>
              )}

              {activeTab === "reports" && (
                <section
                  aria-labelledby="admin-reports-heading"
                  className="flex flex-col gap-5"
                >
                  <div className="rounded-3xl border border-[var(--lukas-border)] bg-[var(--lukas-surface)] p-5 sm:p-6 shadow-sm">
                    <h2
                      id="admin-reports-heading"
                      className="text-2xl font-bold text-[var(--lukas-text)]"
                    >
                      Accessibility Issue Queue
                    </h2>
                    <p className="mt-1 text-sm text-[var(--lukas-text-muted)]">
                      Review submitted barriers, attach facility notes, and
                      update remediation status manually.
                    </p>

                    <div
                      role="group"
                      aria-label="Filter reports by status"
                      className="mt-4 flex flex-wrap gap-2"
                    >
                      {(["All", ...REPORT_STATUSES] as const).map((statusOpt) => (
                        <button
                          key={statusOpt}
                          type="button"
                          onClick={() => setReportFilter(statusOpt)}
                          aria-pressed={reportFilter === statusOpt}
                          className={`min-h-[44px] rounded-xl border px-3.5 py-2 text-xs sm:text-sm font-semibold ${
                            reportFilter === statusOpt
                              ? "border-[var(--lukas-primary)] bg-[var(--lukas-primary)] text-[var(--lukas-primary-ink)]"
                              : "border-[var(--lukas-border)] bg-[var(--lukas-surface-muted)] text-[var(--lukas-text)]"
                          }`}
                        >
                          {statusOpt}
                        </button>
                      ))}
                    </div>
                  </div>

                  {filteredReports.length === 0 ? (
                    <div className="rounded-3xl border border-[var(--lukas-border)] bg-[var(--lukas-surface)] p-6 text-center text-[var(--lukas-text-muted)]">
                      No reports match the &ldquo;{reportFilter}&rdquo; filter.
                    </div>
                  ) : (
                    <ul className="flex flex-col gap-4">
                      {filteredReports.map((report) => {
                        const draftStatus =
                          statusDrafts[report.id] ?? report.status;
                        const draftNote = noteDrafts[report.id] ?? "";
                        const isSaving = savingReportId === report.id;

                        return (
                          <li
                            key={report.id}
                            className="rounded-3xl border border-[var(--lukas-border)] bg-[var(--lukas-surface)] p-5 shadow-sm"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div>
                                <p className="font-mono text-xs text-[var(--lukas-text-muted)]">
                                  {report.id} · Submitted{" "}
                                  {new Date(report.reportedAt).toLocaleString()}
                                </p>
                                <h3 className="mt-1 text-lg font-bold text-[var(--lukas-text)]">
                                  {report.category} — {report.location}
                                </h3>
                              </div>
                              <span
                                className={`rounded-full border px-3 py-1 text-xs font-bold uppercase ${
                                  STATUS_BADGE_STYLE[report.status]
                                }`}
                              >
                                {report.status}
                              </span>
                            </div>

                            <p className="mt-3 text-sm sm:text-base text-[var(--lukas-text)]">
                              {report.description}
                            </p>

                            {report.imageDataUrl && (
                              <div className="mt-3">
                                <p className="mb-1.5 text-xs font-semibold text-[var(--lukas-text-muted)]">
                                  Attached Photo:
                                </p>
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={report.imageDataUrl}
                                  alt={`Accessibility issue at ${report.location}`}
                                  className="max-h-48 rounded-2xl border border-[var(--lukas-border)] object-contain"
                                />
                              </div>
                            )}

                            <div className="mt-4 grid gap-3 border-t border-[var(--lukas-border)] pt-4 sm:grid-cols-12 sm:items-end">
                              <div className="sm:col-span-3">
                                <label
                                  htmlFor={`status-select-${report.id}`}
                                  className="block text-xs font-semibold uppercase tracking-wide text-[var(--lukas-text-muted)]"
                                >
                                  Update Status
                                </label>
                                <select
                                  id={`status-select-${report.id}`}
                                  value={draftStatus}
                                  onChange={(e) =>
                                    setStatusDrafts((prev) => ({
                                      ...prev,
                                      [report.id]: e.target
                                        .value as ReportStatus,
                                    }))
                                  }
                                  className="mt-1 min-h-[44px] w-full rounded-xl border border-[var(--lukas-border-strong)] bg-[var(--lukas-bg)] px-3 py-2 text-sm text-[var(--lukas-text)]"
                                >
                                  {REPORT_STATUSES.map((st) => (
                                    <option key={st} value={st}>
                                      {st}
                                    </option>
                                  ))}
                                </select>
                              </div>

                              <div className="sm:col-span-5">
                                <label
                                  htmlFor={`admin-note-${report.id}`}
                                  className="block text-xs font-semibold uppercase tracking-wide text-[var(--lukas-text-muted)]"
                                >
                                  Administrator Note
                                </label>
                                <input
                                  id={`admin-note-${report.id}`}
                                  type="text"
                                  value={draftNote}
                                  onChange={(e) =>
                                    setNoteDrafts((prev) => ({
                                      ...prev,
                                      [report.id]: e.target.value,
                                    }))
                                  }
                                  placeholder="e.g. Facilities team dispatched to clear ramp"
                                  className="mt-1 min-h-[44px] w-full rounded-xl border border-[var(--lukas-border-strong)] bg-[var(--lukas-bg)] px-3 py-2 text-sm text-[var(--lukas-text)] placeholder:text-[var(--lukas-text-muted)]"
                                />
                              </div>

                              <div className="flex flex-wrap gap-2 sm:col-span-4 sm:justify-end">
                                {report.status === "Pending" && (
                                  <button
                                    type="button"
                                    disabled={isSaving}
                                    onClick={() =>
                                      void handleUpdateReport(
                                        report.id,
                                        "Acknowledged",
                                        draftNote
                                      )
                                    }
                                    className="min-h-[44px] rounded-xl border border-[var(--lukas-border-strong)] bg-[var(--lukas-surface-muted)] px-3.5 py-2 text-xs font-bold text-[var(--lukas-text)] disabled:opacity-50"
                                  >
                                    Acknowledge
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={isSaving}
                                  onClick={() =>
                                    void handleUpdateReport(
                                      report.id,
                                      draftStatus,
                                      draftNote
                                    )
                                  }
                                  className="min-h-[44px] rounded-xl bg-[var(--lukas-primary)] px-4 py-2 text-xs font-bold text-[var(--lukas-primary-ink)] hover:bg-[var(--lukas-primary-hover)] disabled:opacity-50"
                                >
                                  {isSaving ? "Saving…" : "Save Status Update"}
                                </button>
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>
              )}

              {activeTab === "directory" && (
                <section
                  aria-labelledby="admin-directory-heading"
                  className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start"
                >
                  <form
                    onSubmit={handleSaveFacility}
                    aria-labelledby="facility-form-heading"
                    className="rounded-3xl border border-[var(--lukas-border)] bg-[var(--lukas-surface)] p-5 shadow-sm lg:col-span-5"
                  >
                    <h2
                      id="facility-form-heading"
                      className="text-xl font-bold text-[var(--lukas-text)]"
                    >
                      {facilityForm.id
                        ? "Edit Campus Facility"
                        : "Add Campus Facility"}
                    </h2>
                    <p className="mt-1 text-xs text-[var(--lukas-text-muted)]">
                      Records saved here are immediately searchable via Ask
                      Campus.
                    </p>

                    <div className="mt-4 flex flex-col gap-3">
                      <div>
                        <label
                          htmlFor="facility-name"
                          className="block text-xs font-semibold uppercase tracking-wide text-[var(--lukas-text-muted)]"
                        >
                          Facility Name *
                        </label>
                        <input
                          id="facility-name"
                          type="text"
                          required
                          value={facilityForm.name}
                          onChange={(e) =>
                            setFacilityForm((p) => ({
                              ...p,
                              name: e.target.value,
                            }))
                          }
                          placeholder="e.g. Student Wellness Center"
                          className="mt-1 min-h-[44px] w-full rounded-xl border border-[var(--lukas-border-strong)] bg-[var(--lukas-bg)] px-3 py-2 text-sm text-[var(--lukas-text)]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="facility-category"
                          className="block text-xs font-semibold uppercase tracking-wide text-[var(--lukas-text-muted)]"
                        >
                          Category
                        </label>
                        <select
                          id="facility-category"
                          value={facilityForm.category}
                          onChange={(e) =>
                            setFacilityForm((p) => ({
                              ...p,
                              category: e.target.value as FacilityCategory,
                            }))
                          }
                          className="mt-1 min-h-[44px] w-full rounded-xl border border-[var(--lukas-border-strong)] bg-[var(--lukas-bg)] px-3 py-2 text-sm text-[var(--lukas-text)]"
                        >
                          {FACILITY_CATEGORIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor="facility-building"
                            className="block text-xs font-semibold uppercase tracking-wide text-[var(--lukas-text-muted)]"
                          >
                            Building *
                          </label>
                          <input
                            id="facility-building"
                            type="text"
                            required
                            value={facilityForm.building}
                            onChange={(e) =>
                              setFacilityForm((p) => ({
                                ...p,
                                building: e.target.value,
                              }))
                            }
                            placeholder="e.g. Academic Block C"
                            className="mt-1 min-h-[44px] w-full rounded-xl border border-[var(--lukas-border-strong)] bg-[var(--lukas-bg)] px-3 py-2 text-sm text-[var(--lukas-text)]"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="facility-floor"
                            className="block text-xs font-semibold uppercase tracking-wide text-[var(--lukas-text-muted)]"
                          >
                            Floor *
                          </label>
                          <input
                            id="facility-floor"
                            type="text"
                            required
                            value={facilityForm.floor}
                            onChange={(e) =>
                              setFacilityForm((p) => ({
                                ...p,
                                floor: e.target.value,
                              }))
                            }
                            placeholder="e.g. Ground Floor"
                            className="mt-1 min-h-[44px] w-full rounded-xl border border-[var(--lukas-border-strong)] bg-[var(--lukas-bg)] px-3 py-2 text-sm text-[var(--lukas-text)]"
                          />
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="facility-landmark"
                          className="block text-xs font-semibold uppercase tracking-wide text-[var(--lukas-text-muted)]"
                        >
                          Nearest Landmark
                        </label>
                        <input
                          id="facility-landmark"
                          type="text"
                          value={facilityForm.landmark}
                          onChange={(e) =>
                            setFacilityForm((p) => ({
                              ...p,
                              landmark: e.target.value,
                            }))
                          }
                          placeholder="e.g. Opposite Main Auditorium"
                          className="mt-1 min-h-[44px] w-full rounded-xl border border-[var(--lukas-border-strong)] bg-[var(--lukas-bg)] px-3 py-2 text-sm text-[var(--lukas-text)]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="facility-description"
                          className="block text-xs font-semibold uppercase tracking-wide text-[var(--lukas-text-muted)]"
                        >
                          Description
                        </label>
                        <textarea
                          id="facility-description"
                          rows={2}
                          value={facilityForm.description}
                          onChange={(e) =>
                            setFacilityForm((p) => ({
                              ...p,
                              description: e.target.value,
                            }))
                          }
                          className="mt-1 w-full rounded-xl border border-[var(--lukas-border-strong)] bg-[var(--lukas-bg)] px-3 py-2 text-sm text-[var(--lukas-text)]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="facility-accessibility"
                          className="block text-xs font-semibold uppercase tracking-wide text-[var(--lukas-text-muted)]"
                        >
                          Accessibility Info
                        </label>
                        <textarea
                          id="facility-accessibility"
                          rows={2}
                          value={facilityForm.accessibilityInfo}
                          onChange={(e) =>
                            setFacilityForm((p) => ({
                              ...p,
                              accessibilityInfo: e.target.value,
                            }))
                          }
                          className="mt-1 w-full rounded-xl border border-[var(--lukas-border-strong)] bg-[var(--lukas-bg)] px-3 py-2 text-sm text-[var(--lukas-text)]"
                        />
                      </div>

                      <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border border-[var(--lukas-border)] bg-[var(--lukas-surface-muted)] px-3 py-2 text-sm font-medium text-[var(--lukas-text)]">
                        <input
                          type="checkbox"
                          checked={facilityForm.verified}
                          onChange={(e) =>
                            setFacilityForm((p) => ({
                              ...p,
                              verified: e.target.checked,
                            }))
                          }
                          className="h-5 w-5 accent-[var(--lukas-primary)]"
                        />
                        Mark as Administrator Verified
                      </label>

                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="submit"
                          disabled={isSavingFacility}
                          className="min-h-[48px] flex-1 rounded-xl bg-[var(--lukas-primary)] px-4 py-2 text-sm font-bold text-[var(--lukas-primary-ink)] hover:bg-[var(--lukas-primary-hover)] disabled:opacity-50"
                        >
                          {isSavingFacility
                            ? "Saving…"
                            : facilityForm.id
                              ? "Update Facility"
                              : "Add Facility"}
                        </button>
                        {facilityForm.id && (
                          <button
                            type="button"
                            onClick={() => setFacilityForm(EMPTY_FACILITY_FORM)}
                            className="min-h-[48px] rounded-xl border border-[var(--lukas-border-strong)] bg-[var(--lukas-surface)] px-4 py-2 text-sm font-semibold text-[var(--lukas-text)]"
                          >
                            Cancel Edit
                          </button>
                        )}
                      </div>
                    </div>
                  </form>

                  <div className="flex flex-col gap-3 lg:col-span-7">
                    <h2
                      id="admin-directory-heading"
                      className="text-xl font-bold text-[var(--lukas-text)]"
                    >
                      Campus Directory Entries ({facilities.length})
                    </h2>

                    <ul className="flex flex-col gap-3">
                      {facilities.map((facility) => (
                        <li
                          key={facility.id}
                          className="rounded-3xl border border-[var(--lukas-border)] bg-[var(--lukas-surface)] p-4 shadow-sm"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="text-lg font-bold text-[var(--lukas-text)]">
                                  {facility.name}
                                </h3>
                                <span
                                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                                    facility.verified
                                      ? "border-[var(--lukas-badge-verified-border)] bg-[var(--lukas-badge-verified-bg)] text-[var(--lukas-badge-verified-text)]"
                                      : "border-[var(--lukas-badge-warn-border)] bg-[var(--lukas-badge-warn-bg)] text-[var(--lukas-badge-warn-text)]"
                                  }`}
                                >
                                  {facility.verified
                                    ? "Verified"
                                    : "Unverified"}
                                </span>
                                {facility.isDemoSeed && (
                                  <span className="rounded-full border border-[var(--lukas-border)] bg-[var(--lukas-surface-muted)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--lukas-text-muted)]">
                                    Starter Seed
                                  </span>
                                )}
                              </div>
                              <p className="mt-1 text-xs text-[var(--lukas-text-muted)]">
                                {facility.category} · {facility.building} ·{" "}
                                {facility.floor} · Near {facility.landmark}
                              </p>
                            </div>

                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  setFacilityForm({
                                    id: facility.id,
                                    name: facility.name,
                                    category: facility.category,
                                    building: facility.building,
                                    floor: facility.floor,
                                    landmark: facility.landmark,
                                    description: facility.description,
                                    accessibilityInfo:
                                      facility.accessibilityInfo,
                                    verified: facility.verified,
                                  })
                                }
                                className="min-h-[44px] rounded-xl border border-[var(--lukas-border-strong)] bg-[var(--lukas-surface-muted)] px-3 py-1.5 text-xs font-semibold text-[var(--lukas-text)]"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void handleToggleVerifyFacility(facility)
                                }
                                className={`min-h-[44px] rounded-xl px-3 py-1.5 text-xs font-bold ${
                                  facility.verified
                                    ? "border border-[var(--lukas-badge-warn-border)] bg-[var(--lukas-badge-warn-bg)] text-[var(--lukas-badge-warn-text)]"
                                    : "bg-[var(--lukas-primary)] text-[var(--lukas-primary-ink)]"
                                }`}
                              >
                                {facility.verified
                                  ? "Mark Unverified"
                                  : "Verify Entry"}
                              </button>
                            </div>
                          </div>

                          <p className="mt-2 text-sm text-[var(--lukas-text)]">
                            {facility.description}
                          </p>
                          <p className="mt-1 text-xs text-[var(--lukas-primary)]">
                            Accessibility: {facility.accessibilityInfo}
                          </p>
                        </li>
                      ))}
                    </ul>
                  </div>
                </section>
              )}
            </main>
          </>
        )}
      </div>
    </div>
  );
}
