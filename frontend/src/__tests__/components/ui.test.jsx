/**
 * Unit tests for UI components: Badge and Button.
 */
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import Badge from '../../components/ui/Badge.jsx'
import Button from '../../components/ui/Button.jsx'

// ── Badge ────────────────────────────────────────────────────────────────────
describe('Badge', () => {
  it('renders children text', () => {
    render(<Badge>Alta</Badge>)
    expect(screen.getByText('Alta')).toBeInTheDocument()
  })

  it('applies default tone class', () => {
    const { container } = render(<Badge>Default</Badge>)
    expect(container.firstChild).toHaveClass('tone-default')
  })

  it('applies success tone class', () => {
    const { container } = render(<Badge tone="success">OK</Badge>)
    expect(container.firstChild).toHaveClass('tone-success')
  })

  it('applies warning tone class', () => {
    const { container } = render(<Badge tone="warning">Aviso</Badge>)
    expect(container.firstChild).toHaveClass('tone-warning')
  })

  it('applies danger tone class', () => {
    const { container } = render(<Badge tone="danger">Erro</Badge>)
    expect(container.firstChild).toHaveClass('tone-danger')
  })

  it('merges extra className', () => {
    const { container } = render(<Badge className="custom-class">X</Badge>)
    expect(container.firstChild).toHaveClass('custom-class')
  })
})

// ── Button ───────────────────────────────────────────────────────────────────
describe('Button', () => {
  it('renders children text', () => {
    render(<Button>Click me</Button>)
    expect(screen.getByRole('button', { name: 'Click me' })).toBeInTheDocument()
  })

  it('applies primary variant class by default', () => {
    const { container } = render(<Button>Primary</Button>)
    expect(container.firstChild).toHaveClass('btn-primary')
  })

  it('applies secondary variant class', () => {
    const { container } = render(<Button variant="secondary">Secondary</Button>)
    expect(container.firstChild).toHaveClass('btn-secondary')
  })

  it('applies ghost variant class', () => {
    const { container } = render(<Button variant="ghost">Ghost</Button>)
    expect(container.firstChild).toHaveClass('btn-ghost')
  })

  it('triggers onClick when clicked', async () => {
    const handleClick = vi.fn()
    render(<Button onClick={handleClick}>Click</Button>)
    await userEvent.click(screen.getByRole('button'))
    expect(handleClick).toHaveBeenCalledOnce()
  })

  it('renders as a different element via `as` prop', () => {
    render(<Button as="a" href="/test">Link Button</Button>)
    const link = screen.getByRole('link', { name: 'Link Button' })
    expect(link).toBeInTheDocument()
    expect(link.tagName).toBe('A')
  })

  it('renders disabled button correctly', () => {
    render(<Button disabled>Disabled</Button>)
    expect(screen.getByRole('button')).toBeDisabled()
  })
})
