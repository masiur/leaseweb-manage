const DEFAULT_BASE_URL = 'https://api.leaseweb.com/publicCloud/v1/';

class LeasewebApiError extends Error {
  constructor(status, message, details = null) {
    super(message);
    this.name = 'LeasewebApiError';
    this.status = status;
    this.details = details;
  }
}

function getBaseUrl() {
  const rawBaseUrl = process.env.LEASEWEB_API_BASE_URL || DEFAULT_BASE_URL;
  return rawBaseUrl.endsWith('/') ? rawBaseUrl : `${rawBaseUrl}/`;
}

function getApiKey() {
  const apiKey = process.env.LEASEWEB_API_KEY;

  if (!apiKey) {
    throw new LeasewebApiError(
      500,
      'LEASEWEB_API_KEY is not configured.',
      { hint: 'Create a .env file from .env.example and restart the server.' }
    );
  }

  return apiKey;
}

function appendQueryParams(url, query = {}) {
  Object.entries(query).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') {
      return;
    }

    if (Array.isArray(value)) {
      value.forEach((item) => url.searchParams.append(key, item));
      return;
    }

    url.searchParams.set(key, value);
  });
}

function parseLeasewebMessage(status, payload) {
  if (payload && typeof payload === 'object') {
    return payload.errorMessage || payload.message || `Leaseweb API returned ${status}.`;
  }

  if (typeof payload === 'string' && payload.trim()) {
    return payload;
  }

  return `Leaseweb API returned ${status}.`;
}

async function parseResponseBody(response) {
  const text = await response.text();

  if (!text) {
    return null;
  }

  const contentType = response.headers.get('content-type') || '';

  if (contentType.includes('application/json')) {
    try {
      return JSON.parse(text);
    } catch (error) {
      throw new LeasewebApiError(
        502,
        'Leaseweb returned invalid JSON.',
        { status: response.status, body: text }
      );
    }
  }

  return text;
}

async function request(method, path, { query, body } = {}) {
  const url = new URL(path.replace(/^\/+/, ''), getBaseUrl());
  appendQueryParams(url, query);

  const headers = {
    Accept: 'application/json',
    'X-LSW-Auth': getApiKey()
  };

  const options = {
    method,
    headers
  };

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }

  let response;

  try {
    response = await fetch(url, options);
  } catch (error) {
    throw new LeasewebApiError(
      502,
      'Unable to reach the Leaseweb API.',
      { cause: error.message }
    );
  }

  const data = await parseResponseBody(response);

  if (!response.ok) {
    throw new LeasewebApiError(
      response.status,
      parseLeasewebMessage(response.status, data),
      data
    );
  }

  return {
    status: response.status,
    data
  };
}

function listVps(query) {
  return request('GET', '/vps', { query });
}

function getVps(vpsId) {
  return request('GET', `/vps/${encodeURIComponent(vpsId)}`);
}

function startVps(vpsId) {
  return request('POST', `/vps/${encodeURIComponent(vpsId)}/start`);
}

function stopVps(vpsId) {
  return request('POST', `/vps/${encodeURIComponent(vpsId)}/stop`);
}

function rebootVps(vpsId) {
  return request('POST', `/vps/${encodeURIComponent(vpsId)}/reboot`);
}

function listReinstallImages(vpsId, query) {
  return request('GET', `/vps/${encodeURIComponent(vpsId)}/reinstall/images`, { query });
}

function reinstallVps(vpsId, imageId) {
  return request('PUT', `/vps/${encodeURIComponent(vpsId)}/reinstall`, {
    body: { imageId }
  });
}

module.exports = {
  LeasewebApiError,
  getBaseUrl,
  getApiKey,
  listVps,
  getVps,
  startVps,
  stopVps,
  rebootVps,
  listReinstallImages,
  reinstallVps
};
