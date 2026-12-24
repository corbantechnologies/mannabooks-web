import { useQuery } from "@tanstack/react-query";

import { api, unwrap } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";

export type AssistantStatus = components["schemas"]["AssistantStatus"];
export type ReadingResult = components["schemas"]["ReadingResult"];
export type Conversation = components["schemas"]["ConversationDetail"];
export type AssistantMessage = components["schemas"]["AssistantMessage"];

/** What this person can do with the assistant now. Asked only when the business has the add-on. */
export function useAssistant(slug: string, addonOn: boolean) {
  return useQuery({
    queryKey: ["assistant", slug, "status"], enabled: addonOn, staleTime: 60_000, retry: false,
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/assistant/status/", { params: { path: { workspace: slug } } })),
  });
}
