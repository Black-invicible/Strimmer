interface AccountCategoryBadgeProps {
  label: string;
  compact?: boolean;
}

export function AccountCategoryBadge({ label, compact = false }: AccountCategoryBadgeProps) {
  return (
    <span className={compact ? "account-category-badge account-category-badge-compact" : "account-category-badge"} title={`${label} — approved Strimmer identity`}>
      <span aria-hidden="true">✓</span>{label}
    </span>
  );
}
