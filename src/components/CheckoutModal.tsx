import { useEffect, useState, type FormEvent } from 'react';
import { User } from 'firebase/auth';
import { Building2, Check, CheckCircle2, Copy, LogIn, X } from 'lucide-react';
import { COPY } from '../data/propFirmData';
import { verifyDepositWithAi } from '../lib/aiSupervisorService';
import { createOrderAndAccountBatch } from '../lib/firestoreService';
import {
  AccountSize,
  FundedAccount,
  Language,
  PaidProgramId,
  PaymentGatewayMethod,
  PaymentOrder,
  SiteConfig,
  TradingPlatform,
} from '../types/trading';

interface CheckoutModalProps {
  isOpen: boolean;
  lang: Language;
  user: User | null;
  siteConfig: SiteConfig;
  program: PaidProgramId;
  size: AccountSize;
  platform: TradingPlatform;
  baseFee: number;
  profitSplit: number;
  payoutCadence: number;
  onSignIn: () => Promise<User | null>;
  onClose: () => void;
  onOrderComplete: (account: FundedAccount, order: PaymentOrder) => void;
  existingReferences?: string[];
}

export function CheckoutModal({
  isOpen,
  lang,
  user,
  siteConfig,
  program,
  size,
  platform,
  baseFee,
  profitSplit,
  payoutCadence,
  onSignIn,
  onClose,
  onOrderComplete,
  existingReferences = [],
}: CheckoutModalProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [name, setName] = useState(user?.displayName || '');
  const [country, setCountry] = useState('Bangladesh');
  const [paymentMethod, setPaymentMethod] = useState<PaymentGatewayMethod>('bKash');
  const [promoInput, setPromoInput] = useState('');
  const [promoStatus, setPromoStatus] = useState<'none' | 'applied' | 'invalid'>('none');

  const [trxId, setTrxId] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [receipt, setReceipt] = useState<{
    account: FundedAccount;
    order: PaymentOrder;
    verificationNote: string;
  } | null>(null);
  const [attachedRef, setAttachedRef] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    try {
      const refCode = localStorage.getItem('ak_ref_code') || '';
      setAttachedRef(refCode.trim().toUpperCase());
    } catch {
      // ignore storage errors
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const enabledGateways: PaymentGatewayMethod[] = [];
  if (siteConfig.bkashEnabled) enabledGateways.push('bKash');
  if (siteConfig.nagadEnabled) enabledGateways.push('Nagad');
  if (siteConfig.binanceEnabled) enabledGateways.push('USDT (BEP20)');
  if (siteConfig.bankEnabled) enabledGateways.push('Bank Transfer');

  const activeMethod: PaymentGatewayMethod | undefined = enabledGateways.includes(paymentMethod)
    ? paymentMethod
    : enabledGateways[0];

  const t = COPY[lang].checkout;
  const discountRate = Math.min(80, Math.max(0, siteConfig.promoDiscountPct)) / 100;
  const finalFee =
    promoStatus === 'applied' ? Math.max(1, Math.round(baseFee * (1 - discountRate))) : baseFee;
  const bdtAmount = Math.round(finalFee * (siteConfig.bdtRate || 120));

  const configuredPromo = (siteConfig.promoCode || 'AK10').trim().toUpperCase();

  const handleCopy = (key: string, text: string) => {
    void navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const handleApplyPromo = () => {
    const code = promoInput.trim().toUpperCase();
    if (configuredPromo && code === configuredPromo) {
      setPromoStatus('applied');
    } else {
      setPromoStatus('invalid');
    }
  };

  const handleNextStep = (e: FormEvent) => {
    e.preventDefault();
    if (!siteConfig.allowNewOrders || !activeMethod) {
      setErrorMsg(
        lang === 'bn'
          ? 'বর্তমানে পেমেন্ট গেটওয়ে সাময়িকভাবে বন্ধ আছে।'
          : 'Checkout is currently paused by Admin.'
      );
      return;
    }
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

    if (!siteConfig.allowNewOrders || !activeMethod) {
      setErrorMsg(
        lang === 'bn'
          ? 'বর্তমানে নতুন অর্ডার গ্রহণ বন্ধ আছে।'
          : 'New orders are currently paused by Admin.'
      );
      return;
    }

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

    const cleanTrx = trxId
      .trim()
      .replace(/[/\s]+/g, '-')
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 120);
    if (cleanTrx.length < 4) {
      setErrorMsg(
        lang === 'bn'
          ? 'কমপক্ষে ৪ অক্ষরের বৈধ ট্রানজেকশন আইডি বা ব্যাংক রেফারেন্স (অক্ষর, সংখ্যা বা হাইফেন) দিন।'
          : 'Please enter a valid transaction reference (min 4 alphanumeric characters).'
      );
      return;
    }

    const isDuplicateRef = existingReferences.some(
      (r) => r.trim().toUpperCase() === cleanTrx.toUpperCase()
    );
    if (isDuplicateRef) {
      setErrorMsg(
        lang === 'bn'
          ? 'এই ট্রানজেকশন আইডি (TrxID) দিয়ে ইতোমধ্যে একটি ডিপোজিট জমা দেওয়া হয়েছে। নতুন পেমেন্টের TrxID দিন।'
          : 'Duplicate transaction reference detected. Please enter a unique payment TrxID.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const verification = await verifyDepositWithAi({
        lang,
        paymentMethod: activeMethod,
        gatewayReference: cleanTrx,
        amountUsd: finalFee,
        program,
        size,
      });

      if (verification.decision === 'rejected') {
        setErrorMsg(verification.reason);
        return;
      }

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
        paymentMethod: activeMethod,
        gatewayReference: cleanTrx,
        paymentStatus: verification.decision,
        ruleOverride: siteConfig.programRules[program],
      });

      setReceipt({ ...result, verificationNote: verification.reason });
      setStep(3);
      onOrderComplete(result.account, result.order);
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'Payment gateway verification failed.';
      if (/permission|denied|already exists/i.test(raw)) {
        setErrorMsg(
          lang === 'bn'
            ? 'এই ট্রানজেকশন আইডি (TrxID / TXID) ইতোমধ্যে ব্যবহৃত হয়েছে অথবা সার্ভার নিরাপত্তায় অর্ডারটি ব্লক করা হয়েছে। অনুগ্রহ করে নতুন ও সঠিক TrxID দিন।'
            : 'This transaction reference has already been used globally or failed server policy validation. Please enter a unique valid reference.'
        );
      } else {
        setErrorMsg(raw);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const resetAndClose = () => {
    setStep(1);
    setTrxId('');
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
              {(activeMethod === 'bKash' ||
                activeMethod === 'Nagad' ||
                activeMethod === 'Bank Transfer') && (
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
              {enabledGateways.length === 0 ? (
                <div className="p-3 rounded-lg border border-amber-500/40 bg-amber-500/10 text-xs text-amber-300">
                  {lang === 'bn'
                    ? 'কোনো পেমেন্ট গেটওয়ে সক্রিয় নেই। অনুগ্রহ করে পরে চেষ্টা করুন।'
                    : 'No payment gateways are currently active.'}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {enabledGateways.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setPaymentMethod(m)}
                      className={`py-2.5 px-2.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                        activeMethod === m
                          ? 'bg-[#1E2633] border-emerald-400/70 text-[#F8FAFC]'
                          : 'bg-[#11161D] border-[#1E2633] text-[#8B98A9] hover:text-[#CBD5E1]'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#94A3B8]">
                {lang === 'bn'
                  ? `প্রোমো কোড (${configuredPromo} · ${siteConfig.promoDiscountPct}% ছাড়)`
                  : `Promo Code (${configuredPromo} · ${siteConfig.promoDiscountPct}% off)`}
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value)}
                  placeholder={configuredPromo}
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
                <p className="text-xs text-emerald-400">
                  {lang === 'bn'
                    ? `${siteConfig.promoDiscountPct}% ডিসকাউন্ট প্রয়োগ করা হয়েছে`
                    : `${siteConfig.promoDiscountPct}% discount applied`}
                </p>
              )}
              {promoStatus === 'invalid' && (
                <p className="text-xs text-amber-400">{t.promoInvalid}</p>
              )}
              {attachedRef && (
                <p className="text-xs text-[#8B98A9] font-mono-tabular">
                  {lang === 'bn'
                    ? `পার্টনার রেফারেল সংযুক্ত: ${attachedRef}`
                    : `Partner Referral Attached: ${attachedRef}`}
                </p>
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

            {(activeMethod === 'bKash' || activeMethod === 'Nagad') && (
              <div className="p-4 rounded-lg bg-[#11161D] border border-[#1E2633] space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#94A3B8]">
                    {activeMethod} Personal (Send Money)
                  </span>
                  <span className="font-mono-tabular font-bold text-emerald-400">
                    ৳{bdtAmount.toLocaleString('en-US')} BDT
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 p-2.5 rounded bg-[#090C10] border border-[#1E2633]">
                  <span className="font-mono-tabular text-sm text-[#F8FAFC]">
                    {activeMethod === 'bKash' ? siteConfig.bkashNumber : siteConfig.nagadNumber}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy(
                        'mfs',
                        activeMethod === 'bKash' ? siteConfig.bkashNumber : siteConfig.nagadNumber
                      )
                    }
                    className="inline-flex items-center gap-1 text-xs text-emerald-400 hover:text-emerald-300 cursor-pointer"
                  >
                    {copiedKey === 'mfs' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedKey === 'mfs' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <p className="text-[11px] text-[#8B98A9]">
                  {lang === 'bn'
                    ? `উপরের ${activeMethod} পারসোনাল নম্বরে Send Money করে নিচে TrxID লিখুন।`
                    : `Send Money to the ${activeMethod} Personal number above and submit your TrxID.`}
                </p>
                <div className="space-y-1">
                  <label className="block text-xs text-[#94A3B8]">
                    {lang === 'bn' ? `${activeMethod} TrxID দিন` : `Enter ${activeMethod} TrxID`}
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

            {activeMethod === 'USDT (BEP20)' && (
              <div className="p-4 rounded-lg bg-[#11161D] border border-[#1E2633] space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#94A3B8]">
                    Binance Wallet · {siteConfig.binanceNetwork}
                  </span>
                  <span className="font-mono-tabular font-bold text-emerald-400">
                    ${finalFee} USDT
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 p-2.5 rounded bg-[#090C10] border border-[#1E2633]">
                  <span className="font-mono-tabular text-xs text-[#F8FAFC] break-all">
                    {siteConfig.binanceAddress}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy('usdt', siteConfig.binanceAddress)}
                    className="inline-flex items-center gap-1 text-xs text-emerald-400 hover:text-emerald-300 shrink-0 cursor-pointer"
                  >
                    {copiedKey === 'usdt' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedKey === 'usdt' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <p className="text-[11px] text-amber-300">
                  {lang === 'bn'
                    ? `সতর্কতা: শুধুমাত্র ${siteConfig.binanceNetwork} নেটওয়ার্কে USDT পাঠান। অন্য নেটওয়ার্কে পাঠালে ফান্ড হারিয়ে যাবে।`
                    : `Network Warning: Send USDT via ${siteConfig.binanceNetwork} only.`}
                </p>
                <div className="space-y-1">
                  <label className="block text-xs text-[#94A3B8]">
                    {lang === 'bn' ? 'Binance TXID হ্যাশ দিন' : 'Enter BEP20 TXID Hash'}
                  </label>
                  <input
                    type="text"
                    value={trxId}
                    onChange={(e) => setTrxId(e.target.value)}
                    placeholder="e.g. 0x9f84a2c1e0..."
                    className="w-full px-3 py-2 text-xs font-mono-tabular bg-[#090C10] border border-[#1E2633] rounded-lg text-[#F1F5F9] focus:outline-none focus:border-emerald-400"
                  />
                </div>
              </div>
            )}

            {activeMethod === 'Bank Transfer' && (
              <div className="p-4 rounded-lg bg-[#11161D] border border-[#1E2633] space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 text-[#CBD5E1] font-medium">
                    <Building2 className="w-4 h-4 text-emerald-400" />
                    <span>{siteConfig.bankName}</span>
                  </span>
                  <span className="font-mono-tabular font-bold text-emerald-400">
                    ৳{bdtAmount.toLocaleString('en-US')} BDT
                  </span>
                </div>

                <div className="rounded bg-[#090C10] border border-[#1E2633] divide-y divide-[#1E2633] text-xs">
                  <div className="px-3 py-2 flex items-center justify-between gap-2">
                    <span className="text-[#8B98A9]">Account Name</span>
                    <span className="font-medium text-[#F8FAFC]">
                      {siteConfig.bankAccountName}
                    </span>
                  </div>
                  <div className="px-3 py-2 flex items-center justify-between gap-2">
                    <span className="text-[#8B98A9]">Account No.</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono-tabular text-[#F8FAFC]">
                        {siteConfig.bankAccountNumber}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy('bank', siteConfig.bankAccountNumber)}
                        className="inline-flex items-center gap-1 text-emerald-400 hover:text-emerald-300 cursor-pointer"
                      >
                        {copiedKey === 'bank' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedKey === 'bank' ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  </div>
                </div>

                <p className="text-[11px] text-[#8B98A9]">
                  {lang === 'bn'
                    ? 'NPSB, BEFTN অথবা ব্যাংক/কার্ড অ্যাপ থেকে উপরের ব্যাংক অ্যাকাউন্টে টাকা পাঠিয়ে নিচে রেফারেন্স নম্বর দিন।'
                    : 'Deposit via BEFTN, NPSB, or bank/card transfer to the account above and enter the transaction reference.'}
                </p>

                <div className="space-y-1">
                  <label className="block text-xs text-[#94A3B8]">
                    {lang === 'bn' ? 'ব্যাংক / NPSB রেফারেন্স নম্বর দিন' : 'Enter Bank / NPSB Reference No.'}
                  </label>
                  <input
                    type="text"
                    value={trxId}
                    onChange={(e) => setTrxId(e.target.value)}
                    placeholder="e.g. MDB-842910"
                    className="w-full px-3 py-2 text-xs font-mono-tabular uppercase bg-[#090C10] border border-[#1E2633] rounded-lg text-[#F1F5F9] focus:outline-none focus:border-emerald-400"
                  />
                </div>
              </div>
            )}

            <div className="rounded-lg border border-[#1E2633] bg-[#090C10] px-3.5 py-2.5 text-[11px] text-[#94A3B8]">
              {lang === 'bn'
                ? 'ডিপোজিট নিরাপত্তা নীতি: Binance BEP20 (0x... TXID) সরাসরি ব্লকচেইনে অটো-ভেরিফাই হয়। পারসোনাল bKash, Nagad ও ব্যাংক ডিপোজিটে AI প্রথমে ভুয়া/ডুপ্লিকেট TrxID আটকায় এবং আপনার পেমেন্টটি অ্যাডমিন SMS/ব্যাংক যাচাইয়ের জন্য Pending রাখে (যাচাই হলেই ট্রেডিং চালু হবে)।'
                : 'Deposit Security: BEP20 (0x... TXID) is verified directly on BNB Smart Chain. Personal bKash, Nagad & Bank transfers undergo spam/duplicate screening and stay Pending until Admin confirms receipt in SMS/Statement.'}
            </div>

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
              <CheckCircle2
                className={`w-6 h-6 shrink-0 mt-0.5 ${
                  receipt.order.paymentStatus === 'verified' ? 'text-emerald-400' : 'text-amber-400'
                }`}
              />
              <div className="space-y-1">
                <p className="text-sm text-[#E2E8F0]">
                  {t.successDesc.replace('{acc}', receipt.account.accountNumber)}
                </p>
                <p className="text-xs text-[#94A3B8]">{receipt.verificationNote}</p>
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
                <span className="text-[#8B98A9]">Deposit Verification</span>
                <span
                  className={`font-mono-tabular font-semibold capitalize ${
                    receipt.order.paymentStatus === 'verified'
                      ? 'text-emerald-400'
                      : 'text-amber-400'
                  }`}
                >
                  {receipt.order.paymentStatus === 'verified'
                    ? lang === 'bn'
                      ? 'যাচাইকৃত (ট্রেডিং চালু)'
                      : 'Verified (Trading Active)'
                    : lang === 'bn'
                      ? 'অ্যাডমিন রিভিউ (Pending)'
                      : 'Pending Admin Review'}
                </span>
              </div>
              <div className="px-4 py-2.5 flex justify-between">
                <span className="text-[#8B98A9]">Amount Settled</span>
                <span className="font-mono-tabular font-semibold text-emerald-400">
                  ${receipt.order.amountUsd} USD
                </span>
              </div>
              {attachedRef && (
                <div className="px-4 py-2.5 flex justify-between">
                  <span className="text-[#8B98A9]">Partner Attribution</span>
                  <span className="font-mono-tabular text-[#CBD5E1]">{attachedRef}</span>
                </div>
              )}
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
