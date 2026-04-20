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
        size === 'sm' && 'px-3 py-2 text-sm',
        size === 'md' && 'px-4 py-2.5 text-sm',
        size === 'lg' && 'px-5 py-3 text-base',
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
