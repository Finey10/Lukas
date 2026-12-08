import type { CampusFacility } from "@backend/types";

/**
 * Editable starter campus directory records for MVP demonstration.
 * Administrators can edit, add, or verify/unverify any record via the Admin Dashboard.
 */
export const STARTER_CAMPUS_FACILITIES: CampusFacility[] = [
  {
    id: "fac-exam-office",
    name: "Examination Office",
    category: "Administration",
    building: "Administrative Block",
    floor: "Ground Floor",
    landmark: "Near the main reception desk",
    description:
      "Handles exam registrations, hall tickets, grade cards, and academic exam inquiries.",
    accessibilityInfo:
      "Step-free entry from the main ramp; wide corridor leading from reception.",
    verified: true,
    lastVerifiedDate: "2026-12-01",
    isDemoSeed: true,
  },
  {
    id: "fac-central-library",
    name: "Central Library",
    category: "Library",
    building: "Academic Block A",
    floor: "First Floor",
    landmark: "Opposite the central courtyard fountain",
    description:
      "Main college library with reading rooms, reference section, and digital study terminals.",
    accessibilityInfo:
      "Accessible via the Block A passenger lift and ramped north entrance; tactile guidance strip at main doorway.",
    verified: true,
    lastVerifiedDate: "2026-12-01",
    isDemoSeed: true,
  },
  {
    id: "fac-cse-dept",
    name: "CSE Department",
    category: "Academic",
    building: "Engineering Block B",
    floor: "Second Floor",
    landmark: "Right wing past the Block B central staircase",
    description:
      "Department of Computer Science and Engineering faculty cabins, seminar room, and programming labs.",
    accessibilityInfo:
      "Lift available in the Block B lobby; accessible corridor width throughout the second floor.",
    verified: true,
    lastVerifiedDate: "2026-12-01",
    isDemoSeed: true,
  },
  {
    id: "fac-admin-office",
    name: "Administrative Office",
    category: "Administration",
    building: "Administrative Block",
    floor: "Ground Floor",
    landmark: "Left of the main reception entrance",
    description:
      "Student affairs, fee counter, bonafide certificates, and scholarship support.",
    accessibilityInfo:
      "Level ground-floor access with an automatic sliding entrance door.",
    verified: true,
    lastVerifiedDate: "2026-12-01",
    isDemoSeed: true,
  },
  {
    id: "fac-acc-washroom-a",
    name: "Accessible Washroom (Ground Floor)",
    category: "Washroom",
    building: "Administrative Block",
    floor: "Ground Floor",
    landmark: "Next to the lift lobby behind reception",
    description:
      "Wheelchair-accessible unisex washroom equipped with grab bars and emergency pull cord.",
    accessibilityInfo:
      "Wide inward/outward swing door, level threshold, and tactile Braille plate on the latch side.",
    verified: true,
    lastVerifiedDate: "2026-12-01",
    isDemoSeed: true,
  },
  {
    id: "fac-lift-block-b",
    name: "Engineering Block B Lift",
    category: "Accessibility",
    building: "Engineering Block B",
    floor: "Ground to Third Floor",
    landmark: "Center lobby opposite the main entrance",
    description:
      "Passenger elevator serving Ground, First, Second (CSE), and Third floors.",
    accessibilityInfo:
      "Includes Braille floor buttons and audio floor announcements.",
    verified: true,
    lastVerifiedDate: "2026-12-01",
    isDemoSeed: true,
  },
  {
    id: "fac-ramp-library",
    name: "Library North Entrance Ramp",
    category: "Accessibility",
    building: "Academic Block A",
    floor: "Ground Level Entry",
    landmark: "North side walkway facing the canteen path",
    description:
      "Sloped concrete ramp with dual handrails leading into the Block A lobby.",
    accessibilityInfo:
      "Gentle slope with handrails on both sides; connects to the Block A lift.",
    verified: false,
    lastVerifiedDate: null,
    isDemoSeed: true,
  },
  {
    id: "fac-seminar-hall",
    name: "Main Seminar Hall",
    category: "Common Area",
    building: "Academic Block A",
    floor: "Ground Floor",
    landmark: "East corridor beside the student notice board",
    description:
      "Auditorium and seminar hall used for guest lectures, hackathons, and technical symposiums.",
    accessibilityInfo:
      "Step-free entry from Block A ground lobby with reserved accessible seating near the front aisle.",
    verified: true,
    lastVerifiedDate: "2026-12-01",
    isDemoSeed: true,
  },
];
