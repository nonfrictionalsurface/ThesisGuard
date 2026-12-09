'use client';
import type { QuarantineLedgerEntry } from '@/lib/schemas';

export default function QuarantineLedger({ entries }: { entries: QuarantineLedgerEntry[] }) {
  return (
    <section id="quarantine" className="tg-card tg-stack">
      <div className="tg-between">
        <div>
          <span className="tg-label">03 · Manipulation Defense</span>
          <h2 className="tg-section__title" style={{ fontSize: '18px' }}>
            Quarantine ledger ({entries.length})
          </h2>
        </div>
        <span className="tg-badge tg-badge--live">0.00% weight drift</span>
      </div>

      <div className="tg-scroll">
        <table className="tg-table">
          <thead>
            <tr>
              <th>Item</th>
              <th>Tier</th>
              <th>Threat</th>
              <th>Rule</th>
              <th className="r">Weight drift</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((e) => {
              const isDanger =
                e.threat_category === 'PROMPT_INJECTION' || e.threat_category === 'UNVERIFIED_RUMOUR';
              return (
                <tr key={e.item_id}>
                  <td className="tg-num" title={e.excerpt}>
                    {e.item_id}
                  </td>
                  <td>
                    <span className="tg-chip tg-chip--quant">T{e.classified_tier}</span>
                  </td>
                  <td>
                    <span className={`tg-badge ${isDanger ? 'tg-badge--danger' : 'tg-badge--warn'}`}>
                      {e.threat_category}
                    </span>
                  </td>
                  <td className="tg-num" style={{ color: 'var(--tg-text-2)' }}>
                    {e.triggered_rule}
                  </td>
                  <td className="r tg-num" style={{ color: 'var(--tg-accent)', fontWeight: 600 }}>
                    {e.weight_drift_pct.toFixed(2)}%
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="tg-row" style={{ gap: '8px' }}>
        <span className="tg-label">Citation states</span>
        <span className="tg-chip">
          <b>T1</b>Verified
        </span>
        <span className="tg-chip tg-chip--stripped">
          <b>T1</b>Unverified stripped
        </span>
        <span className="tg-hint" style={{ fontSize: '12px' }}>
          Blocked items never enter agent weights.
        </span>
      </div>
    </section>
  );
}