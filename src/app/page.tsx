import { SetupSampleChart } from "@/components/setup-sample-chart";
import { Button } from "@/components/ui/button";
import { Building2 } from "lucide-react";

export default function Home() {
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <section className="w-full max-w-lg rounded-lg border border-line bg-surface p-8 shadow-sm">
        <Building2 className="size-5 text-emerald" aria-hidden />
        <h1 className="mt-4 text-2xl font-semibold text-navy-900">PulseHR</h1>
        <p className="mt-2 text-sm font-medium text-muted-ink">
          The application shell is ready. Product modules are not built yet.
        </p>
        <Button className="mt-6" type="button">
          Sample primary button
        </Button>
        <SetupSampleChart />
      </section>
    </main>
  );
}
