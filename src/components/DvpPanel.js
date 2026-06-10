import { useState } from 'react';
import { getAddress } from 'ethers';
import { api, ApiError } from '../api';
import { LockIcon, ArrowUpRight } from './icons';
import { shortHash, shortAddr, explorerTx, explorerAddress, usdc } from '../lib/format';

const STATE_STYLE = {
  Funded: 'bg-amber-500/10 text-amber-300 ring-amber-400/30',
  Released: 'bg-emerald-500/10 text-emerald-300 ring-emerald-400/30',
  Refunded: 'bg-slate-500/10 text-slate-300 ring-slate-400/25',
  None: 'bg-slate-500/10 text-slate-400 ring-slate-400/20',
};

const inputClass =
  'w-full rounded-xl bg-ink-950/60 border border-white/10 px-3.5 py-2.5 text-sm ' +
  'text-slate-100 placeholder-slate-600 transition focus:outline-none ' +
  'focus:ring-2 focus:ring-brand-500/50 focus:border-brand-500/50';

function rand() {
  return Math.random().toString(36).slice(2, 8);
}

function tryChecksum(v) {
  try {
    return getAddress(v.trim());
  } catch {
    return null;
  }
}

function StateBadge({ state }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold tracking-wide ring-1 ring-inset ${STATE_STYLE[state] ?? STATE_STYLE.None}`}
    >
      {state}
    </span>
  );
}

function TxLink({ txHash }) {
  if (!txHash) return <span className="text-slate-600">—</span>;
  return (
    <a
      href={explorerTx(txHash)}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1 font-mono text-xs text-brand-300 hover:text-brand-200"
      title={txHash}
    >
      {shortHash(txHash)}
      <ArrowUpRight width={12} height={12} />
    </a>
  );
}

/**
 * Delivery-vs-Payment panel: fund a deal (USDC locked in escrow), then release
 * it to the beneficiary on the settler's action. On-chain calls take ~25s to
 * fund / ~12s to release, so actions show a pending state.
 */
export default function DvpPanel() {
  const [instructionId, setInstructionId] = useState(`dvp-${rand()}`);
  const [beneficiary, setBeneficiary] = useState('');
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [deals, setDeals] = useState([]);

  const addrValid = beneficiary.trim() !== '' && tryChecksum(beneficiary) !== null;
  const amountValid = /^\d+(\.\d{1,6})?$/.test(amount) && Number(amount) > 0;
  const canFund =
    instructionId.trim() !== '' && addrValid && amountValid && !busy;

  async function fund(e) {
    e.preventDefault();
    if (!canFund) return;
    setBusy(true);
    setError(null);
    try {
      const d = await api.dvpFund({
        instructionId: instructionId.trim(),
        beneficiary: getAddress(beneficiary.trim()),
        amount: amount.trim(),
        deadlineSeconds: 3600,
      });
      setDeals((prev) => [
        {
          instructionId: d.instructionId,
          beneficiary: d.beneficiary,
          amount: d.amount,
          state: d.status,
          fundTx: d.fundTx,
          releaseTx: null,
          busy: false,
        },
        ...prev,
      ]);
      setInstructionId(`dvp-${rand()}`);
      setAmount('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Network error');
    } finally {
      setBusy(false);
    }
  }

  async function release(id) {
    setDeals((prev) =>
      prev.map((d) => (d.instructionId === id ? { ...d, busy: true } : d)),
    );
    setError(null);
    try {
      const r = await api.dvpRelease(id);
      setDeals((prev) =>
        prev.map((d) =>
          d.instructionId === id
            ? { ...d, state: 'Released', releaseTx: r.releaseTx, busy: false }
            : d,
        ),
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Network error');
      setDeals((prev) =>
        prev.map((d) => (d.instructionId === id ? { ...d, busy: false } : d)),
      );
    }
  }

  return (
    <div className="glass animate-fade-in rounded-2xl shadow-card">
      <div className="flex items-center gap-2.5 border-b border-white/10 px-5 py-4">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-500 to-brand-500 text-white">
          <LockIcon width={16} height={16} />
        </span>
        <div>
          <h2 className="text-sm font-semibold text-slate-100">
            Delivery-vs-Payment (DvP)
          </h2>
          <p className="text-[11px] text-slate-500">
            Lock USDC in escrow, release to the beneficiary on settlement
          </p>
        </div>
      </div>

      <form onSubmit={fund} className="grid gap-3 p-5 sm:grid-cols-12">
        <input
          className={`${inputClass} sm:col-span-3`}
          value={instructionId}
          maxLength={64}
          onChange={(e) => setInstructionId(e.target.value)}
          placeholder="deal id"
        />
        <input
          className={`${inputClass} sm:col-span-4`}
          value={beneficiary}
          onChange={(e) => setBeneficiary(e.target.value)}
          onBlur={() => {
            const c = tryChecksum(beneficiary);
            if (c) setBeneficiary(c);
          }}
          placeholder="beneficiary 0x…"
          spellCheck={false}
        />
        <input
          className={`${inputClass} sm:col-span-2`}
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          inputMode="decimal"
          placeholder="USDC"
        />
        <button
          type="submit"
          disabled={!canFund}
          className="rounded-xl bg-gradient-to-r from-cyan-500 to-brand-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40 sm:col-span-3"
        >
          {busy ? 'Funding… (~25s)' : 'Fund escrow'}
        </button>
      </form>

      {error && (
        <div className="mx-5 mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
          {error}
        </div>
      )}

      {deals.length > 0 && (
        <div className="space-y-2 px-5 pb-5">
          {deals.map((d) => (
            <div
              key={d.instructionId}
              className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-white/10 bg-white/[0.02] px-3.5 py-3 text-xs"
            >
              <span className="font-medium text-slate-200">
                {d.instructionId}
              </span>
              <StateBadge state={d.state} />
              <span className="font-mono text-slate-100">{usdc(d.amount)}</span>
              <a
                href={explorerAddress(d.beneficiary)}
                target="_blank"
                rel="noreferrer"
                className="font-mono text-slate-400 hover:text-brand-300"
                title={d.beneficiary}
              >
                → {shortAddr(d.beneficiary)}
              </a>
              <span className="flex items-center gap-1 text-slate-500">
                fund <TxLink txHash={d.fundTx} />
              </span>
              {d.releaseTx && (
                <span className="flex items-center gap-1 text-slate-500">
                  release <TxLink txHash={d.releaseTx} />
                </span>
              )}
              <div className="ml-auto">
                {d.state === 'Funded' && (
                  <button
                    onClick={() => release(d.instructionId)}
                    disabled={d.busy}
                    className="rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-3 py-1.5 text-[11px] font-semibold text-emerald-300 transition hover:bg-emerald-500/20 disabled:opacity-50"
                  >
                    {d.busy ? 'Releasing…' : 'Release'}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
