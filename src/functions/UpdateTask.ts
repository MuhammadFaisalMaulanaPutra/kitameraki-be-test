import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import { getCosmosErrorCode, getTasksContainer } from "../lib/cosmos";
import { Task, UpdateTaskInput } from "../types/task";
import { PatchOperation } from "@azure/cosmos";
import { errorResponse, jsonResponse } from "../lib/http";
import { validateUpdateTask, validateUuidParam } from "../lib/validation";

export async function UpdateTask(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
    const taskIdValidation = validateUuidParam(request.query.get("id"), "id")
    if (taskIdValidation.valid === false) {
        return errorResponse(taskIdValidation.error, 400)
    }

    const organizationIdValidation = validateUuidParam(
        request.query.get("organizationId"),
        "organizationId"
    )

    if (organizationIdValidation.valid === false) {
        return errorResponse(organizationIdValidation.error, 400)
    }

    let rawBody: unknown
    try {
        rawBody = await request.json()
    } catch {
        return errorResponse("Invalid JSON request body", 400)
    }

    const validation = validateUpdateTask(rawBody)
    if (validation.valid === false) {
        return errorResponse(validation.error, 400);
    }

    const validatedBody = validation.data
    const patchRequests: PatchOperation[] = []

    for (const key of Object.keys(validatedBody)) {
        patchRequests.push({
            "op": "set",
            "path": `/${key}`,
            "value": validatedBody[key as keyof UpdateTaskInput]
        });
    }

    try {
        const taskContainer = getTasksContainer()
        const updatedTask = await taskContainer
            .item(taskIdValidation.data, organizationIdValidation.data)
            .patch<Task>(patchRequests)
        
        if (!updatedTask.resource) {
            return errorResponse("Task not found", 404)
        }

        return jsonResponse<Task>(updatedTask.resource)
    } catch (error: unknown) {
        if (getCosmosErrorCode(error) === 404) {
            return errorResponse("Task not found", 404)
        }

        context.error("Failed to update task:", error)
        return errorResponse("Internal server error", 500)
    }
};

app.http('UpdateTask', {
    methods: ['POST'],
    authLevel: 'anonymous',
    handler: UpdateTask
});
