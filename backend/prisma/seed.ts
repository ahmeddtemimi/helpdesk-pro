import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

// Demo seed. Dates are relative to "now" so the demo always contains a
// realistic mix: fresh tickets, overdue tickets, and resolved tickets.
// Re-running the seed wipes and recreates the demo data.
//
// Demo accounts (documented in the README — change before any real use):
//   admin@helpdesk.local    / Admin123!    (ADMIN)
//   agent@helpdesk.local    / Agent123!    (AGENT)
//   agent2@helpdesk.local   / Agent123!    (AGENT)
//   employee@helpdesk.local / Employee123! (EMPLOYEE)
//   employee2@helpdesk.local/ Employee123! (EMPLOYEE)

const prisma = new PrismaClient();

const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000);
const daysAgo = (d: number) => hoursAgo(d * 24);
const addHours = (date: Date, h: number) => new Date(date.getTime() + h * 3_600_000);

const SLA: Record<string, { responseHours: number; resolutionHours: number }> = {
  CRITICAL: { responseHours: 1, resolutionHours: 8 },
  HIGH: { responseHours: 4, resolutionHours: 24 },
  MEDIUM: { responseHours: 8, resolutionHours: 72 },
  LOW: { responseHours: 24, resolutionHours: 120 },
};

async function main() {
  // Wipe in foreign-key order so the seed is safely re-runnable.
  await prisma.notification.deleteMany();
  await prisma.activityLog.deleteMany();
  await prisma.attachment.deleteMany();
  await prisma.comment.deleteMany();
  await prisma.assetAssignment.deleteMany();
  await prisma.ticket.deleteMany();
  await prisma.asset.deleteMany();
  await prisma.slaPolicy.deleteMany();
  await prisma.user.deleteMany();

  for (const [priority, policy] of Object.entries(SLA)) {
    await prisma.slaPolicy.create({ data: { priority: priority as any, ...policy } });
  }

  const hash = (pw: string) => bcrypt.hash(pw, 10);
  const admin = await prisma.user.create({
    data: { name: "Nadia Benali", email: "admin@helpdesk.local", passwordHash: await hash("Admin123!"), role: "ADMIN" as any },
  });
  const agent = await prisma.user.create({
    data: { name: "Karim Haddad", email: "agent@helpdesk.local", passwordHash: await hash("Agent123!"), role: "AGENT" as any },
  });
  const agent2 = await prisma.user.create({
    data: { name: "Sara Mansour", email: "agent2@helpdesk.local", passwordHash: await hash("Agent123!"), role: "AGENT" as any },
  });
  const employee = await prisma.user.create({
    data: { name: "Yasmine Trabelsi", email: "employee@helpdesk.local", passwordHash: await hash("Employee123!"), role: "EMPLOYEE" as any },
  });
  const employee2 = await prisma.user.create({
    data: { name: "Omar Gharbi", email: "employee2@helpdesk.local", passwordHash: await hash("Employee123!"), role: "EMPLOYEE" as any },
  });

  // ---- Assets (10) ----
  const assetData: any[] = [
    { code: "AST-001", name: "Dell Latitude 5440", category: "LAPTOP", brand: "Dell", model: "Latitude 5440", serialNumber: "DL5440-8841", purchaseDate: daysAgo(400), warrantyExpiry: daysAgo(-330), status: "ASSIGNED", assignedToId: employee.id, notes: "Main workstation for accounting" },
    { code: "AST-002", name: "Lenovo ThinkPad T14", category: "LAPTOP", brand: "Lenovo", model: "ThinkPad T14 Gen 3", serialNumber: "LN-T14-2210", purchaseDate: daysAgo(300), warrantyExpiry: daysAgo(-430), status: "ASSIGNED", assignedToId: employee2.id },
    { code: "AST-003", name: "HP EliteDesk 800", category: "DESKTOP", brand: "HP", model: "EliteDesk 800 G6", serialNumber: "HP-ED800-5519", purchaseDate: daysAgo(700), warrantyExpiry: daysAgo(30), status: "AVAILABLE", notes: "Warranty expired last month" },
    { code: "AST-004", name: "Dell UltraSharp 27\"", category: "MONITOR", brand: "Dell", model: "U2723QE", serialNumber: "DL-U27-9032", purchaseDate: daysAgo(200), warrantyExpiry: daysAgo(-895), status: "ASSIGNED", assignedToId: employee.id },
    { code: "AST-005", name: "HP LaserJet Pro M404", category: "PRINTER", brand: "HP", model: "LaserJet Pro M404dn", serialNumber: "HP-M404-1187", purchaseDate: daysAgo(500), warrantyExpiry: daysAgo(-230), status: "MAINTENANCE", notes: "Fuser unit replacement ordered" },
    { code: "AST-006", name: "iPhone 14", category: "SMARTPHONE", brand: "Apple", model: "iPhone 14 128GB", serialNumber: "APL-IP14-6640", purchaseDate: daysAgo(150), warrantyExpiry: daysAgo(-215), status: "AVAILABLE" },
    { code: "AST-007", name: "Cisco Catalyst 9300", category: "NETWORKING", brand: "Cisco", model: "Catalyst 9300-24P", serialNumber: "CS-9300-3301", purchaseDate: daysAgo(900), warrantyExpiry: daysAgo(-180), status: "ASSIGNED", assignedToId: agent.id, notes: "Core switch, server room rack 2" },
    { code: "AST-008", name: "Logitech MX Master 3S", category: "ACCESSORY", brand: "Logitech", model: "MX Master 3S", serialNumber: "LG-MX3S-7725", purchaseDate: daysAgo(90), warrantyExpiry: daysAgo(-640), status: "AVAILABLE" },
    { code: "AST-009", name: "MacBook Pro 14\"", category: "LAPTOP", brand: "Apple", model: "MacBook Pro M3", serialNumber: "APL-MBP14-0093", purchaseDate: daysAgo(60), warrantyExpiry: daysAgo(-670), status: "ASSIGNED", assignedToId: agent2.id },
    { code: "AST-010", name: "Dell OptiPlex 3080", category: "DESKTOP", brand: "Dell", model: "OptiPlex 3080", serialNumber: "DL-OP3080-4416", purchaseDate: daysAgo(1500), warrantyExpiry: daysAgo(770), status: "RETIRED", notes: "Decommissioned, awaiting e-waste pickup" },
  ];
  const assets: Record<string, any> = {};
  for (const data of assetData) {
    assets[data.code] = await prisma.asset.create({ data });
  }

  // Assignment history: current assignments + one returned example.
  const assignmentRows: any[] = [
    { assetId: assets["AST-001"].id, userId: employee.id, assignedAt: daysAgo(380), note: "Issued at onboarding" },
    { assetId: assets["AST-002"].id, userId: employee2.id, assignedAt: daysAgo(280) },
    { assetId: assets["AST-004"].id, userId: employee.id, assignedAt: daysAgo(190) },
    { assetId: assets["AST-007"].id, userId: agent.id, assignedAt: daysAgo(880), note: "Installed in server room" },
    { assetId: assets["AST-009"].id, userId: agent2.id, assignedAt: daysAgo(55) },
    { assetId: assets["AST-003"].id, userId: employee2.id, assignedAt: daysAgo(400), returnedAt: daysAgo(120), note: "Returned after laptop upgrade" },
  ];
  for (const row of assignmentRows) {
    await prisma.assetAssignment.create({ data: row });
  }

  // ---- Tickets (14) ----
  // [title, description, category, priority, status, creator, assignee, assetCode, createdHoursAgo, resolvedHoursAgo?]
  const ticketData: any[] = [
    ["Laptop will not boot after Windows update", "Since this morning's update the laptop shows a blue screen on startup (INACCESSIBLE_BOOT_DEVICE) and restarts in a loop. I cannot access my accounting files.", "HARDWARE", "CRITICAL", "IN_PROGRESS", employee, agent, "AST-001", 5],
    ["VPN drops every 10 minutes", "Working from home, the VPN disconnects roughly every 10 minutes and I have to reconnect manually. Started after the firewall change last week.", "NETWORK", "HIGH", "OPEN", employee2, null, "AST-002", 3],
    ["Outlook keeps asking for password", "Outlook prompts for credentials several times a day even though 'remember me' is checked. Webmail works fine with the same password.", "ACCOUNT_ACCESS", "MEDIUM", "IN_PROGRESS", employee, agent2, null, 30],
    ["Printer on 2nd floor jams constantly", "The shared HP printer jams on almost every job, especially duplex. Paper tray 2 seems misaligned.", "PRINTERS", "MEDIUM", "PENDING", employee2, agent, "AST-005", 96],
    ["Request access to shared drive Finance", "I joined the finance team this week and need read/write access to \\\\fileserver\\Finance to do my job.", "ACCOUNT_ACCESS", "LOW", "OPEN", employee, null, null, 8],
    ["Excel crashes when opening large workbook", "The monthly budget workbook (about 40 MB) crashes Excel on open. Smaller files work. I already tried disabling add-ins.", "SOFTWARE", "HIGH", "OPEN", employee, null, "AST-001", 50],
    ["Second monitor not detected", "My external monitor stopped being detected after I undocked yesterday. Tried another HDMI cable, same result.", "HARDWARE", "MEDIUM", "RESOLVED", employee, agent, "AST-004", 72, 60],
    ["Password reset for ERP account", "Locked out of the ERP after too many attempts. Please reset my password so I can process today's invoices.", "ACCOUNT_ACCESS", "HIGH", "RESOLVED", employee2, agent2, null, 26, 25],
    ["Wi-Fi dead zone in meeting room B", "Signal in meeting room B is unusable during video calls; people keep dropping. Other rooms are fine.", "NETWORK", "MEDIUM", "OPEN", employee2, null, null, 120],
    ["Install Adobe Acrobat Pro", "I need Acrobat Pro to edit and sign supplier contracts. My manager approved the licence.", "SOFTWARE", "LOW", "CLOSED", employee, agent, null, 240, 200],
    ["Suspicious email asking to verify credentials", "Received an email pretending to be IT asking me to verify my password on an external site. I did not click, forwarding for review.", "OTHER", "CRITICAL", "IN_PROGRESS", employee2, agent2, null, 2],
    ["Keyboard keys sticking", "Several keys on my laptop keyboard stick (spacebar especially). Cleaning did not help.", "HARDWARE", "LOW", "OPEN", employee2, null, "AST-002", 200],
    ["Teams audio echo in calls", "Colleagues hear an echo of themselves when I join Teams calls without a headset. Drivers are up to date.", "SOFTWARE", "MEDIUM", "PENDING", employee, agent2, null, 55],
    ["New starter laptop setup", "New analyst starts Monday; please prepare a laptop with the standard image, VPN and ERP client.", "HARDWARE", "HIGH", "OPEN", admin, null, null, 20],
  ];

  const tickets: any[] = [];
  for (let i = 0; i < ticketData.length; i++) {
    const [title, description, category, priority, status, creator, assignee, assetCode, createdHoursAgo, resolvedHoursAgo] =
      ticketData[i];
    const createdAt = hoursAgo(createdHoursAgo);
    const policy = SLA[priority];
    const ticket = await prisma.ticket.create({
      data: {
        code: `HD-${1001 + i}`,
        title,
        description,
        category,
        priority,
        status,
        creatorId: creator.id,
        assigneeId: assignee?.id ?? null,
        assetId: assetCode ? assets[assetCode].id : null,
        firstResponseAt: assignee ? addHours(createdAt, 1) : null,
        resolvedAt: resolvedHoursAgo ? hoursAgo(resolvedHoursAgo) : null,
        slaResponseDue: addHours(createdAt, policy.responseHours),
        slaResolutionDue: addHours(createdAt, policy.resolutionHours),
        createdAt,
        updatedAt: resolvedHoursAgo ? hoursAgo(resolvedHoursAgo) : createdAt,
      } as any,
    });
    tickets.push(ticket);
  }

  // ---- Comments (public + internal) ----
  const commentData: any[] = [
    [tickets[0], agent, "I can reproduce the blue screen in the lab with the same update. Trying a rollback to the previous restore point now.", false, 4],
    [tickets[0], agent, "Internal: if rollback fails, swap the SSD and reimage — spare drive is in cabinet 3.", true, 4],
    [tickets[0], employee, "Thank you, the accounting files are also on the shared drive so nothing is lost.", false, 3],
    [tickets[2], agent2, "This is usually a stale credential in Windows Credential Manager. I cleared it remotely; please tell me if the prompt comes back.", false, 28],
    [tickets[3], agent, "Fuser unit is worn; replacement part ordered, ETA two business days. Please use the 1st floor printer meanwhile.", false, 90],
    [tickets[6], agent, "Replaced the docking station cable and updated the display driver; monitor is detected again.", false, 61],
    [tickets[10], agent2, "Confirmed phishing attempt. The sender domain is now blocked and we notified all staff. Good catch reporting it.", false, 1],
    [tickets[10], agent2, "Internal: check mail logs for anyone who clicked before the block.", true, 1],
  ];
  for (const [ticket, author, body, isInternal, h] of commentData) {
    await prisma.comment.create({
      data: { ticketId: ticket.id, authorId: author.id, body, isInternal, createdAt: hoursAgo(h) },
    });
  }

  // ---- Attachment metadata examples ----
  await prisma.attachment.create({
    data: {
      ticketId: tickets[0].id,
      uploaderId: employee.id,
      fileName: "bluescreen-photo.jpg",
      mimeType: "image/jpeg",
      sizeBytes: 248_512,
      storageUrl: "/uploads/bluescreen-photo.jpg",
      createdAt: hoursAgo(5),
    },
  });
  await prisma.attachment.create({
    data: {
      ticketId: tickets[10].id,
      uploaderId: employee2.id,
      fileName: "suspicious-email.eml",
      mimeType: "message/rfc822",
      sizeBytes: 18_204,
      storageUrl: "/uploads/suspicious-email.eml",
      createdAt: hoursAgo(2),
    },
  });

  // ---- Activity logs + notifications (mirroring what the API writes) ----
  const log = (actor: any, action: string, entityType: string, entityId: string, details: any, h: number) =>
    prisma.activityLog.create({
      data: {
        actorId: actor.id,
        action,
        entityType,
        entityId,
        details: JSON.stringify(details),
        createdAt: hoursAgo(h),
      } as any,
    });

  for (const ticket of tickets) {
    const createdHours = Math.round((Date.now() - ticket.createdAt.getTime()) / 3_600_000);
    await log(
      { id: ticket.creatorId },
      "TICKET_CREATED",
      "Ticket",
      ticket.id,
      { code: ticket.code, priority: ticket.priority, category: ticket.category },
      createdHours
    );
    if (ticket.assigneeId) {
      await log(admin, "TICKET_ASSIGNED", "Ticket", ticket.id, { code: ticket.code, toAssigneeId: ticket.assigneeId }, Math.max(0, createdHours - 1));
    }
    if (ticket.resolvedAt) {
      await log({ id: ticket.assigneeId ?? admin.id }, "TICKET_STATUS_CHANGED", "Ticket", ticket.id, { code: ticket.code, from: "IN_PROGRESS", to: ticket.status }, Math.round((Date.now() - ticket.resolvedAt.getTime()) / 3_600_000));
    }
  }
  await log(agent, "ASSET_ASSIGNED", "Asset", assets["AST-001"].id, { code: "AST-001", userId: employee.id }, 380);
  await log(agent2, "ASSET_UPDATED", "Asset", assets["AST-005"].id, { code: "AST-005", fields: ["status", "notes"] }, 96);

  const notify = (user: any, type: string, title: string, body: string, ticket: any, isRead: boolean, h: number) =>
    prisma.notification.create({
      data: { userId: user.id, type, title, body, ticketId: ticket?.id ?? null, isRead, createdAt: hoursAgo(h) },
    });

  await notify(agent, "TICKET_ASSIGNED", `Ticket ${tickets[0].code} assigned to you`, tickets[0].title, tickets[0], false, 4);
  await notify(agent2, "TICKET_ASSIGNED", `Ticket ${tickets[10].code} assigned to you`, tickets[10].title, tickets[10], false, 1);
  await notify(employee, "COMMENT_ADDED", `New comment on ticket ${tickets[0].code}`, tickets[0].title, tickets[0], false, 4);
  await notify(employee, "STATUS_CHANGED", `Ticket ${tickets[6].code} is now RESOLVED`, tickets[6].title, tickets[6], true, 60);
  await notify(employee2, "STATUS_CHANGED", `Ticket ${tickets[7].code} is now RESOLVED`, tickets[7].title, tickets[7], false, 25);

  console.log("Seed complete:");
  console.log("  Users:    admin@helpdesk.local / Admin123! (ADMIN)");
  console.log("            agent@helpdesk.local / Agent123! (AGENT), agent2@helpdesk.local / Agent123!");
  console.log("            employee@helpdesk.local / Employee123! (EMPLOYEE), employee2@helpdesk.local / Employee123!");
  console.log(`  Tickets:  ${tickets.length} (HD-1001..HD-${1000 + tickets.length})`);
  console.log(`  Assets:   ${Object.keys(assets).length} (AST-001..AST-010)`);
  console.log("  SLA:      CRITICAL 1h/8h, HIGH 4h/24h, MEDIUM 8h/72h, LOW 24h/120h");
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
