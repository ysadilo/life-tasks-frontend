import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { PageState } from '../../components/layout';
import { Button, EmptyState, SearchField, SectionLabel, ToggleChip } from '../../components/ui';
import { TaskRow, taskForm } from '../../components/task';
import { useRunSearch, useTaskSearch } from '../../hooks/useTaskSearch';
import { useCreateTask } from '../../hooks/useTasks';
import { localDayAsUTC } from '../../lib/dateUtils';
import {
  SEARCH_SCOPES,
  clearRecentSearches,
  readRecentSearches,
  removeRecentSearch,
  toSearchScope,
  type SearchScope,
} from '../../lib/taskSearch';
import styles from './Search.module.css';

const clock = (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
    <circle cx="8" cy="8" r="6.2" stroke="currentColor" strokeWidth="1.4" />
    <path d="M8 4.8V8l2.2 1.4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);

/** v7 "Search": `?q=` is the search that ran, `?in=` narrows it to one list. */
export default function Search() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const scope = toSearchScope(params.get('in'));
  const [draft, setDraft] = useState(query);
  useEffect(() => setDraft(query), [query]);
  const [recent, setRecent] = useState(readRecentSearches);
  const runSearch = useRunSearch();
  const { sections, isLoading } = useTaskSearch(query);
  const createTask = useCreateTask();

  // Replacing keeps Cancel one step from the page the search started on.
  const search = (q: string) => {
    runSearch(q, { replace: true });
    setRecent(readRecentSearches());
  };
  // Opened from a link, there is no page to go back to.
  const cancel = () => (location.key === 'default' ? navigate('/today') : navigate(-1));
  const setScope = (next: SearchScope | 'all') =>
    setParams(
      (p) => {
        if (next === 'all') p.delete('in');
        else p.set('in', next);
        return p;
      },
      { replace: true }
    );

  const count = (s: SearchScope | 'all') =>
    sections
      .filter((section) => s === 'all' || section.scope === s)
      .reduce((n, section) => n + section.tasks.length, 0);
  const shown = sections.filter((section) => (scope === 'all' || section.scope === scope) && section.tasks.length);

  const results = () => {
    if (isLoading) return <PageState>{t('search.loading')}</PageState>;
    if (shown.length === 0)
      return (
        <EmptyState
          title={t('search.noResults', { query })}
          description={t('search.noResultsHint')}
          action={
            <Button
              variant="primary"
              disabled={createTask.isPending}
              onClick={() => createTask.mutate({ title: query, status: 'today', todayDate: localDayAsUTC() })}
            >
              {t('search.addToToday', { query })}
            </Button>
          }
        />
      );
    return shown.map((section) => (
      <section key={section.scope} className={styles.section}>
        <SectionLabel>{t(`search.scope.${section.scope}`)}</SectionLabel>
        {section.tasks.map((task) => (
          <TaskRow
            key={task.id}
            task={task}
            done={section.scope === 'done'}
            hideDue={section.scope === 'done'}
            highlight={query}
            onOpen={() => taskForm.openView(task)}
          />
        ))}
      </section>
    ));
  };

  return (
    <div className={styles.page}>
      <div className={styles.bar} data-compact>
        <SearchField
          value={draft}
          onChange={setDraft}
          onSubmit={search}
          onCancel={cancel}
          label={t('search.placeholder')}
        />
      </div>

      <div className={styles.scopes} role="group" aria-label={t('search.scopeLabel')}>
        {(['all', ...SEARCH_SCOPES] as const).map((s) => (
          <ToggleChip key={s} selected={s === scope} onClick={() => setScope(s)}>
            {t(`search.scope.${s}`)}
            {query && !isLoading && <span className={styles.count}>{count(s)}</span>}
          </ToggleChip>
        ))}
      </div>

      <div className={styles.body}>
        {query ? (
          results()
        ) : (
          <>
            {recent.length > 0 && (
              <section className={styles.section}>
                <div className={styles.recentHeader}>
                  <SectionLabel>{t('search.recent')}</SectionLabel>
                  <button type="button" className={styles.clearRecent} onClick={() => setRecent(clearRecentSearches())}>
                    {t('search.clearRecent')}
                  </button>
                </div>
                {recent.map((item) => (
                  <div key={item} className={styles.recentRow}>
                    {clock}
                    <button type="button" className={styles.recentQuery} onClick={() => search(item)}>
                      {item}
                    </button>
                    <button
                      type="button"
                      className={styles.removeRecent}
                      aria-label={t('search.removeRecent', { query: item })}
                      onClick={() => setRecent(removeRecentSearch(item))}
                    >
                      <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden>
                        <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                      </svg>
                    </button>
                  </div>
                ))}
              </section>
            )}
            <p className={styles.hint}>{t('search.hint')}</p>
          </>
        )}
      </div>
    </div>
  );
}
