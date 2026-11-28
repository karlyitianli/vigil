import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DailyReport } from "./screens/DailyReport";
import { DataDebug } from "./screens/DataDebug";
import { MonthlyReport } from "./screens/MonthlyReport";
import { WeeklyReport } from "./screens/WeeklyReport";

const PLACEHOLDERS = [
  {
    id: "dashboard",
    label: "Today",
    title: "Dashboard",
    blurb:
      "Today so far: total time, top sites, category mix, and intention pace.",
    note: "This view lands in Step 5 of the prototype plan, reusing the monthly report's components.",
  },
  {
    id: "quarter",
    label: "Quarter",
    title: "Quarterly report",
    blurb:
      "The quarter in review: monthly trend, category drift, the rhythm heatmap, and intention results.",
    note: "This view lands in Step 5 of the prototype plan, reusing the monthly report's components.",
  },
  {
    id: "year",
    label: "Year",
    title: "Annual report",
    blurb:
      "The year in review: totals in hours and days, the monthly area chart, top sites of the year, and highlight cards.",
    note: "This view lands in Step 6 of the prototype plan, reusing the monthly report's components.",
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

      <Tabs defaultValue="month">
        <TabsList aria-label="Report period">
          <TabsTrigger value="dashboard">Today</TabsTrigger>
          <TabsTrigger value="day">Day</TabsTrigger>
          <TabsTrigger value="week">Week</TabsTrigger>
          <TabsTrigger value="month">Month</TabsTrigger>
          <TabsTrigger value="quarter">Quarter</TabsTrigger>
          <TabsTrigger value="year">Year</TabsTrigger>
          <TabsTrigger value="data">Data</TabsTrigger>
        </TabsList>

        <TabsContent value="day">
          <DailyReport />
        </TabsContent>
        <TabsContent value="week">
          <WeeklyReport />
        </TabsContent>
        <TabsContent value="month">
          <MonthlyReport />
        </TabsContent>

        {PLACEHOLDERS.map((v) => (
          <TabsContent key={v.id} value={v.id}>
            <Card>
              <CardHeader>
                <CardTitle className="text-xl">{v.title}</CardTitle>
                <CardDescription>{v.blurb}</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground text-sm">{v.note}</p>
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
