"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { billingService, type PlanId } from "@/services";
import { qk } from "@/lib/query-client";

export function useBilling() {
  return useQuery({ queryKey: qk.billing, queryFn: billingService.get, staleTime: 60_000 });
}

/** Upgrades or switches plan: a new subscriber goes to Stripe Checkout; a subscriber switches in place. */
export function useChoosePlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (plan: PlanId) => billingService.checkout(plan),
    onSuccess: (r) => {
      if (r.url) window.location.assign(r.url);
      else {
        qc.invalidateQueries({ queryKey: qk.billing });
        toast.success("Plan changed. The difference is prorated on your next invoice.");
      }
    },
    onError: (err) => toast.error(err.message),
  });
}

export function useBillingPortal() {
  return useMutation({
    mutationFn: billingService.portal,
    onSuccess: ({ url }) => window.location.assign(url),
    onError: (err) => toast.error(err.message),
  });
}

/** After Checkout, records the new plan straight away (the webhook may come a moment later). */
export function useSyncCheckout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: billingService.sync,
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.billing }),
  });
}
