'use client';

import { useCallback, useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Button, Card, CardContent, Input, SkeletonCards, Textarea } from '@/components/ui';
import { getCmsContent, updateCmsSection, type CmsContent } from '@/lib/api';

/** Which editable fields each CMS section has. Values fall back to translations when empty. */
const SECTIONS: { key: string; titleKey: 'sectionHero' | 'sectionBanner' | 'sectionContact' | 'sectionAbout' | 'sectionFooter'; fields: { name: string; labelKey: CmsFieldKey; multiline: boolean }[] }[] = [
  {
    key: 'hero',
    titleKey: 'sectionHero',
    fields: [
      { name: 'title_en', labelKey: 'fieldTitleEn', multiline: false },
      { name: 'title_bn', labelKey: 'fieldTitleBn', multiline: false },
      { name: 'subtitle_en', labelKey: 'fieldSubtitleEn', multiline: true },
      { name: 'subtitle_bn', labelKey: 'fieldSubtitleBn', multiline: true },
    ],
  },
  {
    key: 'banner',
    titleKey: 'sectionBanner',
    fields: [
      { name: 'text_en', labelKey: 'fieldTextEn', multiline: true },
      { name: 'text_bn', labelKey: 'fieldTextBn', multiline: true },
    ],
  },
  {
    key: 'contact',
    titleKey: 'sectionContact',
    fields: [
      { name: 'phone', labelKey: 'fieldPhone', multiline: false },
      { name: 'email', labelKey: 'fieldEmail', multiline: false },
      { name: 'address', labelKey: 'fieldAddress', multiline: true },
    ],
  },
  {
    key: 'about',
    titleKey: 'sectionAbout',
    fields: [
      { name: 'text_en', labelKey: 'fieldTextEn', multiline: true },
      { name: 'text_bn', labelKey: 'fieldTextBn', multiline: true },
    ],
  },
  {
    key: 'footer',
    titleKey: 'sectionFooter',
    fields: [
      { name: 'text_en', labelKey: 'fieldTextEn', multiline: true },
      { name: 'text_bn', labelKey: 'fieldTextBn', multiline: true },
    ],
  },
];

type CmsFieldKey =
  | 'fieldTitleEn'
  | 'fieldTitleBn'
  | 'fieldSubtitleEn'
  | 'fieldSubtitleBn'
  | 'fieldTextEn'
  | 'fieldTextBn'
  | 'fieldPhone'
  | 'fieldEmail'
  | 'fieldAddress';

export function AdminCms() {
  const t = useTranslations('admin.cms');
  const tc = useTranslations('admin.common');

  const [content, setContent] = useState<CmsContent | null>(null);
  const [drafts, setDrafts] = useState<Record<string, Record<string, string>>>({});
  const [savingKey, setSavingKey] = useState<string | null>(null);

  const load = useCallback(async () => {
    const data = await getCmsContent();
    setContent(data);
    setDrafts(
      Object.fromEntries(
        SECTIONS.map((section) => [
          section.key,
          Object.fromEntries(section.fields.map((field) => [field.name, data[section.key]?.[field.name] ?? ''])),
        ]),
      ),
    );
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async (key: string) => {
    const values = drafts[key] ?? {};
    setSavingKey(key);
    try {
      await updateCmsSection(key, values);
      toast.success(tc('savedToast'));
      await load();
    } catch {
      toast.error(tc('saveFailed'));
    } finally {
      setSavingKey(null);
    }
  };

  return (
    <div>
      <h1 className="text-2xl font-bold text-navy dark:text-foreground">{t('title')}</h1>
      <p className="mt-1 text-sm text-muted">{t('subtitle')}</p>
      <p className="mt-2 text-xs text-muted">{t('hint')}</p>

      {content === null ? (
        <div className="mt-6">
          <SkeletonCards count={3} />
        </div>
      ) : null}

      <div className="mt-6 space-y-5">
        {SECTIONS.map((section) => {
          if (content === null) return null;
          const draft = drafts[section.key] ?? {};
          return (
            <Card key={section.key}>
              <CardContent className="p-5">
                <h2 className="text-base font-semibold text-navy dark:text-foreground">{t(section.titleKey)}</h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  {section.fields.map((field) => {
                    const tf = t(field.labelKey);
                    return field.multiline ? (
                      <Textarea
                        key={field.name}
                        label={tf}
                        value={draft[field.name] ?? ''}
                        onChange={(e) =>
                          setDrafts((d) => ({
                            ...d,
                            [section.key]: { ...d[section.key], [field.name]: e.target.value },
                          }))
                        }
                      />
                    ) : (
                      <Input
                        key={field.name}
                        label={tf}
                        value={draft[field.name] ?? ''}
                        onChange={(e) =>
                          setDrafts((d) => ({
                            ...d,
                            [section.key]: { ...d[section.key], [field.name]: e.target.value },
                          }))
                        }
                      />
                    );
                  })}
                </div>
                <div className="mt-4 flex justify-end">
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    loading={savingKey === section.key}
                    onClick={() => void save(section.key)}
                  >
                    {tc('save')}
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
