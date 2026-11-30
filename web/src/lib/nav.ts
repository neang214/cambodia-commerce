export const mobileNavClass = ({ isActive }: { isActive: boolean }) =>
  `flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-medium transition-colors ${
    isActive ? 'text-[var(--accent-ink)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
  }`;

export const sidebarNavClass = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium transition-colors ${
    isActive
      ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)]'
      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]'
  }`;

export const sidebarIconNavClass = ({ isActive }: { isActive: boolean }) =>
  `mx-auto flex h-10 w-10 items-center justify-center rounded-xl transition-colors ${
    isActive
      ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)]'
      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]'
  }`;
