// Project context — manages the active project and project list.
// Provides project switching, creation, deletion, and renaming.

import { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from 'react';
import type { Project } from '../core/types.ts';
import {
  listProjects,
  createProject,
  deleteProject,
  renameProject,
  ensureDefaultProject,
} from '../core/project.ts';

interface ProjectContextValue {
  projects: Project[];
  activeProject: Project | null;
  activeProjectId: string | null;
  selectProject: (id: string) => void;
  newProject: (name: string) => Project;
  removeProject: (id: string) => void;
  renameActiveProject: (name: string) => void;
}

const ProjectContext = createContext<ProjectContextValue | null>(null);

export function ProjectProvider({ children }: { children: ReactNode }) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);

  // Initialize: load projects, ensure one exists, set active
  useEffect(() => {
    const defaultProject = ensureDefaultProject();
    setProjects(listProjects());
    setActiveProjectId(defaultProject.id);
  }, []);

  const selectProject = useCallback((id: string) => {
    setActiveProjectId(id);
  }, []);

  const newProject = useCallback((name: string): Project => {
    const project = createProject(name);
    setProjects(listProjects());
    setActiveProjectId(project.id);
    return project;
  }, []);

  const removeProject = useCallback((id: string) => {
    deleteProject(id);
    const remaining = listProjects();
    setProjects(remaining);
    // If we deleted the active project, switch to another
    if (activeProjectId === id) {
      setActiveProjectId(remaining.length > 0 ? remaining[0]!.id : null);
    }
  }, [activeProjectId]);

  const renameActiveProject = useCallback((name: string) => {
    if (!activeProjectId) return;
    renameProject(activeProjectId, name);
    setProjects(listProjects());
  }, [activeProjectId]);

  const activeProject = projects.find((p) => p.id === activeProjectId) ?? null;

  return (
    <ProjectContext.Provider
      value={{
        projects,
        activeProject,
        activeProjectId,
        selectProject,
        newProject,
        removeProject,
        renameActiveProject,
      }}
    >
      {children}
    </ProjectContext.Provider>
  );
}

export function useProjects(): ProjectContextValue {
  const ctx = useContext(ProjectContext);
  if (!ctx) throw new Error('useProjects must be used within ProjectProvider');
  return ctx;
}
