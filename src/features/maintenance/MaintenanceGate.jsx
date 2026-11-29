import { useEffect, useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import AppLoadingScreen from '../../components/layout/AppLoadingScreen'
import { DEFAULT_MESSAGE, isMaintenanceAdmin, parseMaintenance } from './policy'
import RunnerGame from './RunnerGame'
import '@fontsource/press-start-2p'
import './maintenance.css'

// Estado inicial fechado: não monta telas do jogo nem dispara consultas de carreira.
// Falhas de rede preservam a manutenção; nunca liberam acesso por engano.
export default function MaintenanceGate({ children }) {
  const { status, user, signOut } = useAuth()
  const [maintenance, setMaintenance] = useState({ enabled: true, message: DEFAULT_MESSAGE })

  const [signingOut, setSigningOut] = useState(false)
  const [logoutError, setLogoutError] = useState('')

  async function handleSignOut() {
    if (signingOut) return
    setSigningOut(true)
    setLogoutError('')
    try {
      const result = await signOut()
      if (result?.error) throw result.error
    } catch {
      setLogoutError('Não foi possível sair. Tente novamente.')
    } finally {
      setSigningOut(false)
    }
  }

  useEffect(() => {
    let disposed = false
    let pending = false
    let controller
    async function check() {
      if (pending) return
      pending = true
      controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), 8000)
      try {
        const response = await fetch(`${import.meta.env.BASE_URL}maintenance.json?t=${Date.now()}`, {
          cache: 'no-store', signal: controller.signal,
        })
        if (!response.ok) throw new Error('Manutenção indisponível')
        const next = parseMaintenance(await response.json())
        if (!disposed) setMaintenance(next)
      } catch {
        if (!disposed) setMaintenance((previous) => ({ ...previous, enabled: true }))
      } finally {
        clearTimeout(timeout)
        pending = false
      }
    }
    const onVisible = () => { if (!document.hidden) check() }
    check()
    const interval = setInterval(check, 10000)
    window.addEventListener('focus', check)
    window.addEventListener('online', check)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      disposed = true
      controller?.abort()
      clearInterval(interval)
      window.removeEventListener('focus', check)
      window.removeEventListener('online', check)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])

  if (status === 'loading') return <AppLoadingScreen label="Verificando acesso..." />
  if (status !== 'signed-in' || (isMaintenanceAdmin(user) && !maintenance.includeAdmin) || !maintenance.enabled) return children

  return (
    <main className="maintenance-page runner-page">
      <RunnerGame />
      <p className="runner-hint">Toque na tela ou aperte espaço para pular</p>
      <button className="runner-exit" type="button" onClick={handleSignOut} disabled={signingOut}>
        {signingOut ? 'Saindo...' : 'Sair'}
      </button>
      {logoutError && <p role="alert" className="runner-hint">{logoutError}</p>}
    </main>
  )
}
