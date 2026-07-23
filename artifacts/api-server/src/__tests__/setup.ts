// Global test setup
// Runs before each test file

import { vi } from "vitest";

// Mock the database module so tests don't need a real DB
vi.mock("@workspace/db", async () => {
  return {
    db: {
      select: vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockResolvedValue([]),
          orderBy: vi.fn().mockReturnValue({ limit: vi.fn().mockResolvedValue([]) }),
          limit: vi.fn().mockResolvedValue([]),
        }),
      }),
      insert: vi.fn().mockReturnValue({
        values: vi.fn().mockReturnValue({ returning: vi.fn().mockResolvedValue([]) }),
      }),
      update: vi.fn().mockReturnValue({
        set: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({ returning: vi.fn().mockResolvedValue([]) }),
        }),
      }),
      delete: vi.fn().mockReturnValue({
        where: vi.fn().mockResolvedValue([]),
      }),
    },
    usersTable: {},
    walletsTable: {},
    transactionsTable: {},
    virtualCardsTable: {},
    kycTable: {},
    auditLogsTable: {},
    cryptoHoldingsTable: {},
    paymentsTable: {},
  };
});
