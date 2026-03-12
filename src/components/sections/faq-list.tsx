import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

type FaqItem = {
  question: string;
  answer: string;
};

type FaqListProps = {
  items: FaqItem[];
};

export function FaqList({ items }: FaqListProps) {
  return (
    <Accordion defaultValue={items.length ? [items[0].question] : []} className="rounded-[1.5rem] border border-border/70 bg-surface/78 px-5 shadow-panel backdrop-blur">
      {items.map((item) => (
        <AccordionItem key={item.question} value={item.question} className="border-border/60 py-2">
          <AccordionTrigger className="text-base text-foreground hover:no-underline">{item.question}</AccordionTrigger>
          <AccordionContent className="pr-8 text-sm leading-7 text-muted-foreground">
            {item.answer}
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}
