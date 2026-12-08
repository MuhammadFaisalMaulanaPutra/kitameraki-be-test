export type FormFieldType = "text" | "date" | "datetime" | "email"

export type FormFieldColumn = 1 | 2

export interface FormField {
    id: string
    name: string
    type: FormFieldType
    order: number
    column: FormFieldColumn
}

export interface FormSettings {
    organizationId: string
    fields: FormField[]
}

export interface FormSettingsDocument extends FormSettings {
    id: string
}

export interface SaveFormSettingsInput {
    fields: FormField[]
}