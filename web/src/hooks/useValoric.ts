import { useEffect, useState, useCallback, useRef, useMemo } from 'react'
import { Kernel } from '../core/kernel'
import { Store } from '../core/store'
import type { AppState } from '../core/types'

export function useValoric() {
  const storeRef = useRef<Store | null>(null)
  const [state, setState] = useState<AppState | null>(null)

  useEffect(() => {
    const kernel = new Kernel()
    const store = new Store(kernel)
    storeRef.current = store
    const unsub = store.subscribe(setState)
    store.boot()
    return unsub
  }, [])

  const selectField = useCallback((path: string, field: string) => {
    storeRef.current?.selectField(path, field)
  }, [])

  const setField = useCallback((path: string, field: string, raw: string) => {
    storeRef.current?.setField(path, field, raw)
  }, [])

  const undo = useCallback(() => {
    storeRef.current?.undo()
  }, [])

  const redo = useCallback(() => {
    storeRef.current?.redo()
  }, [])

  const jump = useCallback((versionId: string) => {
    storeRef.current?.jump(versionId)
  }, [])

  const clearError = useCallback(() => {
    storeRef.current?.clearError()
  }, [])

  const setFieldValue = useCallback((v: string) => {
    storeRef.current?.setFieldValue(v)
  }, [])

  // Chat & generation
  const sendMessage = useCallback((content: string) => {
    storeRef.current?.sendMessage(content)
  }, [])

  const setGenerationParams = useCallback((p: Parameters<Store['setGenerationParams']>[0]) => {
    storeRef.current?.setGenerationParams(p)
  }, [])

  const acceptGeneration = useCallback(() => {
    storeRef.current?.acceptGeneration()
  }, [])

  const rejectGeneration = useCallback(() => {
    storeRef.current?.rejectGeneration()
  }, [])

  const clearChat = useCallback(() => {
    storeRef.current?.clearChat()
  }, [])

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
    }),
    [state, selectField, setField, undo, redo, jump, clearError, setFieldValue, sendMessage, setGenerationParams, acceptGeneration, rejectGeneration, clearChat],
  )
}
