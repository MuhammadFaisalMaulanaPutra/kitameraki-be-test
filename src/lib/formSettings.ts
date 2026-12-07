import { FormSettings, FormSettingsDocument } from "../types/formSettings";
import { getCosmosErrorCode, getFormSettingsContainer } from "./cosmos";

export async function getOrganizationFormSettings(organizationId: string): Promise<FormSettings> {
    try {
        const container = getFormSettingsContainer();
        const result = await container
            .item(organizationId, organizationId)
            .read<FormSettingsDocument>();

        if (result.statusCode === 404 || !result.resource) {
            return {
                organizationId,
                fields: [],
            };
        }

        return {
            organizationId: result.resource.organizationId,
            fields: result.resource.fields,
        };
    } catch (error: unknown) {
        if (getCosmosErrorCode(error) === 404) {
            return {
                organizationId,
                fields: [],
            };
        }

        throw error;
    }
}