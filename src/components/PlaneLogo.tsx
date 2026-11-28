import { Plane } from "lucide-react";

/** Pilot's brand mark. */
export default function PlaneLogo({ size = 16, className }: { size?: number; className?: string }) {
  return <Plane size={size} className={className} color="#F8FAFC" aria-hidden="true" />;
}
