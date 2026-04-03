import { apiClient } from './client'
import type { Template } from '@/types/template'

export interface TemplatesResponse {
  templates: Template[]
}

export async function getAll(): Promise<Template[]> {
  const { data } = await apiClient.get<TemplatesResponse>('/templates')
  return data.templates || []
}

export async function getById(id: string): Promise<Template> {
  const { data } = await apiClient.get<Template>(`/templates/${id}`)
  return data
}

export interface CreateTemplateRequest {
  name: string
  emoji?: string
  description?: string
  questions?: Record<string, unknown>
  tips?: Record<string, unknown>
  definitions?: Record<string, unknown>
  status?: string
  multipleParties?: boolean
  title: string
  parentId?: string
}

export interface UpdateTemplateRequest {
  name?: string
  emoji?: string
  description?: string
  questions?: Record<string, unknown>
  tips?: Record<string, unknown>
  definitions?: Record<string, unknown>
  status?: string
  multipleParties?: boolean
  title?: string
}

export async function create(payload: CreateTemplateRequest): Promise<Template> {
  const { data } = await apiClient.post<Template>('/templates', payload)
  return data
}

export async function update(id: string, payload: UpdateTemplateRequest): Promise<Template> {
  const { data } = await apiClient.put<Template>(`/templates/${id}`, payload)
  return data
}

export async function deleteTemplate(id: string): Promise<void> {
  await apiClient.delete(`/templates/${id}`)
}
