import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import { validateUuidParam } from "../lib/validation";
import { errorResponse, jsonResponse } from "../lib/http";
import { getCosmosErrorCode, getFormSettingsContainer } from "../lib/cosmos";
import { FormSettings, FormSettingsDocument } from "../types/formSettings";

export async function GetFormSettings(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
    context.log(`Http function processed request for url "${request.url}"`);

    const organizationIdValidation = validateUuidParam(
        request.query.get("organizationId"),
        "organizationId"
    );
    if (organizationIdValidation.valid === false) {
        return errorResponse(organizationIdValidation.error, 400);
    }

    const organizationId = organizationIdValidation.data;

    try {
        const formSettingsContainer = getFormSettingsContainer();
        const result = await formSettingsContainer
            .item(organizationId, organizationId)
            .read<FormSettingsDocument>();

        if (result.statusCode === 404 || !result.resource) {
            return jsonResponse<FormSettings>({
                organizationId,
                fields: [],
            });
        }

        return jsonResponse<FormSettings>({
            organizationId: result.resource.organizationId,
            fields: result.resource.fields,
        });
    } catch (error: unknown) {
        if (getCosmosErrorCode(error) === 404) {
            return jsonResponse<FormSettings>({
                organizationId,
                fields: [],
            });
        }

        context.error("Failed to fetch form settings:", error);
        return errorResponse("Internal server error", 500);
    }
}

app.http('GetFormSettings', {
    methods: ['GET'],
    authLevel: 'anonymous',
    handler: GetFormSettings
})