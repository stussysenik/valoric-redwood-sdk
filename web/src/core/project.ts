// Project management — localStorage-backed project list.
// Each project maps to a kernel persistKey for document persistence.

import type { Project } from './types.ts';

const PROJECTS_KEY = 'valoric:projects';

let projCounter = 0;
function projId(): string {
  projCounter++;
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6) + projCounter.toString(36);
}

export function getProjectPersistKey(id: string): string {
  return `valoric:project:${id}`;
}

export function listProjects(): Project[] {
  try {
    const raw = localStorage.getItem(PROJECTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Project[];
    return parsed.sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

export function createProject(name: string): Project {
  const now = Date.now();
  const project: Project = {
    id: projId(),
    name: name.trim() || 'Untitled project',
    createdAt: now,
    updatedAt: now,
  };
  const projects = listProjects();
  projects.push(project);
  saveProjects(projects);
  return project;
}

export function deleteProject(id: string): void {
  const projects = listProjects().filter((p) => p.id !== id);
  saveProjects(projects);
  // Clean up kernel storage
  try { localStorage.removeItem(getProjectPersistKey(id)); } catch { /* ignore */ }
}

export function renameProject(id: string, name: string): void {
  const projects = listProjects().map((p) =>
    p.id === id ? { ...p, name: name.trim() || p.name, updatedAt: Date.now() } : p,
  );
  saveProjects(projects);
}

export function touchProject(id: string): void {
  const projects = listProjects().map((p) =>
    p.id === id ? { ...p, updatedAt: Date.now() } : p,
  );
  saveProjects(projects);
}

export function ensureDefaultProject(): Project {
  const projects = listProjects();
  if (projects.length > 0) return projects[0]!;
  return createProject('My First Project');
}

function saveProjects(projects: Project[]): void {
  try {
    localStorage.setItem(PROJECTS_KEY, JSON.stringify(projects));
  } catch {
    // storage full — fail silently
  }
}
