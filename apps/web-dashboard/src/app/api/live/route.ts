import { handleLiveRequest } from "@/lib/live";
import { getEnv } from "@/lib/runtime-env";

export const dynamic = "force-dynamic";

export function GET(): Promise<Response> {
  return handleLiveRequest(getEnv());
}
