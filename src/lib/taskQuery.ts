import { SqlParameter, SqlQuerySpec } from "@azure/cosmos";
import { TaskFilterParams } from "../types/task";

export function buildTaskQuerySpec(filters: TaskFilterParams): SqlQuerySpec {
    const conditions: string[] = ["c.organizationId = @organizationId"]
    const parameters: SqlParameter[] = [
        { name: "@organizationId", value: filters.organizationId },
    ]

    if (filters.search !== undefined) {
        conditions.push("CONTAINS(c.title, @search, true)")
        parameters.push({ name: "@search", value: filters.search })
    }

    if (filters.status !== undefined) {
        conditions.push("c.status = @status");
        parameters.push({ name: "@status", value: filters.status });
    }

    if (filters.priority !== undefined) {
        conditions.push("c.priority = @priority");
        parameters.push({ name: "@priority", value: filters.priority });
    }

    if (filters.tags !== undefined && filters.tags.length > 0) {
        filters.tags.forEach((tag, index) => {
            const paramName = `@tag${index}`;
            conditions.push(`ARRAY_CONTAINS(c.tags, ${paramName})`);
            parameters.push({ name: paramName, value: tag });
        });
    }

    return {
        query: `SELECT * FROM c WHERE ${conditions.join(" AND ")}`,
        parameters,
    };
}