import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import { getTasksContainer } from "../lib/cosmos";
import { emptyResponse, errorResponse } from "../lib/http";
import { validateBulkDeleteIds } from "../lib/validation";

export async function BulkDeleteTasks(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
    context.log(`Http function processed request for url "${request.url}"`);
    const organizationId = request.query.get('organizationId');

    let rawBody: unknown
    try {
        rawBody = await request.json()
    } catch {
        return errorResponse("Invalid JSON request body", 400)
    }

    const validation = validateBulkDeleteIds(rawBody)
    if (validation.valid === false) {
        return errorResponse(validation.error, 400)
    }

    const taskContainer = getTasksContainer()
    validation.data.forEach(async element => {
        await taskContainer
            .item(element, organizationId)
            .delete()    
    });

    return emptyResponse()
};

app.http('BulkDeleteTasks', {
    methods: ['DELETE'],
    authLevel: 'anonymous',
    handler: BulkDeleteTasks
});
