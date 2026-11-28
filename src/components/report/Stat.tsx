import { Card, CardContent } from "@/components/ui/card";

export function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <Card className="py-4">
      <CardContent className="px-4">
        <div className="text-muted-foreground text-xs font-medium tracking-wide uppercase">{label}</div>
        <div className="mt-1 text-2xl font-semibold">{value}</div>
        {sub ? <div className="text-muted-foreground mt-0.5 text-sm">{sub}</div> : null}
      </CardContent>
    </Card>
  );
}
