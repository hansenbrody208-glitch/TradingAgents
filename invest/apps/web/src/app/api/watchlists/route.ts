import { privateRoute } from "@/server/api";
import { loadWatchlists } from "@/server/portfolio";

export const GET = privateRoute((viewer) => loadWatchlists(viewer));
