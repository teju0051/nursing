export type AppRole = "super_admin" | "admin" | "teacher" | "student";

export type RbacModule =
  | "students"
  | "faculty"
  | "timetable"
  | "courses"
  | "materials"
  | "examinations"
  | "corrections"
  | "sessions"
  | "rbac"
  | "audit_logs"
  | "admins";

export type PermissionAction =
  | "view"
  | "create"
  | "edit"
  | "delete"
  | "manage"
  | "export"
  | "approve";

export type ModulePermissionSet = {
  can_view: boolean;
  can_create: boolean;
  can_edit: boolean;
  can_delete: boolean;
  can_manage: boolean;
  can_export: boolean;
  can_approve: boolean;
};

export type EffectivePermissionMap = Record<RbacModule, ModulePermissionSet>;

export const RBAC_MODULES: {
  id: RbacModule;
  label: string;
  description: string;
}[] = [
  {
    id: "students",
    label: "Students Directory",
    description: "Student profiles, IDs, and batches",
  },
  {
    id: "faculty",
    label: "Faculty / Staff",
    description: "Teacher accounts and class mappings",
  },
  {
    id: "timetable",
    label: "Timetable",
    description: "Lecture scheduling and confirmations",
  },
  {
    id: "courses",
    label: "Subjects / Courses",
    description: "Academic nursing curriculum",
  },
  {
    id: "materials",
    label: "Study Materials",
    description: "Videos, PDFs, clinical cases, and notes",
  },
  {
    id: "examinations",
    label: "Examinations",
    description: "Exam records and XP scoring",
  },
  {
    id: "corrections",
    label: "Tickets & Requests",
    description: "Name fixes and admission approvals",
  },
  {
    id: "sessions",
    label: "Sessions & Devices",
    description: "Active logins and forced revocation",
  },
  {
    id: "rbac",
    label: "Role & Permissions",
    description: "Access control matrix and overrides",
  },
  {
    id: "audit_logs",
    label: "Audit Logs",
    description: "Platform-wide activity monitoring",
  },
  {
    id: "admins",
    label: "Administrators",
    description: "Admin account management (Super Admin)",
  },
];

export const PERMISSION_ACTIONS: {
  key: keyof ModulePermissionSet;
  short: string;
  label: string;
}[] = [
  { key: "can_view", short: "View", label: "Access and view information" },
  { key: "can_create", short: "Create", label: "Create new records" },
  { key: "can_edit", short: "Edit", label: "Modify existing records" },
  { key: "can_delete", short: "Delete", label: "Remove records" },
  {
    key: "can_manage",
    short: "Manage",
    label: "Advanced management controls",
  },
  { key: "can_export", short: "Export", label: "Export / download data" },
  {
    key: "can_approve",
    short: "Approve",
    label: "Approve or authorize actions",
  },
];

export function emptyPermissionSet(fill = false): ModulePermissionSet {
  return {
    can_view: fill,
    can_create: fill,
    can_edit: fill,
    can_delete: fill,
    can_manage: fill,
    can_export: fill,
    can_approve: fill,
  };
}

export function fullPermissionMap(): EffectivePermissionMap {
  const map = {} as EffectivePermissionMap;
  for (const mod of RBAC_MODULES) {
    map[mod.id] = emptyPermissionSet(true);
  }
  return map;
}
