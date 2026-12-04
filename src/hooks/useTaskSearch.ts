import { useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useRecurringTasks, useTasksByStatus } from './useTasks';
import { addRecentSearch, searchTasks } from '../lib/taskSearch';

/** Search results across Today, Backlog, Routines and Done (titles only, client-side over the cached lists). */
export function useTaskSearch(query: string) {
  const today = useTasksByStatus('today');
  const backlog = useTasksByStatus('backlog');
  const routines = useRecurringTasks();
  const done = useTasksByStatus('done');
  const sections = useMemo(
    () => searchTasks({ today: today.data, backlog: backlog.data, routines: routines.data, done: done.data }, query),
    [today.data, backlog.data, routines.data, done.data, query]
  );
  const isLoading = today.isLoading || backlog.isLoading || routines.isLoading || done.isLoading;
  return { sections, isLoading };
}

/** Runs a search: remembers it and opens the Search page on it. */
export function useRunSearch() {
  const navigate = useNavigate();
  return useCallback(
    (query: string, { replace = false } = {}) => {
      const q = query.trim();
      if (!q) return;
      addRecentSearch(q);
      navigate(`/search?q=${encodeURIComponent(q)}`, { replace });
    },
    [navigate]
  );
}
