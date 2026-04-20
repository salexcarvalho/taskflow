import clsx from 'clsx'

export default function Card({ className, soft = false, children, ...props }) {
  return (
    <section className={clsx('card', soft && 'surface-soft', className)} {...props}>
      {children}
    </section>
  )
}
