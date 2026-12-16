import { useState } from 'preact/hooks'
import {
  Plus,
  WalletMinimal,
  CreditCard,
  ChevronLeft,
  ChevronRight,
  Clock3,
  BusFront,
  BadgePercent,
  Award
} from 'lucide-preact'
import {
  dateName,
  daysLeft,
  greeting,
  monthOf,
  monthName,
  moveMonth,
  dayOf,
  monthEnd,
  coverage
} from './dates.ts'
import { earnings, nextPayment, paymentForPeriod, rub, type Mode } from './pay.ts'
import type { View } from './ui.tsx'
import type { Sale } from './model.ts'
import { beta } from './edition.ts'
import { Today, Bonus, Projection, DailySummary } from '../beta/Today.tsx'

function Waves() {
  return (
    <svg class="waves" viewBox="0 0 360 125" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="line">
          <stop stop-color="#fd0b15" stop-opacity=".05" />
          <stop offset=".52" stop-color="#ff282a" />
          <stop offset=".78" stop-color="#b40006" />
          <stop offset="1" stop-color="#ff1720" />
        </linearGradient>
      </defs>
      {Array.from({ length: 36 }, (_, i) => (
        <path
          key={i}
          d={`M -5 ${123 + i * 0.38} C ${95 + i * 1.3} ${139 - i}, ${150 + i * 0.3} ${39 + 2.8 * i}, ${217 + i} ${80 + i * 0.86} S ${339 + i * 0.1} ${39 + i * 1.05}, 370 ${-18 + i * 2.95}`}
          stroke="url(#line)"
          stroke-width=".7"
          opacity={0.7 - i * 0.015}
          fill="none"
        />
      ))}
    </svg>
  )
}
function Silk() {
  return (
    <svg viewBox="0 0 240 230" class="silk" aria-hidden="true">
      <defs>
        <linearGradient id="fold" x1="0%" x2="100%" y1="60%" y2="0%">
          <stop stop-color="#080808" />
          <stop offset=".47" stop-color="#240506" />
          <stop offset=".59" stop-color="#9e030d" />
          <stop offset=".65" stop-color="#360307" />
          <stop offset=".84" stop-color="#080404" />
          <stop offset="1" stop-color="#080808" />
        </linearGradient>
        <linearGradient id="glint" x1="0%" x2="92%" y1="70%" y2="30%">
          <stop stop-color="#080808" />
          <stop offset=".4" stop-color="#310304" />
          <stop offset=".52" stop-color="#df0c19" />
          <stop offset=".55" stop-color="#590005" />
          <stop offset=".8" stop-color="#0d0808" />
        </linearGradient>
        <radialGradient id="shine">
          <stop stop-color="#ff1b25" />
          <stop offset=".5" stop-color="#870007" />
          <stop offset="1" stop-color="#080808" stop-opacity="0" />
        </radialGradient>
        <filter id="blur">
          <feGaussianBlur stdDeviation="5" />
        </filter>
      </defs>
      <path fill="url(#fold)" d="M24 -36 C103 8 128 94 259 170 L242 -12Z" />
      <path fill="url(#glint)" d="M130 -20 Q158 94 244 150 Q175 57 215 -10Z" />
      <path fill="url(#fold)" d="M5 17 C60 127 177 110 240 223 L259 158 Q129 58 107 -27Z" />
      <path filter="url(#blur)" fill="#ce0213" opacity=".5" d="M65 60 Q190 115 217 180Z" />
      <path fill="url(#glint)" d="M8 49 C75 103 132 85 215 185 Q160 165 8 49Z" />
      <path fill="url(#fold)" d="M45 184 Q164 140 136 119 Q175 140 209 181Z" />
      <ellipse fill="url(#shine)" rx="88" ry="5" transform="translate(148 65) rotate(47)" />
    </svg>
  )
}

const modes = { today: 'Сегодня', month: 'Месяц', advance: 'Аванс', salary: 'Зарплата' }
type Tab = keyof typeof modes

function Breakdown({ mode, totals }: { mode: Mode; totals: ReturnType<typeof earnings> }) {
  const hours = { month: totals.hours, advance: totals.firstHours, salary: totals.secondHours }[mode]
  const pay = {
    month: totals.advance.net + totals.second.net,
    advance: totals.advance.net,
    salary: totals.second.net
  }[mode]
  const rows = hours ? [{ Icon: Clock3, name: `Оплата за ${hours} ч`, net: pay }] : []
  if (mode !== 'advance') {
    if (totals.sales.net)
      rows.push({ Icon: BadgePercent, name: 'Комиссия за продажи', net: totals.sales.net })
    if (totals.travel.net) rows.push({ Icon: BusFront, name: 'Проезд', net: totals.travel.net })
    if (totals.bonus.net) rows.push({ Icon: Award, name: 'Премия продавца', net: totals.bonus.net })
  }
  return (
    <dl class="breakdown" aria-label="Начисления на руки">
      {rows.map(({ Icon, name, net }) => (
        <div key={name}>
          <dt>
            <Icon size={16} aria-hidden="true" />
            {name}
          </dt>
          <dd>{rub(net)}</dd>
        </div>
      ))}
    </dl>
  )
}

