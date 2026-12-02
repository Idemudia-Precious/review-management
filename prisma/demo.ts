/**
 * Demo data for local testing: 12 members, host slots and RSVPs in last, this and
 * next month, with check-ins and minutes on sessions that already happened.
 *
 *   npm run db:demo             add anything missing
 *   npm run db:demo -- --reset  delete demo members (@demo.test) and rebuild
 *
 * Idempotent: re-running adds anything missing and leaves existing rows alone.
 * Demo members sign in with DEMO_PASSWORD from .env (emails end in @demo.test).
 * Refuses to run against anything but a local database.
 */
import bcrypt from "bcryptjs";
import { AttendanceStatus, PrismaClient } from "@prisma/client";
import {
  addMonths,
  currentMonthKey,
  dbDateFromDateKey,
  sessionStart,
  todayDateKey,
  weekdaysInMonth,
} from "../src/lib/time";

try {
  process.loadEnvFile();
} catch {
  // rely on shell env
}

const dbUrl = process.env.DATABASE_URL ?? "";
if (!/@(127\.0\.0\.1|localhost)[:/]/.test(dbUrl)) {
  console.error("db:demo only runs against a local database (DATABASE_URL must point at localhost).");
  process.exit(1);
}
const password = process.env.DEMO_PASSWORD ?? "";
if (password.length < 8) {
  console.error("Set DEMO_PASSWORD (8+ chars) in .env first.");
  process.exit(1);
}

const db = new PrismaClient();

const MEMBERS = [
  "Ada Okafor", "Bayo Adeyemi", "Chioma Nwosu", "Dapo Bello", "Efe Ighodaro", "Funmi Ojo",
  "Gbenga Lawal", "Halima Musa", "Ifeanyi Eze", "Jumoke Salami", "Kelechi Obi", "Lola Akande",
];

const PROJECTS: [string, string][] = [
  ["Payments retry service", "Is the exponential backoff sane, and how do we avoid double charges on retry?"],
  ["Onboarding flow redesign", "Feedback on the new 3-step flow and where people are likely to drop off."],
  ["Search ranking v2", "Review the scoring weights and the offline evaluation setup."],
  ["Data warehouse migration", "Cut-over plan, rollback strategy and how we validate parity."],
  ["Mobile offline sync", "Conflict resolution rules when two devices edit the same record."],
  ["Billing invoices API", "Endpoint naming, pagination and idempotency keys."],
  ["Design tokens audit", "Which tokens to deprecate and how we migrate existing screens."],
  ["Notification preferences", "Default settings and how we handle digest vs. instant emails."],
  ["Fraud rules engine", "Rule authoring UX and how we test rules before they go live."],
  ["Internal admin dashboard", "Permissions model and audit logging for support staff."],
  ["Customer health score", "Which signals to include and how we avoid noisy alerts."],
  ["CI pipeline speed-up", "Caching strategy and splitting the test suite across runners."],
];

const MINUTES = `## Key takeaways
- Overall approach is sound; scope the first release tighter.
- Agreed the edge cases around retries need explicit tests.

## Action items
- [x] Share the updated diagram in the channel
- [ ] Add load-test numbers before the next review
- [ ] Write up the rollback plan

## Feedback
- Slides were clear; the demo helped a lot.
- Consider a feature flag for the gradual rollout.`;

async function main() {
  if (process.argv.includes("--reset")) {
    // Only demo accounts and the reviews they host; your own accounts are untouched.
    const demoUsers = { email: { endsWith: "@demo.test" } };
    await db.review.deleteMany({ where: { host: demoUsers } });
    await db.attendance.deleteMany({ where: { user: demoUsers } });
    const { count } = await db.user.deleteMany({ where: demoUsers });
    console.log(`Removed ${count} demo members and their reviews.`);
  }

  const hash = await bcrypt.hash(password, 12);
  const users = [];
  for (const name of MEMBERS) {
    const email = `${name.split(" ")[0].toLowerCase()}@demo.test`;
    users.push(await db.user.upsert({ where: { email }, update: {}, create: { name, email, passwordHash: hash } }));
  }

  const settings = await db.settings.upsert({ where: { id: "global" }, update: {}, create: { id: "global" } });
  if (!settings.meetingLink) {
    await db.settings.update({ where: { id: "global" }, data: { meetingLink: "https://meet.google.com/abc-defg-hij" } });
  }

  const now = new Date();
  const today = todayDateKey(now);
  // Last month gives finished sessions (check-ins, minutes); this month and next are live.
  const months = [addMonths(currentMonthKey(now), -1), currentMonthKey(now), addMonths(currentMonthKey(now), 1)];
  let reviewsCreated = 0;
  let rsvps = 0;

  for (const [m, monthKey] of months.entries()) {
    // Spread hosts across the month: roughly every other weekday.
    const days = weekdaysInMonth(monthKey).filter((_, i) => i % 2 === m % 2).slice(0, users.length);
    for (const [i, dateKey] of days.entries()) {
      const host = users[(i + m * 5) % users.length];
      const existingForHost = await db.review.findUnique({ where: { hostId_monthKey: { hostId: host.id, monthKey } } });
      const existingForDay = await db.review.findUnique({ where: { date: dbDateFromDateKey(dateKey) } });
      if (existingForHost || existingForDay) continue;

      const started = sessionStart(dateKey) <= now;
      const [title, focus] = PROJECTS[(i + m * 5) % PROJECTS.length];
      const review = await db.review.create({
        data: {
          date: dbDateFromDateKey(dateKey),
          monthKey,
          hostId: host.id,
          projectTitle: title,
          focus,
          pptUrl: i % 3 === 0 ? null : "https://docs.google.com/presentation/d/demo",
          minutes: started && dateKey < today && i % 2 === 0 ? MINUTES : null,
          minutesUpdatedAt: started && dateKey < today && i % 2 === 0 ? now : null,
          minutesUpdatedById: started && dateKey < today && i % 2 === 0 ? host.id : null,
        },
      });
      reviewsCreated++;

      // Never the host, never above the default cap of 8. Last month is fuller so the
      // dashboard shows a mix of Completed / On track / Below quota.
      const others = users.filter((u) => u.id !== host.id);
      const count = m === 0 ? 6 + (i % 3) : 2 + ((i * 3 + m) % 6);
      for (let k = 0; k < count; k++) {
        const attendee = others[(i * 2 + k * 3) % others.length];
        let status: AttendanceStatus = "BOOKED";
        if (started && dateKey < today) status = (i + k) % 6 === 0 ? "NO_SHOW" : "ATTENDED";
        await db.attendance.upsert({
          where: { reviewId_userId: { reviewId: review.id, userId: attendee.id } },
          update: {},
          create: {
            reviewId: review.id,
            userId: attendee.id,
            status,
            checkedInAt: status === "BOOKED" ? null : now,
            checkedInById: status === "BOOKED" ? null : host.id,
          },
        });
        rsvps++;
      }
    }
  }

  console.log(`Demo ready: ${users.length} members (@demo.test), ${reviewsCreated} new reviews, ${rsvps} RSVPs across ${months.join(", ")}.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
