import { inventoryApi, isApiError, publicApi, requestsApi, type AssistantQuery } from '../../lib/api';
import { formatDateTime } from '../utils/formatters';
import arMessages from '../../../messages/ar/assistant.json';

/**
 * The bot never fetches data. It returns { tool, params } and the browser runs the
 * matching GET here, with the user's own session. Read-only on purpose.
 * All visible text lives in messages/ar.json under "assistant".
 */

const m = arMessages.assistant;
const label = (map: object, key: string) => (map as Record<string, string>)[key] ?? key;

type Row = Record<string, unknown>;
export interface ResultRow { key: string; title: string; detail?: string; badge?: string }
export interface QueryResult { rows: ResultRow[]; note?: string }

const isRow = (v: unknown): v is Row => typeof v === 'object' && v !== null && !Array.isArray(v);
const text = (v: unknown): string | undefined =>
  typeof v === 'string' && v.trim() ? v : typeof v === 'number' ? String(v) : undefined;
const pick = (r: Row, ...keys: string[]): string | undefined => {
  for (const k of keys) {
    const t = text(r[k]);
    if (t) return t;
  }
  return undefined;
};
const items = (d: unknown): Row[] => {
  const list = Array.isArray(d) ? d : isRow(d) && Array.isArray(d.items) ? d.items : [];
  return list.filter(isRow);
};
const groupOf = (r: Row) =>
  pick(r, 'bloodGroup', 'group', 'blood_group') ?? (text(r.abo) && text(r.rh) ? `${text(r.abo)}${text(r.rh)}` : undefined);
const join = (...parts: (string | undefined)[]) => parts.filter(Boolean).join(m.query.separator);
const when = (v: unknown) => {
  const t = text(v);
  return t ? formatDateTime(t) : undefined;
};
const componentOf = (r: Row) => {
  const c = pick(r, 'component', 'component_type', 'component');
  return c ? label(m.components, c) : undefined;
};

const requestRow = (r: Row, i: number): ResultRow => {
  const units = pick(r, 'units', 'qtyrequested_requested', 'qtyrequestedRequested');
  const pr = pick(r, 'priority');
  const st = pick(r, 'status');
  return {
    key: pick(r, 'id') ?? String(i),
    title: `${m.query.request} ${pick(r, 'reference', 'request_no', 'id') ?? ''}`.trim(),
    detail: join(groupOf(r), componentOf(r), units ? `${units} ${m.query.unit}` : undefined, pr ? label(m.priority, pr) : undefined),
    badge: st ? label(m.status, st) : undefined,
  };
};

const offerRow = (o: Row, i: number): ResultRow => {
  const center =
    pick(o, 'centerName', 'center_name') ?? (isRow(o.center) ? pick(o.center, 'name') : undefined) ?? pick(o, 'center_id');
  const qtyrequested = pick(o, 'qtyrequestedOffered', 'qtyrequested_offered');
  const dist = pick(o, 'distanceKm', 'distance_km');
  const eta = pick(o, 'etaMinutes', 'eta_minutes');
  const estimate = o.eta_is_estimate === true || o.etaIsEstimate === true;
  const st = pick(o, 'status');
  return {
    key: pick(o, 'id') ?? String(i),
    title: center ?? m.query.center,
    detail: join(
      qtyrequested ? `${qtyrequested} ${m.query.unit}` : undefined,
      dist ? `${dist} ${m.query.km}` : undefined,
      eta ? `${eta} ${m.query.minutes}${estimate ? ` ${m.query.estimate}` : ''}` : undefined,
    ),
    badge: st ? label(m.status, st) : undefined,
  };
};

const REQUEST_TOOLS = ['request.status', 'offers.summary'];

export function queryErrorMessage(err: unknown, tool?: string): string {
  if (isApiError(err)) {
    if (err.isForbidden) return m.queryErrors.forbidden;
    // A 404 on a single request means "not yours / not found". On any other tool it means the endpoint is missing.
    if (err.isNotFound) return tool && REQUEST_TOOLS.includes(tool) ? m.queryErrors.requestNotFound : m.queryErrors.notReady;
    if (err.isRateLimited) return m.queryErrors.rateLimited;
    if (err.isNetwork) return m.queryErrors.network;
    if (err.code === 'CLIENT_VALIDATION') return m.queryErrors.badId;
  }
  return m.queryErrors.generic;
}

export async function runQuery(q: AssistantQuery, signal?: AbortSignal): Promise<QueryResult> {
  const p = q.params ?? {};

  switch (q.tool) {
    case 'request.status': {
      const d = await requestsApi.getById<unknown>(String(p.request_id ?? ''), signal);
      return { rows: [requestRow(isRow(d) ? d : {}, 0)] };
    }
    case 'offers.summary': {
      const d = await requestsApi.getById<unknown>(String(p.request_id ?? ''), signal);
      const offers = isRow(d) && Array.isArray(d.offers) ? d.offers.filter(isRow) : [];
      return offers.length ? { rows: offers.map(offerRow) } : { rows: [], note: m.notes.noOffers };
    }
    case 'inbox.requests': {
      const rows = items(await requestsApi.getInbox<unknown>({ limit: 10 }, signal)).map(requestRow);
      return rows.length ? { rows } : { rows: [], note: m.notes.noInbox };
    }
    case 'stock.summary': {
      const counts = new Map<string, number>();
      for (const r of items(await inventoryApi.getStock<unknown>({ limit: 100 }, signal))) {
        const key = join(groupOf(r), componentOf(r)) || m.query.stockFallback;
        const n = Number(r.count ?? r.qtyrequested ?? r.units ?? 1);
        counts.set(key, (counts.get(key) ?? 0) + (Number.isFinite(n) ? n : 1));
      }
      const rows = [...counts].slice(0, 12).map(([k, n]) => ({ key: k, title: k, badge: String(n) }));
      return rows.length ? { rows } : { rows: [], note: m.notes.stockEmpty };
    }
    case 'expiry.list': {
      const rows = items(await inventoryApi.getExpired<unknown>({ limit: 10 }, signal)).map((r, i) => ({
        key: pick(r, 'id') ?? String(i),
        title: `${m.query.unit} ${pick(r, 'unit_number', 'unitNumber', 'label_code', 'code', 'id') ?? ''}`.trim(),
        detail: join(groupOf(r), when(r.expiry_at ?? r.expiryAt)),
      }));
      return rows.length ? { rows } : { rows: [], note: m.notes.noExpiry };
    }
    case 'centers.nearest': {
      const list = await publicApi.getCenters(undefined, signal);
      const rows = list.slice(0, 5).map((c) => ({ key: c.id, title: c.name, detail: c.address, badge: c.schedule }));
      return rows.length ? { rows } : { rows: [], note: m.notes.noCenters };
    }
    case 'drafts.pending':
      return { rows: [], note: m.notes.draftsUnavailable };
    default:
      return { rows: [], note: m.notes.unavailable };
  }
}