export function Home({ data, today, open, hour, recent }: View & { hour: number; recent?: Sale }) {
  const [mode, set] = useState<Tab>(beta ? 'today' : 'month')
  const [selected, select] = useState('')
  const payments = (['advance', 'salary'] as const).map((kind) =>
    selected ? paymentForPeriod(kind, selected, today) : nextPayment(kind, today)
  )
  const period =
    mode === 'today'
      ? monthOf(today)
      : mode === 'month'
        ? selected || monthOf(today)
        : payments.find((p) => p.kind === mode)!.period
  const totals = earnings(data, period, today)
  const amount = totals[mode === 'today' ? 'month' : mode]
  const showDetails = amount.net > 0
  const money = rub(amount.net)
  const label =
    mode === 'advance' ? '1–' + dateName(period + '-' + totals.cutoff, true) : 'за ' + monthName(period)
  function pick(m: Tab) {
    if (m === 'today') select('')
    set(m)
  }
  return (
    <div class={showDetails ? 'home detailed' : 'home'}>
      <div class="welcome">
        <Silk />
        <div class="logo">REPLAY{beta && <span class="beta-label">BETA</span>}</div>
        <p>
          {greeting(hour)},<strong>{data.settings.name}</strong>
        </p>
      </div>
      <div class="segment">
        {(Object.keys(modes) as Tab[])
          .filter((m) => beta || m !== 'today')
          .map((m) => (
            <button key={m} aria-pressed={mode === m} onClick={() => pick(m)}>
              {modes[m]}
            </button>
          ))}
      </div>
      {mode === 'today' ? (
        <Today data={data} today={today} hour={hour} recent={recent} />
      ) : (
        <>
          <section class="hero card">
            <Waves />
            <div class="row">
              <div>
                <h2>
                  {mode === 'month' ? 'Твой доход' : modes[mode]}
                  {showDetails && ' на руки'}
                </h2>
                <p>{label}</p>
              </div>
              {mode === 'month' && (
                <div class="step-month">
                  <button
                    disabled={period === '1900-01'}
                    aria-label="Предыдущий месяц"
                    onClick={() => select(moveMonth(period, -1))}
                  >
                    <ChevronLeft size={19} />
                  </button>
                  <button
                    disabled={period >= monthOf(today)}
                    aria-label="Следующий месяц"
                    onClick={() => {
                      const next = moveMonth(period, 1)
                      select(next === monthOf(today) ? '' : next)
                    }}
                  >
                    <ChevronRight size={19} />
                  </button>
                </div>
              )}
            </div>
            <div
              class="figure"
              key={mode + period}
              style={{ fontSize: `min(${Math.min(15, 158 / money.length)}cqi, 62px)` }}
            >
              {money}
            </div>
            <p>
              До НДФЛ <span>{rub(amount.gross)}</span>
            </p>
            {showDetails && <Breakdown mode={mode} totals={totals} />}
            {mode === 'salary' && !showDetails && (
              <small>
                Часы с {totals.cutoff + 1} по {dayOf(monthEnd(period))} число и доплаты за месяц
              </small>
            )}
          </section>
          {beta && mode === 'month' && period === monthOf(today) && (
            <Projection data={data} today={today} hour={hour} />
          )}
          <div class="cards payouts">
            {payments.map((p) => {
              const Icon = p.kind === 'advance' ? WalletMinimal : CreditCard
              const val = rub((p.period === period ? totals : earnings(data, p.period, today))[p.kind].net)
              return (
                <button key={p.kind} class="card payout" onClick={() => pick(p.kind)}>
                  <Icon size={23} />
                  <span>{modes[p.kind]}</span>
                  <b style={{ fontSize: `min(${Math.min(16, 163 / val.length)}cqi, 25px)` }}>{val}</b>
                  {p.date ? (
                    <>
                      <span>{dateName(p.date)}</span>
                      <small>{p.date < today ? p.date.slice(0, 4) + ' год' : daysLeft(p.days!)}</small>
                    </>
                  ) : (
                    <small>Дата не подтверждена</small>
                  )}
                </button>
              )
            })}
          </div>
          {payments.some((p) => !p.date) && (
            <p class="hint">
              Переносы выплат известны только на {coverage} годы. Суммы рассчитаны по периодам без учёта
              неизвестных переносов.
            </p>
          )}
        </>
      )}
      <div class="actions">
        <button class="primary" onClick={() => open({ type: 'sale' })}>
          <Plus />
          Записать продажу
        </button>
        <button class="secondary" onClick={() => open({ type: 'shift' })}>
          <Plus />
          Записать смену
        </button>
      </div>
      {mode === 'today' && (
        <>
          <Bonus info={totals} />
          <DailySummary data={data} today={today} hour={hour} />
        </>
      )}
    </div>
  )
}
