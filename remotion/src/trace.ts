import trace from "../public/network-trace.json";

export type RequestEvent = {
  t: number;
  type: "request";
  method: string;
  path: string;
  status: number;
  ms: number;
  requestBody: unknown;
  responseBody: unknown;
  setCookie?: string;
};

export type ActionEvent = { t: number; type: "action"; label: string };

export type TraceEvent = RequestEvent | ActionEvent;

export type ClipTrace = {
  file: string;
  events: TraceEvent[];
};

export type ClipId =
  | "01-sign-in"
  | "02-add-card"
  | "03-edit-card"
  | "04-drag-card"
  | "05-rename-column"
  | "06-delete-card"
  | "07-ai-chat"
  | "08-persist-logout";

export const getClip = (id: ClipId): ClipTrace => {
  const clip = (trace.clips as Record<string, ClipTrace>)[id];
  if (!clip) throw new Error(`Clip ${id} is missing. Run npm run capture.`);
  return clip;
};

// Seconds into the clip of the nth event matching `match`.
export const findTime = (
  id: ClipId,
  match: (event: TraceEvent) => boolean,
  nth = 0
) => {
  const found = getClip(id).events.filter(match)[nth];
  if (!found) throw new Error(`No matching event ${nth} in ${id}`);
  return found.t;
};

export const marker = (id: ClipId, label: string, nth = 0) =>
  findTime(id, (e) => e.type === "action" && e.label === label, nth);

export const request = (id: ClipId, method: string, path: string, nth = 0) =>
  findTime(id, (e) => e.type === "request" && e.method === method && e.path === path, nth);

export const requestEnd = (id: ClipId, method: string, path: string, nth = 0) => {
  const event = getClip(id).events.filter(
    (e): e is RequestEvent => e.type === "request" && e.method === method && e.path === path
  )[nth];
  if (!event) throw new Error(`No ${method} ${path} ${nth} in ${id}`);
  return event.t + event.ms / 1000;
};
