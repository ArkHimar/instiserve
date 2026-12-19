import { revalidatePath } from "next/cache";
import { AppError } from "@/lib/authz";
import type { ActionState } from "@/lib/validation";

/** Maps thrown errors to a safe action state (never leaks internals). */
export function errorState(error: unknown): ActionState {
  if (error instanceof AppError) {
    return { error: error.message };
  }
  console.error("[tavo] action failed:", error);
  return { error: "Something went wrong. Please try again." };
}

/**
 * Invalidates every page below the root layout so mutations are reflected on
 * the next navigation even without an explicit router.refresh().
 */
export function revalidateApp(): void {
  revalidatePath("/", "layout");
}
