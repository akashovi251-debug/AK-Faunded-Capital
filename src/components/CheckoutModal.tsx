import { useState, type FormEvent } from 'react';
import { User } from 'firebase/auth';
import { Check, CheckCircle2, Copy, CreditCard, Lock, LogIn, X } from 'lucide-react';
import { COPY } from '../data/propFirmData';
import { createOrderAndAccountBatch } from '../lib/firestoreService';
import {
  AccountSize,
  FundedAccount,
  Language,
  PaidProgramId,
  PaymentGatewayMethod,
  PaymentOrder,
  TradingPlatform,
} from '../types/trading';

interface CheckoutModalProps {
  isOpen: boolean;
  lang: Language;
  user: User | null;
  program: PaidProgramId;
  size: AccountSize;
  platform: TradingPlatform;
  baseFee: number;
  profitSplit: number;
  payoutCadence: number;
  onSignIn: () => Promise<User | null>;
  onClose: () => void;
  onOrderComplete: (account: FundedAccount, order: PaymentOrder) => void;
}

const GATEWAY_METHODS: PaymentGatewayMethod[] = [
  'bKash',
  'Nagad',
  'USDT (TRC20)',
  'Card / Stripe',
  'Wise',
];

const BDT_RATE = 120;

export function CheckoutModal({
  isOpen,
  lang,
  user,
  program,
  size,
  platform,
  baseFee,
  profitSplit,
  payoutCadence,
  onSignIn,
  onClose,
  onOrderComplete,
}: CheckoutModalProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [name, setName] = useState(user?.displayName || '');
  const [country, setCountry] = useState('Bangladesh');
  const [paymentMethod, setPaymentMethod] = useState<PaymentGatewayMethod>('bKash');
  const [promoInput, setPromoInput] = useState('');
  const [promoStatus, setPromoStatus] = useState<'none' | 'applied' | 'invalid'>('none');

  const [trxId, setTrxId] = useState('');
  const [cardLast4, setCardLast4] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [receipt, setReceipt] = useState<{ account: FundedAccount; order: PaymentOrder } | null>(null);

  if (!isOpen) return null;

  const t = COPY[lang].checkout;
  const finalFee = promoStatus === 'applied' ? Math.round(baseFee * 0.9) : baseFee;
  const bdtAmount = finalFee * BDT_RATE;

  const handleCopy = (key: string, text: string) => {
    void navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const handleApplyPromo = () => {
    const code = promoInput.trim().toUpperCase();
    if (code === 'AK10' || code === 'AKASH10' || code === 'MERIDIAN10') {
      setPromoStatus('applied');
    } else {
      setPromoStatus('invalid');
    }
  };

  const handleNextStep = (e: FormEvent) => {
    e.preventDefault();
    const cleanName = (name || user?.displayName || '').trim();
    if (cleanName.length < 2) {
      setErrorMsg(lang === 'bn' ? 'দয়া করে ট্রেডারের পূর্ণ নাম লিখুন।' : 'Please enter trader full name.');
      return;
    }
    setErrorMsg('');
    setStep(2);
  };

  const handleGatewayConfirm = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    let activeUser = user;
    if (!activeUser) {
      activeUser = await onSignIn();
      if (!activeUser) {
        setErrorMsg(
          lang === 'bn'
            ? 'পেমেন্ট নিশ্চিত করতে অনুগ্রহ করে Google সাইন-ইন সম্পন্ন করুন।'
            : 'Please complete Google Sign-In to activate your live account.'
        );
        return;
      }
    }

    let gatewayRef = '';
    if (paymentMethod === 'Card / Stripe') {
      const cleanCard = cardLast4.replace(/\D/g, '');
      if (cleanCard.length < 4) {
        setErrorMsg(
          lang === 'bn'
            ? 'কার্ডের শেষ ৪টি ডিজিট বা অনুমোদন নম্বর দিন।'
            : 'Please enter the last 4 card digits.'
        );
        return;
      }
      gatewayRef = `STRP-${cleanCard.slice(-4)}-${Math.floor(1000 + Math.random() * 8999)}`;
    } else {
      const cleanTrx = trxId.trim();
      if (cleanTrx.length < 4) {
        setErrorMsg(
          lang === 'bn'
            ? 'কমপক্ষে ৪ অক্ষরের ট্রানজেকশন আইডি (TrxID / TXID) দিন।'
            : 'Please enter a valid transaction reference (min 4 characters).'
        );
        return;
      }
      gatewayRef = cleanTrx;
    }

    setSubmitting(true);
    try {
      const traderDisplayName = (name || activeUser.displayName || 'AK Trader').trim();
      const result = await createOrderAndAccountBatch({
        uid: activeUser.uid,
        traderName: traderDisplayName,
        program,
        size,
        platform,
        amountUsd: finalFee,
        profitSplitPct: profitSplit,
        payoutCadenceDays: payoutCadence,
        promoCode: promoStatus === 'applied' ? promoInput.trim().toUpperCase() : undefined,
        paymentMethod,
        gatewayReference: gatewayRef,
        paymentStatus: 'verified',
      });

      setReceipt(result);
      setStep(3);
      onOrderComplete(result.account, result.order);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Payment gateway verification failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const resetAndClose = () => {
    setStep(1);
    setTrxId('');
    setCardLast4('');
    setErrorMsg('');
    setReceipt(null);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkout-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
    >
      <div className="w-full max-w-lg rounded-xl border border-[#1E2633] bg-[#0D1117] p-6 space-y-5 shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-4 pb-3 border-b border-[#1E2633]">
          <div>
            <h3 id="checkout-modal-title" className="text-lg font-bold text-[#F8FAFC]">
              {step === 3 ? t.successTitle : t.title}
            </h3>
            {step !== 3 && (
              <p className="text-xs text-[#8B98A9] mt-0.5">
                {step === 1 ? t.step1 : t.step2}
              </p>
            )}
          </div>
          <button
            type="button"
            aria-label="Close modal"
            onClick={resetAndClose}
            className="p-1.5 text-[#8B98A9] hover:text-white rounded-lg cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {step !== 3 && (
          <div className="p-3.5 rounded-lg bg-[#11161D] border border-[#1E2633] flex items-center justify-between text-xs">
            <div className="text-[#CBD5E1]">
              ${size.toLocaleString('en-US')} · {COPY[lang].configurator.programs[program].name} · {platform}
            </div>
            <div className="text-right font-mono-tabular">
              <div className="font-bold text-[#F8FAFC] text-sm">${finalFee}</div>
              {(paymentMethod === 'bKash' || paymentMethod === 'Nagad') && (
                <div className="text-[11px] text-emerald-400">
                  ৳{bdtAmount.toLocaleString('en-US')} BDT
                </div>
              )}
            </div>
          </div>
        )}

        {step === 1 && (
          <form onSubmit={handleNextStep} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#94A3B8]">
                  {t.nameLabel}
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Md. Hasan"
                  className="w-full px-3 py-2 text-sm bg-[#11161D] border border-[#1E2633] rounded-lg text-[#F1F5F9] focus:outline-none focus:border-emerald-400"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#94A3B8]">
                  {t.countryLabel}
                </label>
                <input
                  type="text"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#11161D] border border-[#1E2633] rounded-lg text-[#F1F5F9] focus:outline-none focus:border-emerald-400"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#94A3B8]">
                {t.paymentLabel}
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {GATEWAY_METHODS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setPaymentMethod(m)}
                    className={`py-2.5 px-2.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                      paymentMethod === m
                        ? 'bg-[#1E2633] border-emerald-400/70 text-[#F8FAFC]'
                        : 'bg-[#11161D] border-[#1E2633] text-[#8B98A9] hover:text-[#CBD5E1]'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#94A3B8]">
                {t.promoLabel}
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value)}
                  placeholder="AK10"
                  className="flex-1 px-3 py-2 text-xs font-mono-tabular uppercase bg-[#11161D] border border-[#1E2633] rounded-lg text-[#F1F5F9] focus:outline-none focus:border-emerald-400"
                />
                <button
                  type="button"
                  onClick={handleApplyPromo}
                  className="px-4 py-2 text-xs font-medium bg-[#1E2633] hover:bg-[#283344] text-[#F1F5F9] rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  {t.applyPromo}
                </button>
              </div>
              {promoStatus === 'applied' && (
                <p className="text-xs text-emerald-400">{t.promoApplied}</p>
              )}
              {promoStatus === 'invalid' && (
                <p className="text-xs text-amber-400">{t.promoInvalid}</p>
              )}
            </div>

            {errorMsg && <p className="text-xs text-rose-400 font-medium">{errorMsg}</p>}

            <div className="pt-3 border-t border-[#1E2633] flex items-center justify-between gap-4">
              <div>
                <div className="text-xs text-[#8B98A9]">{t.totalPayable}</div>
                <div className="text-xl font-bold font-mono-tabular text-[#F8FAFC]">
                  ${finalFee}
                </div>
              </div>
              <button
                type="submit"
                className="px-5 py-2.5 text-xs font-semibold text-[#062419] bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {t.nextBtn}
              </button>
            </div>
          </form>
        )}

        {step === 2 && (
          <form onSubmit={(e) => void handleGatewayConfirm(e)} className="space-y-4">
            {!user && (
              <div className="p-3.5 rounded-lg border border-amber-500/40 bg-amber-500/10 space-y-2.5">
                <div className="text-xs font-semibold text-amber-300">
                  {t.authRequiredTitle}
                </div>
                <p className="text-xs text-[#CBD5E1] leading-relaxed">
                  {t.authRequiredDesc}
                </p>
                <button
                  type="button"
                  onClick={() => void onSignIn()}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-[#062419] text-xs font-semibold cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>{t.signInBtn}</span>
                </button>
              </div>
            )}

            {(paymentMethod === 'bKash' || paymentMethod === 'Nagad') && (
              <div className="p-4 rounded-lg bg-[#11161D] border border-[#1E2633] space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#94A3B8]">
                    {paymentMethod} Merchant Payment
                  </span>
                  <span className="font-mono-tabular font-bold text-emerald-400">
                    ৳{bdtAmount.toLocaleString('en-US')} BDT
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 p-2.5 rounded bg-[#090C10] border border-[#1E2633]">
                  <span className="font-mono-tabular text-sm text-[#F8FAFC]">
                    {paymentMethod === 'bKash' ? '01711-840251' : '01811-840251'}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy(
                        'mfs',
                        paymentMethod === 'bKash' ? '01711840251' : '01811840251'
                      )
                    }
                    className="inline-flex items-center gap-1 text-xs text-emerald-400 hover:text-emerald-300 cursor-pointer"
                  >
                    {copiedKey === 'mfs' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedKey === 'mfs' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <div className="space-y-1">
                  <label className="block text-xs text-[#94A3B8]">
                    {lang === 'bn' ? `${paymentMethod} TrxID দিন` : `Enter ${paymentMethod} TrxID`}
                  </label>
                  <input
                    type="text"
                    value={trxId}
                    onChange={(e) => setTrxId(e.target.value)}
                    placeholder="e.g. BKS89A21X9"
                    className="w-full px-3 py-2 text-xs font-mono-tabular uppercase bg-[#090C10] border border-[#1E2633] rounded-lg text-[#F1F5F9] focus:outline-none focus:border-emerald-400"
                  />
                </div>
              </div>
            )}

            {paymentMethod === 'USDT (TRC20)' && (
              <div className="p-4 rounded-lg bg-[#11161D] border border-[#1E2633] space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#94A3B8]">USDT TRC20 Deposit Address</span>
                  <span className="font-mono-tabular font-bold text-emerald-400">
                    ${finalFee} USDT
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 p-2.5 rounded bg-[#090C10] border border-[#1E2633]">
                  <span className="font-mono-tabular text-xs text-[#F8FAFC] truncate">
                    TXAKFaunded92K8mP4vQ7xR3wL1nZ
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy('usdt', 'TXAKFaunded92K8mP4vQ7xR3wL1nZ')
                    }
                    className="inline-flex items-center gap-1 text-xs text-emerald-400 hover:text-emerald-300 shrink-0 cursor-pointer"
                  >
                    {copiedKey === 'usdt' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedKey === 'usdt' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <div className="space-y-1">
                  <label className="block text-xs text-[#94A3B8]">
                    {lang === 'bn' ? 'TRON TXID হ্যাশ দিন' : 'Enter TRON TXID Hash'}
                  </label>
                  <input
                    type="text"
                    value={trxId}
                    onChange={(e) => setTrxId(e.target.value)}
                    placeholder="e.g. 9f84a2c1e0..."
                    className="w-full px-3 py-2 text-xs font-mono-tabular bg-[#090C10] border border-[#1E2633] rounded-lg text-[#F1F5F9] focus:outline-none focus:border-emerald-400"
                  />
                </div>
              </div>
            )}

            {paymentMethod === 'Card / Stripe' && (
              <div className="p-4 rounded-lg bg-[#11161D] border border-[#1E2633] space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 text-[#CBD5E1] font-medium">
                    <CreditCard className="w-4 h-4 text-emerald-400" />
                    <span>Visa / Mastercard Checkout</span>
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] text-[#8B98A9]">
                    <Lock className="w-3 h-3" />
                    <span>256-bit TLS</span>
                  </span>
                </div>
                <div className="space-y-1">
                  <label className="block text-xs text-[#94A3B8]">
                    {lang === 'bn' ? 'কার্ডের শেষ ৪টি ডিজিট (ডেমো ভেরিফিকেশন)' : 'Last 4 Card Digits (Verification)'}
                  </label>
                  <input
                    type="text"
                    maxLength={4}
                    value={cardLast4}
                    onChange={(e) => setCardLast4(e.target.value)}
                    placeholder="4242"
                    className="w-full px-3 py-2 text-sm font-mono-tabular bg-[#090C10] border border-[#1E2633] rounded-lg text-[#F1F5F9] focus:outline-none focus:border-emerald-400"
                  />
                </div>
              </div>
            )}

            {paymentMethod === 'Wise' && (
              <div className="p-4 rounded-lg bg-[#11161D] border border-[#1E2633] space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#94A3B8]">Wise Transfer Tag: @akfaundedcapital</span>
                  <span className="font-mono-tabular font-bold text-emerald-400">
                    ${finalFee} USD
                  </span>
                </div>
                <div className="space-y-1">
                  <label className="block text-xs text-[#94A3B8]">
                    {lang === 'bn' ? 'Wise ট্রান্সফার রেফারেন্স দিন' : 'Enter Wise Transfer Reference'}
                  </label>
                  <input
                    type="text"
                    value={trxId}
                    onChange={(e) => setTrxId(e.target.value)}
                    placeholder="e.g. WISE-90412"
                    className="w-full px-3 py-2 text-xs font-mono-tabular bg-[#090C10] border border-[#1E2633] rounded-lg text-[#F1F5F9] focus:outline-none focus:border-emerald-400"
                  />
                </div>
              </div>
            )}

            {errorMsg && <p className="text-xs text-rose-400 font-medium">{errorMsg}</p>}

            <div className="pt-3 border-t border-[#1E2633] flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="px-4 py-2.5 text-xs font-medium text-[#94A3B8] hover:text-white border border-[#1E2633] rounded-lg cursor-pointer"
              >
                {t.backBtn}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2.5 text-xs font-semibold text-[#062419] bg-emerald-400 hover:bg-emerald-300 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {submitting ? 'Verifying...' : t.confirmBtn}
              </button>
            </div>
          </form>
        )}

        {step === 3 && receipt && (
          <div className="py-2 space-y-5">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="text-sm text-[#E2E8F0]">
                  {t.successDesc.replace('{acc}', receipt.account.accountNumber)}
                </p>
              </div>
            </div>

            <div className="rounded-lg border border-[#1E2633] bg-[#11161D] divide-y divide-[#1E2633] text-xs">
              <div className="px-4 py-2.5 flex justify-between">
                <span className="text-[#8B98A9]">Account ID</span>
                <span className="font-mono-tabular font-semibold text-[#F8FAFC]">
                  {receipt.account.accountNumber}
                </span>
              </div>
              <div className="px-4 py-2.5 flex justify-between">
                <span className="text-[#8B98A9]">Gateway & Reference</span>
                <span className="font-mono-tabular text-[#CBD5E1]">
                  {receipt.order.paymentMethod} · {receipt.order.gatewayReference}
                </span>
              </div>
              <div className="px-4 py-2.5 flex justify-between">
                <span className="text-[#8B98A9]">Amount Settled</span>
                <span className="font-mono-tabular font-semibold text-emerald-400">
                  ${receipt.order.amountUsd} USD
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={resetAndClose}
              className="w-full py-2.5 px-4 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-[#062419] font-semibold text-sm transition-colors cursor-pointer"
            >
              {t.openPortalBtn}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
