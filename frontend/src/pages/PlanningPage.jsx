import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import * as plansApi from '../api/plans'
import { useAuth } from '../context/AuthContext'
import { useUI } from '../context/UIContext'
import PlanFormModal from '../features/planning/components/PlanFormModal'
import PlanningHero from '../features/planning/components/PlanningHero'
import PlansGrid from '../features/planning/components/PlansGrid'

export default function PlanningPage() {
  const [showModal, setShowModal] = useState(false)
  const [aiFeedback, setAiFeedback] = useState('')
  const queryClient = useQueryClient()
  const { activeWorkspaceId } = useAuth()
  const { toggleFavorite, isFavorite } = useUI()

  const {
    register,
    handleSubmit,
    getValues,
    reset,
    setValue,
    formState: { errors },
  } = useForm({
    defaultValues: {
      title: '',
      description: '',
      start_date: '',
      end_date: '',
    },
  })

  const { data: plans = [], isLoading } = useQuery({
    queryKey: ['plans'],
    queryFn: plansApi.getPlans,
  })

  const createMutation = useMutation({
    mutationFn: plansApi.createPlan,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['plans'] })
      setShowModal(false)
      reset()
    },
  })

  const deleteMutation = useMutation({
    mutationFn: plansApi.deletePlan,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['plans'] })
    },
  })

  useEffect(() => {
    if (!showModal) {
      return undefined
    }

    const onEscape = (event) => {
      if (event.key === 'Escape') {
        setShowModal(false)
      }
    }

    window.addEventListener('keydown', onEscape)
    return () => window.removeEventListener('keydown', onEscape)
  }, [showModal])

  const onSubmit = (data) => {
    createMutation.mutate({
      ...data,
      start_date: data.start_date || null,
      end_date: data.end_date || null,
    })
  }

  const onDeletePlan = (planId, planTitle) => {
    const confirmed = window.confirm(`Excluir o plano "${planTitle}"?`) // eslint-disable-line no-alert
    if (confirmed) {
      deleteMutation.mutate(planId)
    }
  }

  return (
    <div className="space-y-6">
      <PlanningHero planCount={plans.length} onCreatePlan={() => setShowModal(true)} />

      <PlansGrid
        deleteMutation={deleteMutation}
        isFavorite={isFavorite}
        isLoading={isLoading}
        onDeletePlan={onDeletePlan}
        onToggleFavorite={(plan) =>
          toggleFavorite({
            id: plan.id,
            type: 'plan',
            label: plan.title,
            path: '/planning',
          })
        }
        plans={plans}
      />

      {showModal ? (
        <PlanFormModal
          activeWorkspaceId={activeWorkspaceId}
          aiFeedback={aiFeedback}
          createMutation={createMutation}
          errors={errors}
          getValues={getValues}
          onClose={() => setShowModal(false)}
          onFeedback={setAiFeedback}
          onSubmit={handleSubmit(onSubmit)}
          register={register}
          setValue={setValue}
        />
      ) : null}
    </div>
  )
}
