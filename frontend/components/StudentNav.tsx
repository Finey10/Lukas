import type { StudentSection } from "@backend/types";

interface StudentNavProps {
  activeSection: StudentSection;
  reportCount: number;
  onSelectSection: (section: StudentSection) => void;
}

const NAV_ITEMS: { id: "home" | "my-reports" | "settings"; label: string }[] = [
  { id: "home", label: "Home" },
  { id: "my-reports", label: "My Reports" },
  { id: "settings", label: "Settings" },
];

export function StudentNav({
  activeSection,
  reportCount,
  onSelectSection,
}: StudentNavProps) {
  return (
    <nav
      aria-label="Primary student navigation"
      className="grid grid-cols-3 gap-2"
    >
      {NAV_ITEMS.map((item) => {
        const isActive = activeSection === item.id;
        const label =
          item.id === "my-reports" && reportCount > 0
            ? `${item.label} (${reportCount})`
            : item.label;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectSection(item.id)}
            aria-current={isActive ? "page" : undefined}
            className={`min-h-[48px] rounded-2xl border px-3 py-2 text-sm font-semibold transition ${
              isActive
                ? "border-[var(--lukas-primary)] bg-[var(--lukas-primary)] text-[var(--lukas-primary-ink)]"
                : "border-[var(--lukas-border)] bg-[var(--lukas-surface)] text-[var(--lukas-text)] hover:border-[var(--lukas-primary)]"
            }`}
          >
            {label}
          </button>
        );
      })}
    </nav>
  );
}
