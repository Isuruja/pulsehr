function PageHeader({
  title,
  description,
  action,
}: {
  title: string
  description?: string
  action?: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold text-navy-900">{title}</h1>
        {description ? (
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            {description}
          </p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  )
}

function SectionLabel({
  id,
  children,
}: {
  id?: string
  children: React.ReactNode
}) {
  return (
    <h2 id={id} className="text-sm font-medium text-navy-900">
      {children}
    </h2>
  )
}

export { PageHeader, SectionLabel }
