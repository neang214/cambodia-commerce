// Strings for branch storefront pages. Keys are prefixed so they never clash with other areas.
export const en = {
  brShareShop: 'Share shop',
  brLinkCopied: 'Shop link copied',
} as const;

export const km: Partial<Record<keyof typeof en, string>> = {
  brShareShop: 'ចែករំលែកហាង',
  brLinkCopied: 'បានចម្លងតំណហាង',
};

export const zh: Partial<Record<keyof typeof en, string>> = {
  brShareShop: '分享商铺',
  brLinkCopied: '已复制商铺链接',
};
