const elements = {
  refreshButton: document.querySelector('#refresh-button'),
  clearFiltersButton: document.querySelector('#clear-filters-button'),
  stateFilter: document.querySelector('#state-filter'),
  searchFilter: document.querySelector('#search-filter'),
  listStatus: document.querySelector('#list-status'),
  tableBody: document.querySelector('#vps-table-body'),
  emptyState: document.querySelector('#empty-state'),
  detailsDialog: document.querySelector('#details-dialog'),
  detailsTitle: document.querySelector('#details-title'),
  detailsSummary: document.querySelector('#details-summary'),
  detailsJson: document.querySelector('#details-json'),
  reinstallDialog: document.querySelector('#reinstall-dialog'),
  reinstallForm: document.querySelector('#reinstall-form'),
  reinstallTitle: document.querySelector('#reinstall-title'),
  reinstallConfirm: document.querySelector('#reinstall-confirm'),
  reinstallSubmit: document.querySelector('#reinstall-submit'),
  imageList: document.querySelector('#image-list'),
  noticeRegion: document.querySelector('#notice-region')
};

const state = {
  vps: [],
  filteredVps: [],
  reinstallVpsId: null
};

function normalizeCollection(payload, key) {
  if (Array.isArray(payload)) {
    return payload;
  }

  if (payload && Array.isArray(payload[key])) {
    return payload[key];
  }

  if (payload && Array.isArray(payload.items)) {
    return payload.items;
  }

  if (payload && payload.data && Array.isArray(payload.data)) {
    return payload.data;
  }

  return [];
}

function getVpsId(vps) {
  return String(vps.id || vps.vpsId || vps.equipmentId || '');
}

function getVpsReference(vps) {
  return vps.reference || vps.hostname || vps.name || vps.displayName || '-';
}

function getVpsState(vps) {
  return vps.state || vps.status || '-';
}

function getVpsRegion(vps) {
  return vps.region || vps.location || vps.datacenter || '-';
}

function getVpsPackage(vps) {
  return vps.pack || vps.package || vps.type || vps.product || '-';
}

function compactSearchText(vps) {
  return [
    getVpsId(vps),
    getVpsReference(vps),
    getVpsState(vps),
    getVpsRegion(vps),
    getVpsPackage(vps),
    JSON.stringify(vps.ips || vps.ip || '')
  ].join(' ').toLowerCase();
}

async function api(path, options = {}) {
  const response = await fetch(path, {
    headers: {
      Accept: 'application/json',
      ...(options.body ? { 'Content-Type': 'application/json' } : {})
    },
    ...options
  });

  const text = await response.text();
  const payload = text ? JSON.parse(text) : null;

  if (!response.ok) {
    const details = payload && payload.details && payload.details.errorMessage
      ? ` ${payload.details.errorMessage}`
      : '';
    throw new Error((payload && payload.error ? payload.error : `Request failed with ${response.status}.`) + details);
  }

  return payload;
}

function setBusy(isBusy) {
  elements.refreshButton.disabled = isBusy;
  elements.clearFiltersButton.disabled = isBusy;
}

function showNotice(message, type = 'info') {
  const notice = document.createElement('div');
  notice.className = `notice notice-${type}`;
  notice.textContent = message;
  elements.noticeRegion.append(notice);

  window.setTimeout(() => {
    notice.remove();
  }, 5200);
}

function statusClass(status) {
  const normalized = String(status).toLowerCase();

  if (normalized === 'running') {
    return 'status-running';
  }

  if (normalized === 'stopped') {
    return 'status-stopped';
  }

  if (normalized.includes('ing')) {
    return 'status-progress';
  }

  return '';
}

function createCell(text, className) {
  const cell = document.createElement('td');
  cell.textContent = text;

  if (className) {
    cell.className = className;
  }

  return cell;
}

function createActionButton(label, action, id, variant = 'secondary') {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `button button-${variant}`;
  button.dataset.action = action;
  button.dataset.id = id;
  button.textContent = label;
  return button;
}

