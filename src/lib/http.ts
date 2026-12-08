import { HttpResponseInit } from "@azure/functions";

export interface ApiErrorResponse {
    error: string
}

export function jsonResponse<T>(data: T, status = 200): HttpResponseInit {
    return {
        jsonBody: data,
        status
    }
}

export function emptyResponse(status = 200): HttpResponseInit {
    return {
        status
    }
}

export function errorResponse(message: string, status = 400): HttpResponseInit {
    return jsonResponse<ApiErrorResponse>({ error: message }, status)
}