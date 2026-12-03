import { useEffect, useState } from "react";

const STATUS_STYLES = {
  TODO: "bg-slate-100 text-slate-700 ring-slate-300",
  IN_PROGRESS: "bg-amber-50 text-amber-700 ring-amber-300",
  DONE: "bg-emerald-50 text-emerald-700 ring-emerald-300",
};

const STATUS_LABELS = {
  TODO: "To Do",
  IN_PROGRESS: "In Progress",
  DONE: "Done",
};

const PRIORITY_STYLES = {
  LOW: "bg-sky-50 text-sky-700 ring-sky-200",
  MEDIUM: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  HIGH: "bg-rose-50 text-rose-700 ring-rose-200",
};

function Badge({ className, children }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${className}`}
    >
      {children}
    </span>
  );
}

const EMPTY_FORM = {
  project: "",
  title: "",
  description: "",
  status: "TODO",
  priority: "MEDIUM",
  attachment: null,
};

export default function App() {
  const [search, setSearch] = useState("");
  const [issues, setIssues] = useState([]);
  const [projects, setProjects] = useState([]);
  const [selectedIssue, setSelectedIssue] = useState(null);

  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  // Create / Edit Issue modal state
  const [showIssueModal, setShowIssueModal] = useState(false);
  const [editingIssueId, setEditingIssueId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  // Quick Create Project modal state
  const [showProjectModal, setShowProjectModal] = useState(false);
  const [projectForm, setProjectForm] = useState({ name: "", description: "" });

  async function fetchProjects() {
    try {
      const res = await fetch("/api/projects/");
      if (res.ok) {
        const data = await res.json();
        setProjects(data);
      }
    } catch {
      // Handled when user tries to create an issue or via main error banner.
    }
  }

  useEffect(() => {
    fetchProjects();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams();
        if (search.trim()) {
          params.set("search", search.trim());
        }
        const query = params.toString();
        const url = query ? `/api/issues/?${query}` : "/api/issues/";
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) {
          throw new Error(`Request failed with status ${res.status}`);
        }
        const data = await res.json();
        setIssues(data);
      } catch (err) {
        if (err.name !== "AbortError") {
          setError(
            "Could not load issues. Make sure the Django server is running."
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [search]);

  async function handleSelectIssue(issue) {
    setSelectedIssue(issue);
    setDetailLoading(true);
    try {
      const res = await fetch(`/api/issues/${issue.id}/`);
      if (res.ok) {
        const fresh = await res.json();
        setSelectedIssue(fresh);
      }
    } catch {
      // Keep the already-loaded issue summary if detail refresh fails.
    } finally {
      setDetailLoading(false);
    }
  }

  function openCreateModal() {
    setEditingIssueId(null);
    setForm({
      ...EMPTY_FORM,
      project: projects[0]?.id ? String(projects[0].id) : "",
    });
    setShowIssueModal(true);
  }

  function openEditModal(issue) {
    setEditingIssueId(issue.id);
    setForm({
      project: String(issue.project),
      title: issue.title,
      description: issue.description || "",
      status: issue.status,
      priority: issue.priority,
      attachment: null,
    });
    setShowIssueModal(true);
  }

  async function handleSaveIssue(e) {
    e.preventDefault();
    if (!form.project || !form.title.trim()) {
      setError("Please select a project and enter a title.");
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      const payload = new FormData();
      payload.append("project", form.project);
      payload.append("title", form.title.trim());
      payload.append("description", form.description);
      payload.append("status", form.status);
      payload.append("priority", form.priority);
      if (form.attachment) {
        payload.append("attachment", form.attachment);
      }

      const isEdit = editingIssueId !== null;
      const url = isEdit ? `/api/issues/${editingIssueId}/` : "/api/issues/";
      const method = isEdit ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        body: payload,
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(JSON.stringify(errData) || `Failed (${res.status})`);
      }

      const saved = await res.json();
      if (isEdit) {
        setIssues((prev) => prev.map((i) => (i.id === saved.id ? saved : i)));
      } else {
        setIssues((prev) => [saved, ...prev]);
      }
      setSelectedIssue(saved);
      setShowIssueModal(false);
    } catch (err) {
      setError(`Could not save issue: ${err.message}`);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteIssue(issueId) {
    if (!window.confirm("Delete this issue? This action cannot be undone.")) {
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const res = await fetch(`/api/issues/${issueId}/`, {
        method: "DELETE",
      });
      if (!res.ok) {
        throw new Error(`Delete failed with status ${res.status}`);
      }
      setIssues((prev) => prev.filter((i) => i.id !== issueId));
      setSelectedIssue(null);
    } catch (err) {
      setError(`Could not delete issue: ${err.message}`);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateProject(e) {
    e.preventDefault();
    if (!projectForm.name.trim()) return;

    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/projects/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: projectForm.name.trim(),
          description: projectForm.description,
        }),
      });
      if (!res.ok) {
        throw new Error(`Failed to create project (${res.status})`);
      }
      const created = await res.json();
      setProjects((prev) => [...prev, created]);
      setProjectForm({ name: "", description: "" });
      setShowProjectModal(false);
      if (showIssueModal) {
        setForm((prev) => ({ ...prev, project: String(created.id) }));
      }
    } catch (err) {
      setError(`Could not create project: ${err.message}`);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              Issue Tracker
            </h1>
            <p className="text-sm text-slate-500">
              Search, create, edit, and manage issues.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative w-full sm:w-64">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search issues by title..."
                aria-label="Search issues by title"
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-3.5 pr-12 text-sm text-slate-900 placeholder-slate-400 shadow-xs focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded px-1 text-xs font-medium text-slate-400 hover:text-slate-700"
                >
                  Clear
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowProjectModal(true)}
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-xs hover:bg-slate-50"
            >
              + New Project
            </button>

            <button
              type="button"
              onClick={openCreateModal}
              className="rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white shadow-xs hover:bg-indigo-700"
            >
              + New Issue
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        {error && (
          <div className="mb-4 flex items-center justify-between rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError("")}
              className="ml-4 text-xs font-medium text-rose-600 hover:text-rose-800"
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Issue List */}
          <section className="lg:col-span-5">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Issues ({issues.length})
              </h2>
              {loading && (
                <span className="text-xs text-slate-400">Searching...</span>
              )}
            </div>

            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
              {loading && issues.length === 0 ? (
                <div className="p-6 text-center text-sm text-slate-500">
                  Loading issues...
                </div>
              ) : issues.length === 0 ? (
                <div className="p-6 text-center text-sm text-slate-500">
                  No issues found{search.trim() ? ` for "${search.trim()}"` : ""}.
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {issues.map((issue) => {
                    const isSelected = selectedIssue?.id === issue.id;
                    return (
                      <li key={issue.id}>
                        <button
                          type="button"
                          onClick={() => handleSelectIssue(issue)}
                          className={`w-full px-4 py-3.5 text-left transition-colors hover:bg-slate-50 ${
                            isSelected ? "bg-indigo-50/60" : ""
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm font-medium text-slate-900">
                              {issue.title}
                            </p>
                            <span className="shrink-0 text-xs text-slate-400">
                              #{issue.id}
                            </span>
                          </div>
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            {issue.project_name && (
                              <span className="text-xs font-medium text-slate-500">
                                {issue.project_name}
                              </span>
                            )}
                            <Badge
                              className={
                                STATUS_STYLES[issue.status] ||
                                "bg-slate-100 text-slate-700 ring-slate-300"
                              }
                            >
                              {STATUS_LABELS[issue.status] || issue.status}
                            </Badge>
                            <Badge
                              className={
                                PRIORITY_STYLES[issue.priority] ||
                                "bg-slate-100 text-slate-700 ring-slate-300"
                              }
                            >
                              {issue.priority}
                            </Badge>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </section>

          {/* Issue Details */}
          <section className="lg:col-span-7">
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Issue Details
            </h2>

            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
              {!selectedIssue ? (
                <div className="py-12 text-center text-sm text-slate-400">
                  Click an issue from the list to view, edit, or delete it.
                </div>
              ) : (
                <div className="space-y-5">
                  <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span>#{selectedIssue.id}</span>
                        {selectedIssue.project_name && (
                          <>
                            <span>•</span>
                            <span className="font-medium text-slate-700">
                              {selectedIssue.project_name}
                            </span>
                          </>
                        )}
                        {detailLoading && (
                          <span className="text-slate-400">(refreshing...)</span>
                        )}
                      </div>
                      <h3 className="mt-1 text-lg font-semibold text-slate-900">
                        {selectedIssue.title}
                      </h3>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEditModal(selectedIssue)}
                        disabled={submitting}
                        className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteIssue(selectedIssue.id)}
                        disabled={submitting}
                        className="rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                      >
                        Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedIssue(null)}
                        className="rounded-md px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                      >
                        Close
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-6">
                    <div>
                      <span className="block text-xs font-medium text-slate-400">
                        Status
                      </span>
                      <div className="mt-1">
                        <Badge
                          className={
                            STATUS_STYLES[selectedIssue.status] ||
                            "bg-slate-100 text-slate-700 ring-slate-300"
                          }
                        >
                          {STATUS_LABELS[selectedIssue.status] ||
                            selectedIssue.status}
                        </Badge>
                      </div>
                    </div>

                    <div>
                      <span className="block text-xs font-medium text-slate-400">
                        Priority
                      </span>
                      <div className="mt-1">
                        <Badge
                          className={
                            PRIORITY_STYLES[selectedIssue.priority] ||
                            "bg-slate-100 text-slate-700 ring-slate-300"
                          }
                        >
                          {selectedIssue.priority}
                        </Badge>
                      </div>
                    </div>

                    <div>
                      <span className="block text-xs font-medium text-slate-400">
                        Created
                      </span>
                      <p className="mt-1 text-sm text-slate-700">
                        {selectedIssue.created_at
                          ? new Date(selectedIssue.created_at).toLocaleString()
                          : "—"}
                      </p>
                    </div>
                  </div>

                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Description
                    </h4>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                      {selectedIssue.description || "No description provided."}
                    </p>
                  </div>

                  {selectedIssue.attachment && (
                    <div>
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                        Attachment
                      </h4>
                      <a
                        href={selectedIssue.attachment}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-medium text-indigo-600 hover:bg-slate-100"
                      >
                        View attachment
                      </a>
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>
        </div>
      </main>

      {/* Create / Edit Issue Modal */}
      {showIssueModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-lg">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900">
                {editingIssueId ? `Edit Issue #${editingIssueId}` : "New Issue"}
              </h2>
              <button
                type="button"
                onClick={() => setShowIssueModal(false)}
                className="text-sm text-slate-400 hover:text-slate-600"
              >
                Close
              </button>
            </div>

            {projects.length === 0 ? (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                <p>You need at least one project before creating an issue.</p>
                <button
                  type="button"
                  onClick={() => setShowProjectModal(true)}
                  className="mt-3 rounded-md bg-amber-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-700"
                >
                  + Create Project
                </button>
              </div>
            ) : (
              <form onSubmit={handleSaveIssue} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Project
                  </label>
                  <select
                    value={form.project}
                    onChange={(e) =>
                      setForm({ ...form, project: e.target.value })
                    }
                    required
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="" disabled>
                      Select a project
                    </option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Title
                  </label>
                  <input
                    type="text"
                    value={form.title}
                    onChange={(e) =>
                      setForm({ ...form, title: e.target.value })
                    }
                    required
                    placeholder="Short summary of the issue"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Description
                  </label>
                  <textarea
                    rows={3}
                    value={form.description}
                    onChange={(e) =>
                      setForm({ ...form, description: e.target.value })
                    }
                    placeholder="Details, steps to reproduce..."
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Status
                    </label>
                    <select
                      value={form.status}
                      onChange={(e) =>
                        setForm({ ...form, status: e.target.value })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                    >
                      <option value="TODO">To Do</option>
                      <option value="IN_PROGRESS">In Progress</option>
                      <option value="DONE">Done</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Priority
                    </label>
                    <select
                      value={form.priority}
                      onChange={(e) =>
                        setForm({ ...form, priority: e.target.value })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                    >
                      <option value="LOW">Low</option>
                      <option value="MEDIUM">Medium</option>
                      <option value="HIGH">High</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Attachment (optional)
                  </label>
                  <input
                    type="file"
                    onChange={(e) =>
                      setForm({
                        ...form,
                        attachment: e.target.files?.[0] || null,
                      })
                    }
                    className="mt-1 block w-full text-xs text-slate-500 file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-slate-700 hover:file:bg-slate-200"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowIssueModal(false)}
                    className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                  >
                    {submitting
                      ? "Saving..."
                      : editingIssueId
                        ? "Save Changes"
                        : "Create Issue"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Create Project Modal */}
      {showProjectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-lg">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900">
                New Project
              </h2>
              <button
                type="button"
                onClick={() => setShowProjectModal(false)}
                className="text-sm text-slate-400 hover:text-slate-600"
              >
                Close
              </button>
            </div>

            <form onSubmit={handleCreateProject} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Project Name
                </label>
                <input
                  type="text"
                  value={projectForm.name}
                  onChange={(e) =>
                    setProjectForm({ ...projectForm, name: e.target.value })
                  }
                  required
                  placeholder="e.g. Core Platform"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={projectForm.description}
                  onChange={(e) =>
                    setProjectForm({
                      ...projectForm,
                      description: e.target.value,
                    })
                  }
                  placeholder="Optional description"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowProjectModal(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {submitting ? "Creating..." : "Create Project"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
