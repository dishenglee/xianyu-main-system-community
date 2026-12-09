type MultiSkuCapabilityBadgeProps = {
  supportMultiSku?: boolean | null
}

export function MultiSkuCapabilityBadge({ supportMultiSku }: MultiSkuCapabilityBadgeProps) {
  const capability = supportMultiSku === true
    ? { label: '支持多库存', background: 'var(--status-success-bg)', color: 'var(--status-success-text)' }
    : supportMultiSku === false
      ? { label: '不支持多库存', background: 'var(--status-warning-bg)', color: 'var(--status-warning-text)' }
      : { label: '能力未获取', background: 'var(--surface-soft)', color: 'var(--text-secondary)' }

  return (
    <span
      className="inline-flex w-fit shrink-0 items-center rounded-full px-1.5 py-0.5 text-[10px] font-medium leading-none"
      style={{ background: capability.background, color: capability.color }}
      aria-label={capability.label}
      title={capability.label}
    >
      {capability.label}
    </span>
  )
}
