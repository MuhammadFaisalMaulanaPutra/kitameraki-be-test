import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import { validateUuidParam } from "../lib/validation";
import { errorResponse, jsonResponse } from "../lib/http";
import { FormSettings } from "../types/formSettings";
import { getOrganizationFormSettings } from "../lib/formSettings";

export async function GetFormSettings(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
    context.log(`Http function processed request for url "${request.url}"`);

    const organizationIdValidation = validateUuidParam(
        request.query.get("organizationId"),
        "organizationId"
    );
    if (organizationIdValidation.valid === false) {
        return errorResponse(organizationIdValidation.error, 400);
    }

    try {
        const settings = await getOrganizationFormSettings(organizationIdValidation.data);
        return jsonResponse<FormSettings>(settings);
    } catch (error: unknown) {
        context.error("Failed to fetch form settings:", error);
        return errorResponse("Internal server error", 500);
    }
}

app.http('GetFormSettings', {
    methods: ['GET'],
    authLevel: 'anonymous',
    handler: GetFormSettings
})