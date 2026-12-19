import { ArrowRight, Sparkles } from 'lucide-react';
import './PremiumInvite.css';
import { formatPremiumPrice, usePremiumPricing } from './premiumPricing';

type Props = {
  premiumActive: boolean;
  onUpgrade: () => void;
  loading?: boolean;
};

/** A single, emotional Premium invitation placed after the useful daily plan. */
export default function PremiumInvite({ premiumActive, onUpgrade, loading = false }: Props) {
  const premiumPricing = usePremiumPricing();
  const monthlyPrice = formatPremiumPrice(premiumPricing.monthly, premiumPricing.countryCode);
  if (premiumActive) return null;

  return (
    <section className="premium-invite" aria-label="Life Pulse Premium">
      <div className="premium-invite-glow" aria-hidden="true" />
      <div className="premium-invite-copy">
        <span className="premium-invite-kicker"><Sparkles size={14} /> WHEN THE NEXT DECISION MATTERS</span>
        <h2>You don't have to carry every decision alone.</h2>
        <p>Get a second mind that weighs your real trade-offs today — then grows more personal as your days become evidence.</p>
        <span className="premium-invite-proof">DEEP EXPERT · STRATEGY LAB · PERSONAL HISTORY REPLAY</span>
      </div>
      <button type="button" className="premium-invite-cta" onClick={onUpgrade} disabled={loading}>
        {loading ? 'Opening secure checkout…' : `Get my second mind · ${monthlyPrice}/month`}
        {!loading && <ArrowRight size={17} />}
      </button>
    </section>
  );
}
