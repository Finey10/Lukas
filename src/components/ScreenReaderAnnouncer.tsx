import type { AnnouncementMessage } from "@/types/lukas";

interface ScreenReaderAnnouncerProps {
  politeAnnouncement: AnnouncementMessage | null;
  assertiveAnnouncement: AnnouncementMessage | null;
}

export function ScreenReaderAnnouncer({
  politeAnnouncement,
  assertiveAnnouncement,
}: ScreenReaderAnnouncerProps) {
  return (
    <>
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {politeAnnouncement ? politeAnnouncement.text : ""}
      </div>
      <div
        role="alert"
        aria-live="assertive"
        aria-atomic="true"
        className="sr-only"
      >
        {assertiveAnnouncement ? assertiveAnnouncement.text : ""}
      </div>
    </>
  );
}
