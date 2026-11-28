import { useState } from "react";
import { Moon, Sun } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AnnualReport } from "./screens/AnnualReport";
import { DailyReport } from "./screens/DailyReport";
import { Dashboard } from "./screens/Dashboard";
import { DataDebug } from "./screens/DataDebug";
import { MonthlyReport } from "./screens/MonthlyReport";
import { QuarterlyReport } from "./screens/QuarterlyReport";
import { SiteDetail } from "./screens/SiteDetail";
import { WeeklyReport } from "./screens/WeeklyReport";

export default function App() {
  const [site, setSite] = useState<string | null>(null);
  const [dark, setDark] = useState(
    () => typeof document !== "undefined" && document.documentElement.classList.contains("dark")
  );

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("vigil:theme", next ? "dark" : "light");
  };

  return (
    <div className="mx-auto max-w-5xl px-5 py-8 pb-16">
      <header className="mb-1 flex items-center gap-3">
        <h1 className="text-[28px] font-semibold tracking-tight">Vigil</h1>
        <Badge variant="outline" className="border-primary text-primary uppercase tracking-wider">
          Prototype · sample data
        </Badge>
        <span className="flex-1" />
        <Button
          variant="ghost"
          size="icon"
          onClick={toggleTheme}
          aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
        >
          {dark ? <Sun /> : <Moon />}
        </Button>
      </header>
      <p className="text-muted-foreground mb-6">
        Keeping watch over your screen time, so your time stays yours.
      </p>

      {site ? (
        <SiteDetail domain={site} onBack={() => setSite(null)} />
      ) : (
        <Tabs defaultValue="day">
          <TabsList aria-label="Report period" className="max-w-full overflow-x-auto [&>*]:flex-none">
            <TabsTrigger value="dashboard">Today</TabsTrigger>
            <TabsTrigger value="day">Day</TabsTrigger>
            <TabsTrigger value="week">Week</TabsTrigger>
            <TabsTrigger value="month">Month</TabsTrigger>
            <TabsTrigger value="quarter">Quarter</TabsTrigger>
            <TabsTrigger value="year">Year</TabsTrigger>
            <TabsTrigger value="data">Data</TabsTrigger>
          </TabsList>

          <TabsContent value="dashboard">
            <Dashboard onSelectSite={setSite} />
          </TabsContent>
          <TabsContent value="day">
            <DailyReport onSelectSite={setSite} />
          </TabsContent>
          <TabsContent value="week">
            <WeeklyReport />
          </TabsContent>
          <TabsContent value="month">
            <MonthlyReport onSelectSite={setSite} />
          </TabsContent>
          <TabsContent value="quarter">
            <QuarterlyReport />
          </TabsContent>
          <TabsContent value="year">
            <AnnualReport onSelectSite={setSite} />
          </TabsContent>
          <TabsContent value="data">
            <DataDebug />
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
