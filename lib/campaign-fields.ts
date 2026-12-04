import type { Campaign } from '../generated/prisma/client';

export const campaignLinkLabels = {
  facebookPageUrl: ['Facebook-sida', 'Facebook page'],
  facebookGroupUrl: ['Facebook-grupp', 'Facebook group'],
  instagramUrl: ['Instagram', 'Instagram'],
  whatsappGroupUrl: ['WhatsApp-grupp', 'WhatsApp group'],
  telegramGroupUrl: ['Telegram-grupp', 'Telegram group'],
  signalGroupUrl: ['Signal-grupp', 'Signal group'],
  websiteUrl: ['Hemsida', 'Website'],
} as const;

export const campaignLinkFields = Object.keys(campaignLinkLabels) as (keyof typeof campaignLinkLabels)[];
export type CampaignLinks = Pick<Campaign, typeof campaignLinkFields[number]>;

export function readCampaignLinks(form: FormData) {
  const links = Object.fromEntries(campaignLinkFields.map(field => [field, String(form.get(field) ?? '').trim() || null])) as CampaignLinks;
  for (const value of Object.values(links)) {
    if (!value) continue;
    try {
      if (value.length > 2048 || new URL(value).protocol !== 'https:') return null;
    } catch {
      return null;
    }
  }
  return links;
}
