import { useEffect, useRef } from 'react';

/**
 * Custom hook to handle auto-save functionality.
 * 
 * @param content The current content of the file (to detect typing activity)
 * @param onAutoSave Callback to trigger the snapshot creation
 * @param intervalMs Interval for recurring auto-save (default 5 minutes)
 * @param idleMs Delay for idle-based auto-save (default 10 seconds)
 */
export const useAutoSave = (
  content: string,
  onAutoSave: () => void,
  intervalMs: number = 5 * 60 * 1000,
  idleMs: number = 10 * 1000
) => {
  const idleTimerRef = useRef<NodeJS.Timeout | null>(null);

  // 5 minute interval
  useEffect(() => {
    const interval = setInterval(onAutoSave, intervalMs);
    return () => clearInterval(interval);
  }, [onAutoSave, intervalMs]);

  // 10 second idle timer
  useEffect(() => {
    // Reset timer on every content change
    if (idleTimerRef.current) {
      clearTimeout(idleTimerRef.current);
    }

    // Only start timer if content is not empty or if we want to save initially
    if (content.length > 0) {
      idleTimerRef.current = setTimeout(() => {
        onAutoSave();
      }, idleMs);
    }

    return () => {
      if (idleTimerRef.current) {
        clearTimeout(idleTimerRef.current);
      }
    };
  }, [content, onAutoSave, idleMs]);
};
