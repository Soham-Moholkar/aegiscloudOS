import { automationLoop } from "@/content/home";
import { Card } from "@/components/ui/card";

export function ActionLoop() {
  return (
    <div className="grid gap-4">
      {automationLoop.map((item) => (
        <Card key={item.step} className="border border-border/70 bg-surface/78 p-5 shadow-panel backdrop-blur">
          <div className="flex flex-col gap-3 md:flex-row md:items-start">
            <div className="text-xs uppercase tracking-[0.28em] text-primary">{item.step}</div>
            <div className="space-y-2">
              <h3 className="text-xl font-medium text-foreground">{item.title}</h3>
              <p className="text-sm leading-7 text-muted-foreground">{item.detail}</p>
            </div>
          </div>
        </Card>
      ))}
    </div>
  );
}
