import Icon from './Icon.jsx'
import { Link } from 'react-router-dom'

function AuthLayout({ children, description, eyebrow, title }) {
  return (
    <main className="min-h-screen bg-slate-50 px-4 py-10 sm:px-6 sm:py-14">
      <div className="mx-auto max-w-[1040px]">
        <Link className="inline-flex items-center gap-3" to="/">
          <span className="flex size-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm shadow-indigo-200">
            <Icon className="size-[21px]" name="wrench" />
          </span>
          <span>
            <span className="block text-lg font-bold tracking-tight text-slate-900">
              FixFlow
            </span>
            <span className="block text-[10px] font-medium tracking-[0.12em] text-slate-400">
              MAINTENANCE HUB
            </span>
          </span>
        </Link>

        <div className="mt-10 grid items-stretch gap-8 lg:mt-14 lg:grid-cols-[1fr_440px] lg:gap-16">
          <section className="hidden flex-col justify-center lg:flex">
            <span className="mb-5 inline-flex w-fit items-center gap-2 rounded-full bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700">
              <span className="size-1.5 rounded-full bg-indigo-500" />
              A clearer way to keep work moving
            </span>
            <h1 className="max-w-lg text-4xl font-bold leading-tight tracking-tight text-slate-900">
              The right people, on the right issues.
            </h1>
            <p className="mt-4 max-w-md text-base leading-7 text-slate-500">
              Bring maintenance requests, team updates, and facility work into
              one calm, organized workspace.
            </p>
            <div className="mt-9 flex items-center gap-3 text-sm text-slate-500">
              <span className="flex -space-x-2">
                <span className="flex size-8 items-center justify-center rounded-full border-2 border-slate-50 bg-violet-100 text-[10px] font-bold text-violet-700">
                  OR
                </span>
                <span className="flex size-8 items-center justify-center rounded-full border-2 border-slate-50 bg-amber-100 text-[10px] font-bold text-amber-700">
                  LS
                </span>
                <span className="flex size-8 items-center justify-center rounded-full border-2 border-slate-50 bg-sky-100 text-[10px] font-bold text-sky-700">
                  PB
                </span>
              </span>
              Built for teams that keep things running
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm shadow-slate-200/50 sm:p-9">
            <p className="text-sm font-semibold text-indigo-600">{eyebrow}</p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
              {title}
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">{description}</p>
            <div className="mt-7">{children}</div>
          </section>
        </div>
        <p className="mt-8 text-center text-xs text-slate-400">
          FixFlow · Sample workspace for facility teams
        </p>
      </div>
    </main>
  )
}

export default AuthLayout