function renderTable() {
  elements.tableBody.replaceChildren();

  state.filteredVps.forEach((vps) => {
    const id = getVpsId(vps);
    const row = document.createElement('tr');

    row.append(createCell(id || '-', 'mono'));
    row.append(createCell(getVpsReference(vps)));

    const statusCell = document.createElement('td');
    const badge = document.createElement('span');
    badge.className = `status-badge ${statusClass(getVpsState(vps))}`;
    badge.textContent = getVpsState(vps);
    statusCell.append(badge);
    row.append(statusCell);

    row.append(createCell(getVpsRegion(vps)));
    row.append(createCell(getVpsPackage(vps)));

    const actionCell = document.createElement('td');
    const actions = document.createElement('div');
    actions.className = 'row-actions';
    actions.append(
      createActionButton('Details', 'details', id),
      createActionButton('Start', 'start', id),
      createActionButton('Stop', 'stop', id),
      createActionButton('Reboot', 'reboot', id),
      createActionButton('Reinstall', 'reinstall', id, 'danger')
    );
    actionCell.append(actions);
    row.append(actionCell);

    elements.tableBody.append(row);
  });

  elements.emptyState.hidden = state.filteredVps.length > 0;
  elements.listStatus.textContent = `${state.filteredVps.length} of ${state.vps.length} instances shown`;
}

function applyFilters() {
  const stateValue = elements.stateFilter.value;
  const query = elements.searchFilter.value.trim().toLowerCase();

  state.filteredVps = state.vps.filter((vps) => {
    const matchesState = !stateValue || getVpsState(vps) === stateValue;
    const matchesQuery = !query || compactSearchText(vps).includes(query);
    return matchesState && matchesQuery;
  });

  renderTable();
}

async function loadVps() {
  setBusy(true);
  elements.listStatus.textContent = 'Loading instances...';
  elements.emptyState.hidden = true;

  try {
    const payload = await api('/api/vps?limit=100');
    state.vps = normalizeCollection(payload, 'vps');
    applyFilters();
  } catch (error) {
    state.vps = [];
    state.filteredVps = [];
    renderTable();
    elements.listStatus.textContent = 'Unable to load instances';
    showNotice(error.message, 'error');
  } finally {
    setBusy(false);
  }
}

function renderDetailsSummary(details) {
  const summary = [
    ['ID', getVpsId(details)],
    ['Reference', getVpsReference(details)],
    ['Status', getVpsState(details)],
    ['Region', getVpsRegion(details)],
    ['Package', getVpsPackage(details)],
    ['IP', Array.isArray(details.ips) ? details.ips.map((ip) => ip.ip || ip.address || ip).join(', ') : details.ip || '-']
  ];

  elements.detailsSummary.replaceChildren();

  summary.forEach(([label, value]) => {
    const item = document.createElement('div');
    item.className = 'detail-item';

    const labelNode = document.createElement('span');
    labelNode.textContent = label;

    const valueNode = document.createElement('strong');
    valueNode.textContent = value || '-';

    item.append(labelNode, valueNode);
    elements.detailsSummary.append(item);
  });
}

async function showDetails(id) {
  elements.detailsTitle.textContent = id;
  elements.detailsSummary.replaceChildren();
  elements.detailsJson.textContent = 'Loading...';
  elements.detailsDialog.showModal();

  try {
    const details = await api(`/api/vps/${encodeURIComponent(id)}`);
    renderDetailsSummary(details);
    elements.detailsJson.textContent = JSON.stringify(details, null, 2);
  } catch (error) {
    elements.detailsJson.textContent = error.message;
    showNotice(error.message, 'error');
  }
}

async function sendAction(id, action) {
  const requiresConfirm = action !== 'start';

  if (requiresConfirm && !window.confirm(`Send ${action} request to VPS ${id}?`)) {
    return;
  }

  try {
    const payload = await api(`/api/vps/${encodeURIComponent(id)}/${action}`, {
      method: 'POST'
    });
    showNotice(payload.message || `${action} request accepted.`, 'success');
    await loadVps();
  } catch (error) {
    showNotice(error.message, 'error');
  }
}

