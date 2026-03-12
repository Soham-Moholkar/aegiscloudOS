import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type ArchitectureLayer = {
  label: string;
  title: string;
  detail: string;
};

type ArchitectureStackProps = {
  layers: ArchitectureLayer[];
};

export function ArchitectureStack({ layers }: ArchitectureStackProps) {
  return (
    <div className="grid gap-4">
      {layers.map((layer) => (
        <Card key={layer.label} className="border border-border/70 bg-surface/78 shadow-panel backdrop-blur">
          <CardHeader className="space-y-3">
            <p className="text-xs uppercase tracking-[0.24em] text-primary">{layer.label}</p>
            <CardTitle className="text-2xl text-foreground">{layer.title}</CardTitle>
            <CardDescription className="text-base leading-7 text-muted-foreground">{layer.detail}</CardDescription>
          </CardHeader>
        </Card>
      ))}
    </div>
  );
}
