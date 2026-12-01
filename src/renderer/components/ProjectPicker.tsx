import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Clock, Star } from 'lucide-react';
import type { Customer, Project } from '../../shared/types';
import { useI18n } from '../context/I18nContext';
import { getModifierKey } from '../contexts/KeyboardShortcutContext';
import { FavoriteStar } from './FavoriteStar';

const MAX_RECENT_CHIPS = 5;

interface ProjectPickerProps {
  id: string;
  projects: Project[];
  customers: Customer[];
  value: number;
  onChange: (projectId: number) => void;
  onToggleFavorite: (project: Project) => void;
  /** Newest first, omitted when editing an entry */
  recentProjectIds?: number[];
  showQuickSelect?: boolean;
}

const ProjectStatusBadge: React.FC<{ project: Project; id?: string }> = ({ project, id }) => {
  const { t } = useI18n();
  if (project.status !== 'paused' && project.status !== 'completed') return null;

  return (
    <span id={id} className={`status-badge-small status-${project.status}`}>
      {t.projects.status[project.status]}
    </span>
  );
};

const HighlightedText: React.FC<{ text: string; query: string }> = ({ text, query }) => {
  const lowerText = text.toLowerCase();
  const index = query ? lowerText.indexOf(query) : -1;
  // Lowercasing can change the length (e.g. "İ"), the index would not fit the original text
  if (index < 0 || lowerText.length !== text.length) return <>{text}</>;

  const end = index + query.length;
  return (
    <>
      {text.slice(0, index)}
      <mark>{text.slice(index, end)}</mark>
      {text.slice(end)}
    </>
  );
};

