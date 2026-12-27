import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { PiggyBank } from 'lucide-react';

export const Wordmark: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`flex items-center gap-2.5 ${className}`}>
    <div className="p-2 rounded-xl bg-blue-600 text-white">
      <PiggyBank size={22} />
    </div>
    <span className="font-display font-bold text-xl tracking-tight">
      <span className="text-blue-500">Smart</span>Expense
    </span>
  </div>
);

// Made-up figures that show what the app does.
const SAMPLE = [
  { name: 'Rent', amount: 45000, color: 'bg-blue-500' },
  { name: 'Food', amount: 22000, color: 'bg-emerald-400' },
  { name: 'Transport', amount: 9000, color: 'bg-amber-400' }
];
const SAMPLE_BUDGET = 100000;

const rupees = (amount: number) => `Rs. ${amount.toLocaleString('en-US')}`;

// The side panel on wide screens.
export const BrandPanel: React.FC = () => {
  const reduceMotion = useReducedMotion();
  const spent = SAMPLE.reduce((sum, item) => sum + item.amount, 0);

  return (
    <aside className="hidden lg:flex flex-col justify-between gap-10 p-12 xl:p-16 bg-[#0F172A] text-white">
      <Wordmark />

      <div className="max-w-md space-y-10">
        <div className="space-y-4">
          <h2 className="font-display font-semibold text-4xl xl:text-5xl leading-[1.1] tracking-tight">
            Know where your money goes
          </h2>
          <p className="text-base text-slate-300 leading-relaxed">
            Track spending, set a budget and save towards goals, with the same data on every device you sign in to.
          </p>
        </div>

        <figure className="space-y-4">
          <figcaption className="flex items-baseline justify-between text-sm text-slate-400">
            <span>Example month</span>
            <span className="tabular-nums">
              <span className="font-display font-semibold text-2xl text-white">{rupees(SAMPLE_BUDGET - spent)}</span> left of{' '}
              {rupees(SAMPLE_BUDGET)}
            </span>
          </figcaption>

          {/* One bar for the whole budget, filled by each category in turn */}
          <div className="flex gap-0.5 h-3 rounded-full overflow-hidden bg-slate-800" aria-hidden="true">
            {SAMPLE.map((item, index) => (
              <motion.div
                key={item.name}
                className={item.color}
                initial={reduceMotion ? false : { width: 0 }}
                animate={{ width: `${(item.amount / SAMPLE_BUDGET) * 100}%` }}
                transition={{ duration: 0.5, delay: 0.3 + index * 0.35, ease: 'easeOut' }}
              />
            ))}
          </div>

          <ul className="divide-y divide-slate-800 text-sm">
            {SAMPLE.map(item => (
              <li key={item.name} className="flex items-center gap-3 py-2.5">
                <span className={`size-2.5 rounded-full ${item.color}`} aria-hidden="true" />
                <span className="text-slate-300">{item.name}</span>
                <span className="ml-auto tabular-nums">{rupees(item.amount)}</span>
              </li>
            ))}
          </ul>
        </figure>
      </div>

      <p className="text-xs text-slate-500">© 2026 Ushan Prabashwara</p>
    </aside>
  );
};
