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