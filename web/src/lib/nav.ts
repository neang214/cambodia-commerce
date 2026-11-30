export const desktopNavClass = ({ isActive }: { isActive: boolean }) =>
  `inline-flex h-8 items-center rounded-full px-3.5 text-[13px] font-medium transition-colors ${
    isActive
      ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)]'
      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]'
  }`;

export const mobileNavClass = ({ isActive }: { isActive: boolean }) =>
  `flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-medium transition-colors ${
    isActive ? 'text-[var(--accent-ink)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
  }`;

export const sidebarNavClass = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
    isActive
      ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)]'
      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]'
  }`;
