import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DataDebug } from "./screens/DataDebug";

const VIEWS = [
  {
    id: "dashboard",
    label: "Today",
    title: "Dashboard",
    blurb:
      "Today so far: total time, top sites, category mix, and intention pace. Sample data arrives in Step 2 of the prototype plan.",
  },
  {
    id: "day",
    label: "Day",
    title: "Daily report",
    blurb:
      "One completed day in review: the session timeline across waking hours, total vs a typical day, top sites, and bookends.",
  },
  {
    id: "week",
    label: "Week",
    title: "Weekly report",
    blurb:
      "The week in review: daily bars, top movers vs last week, and intention pace, on track or not.",
  },
  {
    id: "month",
    label: "Month",
    title: "Monthly report",
    blurb:
      "The month in review: totals, top movers, category mix change, the intention scorecard, and the narrative summary.",
  },
  {
    id: "quarter",
    label: "Quarter",
    title: "Quarterly report",
    blurb:
      "The quarter in review: monthly trend, category drift, the rhythm heatmap, and intention results.",
  },
  {
    id: "year",
    label: "Year",
    title: "Annual report",
    blurb:
      "The year in review: totals in hours and days, the monthly area chart, top sites of the year, and highlight cards.",
  },
] as const;

export default function App() {
  return (
    <div className="mx-auto max-w-5xl px-5 py-8 pb-16">
      <header className="mb-1 flex items-center gap-3">
        <h1 className="text-[28px] font-semibold tracking-tight">Vigil</h1>
        <Badge variant="outline" className="border-primary text-primary uppercase tracking-wider">
          Prototype · sample data
        </Badge>
      </header>
      <p className="text-muted-foreground mb-6">
        Keeping watch over your screen time, so your time stays yours.
      </p>

      <Tabs defaultValue="dashboard">
        <TabsList aria-label="Report period">
          {VIEWS.map((v) => (
            <TabsTrigger key={v.id} value={v.id}>
              {v.label}
            </TabsTrigger>
          ))}
          <TabsTrigger value="data">Data</TabsTrigger>
        </TabsList>
        {VIEWS.map((v) => (
          <TabsContent key={v.id} value={v.id}>
            <Card>
              <CardHeader>
                <CardTitle className="text-xl">{v.title}</CardTitle>
                <CardDescription>{v.blurb}</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground text-sm">
                  This view is a placeholder in the scaffold. Charts land in Steps 4 and 5 of the
                  prototype plan, on top of the synthetic dataset from Step 2.
                </p>
              </CardContent>
            </Card>
          </TabsContent>
        ))}
        <TabsContent value="data">
          <DataDebug />
        </TabsContent>
      </Tabs>
    </div>
  );
}
