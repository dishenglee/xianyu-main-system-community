import { renderBootStatus } from './tauriStartup'

async function bootApp(root: HTMLElement) {
  const [
    { StrictMode, createElement },
    { createRoot },
    ,
    { default: App },
    { attachVitePreloadRecovery },
    { installGlobalClientLogging },
    { useAuthStore },
  ] = await Promise.all([
    import('react'),
    import('react-dom/client'),
    import('./styles/main.css'),
    import('./App.tsx'),
    import('./bootstrap/vitePreloadRecovery'),
    import('./bootstrap/clientLogging'),
    import('./store/authStore'),
  ])

  attachVitePreloadRecovery()
  installGlobalClientLogging()

  useAuthStore.setState({ _hydrated: true })
  createRoot(root).render(createElement(StrictMode, null, createElement(App)))
}

async function startApp(root: HTMLElement) {
  await bootApp(root)
}

const root = document.getElementById('root')

if (root) {
  void startApp(root).catch((error) => {
    console.error('[bootstrap] failed to start app:', error)
    renderBootStatus(
      root,
      '应用启动失败',
      error instanceof Error ? error.message : String(error || '未知错误'),
    )
  })
}
