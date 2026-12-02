import { LinkButton } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="py-20 text-center">
      <p className="text-[13px] font-medium">Not found</p>
      <p className="mt-1 text-[12px] text-muted">That page or review doesn&apos;t exist.</p>
      <LinkButton href="/calendar" size="sm" className="mt-4">
        Back to calendar
      </LinkButton>
    </div>
  );
}
