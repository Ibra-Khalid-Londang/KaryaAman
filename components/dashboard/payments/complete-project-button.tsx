"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CircleCheckBig, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { completeProject } from "@/app/dashboard/proyek/payment-actions";

/** Tombol "Tandai selesai" setelah proyek lunas. */
export function CompleteProjectButton({ projectId }: { projectId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <Button
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const result = await completeProject(projectId);
          if (!result.ok) {
            toast.error(result.error);
            return;
          }
          toast.success("Proyek ditandai selesai.");
          router.refresh();
        })
      }
    >
      {pending ? <Loader2 className="animate-spin" aria-hidden /> : <CircleCheckBig aria-hidden />}
      Tandai selesai
    </Button>
  );
}
