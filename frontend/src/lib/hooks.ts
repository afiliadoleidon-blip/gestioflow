import { useQuery } from "@tanstack/react-query";
import { apiGet, ApiError } from "@/lib/api";
import type { Client, User } from "@/lib/types";

export function useMe() {
  return useQuery({
    queryKey: ["me"],
    queryFn: () => apiGet<User>("/auth/me"),
    retry: (count, err) => !(err instanceof ApiError && err.status === 401) && count < 1,
    staleTime: 60_000,
  });
}

export function useClients(q = "") {
  return useQuery({
    queryKey: ["clients", q],
    queryFn: () => apiGet<Client[]>(`/clients${q ? `?q=${encodeURIComponent(q)}` : ""}`),
  });
}
