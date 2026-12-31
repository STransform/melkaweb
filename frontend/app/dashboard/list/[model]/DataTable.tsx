'use client';
import { useState } from 'react';
import Link from 'next/link';

type Item = { id: number; [key: string]: unknown };

function formatDate(value: unknown): string {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  const parsed = new Date(raw.replace(' ', 'T'));
  if (Number.isNaN(parsed.getTime())) return raw;
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function StatusBadge({ value }: { value: unknown }) {
  const status = String(value ?? '');
  const isPublished = status === 'Published';
  return (
    <span
      className={`badge rounded-pill ${isPublished ? 'bg-success-transparent text-success' : 'bg-warning-transparent text-warning'}`}
      style={{
        fontSize: '0.78rem',
        padding: '0.4em 0.75em',
        backgroundColor: isPublished ? '#dcfce7' : '#fef3c7',
        color: isPublished ? '#166534' : '#92400e',
        fontWeight: 600,
      }}
    >
      {isPublished ? 'Published' : status === 'Hold' ? 'Draft' : status}
    </span>
  );
}

export default function DataTable({
  model,
  title,
  fields,
  initialItems,
  csrfToken,
}: {
  model: string;
  title: string;
  fields: string[];
  initialItems: Item[];
  csrfToken?: string;
}) {
  const [items, setItems] = useState(initialItems);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'Published' | 'Hold'>('ALL');
  const [deleting, setDeleting] = useState<number | null>(null);

  const isBlog = model === 'Blog';
  const rows = items.filter((item) => {
    const matchesStatus =
      !isBlog || statusFilter === 'ALL' || String(item.published_status ?? '') === statusFilter;
    const matchesSearch =
      !search ||
      fields.some((field) => String(item[field] ?? '').toLowerCase().includes(search.toLowerCase()));
    return matchesStatus && matchesSearch;
  });

  async function remove(id: number) {
    if (!confirm(`Are you sure you want to delete this ${title}?`)) return;
    setDeleting(id);
    try {
      let token = csrfToken || '';
      try {
        const csrfRes = await fetch('/api/frontend/csrf/', {
          cache: 'no-store',
          credentials: 'same-origin',
        });
        if (csrfRes.ok) {
          const csrfData = await csrfRes.json();
          if (csrfData.csrfToken) token = csrfData.csrfToken;
        }
      } catch {
        // Fall back to initial csrfToken if refresh fails.
      }
      const response = await fetch(`/api/frontend/admin/${model}/${id}/`, {
        method: 'DELETE',
        credentials: 'same-origin',
        headers: { 'X-CSRFToken': token },
      });
      if (response.ok) setItems((value) => value.filter((item) => item.id !== id));
      else alert('Unable to delete this record.');
    } finally {
      setDeleting(null);
    }
  }

  return (
    <div className="row">
      <div className="col-xl-12">
        <div className="card custom-card">
          <div className="card-header d-flex flex-wrap align-items-center justify-content-between gap-2">
            <div>
              <div className="card-title mb-0">
                List of {title}s <span className="text-muted fw-normal fs-13">({rows.length})</span>
              </div>
            </div>
            <Link className="btn btn-primary" href={`/dashboard/create/${model}/`}>
              + Add New
            </Link>
          </div>

          <div className="card-body">
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
              {isBlog ? (
                <div className="btn-group" role="group" aria-label="Filter blogs by status">
                  {(
                    [
                      ['ALL', 'All'],
                      ['Published', 'Published'],
                      ['Hold', 'Drafts'],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      className={`btn btn-sm ${statusFilter === key ? 'btn-primary' : 'btn-outline-light text-dark'}`}
                      onClick={() => setStatusFilter(key)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              ) : (
                <div />
              )}
              <input
                className="form-control"
                style={{ maxWidth: 280 }}
                placeholder={`Search ${title.toLowerCase()}s...`}
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>

            {isBlog ? (
              <>
                {/* Desktop / Tablet compact table (no horizontal overflow) */}
                <div className="table-responsive d-none d-md-block">
                  <table className="table table-hover align-middle mb-0">
                    <thead className="table-light">
                      <tr>
                        <th style={{ width: 48 }}>#</th>
                        <th>Title &amp; Details</th>
                        <th style={{ width: 120 }}>Status</th>
                        <th style={{ width: 170 }}>Engagement</th>
                        <th style={{ width: 130 }} className="text-end">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.length ? (
                        rows.map((item, index) => (
                          <tr key={item.id}>
                            <td className="text-muted">{index + 1}</td>
                            <td style={{ whiteSpace: 'normal', minWidth: 240 }}>
                              <Link
                                href={`/dashboard/change/Blog/${item.id}/`}
                                className="fw-semibold text-dark text-decoration-none d-block mb-1"
                              >
                                {String(item.title ?? '')}
                              </Link>
                              <div className="text-muted fs-12 d-flex flex-wrap gap-2">
                                {Boolean(item.blog_category) && (
                                  <span className="badge bg-light text-dark border">
                                    {String(item.blog_category)}
                                  </span>
                                )}
                                {Boolean(item.created_by) && <span>By {String(item.created_by)}</span>}
                                {Boolean(item.created_date) && (
                                  <span>· {formatDate(item.created_date)}</span>
                                )}
                              </div>
                            </td>
                            <td>
                              <StatusBadge value={item.published_status} />
                            </td>
                            <td className="fs-12 text-muted">
                              <span title="Views" className="me-2">
                                👁 {String(item.view_count ?? 0)}
                              </span>
                              <span title="Likes" className="me-2">
                                ♡ {String(item.like_count ?? 0)}
                              </span>
                              <span title="Engaged reads">⚡ {String(item.engaged_count ?? 0)}</span>
                            </td>
                            <td className="text-end text-nowrap">
                              <Link
                                href={`/dashboard/change/Blog/${item.id}/`}
                                className="btn btn-sm btn-outline-primary me-2"
                                aria-label={`Edit ${String(item.title ?? title)}`}
                              >
                                Edit
                              </Link>
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-danger"
                                aria-label={`Delete ${String(item.title ?? title)}`}
                                disabled={deleting === item.id}
                                onClick={() => remove(item.id)}
                              >
                                {deleting === item.id ? '…' : 'Delete'}
                              </button>
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={5} className="text-center py-4 text-muted">
                            No blogs match your current filter.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Mobile card view */}
                <div className="d-md-none d-flex flex-column gap-3">
                  {rows.length ? (
                    rows.map((item) => (
                      <div key={item.id} className="border rounded-3 p-3 bg-white shadow-sm">
                        <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                          <Link
                            href={`/dashboard/change/Blog/${item.id}/`}
                            className="fw-semibold text-dark text-decoration-none"
                          >
                            {String(item.title ?? '')}
                          </Link>
                          <StatusBadge value={item.published_status} />
                        </div>
                        <div className="text-muted fs-12 mb-3 d-flex flex-wrap gap-2">
                          {Boolean(item.blog_category) && <span>{String(item.blog_category)}</span>}
                          {Boolean(item.created_date) && <span>· {formatDate(item.created_date)}</span>}
                          <span>· 👁 {String(item.view_count ?? 0)}</span>
                          <span>· ♡ {String(item.like_count ?? 0)}</span>
                        </div>
                        <div className="d-flex gap-2">
                          <Link
                            href={`/dashboard/change/Blog/${item.id}/`}
                            className="btn btn-sm btn-outline-primary flex-fill"
                          >
                            Edit
                          </Link>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-danger"
                            disabled={deleting === item.id}
                            onClick={() => remove(item.id)}
                          >
                            {deleting === item.id ? 'Deleting…' : 'Delete'}
                          </button>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-4 text-muted">No blogs match your current filter.</div>
                  )}
                </div>
              </>
            ) : (
              <div className="table-responsive col-12 mt-2">
                <table className="table table-bordered table-hover align-middle w-100">
                  <thead className="table-light">
                    <tr>
                      <th style={{ width: 48 }}>#</th>
                      {fields.map((field) => (
                        <th key={field}>{field.replaceAll('_', ' ')}</th>
                      ))}
                      <th style={{ width: 110 }} className="text-end">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.length ? (
                      rows.map((item, index) => (
                        <tr key={item.id}>
                          <td className="text-muted">{index + 1}</td>
                          {fields.map((field) => (
                            <td key={field} style={{ whiteSpace: 'normal', maxWidth: 320 }}>
                              {/date|created_at|updated_at/i.test(field)
                                ? formatDate(item[field])
                                : String(item[field] ?? '')}
                            </td>
                          ))}
                          <td className="text-end text-nowrap">
                            <Link
                              href={`/dashboard/change/${model}/${item.id}/`}
                              aria-label={`Edit ${title}`}
                              className="me-3"
                            >
                              <i className="bx bx-edit" />
                            </Link>
                            <button
                              type="button"
                              className="btn btn-link p-0"
                              aria-label={`Delete ${title}`}
                              disabled={deleting === item.id}
                              onClick={() => remove(item.id)}
                            >
                              <i className="bx bx-trash" style={{ color: 'red' }} />
                            </button>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={fields.length + 2} className="text-center py-4 text-muted">
                          No data available in table
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
