import { privateRoute } from "@/server/api";
import { loadPortfolio } from "@/server/portfolio";

export const GET = privateRoute((viewer) => loadPortfolio(viewer));
