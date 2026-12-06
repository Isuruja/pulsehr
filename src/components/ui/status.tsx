import { cn } from "cn"

const tones = {
  positive: "bg-emerald",
  neutral: "bg-muted-ink",
  danger: "bg-danger",
} as const

function Status({
  tone = "neutral",
  className,
  children,
}: {
  tone?: keyof typeof tones
  className?: string
  children: React.ReactNode
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 text-sm text-foreground",
        className
      )}
    >
      <span
        className={cn("size-1.5 shrink-0 rounded-full", tones[tone])}
        aria-hidden
      />
      {children}
    </span>
  )
}

export { Status }
