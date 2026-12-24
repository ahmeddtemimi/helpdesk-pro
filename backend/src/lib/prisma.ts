import { PrismaClient } from "@prisma/client";

// Single shared Prisma client for the whole API.
// The generated client comes from prisma/schema.prisma (PostgreSQL) in
// production, or prisma/schema.sqlite.prisma for the local SQLite demo —
// the application code only relies on the shared model shapes.
const prisma = new PrismaClient();

export default prisma;
