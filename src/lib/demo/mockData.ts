/**
 * This file provides demo-first fallback data for the UI while the project is
 * being studied without a configured database. It is called by the client
 * components in `src/components/*`.
 *
 * A junior engineer often lets an unconfigured backend make the entire UI look
 * broken, even when the project's purpose is architecture reading.
 */

export const mockOverview = {
  accountCount: 12,
  openInvoiceCount: 4,
  employeeCount: 7,
  pendingJobs: 3,
};

export const mockAccounts = [
  {
    id: "acct_northwind",
    name: "Northwind Labs",
    state: "ACTIVE",
    billingEmail: "finance@northwind.example",
    activePlan: { name: "Growth" },
    subscriptions: [{ id: "sub_northwind", status: "ACTIVE", seatCount: 18 }],
    invoices: [{ id: "inv_northwind", status: "OPEN", totalCents: 19900 }],
  },
  {
    id: "acct_tailwind",
    name: "Tailwind Health",
    state: "DELINQUENT",
    billingEmail: "ap@tailwindhealth.example",
    activePlan: { name: "Enterprise" },
    subscriptions: [{ id: "sub_tailwind", status: "PAST_DUE", seatCount: 86 }],
    invoices: [{ id: "inv_tailwind", status: "OPEN", totalCents: 89900 }],
  },
];

export const mockInvoices = [
  {
    id: "inv_northwind",
    status: "OPEN",
    totalCents: 19900,
    dueDate: "2026-04-22",
    account: { name: "Northwind Labs" },
  },
  {
    id: "inv_tailwind",
    status: "OPEN",
    totalCents: 89900,
    dueDate: "2026-04-14",
    account: { name: "Tailwind Health" },
  },
];

export const mockEmployees = [
  {
    id: "emp_nico",
    stage: "PREBOARDING",
    department: "Operations",
    title: "Operations Analyst",
    startDate: "2026-04-14",
    user: { fullName: "Nico Newhire", email: "newhire@opspilot.dev" },
    onboardingTasks: [
      { id: "task_offer", title: "Sign offer packet", status: "NOT_STARTED", ownerRole: "EMPLOYEE" },
      { id: "task_laptop", title: "Prepare laptop", status: "NOT_STARTED", ownerRole: "IT_SUPPORT" },
    ],
    equipmentRequests: [{ id: "eq_1", itemName: "MacBook Pro", status: "REQUESTED" }],
  },
];

export const mockJobs = [
  { id: "job_email", type: "SEND_WELCOME_EMAIL", status: "PENDING" },
  { id: "job_laptop", type: "PROVISION_EQUIPMENT", status: "RUNNING" },
];
