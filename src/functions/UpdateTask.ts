import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import { getCosmosErrorCode, getTasksContainer } from "../lib/cosmos";
import { Task, UpdateTaskInput } from "../types/task";
import { PatchOperation } from "@azure/cosmos";
import { errorResponse, jsonResponse } from "../lib/http";
import { validateCustomFieldsWithSettings, validateUpdateTask, validateUuidParam } from "../lib/validation";
import { getOrganizationFormSettings } from "../lib/formSettings";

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

    const taskId = taskIdValidation.data;
    const organizationId = organizationIdValidation.data;
    const validatedBody = validation.data;

    try {
        const taskContainer = getTasksContainer();
        let mergedCustomFields: Record<string, string> | undefined;

        if (validatedBody.customFields !== undefined) {
            const formSettings = await getOrganizationFormSettings(organizationId);
            const customFieldsValidation = validateCustomFieldsWithSettings(
                validatedBody.customFields,
                formSettings
            );
            if (customFieldsValidation.valid === false) {
                return errorResponse(customFieldsValidation.error, 400);
            }

            const existingTask = await taskContainer.item(taskId, organizationId).read<Task>();
            if (existingTask.statusCode === 404 || !existingTask.resource) {
                return errorResponse("Task not found", 404);
            }

            mergedCustomFields = {
                ...(existingTask.resource.customFields ?? {}),
                ...customFieldsValidation.data,
            };
        }

        const patchRequests: PatchOperation[] = [];
        for (const key of Object.keys(validatedBody)) {
            if (key === "customFields" && mergedCustomFields !== undefined) {
                patchRequests.push({
                    op: "set",
                    path: "/customFields",
                    value: mergedCustomFields,
                });
            } else {
                patchRequests.push({
                    op: "set",
                    path: `/${key}`,
                    value: validatedBody[key as keyof UpdateTaskInput],
                });
            }
        }

        const updatedTask = await taskContainer
            .item(taskId, organizationId)
            .patch<Task>(patchRequests);

        if (!updatedTask.resource) {
            return errorResponse("Task not found", 404);
        }

        return jsonResponse<Task>(updatedTask.resource);
    } catch (error: unknown) {
        if (getCosmosErrorCode(error) === 404) {
            return errorResponse("Task not found", 404);
        }

        context.error("Failed to update task:", error);
        return errorResponse("Internal server error", 500);
    }
};

app.http('UpdateTask', {
    methods: ['POST'],
    authLevel: 'anonymous',
    handler: UpdateTask
});