export const ProjectPicker: React.FC<ProjectPickerProps> = ({
  id,
  projects,
  customers,
  value,
  onChange,
  onToggleFavorite,
  recentProjectIds = [],
  showQuickSelect = false,
}) => {
  const { t, locale } = useI18n();
  const [isOpen, setIsOpen] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const [activeId, setActiveId] = useState<number | null>(null);
  // Snapshot per search, so that toggling a star does not move rows under the cursor
  const [rankedFavoriteIds, setRankedFavoriteIds] = useState<Set<number>>(new Set());
  const popoverRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const scrollToActive = useRef(false);

  const listId = `${id}-listbox`;
  const statusId = `${id}-status`;
  const optionId = (projectId: number) => `${id}-option-${projectId}`;

  const customerNames = useMemo(
    () => new Map(customers.map((customer) => [customer.id, customer.name])),
    [customers]
  );
  const getCustomerName = (project: Project): string =>
    (project.customer_id && customerNames.get(project.customer_id)) || project.client_name || '';

  // SQLite's ORDER BY puts lowercase letters and umlauts last
  const sortedProjects = useMemo(
    () => [...projects].sort((a, b) => a.name.localeCompare(b.name, locale)),
    [projects, locale]
  );

  const searchProjects = (rawQuery: string, favoriteIds: Set<number>): Project[] => {
    const normalized = rawQuery.trim().toLowerCase();
    if (!normalized) return sortedProjects;

    return sortedProjects
      .filter((project) =>
        project.name.toLowerCase().includes(normalized) ||
        getCustomerName(project).toLowerCase().includes(normalized)
      )
      .sort((a, b) => Number(favoriteIds.has(b.id)) - Number(favoriteIds.has(a.id)));
  };

  const query = inputValue.trim().toLowerCase();
  const visibleProjects = searchProjects(inputValue, rankedFavoriteIds);
  const activeIndex = visibleProjects.findIndex((project) => project.id === activeId);
  const activeProject = activeIndex >= 0 ? visibleProjects[activeIndex] : undefined;
  const selectedProject = projects.find((project) => project.id === value);

  const search = (text: string) => {
    const favoriteIds = new Set(projects.filter((project) => project.is_favorite).map((project) => project.id));
    setInputValue(text);
    setRankedFavoriteIds(favoriteIds);
    scrollToActive.current = true;
    setActiveId(searchProjects(text, favoriteIds)[0]?.id ?? null);
  };

  const open = (initialText = '') => {
    search(initialText);
    if (!initialText && selectedProject) setActiveId(selectedProject.id);
    setIsOpen(true);
  };

  const close = () => {
    setIsOpen(false);
    setInputValue('');
  };

  const select = (projectId: number) => {
    onChange(projectId);
    close();
  };

  const moveActive = (step: 1 | -1) => {
    const count = visibleProjects.length;
    if (count === 0) return;
    const start = activeIndex < 0 && step < 0 ? 0 : activeIndex;
    scrollToActive.current = true;
    setActiveId(visibleProjects[(start + step + count) % count].id);
  };

  useLayoutEffect(() => {
    if (!isOpen || !scrollToActive.current) return;
    scrollToActive.current = false;
    if (activeIndex <= 0) {
      // Include the section header above the first option
      if (listRef.current) listRef.current.scrollTop = 0;
    } else if (activeId !== null) {
      document.getElementById(optionId(activeId))?.scrollIntoView({ block: 'nearest' });
    }
  });

  // The dialog clips the popover, so bring it into view after opening
  useLayoutEffect(() => {
    if (isOpen) popoverRef.current?.scrollIntoView({ block: 'nearest' });
  }, [isOpen]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return;
    const hasModifier = getModifierKey(e.nativeEvent);

    if (e.key === 'Enter') {
      if (hasModifier) {
        if (!isOpen) return; // submits the form
        // The dialog would submit the previously selected project, so apply the active one first
        e.preventDefault();
        e.stopPropagation();
        if (!e.repeat && activeProject) select(activeProject.id);
        return;
      }
      e.preventDefault();
      if (!isOpen) open();
      else if (activeProject) select(activeProject.id);
      return;
    }

    if (!isOpen) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === ' ') {
        e.preventDefault();
        open();
      } else if (e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        open(e.key);
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      moveActive(1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      moveActive(-1);
    } else if (e.key === 'Escape') {
      // The dialog listens on document and would close as well
      e.preventDefault();
      e.stopPropagation();
      close();
    } else if (hasModifier && e.key.toLowerCase() === 'd') {
      e.preventDefault();
      if (activeProject && !e.repeat) onToggleFavorite(activeProject);
    }
  };

  const favoriteChips = sortedProjects.filter((project) => project.is_favorite);
  const recentChips = recentProjectIds
    .map((projectId) => projects.find((project) => project.id === projectId))
    .filter((project): project is Project => !!project && !project.is_favorite)
    .slice(0, MAX_RECENT_CHIPS);
  const chips = [...favoriteChips, ...recentChips];

  const hasStatusBadge = !isOpen && !!selectedProject && selectedProject.status !== 'active';
  const sectionTitle = query ? t.projectPicker.results : t.projectPicker.allProjects;

  return (
    <>
      <div className={`project-picker${isOpen ? ' open' : ''}${hasStatusBadge ? ' has-status' : ''}`}>
        <input
          type="text"
          id={id}
          className="project-picker-input"
          role="combobox"
          aria-expanded={isOpen}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={isOpen && activeProject ? optionId(activeProject.id) : undefined}
          aria-describedby={hasStatusBadge ? statusId : undefined}
          aria-required="true"
          autoComplete="off"
          spellCheck={false}
          readOnly={!isOpen}
          value={isOpen ? inputValue : selectedProject?.name ?? ''}
          placeholder={t.projectPicker.searchPlaceholder}
          onClick={() => !isOpen && open()}
          onChange={(e) => search(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={close}
        />
        {hasStatusBadge && (
          <span className="project-picker-status">
            <ProjectStatusBadge project={selectedProject} id={statusId} />
          </span>
        )}
        <ChevronDown className="project-picker-caret" size={20} aria-hidden="true" />

        {isOpen && (
          // Keep the focus in the input, its blur closes the popover
          <div ref={popoverRef} className="project-picker-popover" onMouseDown={(e) => e.preventDefault()}>
            <div ref={listRef} id={listId} className="project-picker-list" role="listbox" aria-label={sectionTitle}>
              {visibleProjects.length === 0 ? (
                <div className="project-picker-empty">{t.projectPicker.noMatch}</div>
              ) : (
                <>
                  <div className="project-picker-section" aria-hidden="true">{sectionTitle}</div>
                  {visibleProjects.map((project) => (
                    <div
                      key={project.id}
                      id={optionId(project.id)}
                      className={`project-picker-option${project.id === activeId ? ' active' : ''}`}
                      role="option"
                      aria-selected={project.id === value}
                      onMouseMove={() => setActiveId(project.id)}
                      onClick={() => select(project.id)}
                    >
                      <FavoriteStar
                        isFavorite={!!project.is_favorite}
                        projectName={project.name}
                        onToggle={() => onToggleFavorite(project)}
                        tabIndex={-1}
                      />
                      <span className="project-picker-name">
                        <HighlightedText text={project.name} query={query} />
                      </span>
                      <span className="project-picker-customer">
                        <HighlightedText text={getCustomerName(project)} query={query} />
                      </span>
                      <ProjectStatusBadge project={project} />
                      <Check className="project-picker-check" size={18} strokeWidth={2.5} aria-hidden="true" />
                    </div>
                  ))}
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {showQuickSelect && chips.length > 0 && (
        <div className="project-chips" role="group" aria-label={t.projectPicker.quickSelect}>
          {chips.map((project) => {
            const kind = project.is_favorite ? t.projectPicker.favorite : t.projectPicker.recent;
            const Icon = project.is_favorite ? Star : Clock;
            return (
              <button
                key={project.id}
                type="button"
                className={`project-chip${project.is_favorite ? ' favorite' : ''}${project.id === value ? ' selected' : ''}`}
                aria-pressed={project.id === value}
                title={`${kind}: ${project.name}`}
                onClick={() => onChange(project.id)}
              >
                <Icon size={13} aria-hidden="true" />
                <span className="project-chip-name">{project.name}</span>
                <ProjectStatusBadge project={project} />
              </button>
            );
          })}
        </div>
      )}
    </>
  );
};
