import { Button, Card } from '../../../components/ui'
import {
  createMaskHandler,
  formatCpfOrCnpj,
  validateCpfOrCnpjField,
} from '../../../utils/brFields'

export default function ClientFormCard({ editingClient, errors, isSubmitting, onCancelEdit, onSubmit, register }) {
  return (
    <Card>
      <div className="mb-4">
        <h2 className="text-lg font-heading font-semibold text-slate-900">
          {editingClient ? 'Editar cliente' : 'Novo cliente'}
        </h2>
        <p className="text-sm text-slate-500">
          {editingClient ? 'Atualize os dados do cliente selecionado.' : 'Cadastre dados essenciais para reutilizar em projetos e relatórios.'}
        </p>
      </div>

      <form className="space-y-3" onSubmit={onSubmit}>
        <div>
          <label htmlFor="client-name" className="mb-1.5 block text-sm font-semibold text-slate-700">Nome</label>
          <input id="client-name" className="input" {...register('name', { required: 'Nome é obrigatório' })} />
          {errors.name ? <p className="mt-1 text-xs text-rose-600">{errors.name.message}</p> : null}
        </div>
        <div>
          <label htmlFor="client-company" className="mb-1.5 block text-sm font-semibold text-slate-700">Empresa</label>
          <input id="client-company" className="input" {...register('company_name')} />
        </div>
        <div>
          <label htmlFor="client-email" className="mb-1.5 block text-sm font-semibold text-slate-700">E-mail</label>
          <input id="client-email" type="email" className="input" {...register('email')} />
        </div>
        <div>
          <label htmlFor="client-phone" className="mb-1.5 block text-sm font-semibold text-slate-700">Telefone</label>
          <input id="client-phone" className="input" {...register('phone')} />
        </div>
        <div>
          <label htmlFor="client-document" className="mb-1.5 block text-sm font-semibold text-slate-700">CPF/CNPJ</label>
          <input
            id="client-document"
            className="input"
            maxLength={18}
            {...register('document', {
              onChange: createMaskHandler(formatCpfOrCnpj),
              validate: validateCpfOrCnpjField,
            })}
          />
          {errors.document ? <p className="mt-1 text-xs text-rose-600">{errors.document.message}</p> : null}
        </div>
        <div>
          <label htmlFor="client-notes" className="mb-1.5 block text-sm font-semibold text-slate-700">Notas</label>
          <textarea id="client-notes" className="input min-h-[120px] resize-y" {...register('notes')} />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          {editingClient ? <Button type="button" variant="ghost" onClick={onCancelEdit}>Cancelar</Button> : null}
          <Button type="submit" disabled={isSubmitting}>
            {editingClient ? 'Salvar cliente' : 'Cadastrar cliente'}
          </Button>
        </div>
      </form>
    </Card>
  )
}