import { Container, CosmosClient, Database } from "@azure/cosmos";

let client: CosmosClient | null = null;

function getRequiredEnv(name: string): string {
    const value = process.env[name]?.trim()
    if (!value) {
        throw new Error(`Missing required environment variable: ${name}`)
    }

    return value
}

export function getCosmosClient(): CosmosClient {
    if (!client) {
        const connectionString = getRequiredEnv("COSMOS_DB_CONNECTION_STRING")
        client = new CosmosClient(connectionString)
    }

    return client
}

export function getDatabase(): Database {
    const databaseName = process.env.COSMOS_DB_DATABASE_NAME?.trim() || "TaskApp"
    return getCosmosClient().database(databaseName)
}

export function getTasksContainer(): Container {
    const containerName = process.env.COSMOS_DB_TASKS_CONTAINER_NAME?.trim() || "Tasks"
    return getDatabase().container(containerName)
}

export function getFormSettingsContainer(): Container {
    const containerName = process.env.COSMOS_DB_FORM_SETTINGS_CONTAINER_NAME?.trim() || "FormSettings";
    return getDatabase().container(containerName);
}

export function getCosmosErrorCode(error: unknown): number | undefined {
    if (typeof error !== "object" || error === null || !("code" in error)) {
        return undefined;
    }

    const code = error.code;
    if (typeof code === "number") {
        return Number.isInteger(code) ? code : undefined;
    }

    if (typeof code === "string") {
        const trimmed = code.trim();
        if (/^\d+$/.test(trimmed)) {
            return Number(trimmed);
        }
    }

    return undefined;
}