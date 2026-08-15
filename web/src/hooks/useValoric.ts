import { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import { Kernel } from '../core/kernel.ts';
import { Store } from '../core/store.ts';
import { getProjectPersistKey } from '../core/project.ts';
import { useProjects } from '../context/ProjectContext.tsx';
import type { AppState, Op } from '../core/types.ts';

export function useValoric() {
  const { activeProjectId } = useProjects();
  const storeRef = useRef<Store | null>(null);
  const [state, setState] = useState<AppState | null>(null);

  // Recreate kernel + store when active project changes.
  // Kernel auto-loads from localStorage via persistKey.
  useEffect(() => {
    if (!activeProjectId) return;
    const persistKey = getProjectPersistKey(activeProjectId);
    const kernel = new Kernel(persistKey);
    const store = new Store(kernel);
    storeRef.current = store;
    const unsub = store.subscribe(setState);
    store.boot();
    return unsub;
  }, [activeProjectId]);

  const selectField = useCallback((path: string, field: string) => {
    storeRef.current?.selectField(path, field);
  }, []);

  const setField = useCallback((path: string, field: string, raw: string) => {
    storeRef.current?.setField(path, field, raw);
  }, []);

  const undo = useCallback(() => {
    storeRef.current?.undo();
  }, []);

  const redo = useCallback(() => {
    storeRef.current?.redo();
  }, []);

  const jump = useCallback((versionId: string) => {
    storeRef.current?.jump(versionId);
  }, []);

  const clearError = useCallback(() => {
    storeRef.current?.clearError();
  }, []);

  const setFieldValue = useCallback((v: string) => {
    storeRef.current?.setFieldValue(v);
  }, []);

  // Chat & generation
  const sendMessage = useCallback((content: string) => {
    storeRef.current?.sendMessage(content);
  }, []);

  const setGenerationParams = useCallback((p: Parameters<Store['setGenerationParams']>[0]) => {
    storeRef.current?.setGenerationParams(p);
  }, []);

  const acceptGeneration = useCallback(() => {
    storeRef.current?.acceptGeneration();
  }, []);

  const rejectGeneration = useCallback(() => {
    storeRef.current?.rejectGeneration();
  }, []);

  const clearChat = useCallback(() => {
    storeRef.current?.clearChat();
  }, []);

  const commitOps = useCallback((ops: Op[]) => {
    storeRef.current?.commitOps(ops);
  }, []);

  // Brownfield import / export
  const importDocument = useCallback((json: string) => {
    return storeRef.current?.importDocument(json) ?? { imported: 0, refused: 'no store' };
  }, []);

  const exportDocument = useCallback(() => {
    return storeRef.current?.exportDocument() ?? '{}';
  }, []);

  return useMemo(
    () => ({
      state,
      selectField,
      setField,
      undo,
      redo,
      jump,
      clearError,
      setFieldValue,
      sendMessage,
      setGenerationParams,
      acceptGeneration,
      rejectGeneration,
      clearChat,
      commitOps,
      importDocument,
      exportDocument,
    }),
    [state, selectField, setField, undo, redo, jump, clearError, setFieldValue, sendMessage, setGenerationParams, acceptGeneration, rejectGeneration, clearChat, commitOps, importDocument, exportDocument],
  );
}
