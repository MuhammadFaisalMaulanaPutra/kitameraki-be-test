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
}

export type UpdateTaskInput = Partial<Omit<Task, "id" | "organizationId">>;

export interface TaskFilterParams {
    organizationId: string;
    search?: string;
    status?: TaskStatus;
    priority?: TaskPriority;
    tags?: string[];
}