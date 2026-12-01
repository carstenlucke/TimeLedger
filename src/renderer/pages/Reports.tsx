import React, { useState, useEffect } from 'react';
import type { Project, ProjectReport, ReportFilter, ExportFormat, ProjectStatus } from '../../shared/types';
import { useNotification } from '../context/NotificationContext';
import { useI18n } from '../context/I18nContext';
import { PeriodSelector } from '../components/PeriodSelector';
import { EMPTY_SELECTION, isSelectionValid, PeriodSelection, toDateRanges } from '../utils/periods';

const Reports: React.FC = () => {
  const { showNotification } = useNotification();
  const { t, formatCurrency, formatNumber, formatDate } = useI18n();
  const [projects, setProjects] = useState<Project[]>([]);
  const [report, setReport] = useState<ProjectReport[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [reportKey, setReportKey] = useState<string | null>(null); // Filter des angezeigten Berichts
  const [selection, setSelection] = useState<PeriodSelection>(EMPTY_SELECTION);
  const [selectedProjects, setSelectedProjects] = useState<number[]>([]);
  const [statusFilter, setStatusFilter] = useState<ProjectStatus | 'all'>('all');

  const filterKey = JSON.stringify([
    toDateRanges(selection),
    [...selectedProjects].sort((a, b) => a - b),
    statusFilter,
  ]);
  const hasGenerated = reportKey !== null;
  const isOutdated = hasGenerated && reportKey !== filterKey;

  useEffect(() => {
    loadProjects();
  }, []);

  const loadProjects = async () => {
    try {
      const data = await window.api.project.getAll();
      setProjects(data);
    } catch (error) {
      console.error('Failed to load projects:', error);
      showNotification(t.notifications.loadFailed, 'error');
    }
  };

  const handleGenerateReport = async () => {
    try {
      setIsLoading(true);
      const filterToUse: ReportFilter = {
        date_ranges: toDateRanges(selection),
        project_ids: selectedProjects.length > 0 ? selectedProjects : undefined,
      };
      const data = await window.api.report.generate(filterToUse);

      // Apply status filter if needed
      let filteredData = data;
      if (statusFilter !== 'all') {
        filteredData = data.filter(projectReport => {
          const project = projects.find(p => p.id === projectReport.project_id);
          return project && project.status === statusFilter;
        });
      }

      setReport(filteredData);
      // Stand beim Start: die Filter lassen sich während des Ladens ändern
      setReportKey(filterKey);
      showNotification(t.notifications.success, 'success');
    } catch (error) {
      console.error('Failed to generate report:', error);
      showNotification(t.notifications.saveFailed, 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleExport = async (format: ExportFormat) => {
    if (isOutdated) {
      showNotification(t.reports.reportOutdated, 'warning');
      return;
    }

    if (report.length === 0) {
      showNotification(t.reports.noData, 'warning');
      return;
    }

    try {
      const filePath = await window.api.report.export(report, format);
      if (filePath) {
        showNotification(`${t.notifications.success}: ${filePath}`, 'success');
      }
    } catch (error) {
      console.error('Failed to export report:', error);
      showNotification(t.notifications.saveFailed, 'error');
    }
  };

  const toggleProject = (projectId: number) => {
    setSelectedProjects((prev) =>
      prev.includes(projectId) ? prev.filter((id) => id !== projectId) : [...prev, projectId]
    );
  };

  const formatDuration = (minutes: number): string => {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hours}h ${mins}m`;
  };

  const getTotalHours = (): number => {
    return report.reduce((sum, project) => sum + project.total_hours, 0);
  };

  const getTotalValue = (): number | undefined => {
    const values = report.map((p) => p.total_value).filter((v) => v !== undefined) as number[];
    if (values.length === 0) return undefined;
    return values.reduce((sum, value) => sum + value, 0);
  };

  return (
    <div>
      <div className="page-header">
        <h1>{t.reports.title}</h1>
        <p>{t.reports.subtitle}</p>
      </div>

      <div className="card">
        <h2>{t.reports.generateReport}</h2>

        {/* Date Range Filter Section */}
        <div style={{
          padding: '16px',
          backgroundColor: 'var(--bg-secondary)',
          borderRadius: '8px',
          marginBottom: '20px',
          border: '1px solid var(--border-secondary)',
        }}>
          <h3 style={{ fontSize: '15px', fontWeight: '600', marginTop: 0, marginBottom: '12px' }}>
            {t.reports.dateRange}
          </h3>
          <PeriodSelector value={selection} onChange={setSelection} />
        </div>

        {/* Project Filter Section */}
        {projects.length > 0 && (
          <div style={{
            padding: '16px',
            backgroundColor: 'var(--bg-secondary)',
            borderRadius: '8px',
            marginBottom: '20px',
            border: '1px solid var(--border-secondary)',
          }}>
            <h3 style={{ fontSize: '15px', fontWeight: '600', marginTop: 0, marginBottom: '16px' }}>
              {t.common.project}
            </h3>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label style={{ fontSize: '14px', fontWeight: '500', marginBottom: '8px', display: 'block' }}>
                {t.reports.allProjects}
              </label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {projects.map((project) => (
                  <button
                    key={project.id}
                    type="button"
                    onClick={() => toggleProject(project.id)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '8px 14px',
                      border: 'none',
                      borderRadius: '6px',
                      cursor: 'pointer',
                      backgroundColor: selectedProjects.includes(project.id) ? 'var(--accent-blue)' : 'var(--bg-tertiary)',
                      color: selectedProjects.includes(project.id) ? 'white' : 'var(--text-primary)',
                      fontWeight: selectedProjects.includes(project.id) ? '600' : '500',
                      fontSize: '14px',
                      transition: 'all 0.2s',
                    }}
                    onMouseEnter={(e) => {
                      const el = e.currentTarget as HTMLButtonElement;
                      if (!selectedProjects.includes(project.id)) {
                        el.style.backgroundColor = 'var(--bg-secondary)';
                        el.style.boxShadow = '0 0 0 2px var(--accent-blue)30';
                      } else {
                        el.style.opacity = '0.85';
                      }
                    }}
                    onMouseLeave={(e) => {
                      const el = e.currentTarget as HTMLButtonElement;
                      el.style.opacity = '1';
                      el.style.boxShadow = 'none';
                      el.style.backgroundColor = selectedProjects.includes(project.id) ? 'var(--accent-blue)' : 'var(--bg-tertiary)';
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={selectedProjects.includes(project.id)}
                      onChange={() => {}}
                      style={{
                        cursor: 'pointer',
                        accentColor: 'currentColor',
                      }}
                    />
                    {project.name}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ marginTop: '20px' }}>
              <label htmlFor="status-filter" style={{ fontSize: '14px', fontWeight: '500', marginBottom: '8px', display: 'block' }}>
                {t.projects.status.label}
              </label>
              <select
                id="status-filter"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as ProjectStatus | 'all')}
                className="form-control"
                style={{ maxWidth: '200px' }}
              >
                <option value="all">{t.projects.status.all}</option>
                <option value="active">{t.projects.status.active}</option>
                <option value="completed">{t.projects.status.completed}</option>
                <option value="paused">{t.projects.status.paused}</option>
              </select>
            </div>
            
          </div>
        )}

        <div className="btn-group">
          <button
            className="btn btn-primary"
            onClick={handleGenerateReport}
            disabled={isLoading || !isSelectionValid(selection)}
          >
            {isLoading ? t.common.loading : t.reports.generate}
          </button>
          {hasGenerated && (
            <>
              <button className="btn btn-success" onClick={() => handleExport('csv')} disabled={isOutdated}>
                {t.reports.exportCSV}
              </button>
              <button className="btn btn-success" onClick={() => handleExport('json')} disabled={isOutdated}>
                {t.reports.exportJSON}
              </button>
            </>
          )}
        </div>
        <div role="status">
          {isOutdated && (
            <p style={{ color: 'var(--text-secondary)', fontSize: '14px', margin: '12px 0 0' }}>
              {t.reports.reportOutdated}
            </p>
          )}
        </div>
      </div>

      {hasGenerated && (
        <>
          <div className="stats-grid">
            <div className="stat-card">
              <h3>{t.reports.totalHours}</h3>
              <div className="value">{formatNumber(getTotalHours(), 2)}</div>
            </div>
            {getTotalValue() !== undefined && (
              <div className="stat-card">
                <h3>{t.projects.totalValue}</h3>
                <div className="value">{formatCurrency(getTotalValue()!)}</div>
              </div>
            )}
          </div>

          {report.length === 0 ? (
            <div className="card">
              <div className="empty-state">
                <h3>{t.reports.noData}</h3>
                <p>{t.reports.noDataMessage}</p>
              </div>
            </div>
          ) : (
            report.map((projectReport) => (
              <div key={projectReport.project_id} className="card">
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '16px',
                  }}
                >
                  <div>
                    <h2>{projectReport.project_name}</h2>
                    {projectReport.client_name && (
                      <p style={{ color: 'var(--text-tertiary)', fontSize: '14px', marginTop: '4px' }}>
                        {t.projects.client}: {projectReport.client_name}
                      </p>
                    )}
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '24px', fontWeight: '600' }}>
                      {formatNumber(projectReport.total_hours, 2)}h
                    </div>
                    {projectReport.total_value !== undefined && (
                      <div style={{ color: 'var(--accent-green)', fontSize: '18px', marginTop: '4px' }}>
                        {formatCurrency(projectReport.total_value)}
                      </div>
                    )}
                  </div>
                </div>

                {projectReport.entries.length > 0 && (
                  <div className="table-container">
                    <table>
                      <thead>
                        <tr>
                          <th>{t.common.date}</th>
                          <th>{t.projects.start}</th>
                          <th>{t.projects.end}</th>
                          <th>{t.common.duration}</th>
                          <th>{t.common.description}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {projectReport.entries.map((entry) => (
                          <tr key={entry.id}>
                            <td>{formatDate(entry.date)}</td>
                            <td>{entry.start_time || '-'}</td>
                            <td>{entry.end_time || '-'}</td>
                            <td>{formatDuration(entry.duration_minutes)}</td>
                            <td>{entry.description || '-'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ))
          )}
        </>
      )}
    </div>
  );
};

export default Reports;
