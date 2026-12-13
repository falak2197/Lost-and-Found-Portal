import { campusDate } from "../src/utils/campus";
import { validateReportForm, validateContactForm, isValidPhone } from "../src/utils/validation";

const report = {
  itemName: "Watch", category: "jewellery", location: "Library",
  description: "Red", identifyingMarks: "Chip", date: "2026-01-01",
  contactName: "Student", contactEmail: "a@chitkara.edu.in", contactPhone: "+91 98765 43210",
};

test("reports use Kolkata midnight and reject tomorrow and impossible dates", () => {
  jest.useFakeTimers().setSystemTime(new Date("2026-01-01T19:00:00Z"));
  try {
    expect(campusDate()).toBe("2026-01-02");
    expect(validateReportForm({ ...report, date: campusDate() }).valid).toBe(true);
    for (const date of ["2026-01-03", "2025-02-30", "bad"]) {
      expect(validateReportForm({ ...report, date }).field).toBe("date");
    }
  } finally {
    jest.useRealTimers();
  }
});

test.each(["a@outside", "a@@chitkara.edu.in", "a b@chitkara.edu.in", ".a@chitkara.edu.in"])(
  "rejects invalid report email %s", contactEmail => {
    expect(validateReportForm({ ...report, contactEmail }).field).toBe("contactEmail");
  }
);

test("helpdesk accepts external addresses but rejects malformed ones", () => {
  const form = { name: "A", message: "Please help with this", subject: "Lost" };
  expect(validateContactForm({ ...form, email: "a@example.org" }).valid).toBe(true);
  expect(validateContactForm({ ...form, email: "a@bad..org" }).field).toBe("email");
});

test.each(["123456", "call12345678", "1234567890123456"])("rejects phone %s", contactPhone => {
  expect(isValidPhone(contactPhone)).toBe(false);
  expect(validateReportForm({ ...report, contactPhone }).field).toBe("contactPhone");
});

test.each(["student@gmail.com", "name@faculty.example.edu", "name+tag@personal.org"])(
  "allows report contacts from %s", contactEmail => {
    expect(validateReportForm({ ...report, contactEmail }).valid).toBe(true);
  }
);
