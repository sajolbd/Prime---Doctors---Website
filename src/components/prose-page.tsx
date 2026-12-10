import { Card, CardContent } from '@/components/ui';

export interface ProseSection {
  heading: string;
  body: string[];
}

/**
 * Shared renderer for static policy pages (privacy, terms): centered header
 * plus one card per section with dot-marked paragraphs.
 */
export function ProsePage({
  title,
  intro,
  updated,
  sections,
}: {
  title: string;
  intro: string;
  updated: string;
  sections: ProseSection[];
}) {
  return (
    <div className="mx-auto max-w-4xl px-4 pt-14 pb-10 sm:pt-20 sm:pb-14">
      <header className="text-center">
        <h1 className="text-3xl font-bold text-navy dark:text-foreground sm:text-4xl">{title}</h1>
        <p className="mx-auto mt-3 max-w-2xl text-muted">{intro}</p>
        <p className="mt-2 text-xs text-muted">{updated}</p>
      </header>

      <div className="mt-12 space-y-4">
        {sections.map((section) => (
          <Card key={section.heading}>
            <CardContent className="p-5 sm:p-6">
              <h2 className="text-lg font-semibold text-navy dark:text-foreground">{section.heading}</h2>
              <ul className="mt-3 space-y-2">
                {section.body.map((paragraph) => (
                  <li key={paragraph} className="flex gap-2.5 text-sm leading-relaxed text-muted">
                    <span aria-hidden className="mt-[9px] size-1.5 shrink-0 rounded-full bg-primary" />
                    {paragraph}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
