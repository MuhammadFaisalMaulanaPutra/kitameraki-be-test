import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import { getTasksContainer } from "../lib/cosmos";
import { Task } from "../types/task";
import { jsonResponse } from "../lib/http";

export async function GetTasks(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
    context.log(`Http function processed request for url "${request.url}"`);
    const organizationId = request.query.get('organizationId');

    const taskContainer = getTasksContainer()
    const task = await taskContainer
        .items.query<Task>(`SELECT * FROM c WHERE c.organizationId = '${organizationId}'`)
        .fetchNext()

    return jsonResponse<Task[]>(task.resources)
};

app.http('GetTasks', {
    methods: ['GET'],
    authLevel: 'anonymous',
    handler: GetTasks
});
