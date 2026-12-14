import { useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { AdminPanel } from './components/AdminPanel';
import { ChallengeConfigurator } from './components/ChallengeConfigurator';
import { CheckoutModal } from './components/CheckoutModal';
import { FaqAndFooter } from './components/FaqAndFooter';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { PayoutScalingSection } from './components/PayoutScalingSection';
import { ProofAndPayouts } from './components/ProofAndPayouts';
import { TraderPortal } from './components/TraderPortal';
import { COPY, INITIAL_ACCOUNTS } from './data/propFirmData';
import { ADMIN_EMAIL, auth, googleProvider } from './lib/firebase';
import {
  checkFreeTrialClaimed,
  claimFreeTrialAccountBatch,
  ensureUserProfile,
  subscribeUserAccounts,
  subscribeUserOrders,
  subscribeUserPayouts,
  subscribeUserTickets,
} from './lib/firestoreService';
import {
  AccountSize,
  FundedAccount,
  Language,
  PaidProgramId,
  PaymentOrder,
  PayoutRecord,
  SupportTicket,
  TradingPlatform,
  ViewMode,
} from './types/trading';

const STORAGE_KEY = 'akash_funded_demo_v2';

export default function App() {
  const [lang, setLang] = useState<Language>('bn');
  const [viewMode, setViewMode] = useState<ViewMode>('landing');

  // Firebase Auth State
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);

  // Free Trial State (1-time per user)
  const [freeTrialClaimed, setFreeTrialClaimed] = useState(false);
  const [claimingTrial, setClaimingTrial] = useState(false);

  // Challenge Configurator State (Defaulting to $5,000 $20 Special 2-Step!)
  const [program, setProgram] = useState<PaidProgramId>('two-step');
  const [size, setSize] = useState<AccountSize>(5000);
  const [platform, setPlatform] = useState<TradingPlatform>('MetaTrader 5');
  const [upgradeSplit, setUpgradeSplit] = useState(false);
  const [upgradeWeekly, setUpgradeWeekly] = useState(false);

  // Payment Gateway Checkout State
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutPayload, setCheckoutPayload] = useState({
    fee: 20,
    split: 80,
    cadence: 10,
  });

  // Live Firestore State (when authenticated) & Demo Fallback (when signed out)
  const [liveAccounts, setLiveAccounts] = useState<FundedAccount[]>([]);
  const [liveOrders, setLiveOrders] = useState<PaymentOrder[]>([]);
  const [livePayouts, setLivePayouts] = useState<PayoutRecord[]>([]);
  const [liveTickets, setLiveTickets] = useState<SupportTicket[]>([]);

  const [demoAccounts, setDemoAccounts] = useState<FundedAccount[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as FundedAccount[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return INITIAL_ACCOUNTS;
  });

  const [activeAccountId, setActiveAccountId] = useState<string>(
    INITIAL_ACCOUNTS[0].id
  );

  // Auth Listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (firebaseUser) {
        void ensureUserProfile(firebaseUser);
      }
    });
    return unsub;
  }, []);

  // Firestore Live Subscriptions (gated on authReady + user)
  useEffect(() => {
    if (!authReady || !user) {
      setLiveAccounts([]);
      setLiveOrders([]);
      setLivePayouts([]);
      setLiveTickets([]);
      setFreeTrialClaimed(false);
      return;
    }

    void checkFreeTrialClaimed(user.uid).then(setFreeTrialClaimed);

    const unsubAccounts = subscribeUserAccounts(user.uid, (list) => {
      setLiveAccounts(list);
      if (list.length > 0) {
        setActiveAccountId((prev) =>
          list.some((a) => a.id === prev) ? prev : list[0].id
        );
      }
    });
    const unsubOrders = subscribeUserOrders(user.uid, setLiveOrders);
    const unsubPayouts = subscribeUserPayouts(user.uid, setLivePayouts);
    const unsubTickets = subscribeUserTickets(user.uid, setLiveTickets);

    return () => {
      unsubAccounts();
      unsubOrders();
      unsubPayouts();
      unsubTickets();
    };
  }, [authReady, user]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(demoAccounts));
    } catch {
      // ignore
    }
  }, [demoAccounts]);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const handleSignIn = async (): Promise<User | null> => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      return cred.user;
    } catch (error) {
      console.error('Google Sign-In failed:', error);
      return null;
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    if (viewMode === 'admin') {
      setViewMode('landing');
    }
    setActiveAccountId(demoAccounts[0]?.id ?? INITIAL_ACCOUNTS[0].id);
  };

  const handleClaimFreeTrial = async () => {
    if (claimingTrial || freeTrialClaimed) return;
    setClaimingTrial(true);
    try {
      let activeUser = user;
      if (!activeUser) {
        activeUser = await handleSignIn();
        if (!activeUser) return;
      }

      const alreadyClaimed = await checkFreeTrialClaimed(activeUser.uid);
      if (alreadyClaimed) {
        setFreeTrialClaimed(true);
        setViewMode('portal');
        return;
      }

      const trialAccount = await claimFreeTrialAccountBatch({
        uid: activeUser.uid,
        traderName: activeUser.displayName || activeUser.email?.split('@')[0] || 'AK Trial Trader',
        platform,
      });

      setFreeTrialClaimed(true);
      setActiveAccountId(trialAccount.id);
      setViewMode('portal');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setClaimingTrial(false);
    }
  };

  const scrollToSection = (sectionId: string) => {
    if (viewMode !== 'landing') {
      setViewMode('landing');
      setTimeout(() => {
        if (sectionId === 'top') {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
          document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
        }
      }, 40);
      return;
    }

    if (sectionId === 'top') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleOpenPortal = () => {
    setViewMode('portal');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleProceedCheckout = (
    finalFee: number,
    finalSplit: number,
    finalCadence: number
  ) => {
    setCheckoutPayload({
      fee: finalFee,
      split: finalSplit,
      cadence: finalCadence,
    });
    setCheckoutOpen(true);
  };

  const handleOrderComplete = (newAcc: FundedAccount) => {
    setActiveAccountId(newAcc.id);
    setViewMode('portal');
  };

  const handleUpdateDemoAccount = (updated: FundedAccount) => {
    setDemoAccounts((prev) =>
      prev.map((acc) => (acc.id === updated.id ? updated : acc))
    );
  };

  const handleResetDemo = () => {
    setDemoAccounts(INITIAL_ACCOUNTS);
    setActiveAccountId(INITIAL_ACCOUNTS[0].id);
  };

  const displayedAccounts = user ? liveAccounts : demoAccounts;
  const isAdmin =
    Boolean(user?.emailVerified) && user?.email === ADMIN_EMAIL;

  return (
    <div className="min-h-screen bg-[#090C10] text-[#F1F5F9] flex flex-col">
      <Header
        lang={lang}
        viewMode={viewMode}
        onNavigateSection={scrollToSection}
        onOpenPortal={handleOpenPortal}
        onGetFunded={() => scrollToSection('challenges')}
      />

      <main className="flex-1">
        {viewMode === 'landing' && (
          <>
            <HeroSection
              lang={lang}
              viewMode={viewMode}
              user={user}
              freeTrialClaimed={freeTrialClaimed}
              claimingTrial={claimingTrial}
              onSignIn={() => void handleSignIn()}
              onSignOut={() => void handleSignOut()}
              onChangeLang={setLang}
              onChangeView={(v) => {
                setViewMode(v);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onConfigureClick={() => {
                setProgram('two-step');
                setSize(5000);
                scrollToSection('challenges');
              }}
              onClaimFreeTrial={() => void handleClaimFreeTrial()}
            />

            <ChallengeConfigurator
              lang={lang}
              program={program}
              size={size}
              platform={platform}
              upgradeSplit={upgradeSplit}
              upgradeWeekly={upgradeWeekly}
              freeTrialClaimed={freeTrialClaimed}
              claimingTrial={claimingTrial}
              onSelectProgram={setProgram}
              onSelectSize={setSize}
              onSelectPlatform={setPlatform}
              onToggleSplit={() => setUpgradeSplit((p) => !p)}
              onToggleWeekly={() => setUpgradeWeekly((p) => !p)}
              onProceedCheckout={handleProceedCheckout}
              onClaimFreeTrial={() => void handleClaimFreeTrial()}
            />

            <PayoutScalingSection lang={lang} defaultSize={size} />

            <ProofAndPayouts lang={lang} />

            <FaqAndFooter
              lang={lang}
              onNavigateSection={scrollToSection}
              onOpenPortal={handleOpenPortal}
            />
          </>
        )}

        {viewMode === 'portal' && (
          <>
            <div className="border-b border-[#1E2633] bg-[#0B0F14]">
              <div className="max-w-[1200px] mx-auto px-6 py-2 flex flex-wrap items-center justify-between gap-4">
                <span className="text-xs text-[#8B98A9]">
                  {user
                    ? lang === 'bn'
                      ? `লাইভ ডাটাবেজ সংযুক্ত · ${user.email}`
                      : `Live Firestore Connected · ${user.email}`
                    : lang === 'bn'
                      ? 'ট্রেডার পোর্টাল · ডেমো প্রিভিউ'
                      : 'Trader Portal · Demo Preview'}
                </span>
                <div className="flex items-center gap-3">
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => setViewMode('admin')}
                      className="px-2.5 py-1 text-xs font-medium rounded-md bg-amber-500/20 text-amber-300 cursor-pointer"
                    >
                      {COPY[lang].utilityBar.adminTab}
                    </button>
                  )}
                  <div className="flex items-center p-0.5 bg-[#11161D] border border-[#1E2633] rounded-lg">
                    <button
                      type="button"
                      onClick={() => setLang('bn')}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                        lang === 'bn'
                          ? 'bg-[#1E2633] text-[#F1F5F9]'
                          : 'text-[#8B98A9] hover:text-[#F1F5F9]'
                      }`}
                    >
                      বাংলা
                    </button>
                    <button
                      type="button"
                      onClick={() => setLang('en')}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                        lang === 'en'
                          ? 'bg-[#1E2633] text-[#F1F5F9]'
                          : 'text-[#8B98A9] hover:text-[#F1F5F9]'
                      }`}
                    >
                      EN
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <TraderPortal
              lang={lang}
              user={user}
              accounts={displayedAccounts}
              orders={liveOrders}
              payouts={livePayouts}
              tickets={liveTickets}
              activeAccountId={activeAccountId}
              freeTrialClaimed={freeTrialClaimed}
              claimingTrial={claimingTrial}
              onSignIn={() => void handleSignIn()}
              onSelectAccount={setActiveAccountId}
              onUpdateLocalAccount={handleUpdateDemoAccount}
              onResetDemo={handleResetDemo}
              onBackToSite={() => scrollToSection('top')}
              onNewChallenge={() => scrollToSection('challenges')}
              onClaimFreeTrial={() => void handleClaimFreeTrial()}
            />
          </>
        )}

        {viewMode === 'admin' && isAdmin && (
          <AdminPanel
            lang={lang}
            onBackToOverview={() => setViewMode('landing')}
          />
        )}
      </main>

      <CheckoutModal
        isOpen={checkoutOpen}
        lang={lang}
        user={user}
        program={program}
        size={size}
        platform={platform}
        baseFee={checkoutPayload.fee}
        profitSplit={checkoutPayload.split}
        payoutCadence={checkoutPayload.cadence}
        onSignIn={handleSignIn}
        onClose={() => setCheckoutOpen(false)}
        onOrderComplete={handleOrderComplete}
      />
    </div>
  );
}
