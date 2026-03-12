type CodeBlockProps = {
  label: string;
  title: string;
  code: string;
};

export function CodeBlock({ label, title, code }: CodeBlockProps) {
  return (
    <div className="rounded-[1.75rem] border border-border/70 bg-[#040a10] p-5 shadow-panel">
      <div className="mb-4">
        <p className="text-xs uppercase tracking-[0.24em] text-primary">{label}</p>
        <h3 className="mt-2 text-xl font-medium text-slate-100">{title}</h3>
      </div>
      <pre className="overflow-x-auto rounded-2xl border border-white/8 bg-black/20 p-4 font-mono text-sm leading-7 text-slate-200">
        <code>{code}</code>
      </pre>
    </div>
  );
}
