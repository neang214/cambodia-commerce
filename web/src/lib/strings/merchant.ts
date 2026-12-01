// Strings for Merchant Studio. Keys are prefixed so they never clash with other areas.
export const en = {
  mCopyMenuLink: 'Copy menu link',
  mMenuLinkCopied: 'Shop menu link copied — paste in your Facebook or Telegram bio',
} as const;

export const km: Partial<Record<keyof typeof en, string>> = {
  mCopyMenuLink: 'ចម្លងតំណម៉ឺនុយ',
  mMenuLinkCopied: 'បានចម្លងតំណហាង — បិទភ្ជាប់ក្នុង Facebook ឬ Telegram របស់អ្នក',
};

export const zh: Partial<Record<keyof typeof en, string>> = {
  mCopyMenuLink: '复制店铺链接',
  mMenuLinkCopied: '已复制店铺菜单链接，可粘贴到 Facebook 或 Telegram 简介',
};
