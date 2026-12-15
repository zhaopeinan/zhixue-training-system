import { trpc } from "@/providers/trpc";

export function useCurrentUser() {
  const query = trpc.auth.me.useQuery(undefined, {
    retry: false,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });
  return { ...query, user: query.data ?? null };
}
