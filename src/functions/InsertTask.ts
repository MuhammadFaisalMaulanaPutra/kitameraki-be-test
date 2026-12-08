import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import { getCosmosErrorCode, getTasksContainer } from "../lib/cosmos";
import { Task } from "../types/task";
import { errorResponse, jsonResponse } from "../lib/http";
import { validateCreateTask, validateCustomFieldsWithSettings } from "../lib/validation";
import { getOrganizationFormSettings } from "../lib/formSettings";

export async function InsertTask(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
    let rawBody: unknown
    try {
        rawBody = await request.json()
    } catch {
        return errorResponse("Invalid JSON request body", 400)
    }

    const validation = validateCreateTask(rawBody)
    if (validation.valid === false) {
        return errorResponse(validation.error, 400)
    }

    const taskToCreate: Task = validation.data;

    try {
        if (taskToCreate.customFields !== undefined) {
            const formSettings = await getOrganizationFormSettings(taskToCreate.organizationId);
            const customFieldsValidation = validateCustomFieldsWithSettings(
                taskToCreate.customFields,
                formSettings
            );
            if (customFieldsValidation.valid === false) {
                return errorResponse(customFieldsValidation.error, 400);
            }
            taskToCreate.customFields = customFieldsValidation.data;
        }

        const taskContainer = getTasksContainer();
        const createdTask = await taskContainer
            .items.create<Task>(taskToCreate);

        if (!createdTask.resource) {
            return errorResponse("Internal server error", 500);
        }

        return jsonResponse<Task>(createdTask.resource);
    } catch (error: unknown) {
        if (getCosmosErrorCode(error) === 409) {
            return errorResponse("Task already exists", 409);
        }

        context.error("Failed to create task:", error);
        return errorResponse("Internal server error", 500);
    }
};

app.http('InsertTask', {
    methods: ['POST'],
    authLevel: 'anonymous',
    handler: InsertTask
});
