export type Role = "ADMIN" | "MANAGER" | "TECHNICIAN" | "EMPLOYEE";
export type Priority = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export interface User { id: number; name: string; email: string; role: Role }

export interface Asset {
  id: number; assetCode: string; name: string; category: string;
  location: string; condition: string; serialNumber?: string | null;
}

export interface MaintenanceRequest {
  id: number; title: string; description: string; priority: Priority;
  status: "PENDING" | "APPROVED" | "REJECTED"; reviewNote?: string | null; createdAt: string;
  asset: { id: number; assetCode: string; name: string };
  requester: { id: number; name: string };
  workOrder: { id: number; status: string } | null;
}

export interface WorkOrder {
  id: number; status: "OPEN" | "ASSIGNED" | "IN_PROGRESS" | "COMPLETED" | "CLOSED";
  priority: Priority; instructions?: string | null; dueAt?: string | null; overdue: boolean;
  request: { id: number; title: string; description: string;
    asset: { assetCode: string; name: string; location: string };
    requester: { name: string } };
  technician: { id: number; name: string } | null;
}

export interface InventoryItem {
  id: number; partCode: string; name: string; quantity: number;
  reorderLevel: number; lowStock: boolean;
}

export interface Metrics {
  assetCount: number; pendingRequests: number; openWorkOrders: number;
  overdue: number; completed: number; avgRepairHours: number | null;
}
