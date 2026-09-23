import type { PermissionCode } from "@/lib/rbac/permissions";
import { hasPermission, type Principal } from "@/lib/rbac/check";

export type NavItem = {
  href: string;
  label: string;
  permission: PermissionCode;
  /** false until the module ships in a later phase */
  available: boolean;
  section: "main" | "operations" | "admin" | "system";
};

export const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", permission: "dashboard.view", available: true, section: "main" },
  { href: "/leads", label: "Leads", permission: "leads.view", available: true, section: "main" },
  { href: "/inbox", label: "Inbox", permission: "messages.view", available: true, section: "main" },
  { href: "/customers", label: "Customers", permission: "customers.view", available: true, section: "main" },
  { href: "/products", label: "Products", permission: "products.view", available: true, section: "main" },
  { href: "/quotations", label: "Quotations", permission: "quotations.view", available: true, section: "main" },
  { href: "/orders", label: "Orders", permission: "orders.view", available: true, section: "operations" },
  { href: "/tasks", label: "Tasks", permission: "tasks.view", available: true, section: "operations" },
  { href: "/tickets", label: "Tickets", permission: "tickets.view", available: true, section: "operations" },
  { href: "/staff", label: "Staff", permission: "staff.view", available: true, section: "admin" },
  { href: "/attendance", label: "Attendance", permission: "attendance.view", available: true, section: "admin" },
  { href: "/leave", label: "Leave", permission: "leave.view", available: true, section: "admin" },
  { href: "/reports", label: "Reports", permission: "reports.view", available: true, section: "admin" },
  { href: "/notifications", label: "Notifications", permission: "dashboard.view", available: true, section: "system" },
  { href: "/audit", label: "Audit logs", permission: "audit.view", available: true, section: "system" },
  { href: "/settings", label: "Settings", permission: "settings.manage", available: true, section: "system" },
  { href: "/settings/users", label: "Users", permission: "users.manage", available: true, section: "system" },
  { href: "/settings/roles", label: "Roles", permission: "roles.manage", available: true, section: "system" },
];

export function filterNavForPrincipal(
  items: NavItem[],
  principal: Principal,
): NavItem[] {
  return items.filter((item) => hasPermission(principal, item.permission));
}

export function filterNavForPermissions(
  items: NavItem[],
  permissions: string[],
  isActive = true,
): NavItem[] {
  return filterNavForPrincipal(items, { permissions, isActive });
}
