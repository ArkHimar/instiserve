"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";
import { acceptShareAction, declineShareAction } from "@/actions/shares";
import { useToast } from "@/components/ui/Toast";

/** Accept / decline buttons for a pending invitation. */
export function InviteActions({ shareId }: { shareId: string }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, startTransition] = useTransition();

  const run = (op: () => Promise<{ error?: string; success?: string } | null>) => {
    startTransition(async () => {
      const res = await op();
      if (res?.error) {
        toast.error(res.error);
        return;
      }
      if (res?.success) toast.success(res.success);
      router.refresh();
    });
  };

  return (
    <div className="flex shrink-0 gap-2">
      <button
        type="button"
        className="btn btn-primary btn-sm"
        disabled={pending}
        onClick={() => run(() => acceptShareAction(shareId))}
      >
        <Check className="size-3.5" aria-hidden />
        {pending ? "Working…" : "Accept"}
      </button>
      <button
        type="button"
        className="btn btn-outline btn-sm"
        disabled={pending}
        onClick={() => run(() => declineShareAction(shareId))}
      >
        <X className="size-3.5" aria-hidden />
        Decline
      </button>
    </div>
  );
}
