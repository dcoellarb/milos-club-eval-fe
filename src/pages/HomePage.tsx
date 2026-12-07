function HomePage() {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900">
      <header className="sticky top-0 z-10 flex h-14 items-center justify-between border-b border-slate-200 bg-white/80 px-6 backdrop-blur dark:border-slate-700 dark:bg-slate-800/80">
        <h1 className="text-lg font-semibold text-slate-800 dark:text-slate-100">
          Milo's Club AI Evaluation
        </h1>
      </header>
      <main className="mx-auto max-w-5xl px-6 py-10">
        <div className="rounded-2xl bg-white p-8 shadow-lg dark:bg-slate-800">
          <p className="text-slate-500 dark:text-slate-400">
            Welcome to the Milo's Club AI Evaluation system. This interface will provide
            tools for running and reviewing AI evaluation runs.
          </p>
        </div>
      </main>
    </div>
  )
}

export default HomePage
