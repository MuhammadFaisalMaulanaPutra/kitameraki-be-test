export type TaskPriority = "low" | "medium" | "high";

export type TaskStatus = "todo" | "in-progress" | "completed";

export interface Task {
    id: string;
    organizationId: string;
    title: string;
    description?: string;
    dueDate?: string;
    priority?: TaskPriority;
    status: TaskStatus;
    tags?: string[];
    customFields?: Record<string, string>;
}

export type UpdateTaskInput = Partial<Omit<Task, "id" | "organizationId">>;

export interface TaskFilterParams {
    organizationId: string;
    search?: string;
    status?: TaskStatus;
    priority?: TaskPriority;
    tags?: string[];
}

export interface GetTaskQueryParams extends TaskFilterParams {
    page: number;
    limit: number;
}

export interface PaginationMeta {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
}

export interface PaginatedResponse<T> {
    data: T[];
    pagination: PaginationMeta;
}