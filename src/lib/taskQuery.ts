import { SqlParameter, SqlQuerySpec } from "@azure/cosmos";
import { GetTaskQueryParams, TaskFilterParams } from "../types/task";

function buildFilterClauses(filters: TaskFilterParams): { whereClause: string; parameters: SqlParameter[] } {
    const conditions: string[] = ["c.organizationId = @organizationId"];
    const parameters: SqlParameter[] = [
        { name: "@organizationId", value: filters.organizationId },
    ];

    if (filters.search !== undefined) {
        conditions.push("CONTAINS(c.title, @search, true)");
        parameters.push({ name: "@search", value: filters.search });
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
        whereClause: conditions.join(" AND "),
        parameters,
    };
}

export function buildTaskQuerySpec(filters: TaskFilterParams): SqlQuerySpec {
    const { whereClause, parameters } = buildFilterClauses(filters);

    return {
        query: `SELECT * FROM c WHERE ${whereClause}`,
        parameters,
    };
}

export function buildTaskCountQuerySpec(filters: TaskFilterParams): SqlQuerySpec {
    const { whereClause, parameters } = buildFilterClauses(filters);

    return {
        query: `SELECT VALUE COUNT(1) FROM c WHERE ${whereClause}`,
        parameters,
    };
}

export function buildPaginatedTaskQuerySpec(params: GetTaskQueryParams): SqlQuerySpec {
    const { whereClause, parameters } = buildFilterClauses(params);
    const offset = (params.page - 1) * params.limit;

    return {
        query: `SELECT * FROM c WHERE ${whereClause} ORDER BY c._ts DESC OFFSET @offset LIMIT @limit`,
        parameters: [
            ...parameters,
            { name: "@offset", value: offset },
            { name: "@limit", value: params.limit },
        ],
    };
}