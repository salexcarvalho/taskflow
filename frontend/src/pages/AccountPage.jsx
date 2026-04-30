import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as accountApi from '../api/account'
import { useAuth } from '../context/AuthContext'
import { Card } from '../components/ui'
import AccountTabs from '../features/account/components/AccountTabs'
import ProfileForm from '../features/account/components/ProfileForm'
import SecurityForm from '../features/account/components/SecurityForm'
import { isValidAccountTab } from '../features/account/constants/accountTabs'

export default function AccountPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const initialTab = searchParams.get('tab') || 'profile'
  const [activeTab, setActiveTab] = useState(isValidAccountTab(initialTab) ? initialTab : 'profile')
  const { setUser } = useAuth()
  const queryClient = useQueryClient()

  const handleProfileSuccess = (data) => {
    queryClient.setQueryData(['profile'], data)
    queryClient.invalidateQueries({ queryKey: ['profile'] })
    setUser(data)
  }

  const { data: profile, isLoading } = useQuery({
    queryKey: ['profile'],
    queryFn: accountApi.fetchProfile,
  })

  useEffect(() => {
    const urlTab = searchParams.get('tab')
    if (urlTab && isValidAccountTab(urlTab) && urlTab !== activeTab) {
      setActiveTab(urlTab)
    }
  }, [searchParams, activeTab])

  useEffect(() => {
    setSearchParams({ tab: activeTab }, { replace: true })
  }, [activeTab, setSearchParams])

  const updateMutation = useMutation({
    mutationFn: accountApi.updateProfile,
    onSuccess: handleProfileSuccess,
  })

  const avatarUploadMutation = useMutation({
    mutationFn: accountApi.uploadAvatar,
    onSuccess: handleProfileSuccess,
  })

  const avatarRemoveMutation = useMutation({
    mutationFn: accountApi.removeAvatar,
    onSuccess: handleProfileSuccess,
  })

  const passwordMutation = useMutation({
    mutationFn: accountApi.changePassword,
  })

  if (isLoading) {
    return (
      <Card>
        <p className="text-sm text-slate-500">Carregando...</p>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      <Card soft className="page-hero">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-700">Perfil e segurança</p>
        <h1 className="text-3xl font-heading font-bold text-slate-900">Minha Conta</h1>
        <p className="text-slate-600">Gerencie seu perfil e segurança</p>
      </Card>

      <AccountTabs activeTab={activeTab} onChange={setActiveTab} />

      {activeTab === 'profile' ? (
        <ProfileForm
          avatarRemoveMutation={avatarRemoveMutation}
          avatarUploadMutation={avatarUploadMutation}
          mutation={updateMutation}
          onAvatarRemove={() => avatarRemoveMutation.mutateAsync()}
          onAvatarUpload={(file) => avatarUploadMutation.mutateAsync(file)}
          onSubmit={(data) => updateMutation.mutate(data)}
          profile={profile}
        />
      ) : null}

      {activeTab === 'security' ? (
        <SecurityForm
          mutation={passwordMutation}
          onSubmit={(data, reset) => passwordMutation.mutate(data, { onSuccess: reset })}
        />
      ) : null}
    </div>
  )
}