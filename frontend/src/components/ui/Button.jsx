import clsx from 'clsx'

export default function Button({
  as: Component = 'button',
  variant = 'primary',
  size = 'md',
  startIcon: StartIcon,
  endIcon: EndIcon,
  className,
  children,
  ...props
}) {
  return (
    <Component
      className={clsx(
        'btn inline-flex items-center justify-center gap-2',
        variant === 'primary' && 'btn-primary',
        variant === 'secondary' && 'btn-secondary',
        variant === 'ghost' && 'btn-ghost',
        size === 'sm' && 'btn-sm',
        size === 'lg' && 'btn-lg',
        size === 'icon' && 'btn-icon',
        className
      )}
      {...props}
    >
      {StartIcon ? <StartIcon className="mr-2 h-4 w-4 shrink-0" /> : null}
      {children}
      {EndIcon ? <EndIcon className="ml-2 h-4 w-4 shrink-0" /> : null}
    </Component>
  )
}