function normalizeImages(payload) {
  return normalizeCollection(payload, 'images');
}

function renderImages(images) {
  elements.imageList.replaceChildren();

  if (!images.length) {
    const empty = document.createElement('p');
    empty.className = 'empty-state';
    empty.textContent = 'No reinstall images are available for this VPS.';
    elements.imageList.append(empty);
    return;
  }

  images.forEach((image, index) => {
    const imageId = image.id || image.imageId;
    const label = document.createElement('label');
    label.className = 'image-option';

    const radio = document.createElement('input');
    radio.type = 'radio';
    radio.name = 'imageId';
    radio.value = imageId;
    radio.required = true;
    radio.checked = index === 0;

    const body = document.createElement('span');
    const name = document.createElement('strong');
    name.textContent = image.name || imageId;

    const meta = document.createElement('span');
    meta.className = 'image-meta';
    meta.textContent = [
      image.version,
      image.family,
      image.flavour,
      image.architecture
    ].filter(Boolean).join(' | ') || imageId;

    body.append(name, meta);
    label.append(radio, body);
    elements.imageList.append(label);
  });
}

function updateReinstallSubmit() {
  const hasImage = Boolean(elements.reinstallForm.querySelector('input[name="imageId"]:checked'));
  elements.reinstallSubmit.disabled = !hasImage || !elements.reinstallConfirm.checked;
}

async function openReinstall(id) {
  state.reinstallVpsId = id;
  elements.reinstallTitle.textContent = `Reinstall ${id}`;
  elements.reinstallConfirm.checked = false;
  elements.reinstallSubmit.disabled = true;
  elements.imageList.textContent = 'Loading images...';
  elements.reinstallDialog.showModal();

  try {
    const payload = await api(`/api/vps/${encodeURIComponent(id)}/images?limit=100&standard=true`);
    renderImages(normalizeImages(payload));
    updateReinstallSubmit();
  } catch (error) {
    elements.imageList.textContent = error.message;
    showNotice(error.message, 'error');
  }
}

async function submitReinstall(event) {
  event.preventDefault();

  const image = elements.reinstallForm.querySelector('input[name="imageId"]:checked');

  if (!state.reinstallVpsId || !image || !elements.reinstallConfirm.checked) {
    updateReinstallSubmit();
    return;
  }

  elements.reinstallSubmit.disabled = true;

  try {
    const payload = await api(`/api/vps/${encodeURIComponent(state.reinstallVpsId)}/reinstall`, {
      method: 'POST',
      body: JSON.stringify({ imageId: image.value })
    });
    elements.reinstallDialog.close();
    showNotice(payload.message || 'Reinstall request accepted.', 'success');
    await loadVps();
  } catch (error) {
    showNotice(error.message, 'error');
    updateReinstallSubmit();
  }
}

elements.refreshButton.addEventListener('click', loadVps);
elements.clearFiltersButton.addEventListener('click', () => {
  elements.stateFilter.value = '';
  elements.searchFilter.value = '';
  applyFilters();
});
elements.stateFilter.addEventListener('change', applyFilters);
elements.searchFilter.addEventListener('input', applyFilters);
elements.reinstallConfirm.addEventListener('change', updateReinstallSubmit);
elements.reinstallForm.addEventListener('change', updateReinstallSubmit);
elements.reinstallForm.addEventListener('submit', submitReinstall);

document.addEventListener('click', (event) => {
  const closeButton = event.target.closest('[data-close-dialog]');

  if (closeButton) {
    closeButton.closest('dialog').close();
  }
});

elements.tableBody.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-action]');

  if (!button) {
    return;
  }

  const { action, id } = button.dataset;

  if (!id) {
    showNotice('This VPS does not include an ID.', 'error');
    return;
  }

  if (action === 'details') {
    showDetails(id);
    return;
  }

  if (action === 'reinstall') {
    openReinstall(id);
    return;
  }

  sendAction(id, action);
});

loadVps();
