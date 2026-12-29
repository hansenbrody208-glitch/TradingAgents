import "server-only";
import { withinLimit } from "./rate-limit";
import { getViewer, type Viewer } from "./viewer";

const NO_STORE = { "cache-control": "private, no-store" };

/** A JSON route for the signed-in owner. */
export function privateRoute(load: (viewer: Viewer) => Promise<unknown>) {
  return async (): Promise<Response> => {
    const viewer = await getViewer();
    if (!viewer) return Response.json({ error: "signed_out" }, { status: 401, headers: NO_STORE });
    if (!(await withinLimit("api", viewer.userId))) {
      const headers = { ...NO_STORE, "retry-after": "60" };
      return Response.json({ error: "too_many_requests" }, { status: 429, headers });
    }
    return Response.json(await load(viewer), { headers: NO_STORE });
  };
}
