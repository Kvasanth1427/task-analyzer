/* frontend/script.js
   Drop-in script for the Monochrome Pro UI.
   - Uses full backend URL (http://127.0.0.1:8000)
   - Handles single-task form + bulk JSON
   - Renders results to #results and updates counters
   - Good error handling and console logs for debugging
*/

(() => {
  const API_URL = 'http://127.0.0.1:8000/api/tasks/analyze/';

  // Elements
  const form = document.getElementById('task-form');
  const bulkInput = document.getElementById('bulk-input');
  const analyzeBtn = document.getElementById('analyze');
  const resultsEl = document.getElementById('results');
  const strategySel = document.getElementById('strategy');

  // Keep tasks array in memory
  let tasks = [];

  // Utility: show a small inline error message in the results area
  function showError(message) {
    console.error('Task Analyzer error:', message);
    resultsEl.innerHTML = `
      <div class="empty-card" role="alert">
        <strong>Error</strong>
        <p class="muted">${message}</p>
      </div>
    `;
    resultsEl.classList.remove('loaded');
    // update counts to zero
    updateCounts([]);
  }

  // UI: update counts using the helper if present or update DOM directly
  function updateCountsLocal(arr) {
    const high = arr.filter(t => t.priority_label && t.priority_label.toLowerCase() === 'high').length;
    const med  = arr.filter(t => t.priority_label && t.priority_label.toLowerCase() === 'medium').length;
    const low  = arr.filter(t => t.priority_label && t.priority_label.toLowerCase() === 'low').length;
    const el = id => document.getElementById(id);
    if (el('high-count')) el('high-count').textContent = high;
    if (el('medium-count')) el('medium-count').textContent = med;
    if (el('low-count')) el('low-count').textContent = low;
  }

  // If page provided a helper use it, otherwise use local
  const updateCounts = (window._uiHelpers && typeof window._uiHelpers.updateCounts === 'function')
    ? window._uiHelpers.updateCounts
    : updateCountsLocal;

  // Render tasks array returned from backend
  function renderTasks(arr) {
    if (!arr || arr.length === 0) {
      resultsEl.innerHTML = `<div class="empty-card"><strong>No tasks analyzed yet</strong><p class="muted">Add tasks and click Analyze.</p></div>`;
      resultsEl.classList.remove('loaded');
      updateCounts([]);
      return;
    }

    resultsEl.classList.add('loaded');
    resultsEl.innerHTML = '';
    arr.forEach(t => {
      const card = document.createElement('div');
      card.className = 'task';
      if (t.priority_label) card.classList.add(t.priority_label.toLowerCase());

      const left = document.createElement('div');
      left.innerHTML = `
        <strong>${escapeHtml(t.title || t.id)}</strong>
        <small>Due: ${t.due_date || 'N/A'} · Effort: ${t.estimated_hours || 'N/A'}h · Importance: ${t.importance || 'N/A'}</small>
        <p>${escapeHtml(t.explanation || '')}</p>
      `;

      const meta = document.createElement('div');
      meta.className = 'task-meta';
      meta.innerHTML = `
        <div class="badge">${escapeHtml(t.priority_label || 'N/A')}</div>
        <div class="score">Score: ${typeof t.score === 'number' ? t.score.toFixed(3) : 'N/A'}</div>
      `;

      card.appendChild(left);
      card.appendChild(meta);
      resultsEl.appendChild(card);
    });

    updateCounts(arr);
  }

  // Basic HTML escape to avoid injection when rendering
  function escapeHtml(str) {
    if (!str && str !== 0) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  // Add a single task from the form
  form && form.addEventListener('submit', (e) => {
    e.preventDefault();
    try {
      const formData = new FormData(form);
      const title = formData.get('title')?.trim();
      if (!title) {
        alert('Please enter a title');
        return;
      }
      const due_date = formData.get('due_date') || null;
      const estimated_hours = parseFloat(formData.get('estimated_hours')) || 1;
      const importance = parseInt(formData.get('importance')) || 5;
      const depsRaw = formData.get('dependencies') || '';
      const dependencies = depsRaw.split(',').map(s => s.trim()).filter(Boolean);

      const id = `local-${Date.now()}`;
      const t = { id, title, due_date, estimated_hours, importance, dependencies };
      tasks.push(t);
      // Keep UI showing newly added task list (no analyze yet)
      renderTasks(tasks.map(tt => ({ ...tt, score: 0, priority_label: 'Low', explanation: '' })));
      form.reset();
    } catch (err) {
      showError('Failed to add task: ' + err.message);
    }
  });

  // Parse bulk JSON into tasks
  function addBulkJSON() {
    if (!bulkInput) return;
    const val = bulkInput.value && bulkInput.value.trim();
    if (!val) return; // nothing to do
    try {
      const parsed = JSON.parse(val);
      if (!Array.isArray(parsed)) {
        showError('Bulk input must be a JSON array of task objects.');
        return false;
      }
      // ensure ids exist
      parsed.forEach((t, i) => {
        if (!t.id) t.id = `bulk-${i}-${Date.now()}`;
        // coerce fields to the expected types (light sanitization)
        t.estimated_hours = Number(t.estimated_hours || 1);
        t.importance = Number(t.importance || 5);
        t.dependencies = Array.isArray(t.dependencies) ? t.dependencies : (t.dependencies ? String(t.dependencies).split(',').map(s=>s.trim()).filter(Boolean) : []);
      });
      tasks = tasks.concat(parsed);
      return true;
    } catch (err) {
      showError('Invalid JSON in bulk input: ' + err.message);
      return false;
    }
  }

  // Main analyze function: POST to API_URL
  async function analyze() {
    // ensure backend is reachable by simple check
    if (!API_URL) {
      showError('API URL is not set.');
      return;
    }

    // incorporate bulk JSON if present
    if (bulkInput && bulkInput.value && bulkInput.value.trim()) {
      const ok = addBulkJSON();
      if (!ok) return;
    }

    if (!tasks || tasks.length === 0) {
      showError('No tasks to analyze. Add tasks or paste bulk JSON.');
      return;
    }

    // build payload
    const payload = { tasks, strategy: strategySel ? strategySel.value : 'smart' };

    // send POST
    try {
      console.log('Sending payload to', API_URL, payload);
      const resp = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!resp.ok) {
        const txt = await resp.text();
        console.error('Backend returned non-OK response:', resp.status, txt);
        showError(`Server error ${resp.status}: ${txt || resp.statusText}`);
        return;
      }

      const data = await resp.json();
      if (!data || !Array.isArray(data.tasks)) {
        console.warn('Unexpected response format', data);
        showError('Unexpected response from server. Open console to inspect.');
        console.log('Response body:', data);
        return;
      }

      // Replace tasks with returned (scored) tasks and render
      tasks = data.tasks; // update local copy with server annotations
      renderTasks(tasks);
      console.log('Analysis complete. Tasks:', tasks);
    } catch (err) {
      console.error('Network or fetch error:', err);
      showError('Failed to reach server. Is the backend running and CORS allowed? (See console for details.)');
    }
  }

  // Bind analyze button
  analyzeBtn && analyzeBtn.addEventListener('click', analyze);

  // If user presses Ctrl+Enter in bulk input, analyze
  if (bulkInput) {
    bulkInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        analyze();
      }
    });
  }

  // simple init: clear results area
  renderTasks([]);
  console.log('Task Analyzer script loaded. API_URL =', API_URL);

})();

