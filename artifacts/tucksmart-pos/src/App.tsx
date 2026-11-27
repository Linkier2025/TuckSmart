import { type FormEvent, type ReactNode, useCallback, useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import {
  ArrowDownToLine, ArrowLeft, ArrowRight, ArrowUpFromLine, BarChart3, BookOpen,
  Box, Check, CheckCircle2, ChevronDown, ChevronRight, CircleDollarSign, Clock3, CreditCard,
  FileText, Home as HomeIcon, LayoutDashboard, LogOut, Menu, Minus, Package,
  Pencil, Plus, ReceiptText, RotateCcw, Search, Settings2, ShoppingCart, Trash2, TrendingUp,
  UserRound, Users, WalletCards, X, Zap,
} from 'lucide-react';
import { Redirect, Route, Router as WouterRouter, Switch, useLocation, Link } from 'wouter';
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { ClerkProvider, Show, SignIn, SignUp, useClerk, useUser } from '@clerk/react';
import { publishableKeyFromHost } from '@clerk/react/internal';
import { shadcn } from '@clerk/themes';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import { EMPTY_POS_STATE, makeRecordId, type PosState, type PosRecordId, type PosProduct, type PosSale, type PosCredit, type PosChangeOwed, type PosCashTransaction, type PosShopProfile } from '@workspace/api-zod';
import { useShopSync } from '@/pos-sync';
import tucksmartIcon from '@assets/image_1790397123526.png';

type Product = PosProduct;
type Sale = PosSale;
type Credit = PosCredit;
type ChangeOwed = PosChangeOwed;
type CashTx = PosCashTransaction;
type Profile = PosShopProfile;
type CartItem = Product & { quantity: number };

const queryClient = new QueryClient();
const today = () => new Date().toISOString();
const dayKey = (value: string | Date) => new Date(value).toISOString().slice(0, 10);
const money = (value: number) => `$${value.toFixed(2)}`;
const initials = (name: string) => name.split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase() || 'TS';
const clerkPubKey = publishableKeyFromHost(
  window.location.hostname,
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY,
);
const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;
const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');

function stripBase(path: string): string {
  return basePath && path.startsWith(basePath)
    ? path.slice(basePath.length) || '/'
    : path;
}

function useStoredState<T>(key: string, initial: T | (() => T)) {
  const [value, setValue] = useState<T>(() => {
    const saved = localStorage.getItem(key);
    if (saved) {
      try { return JSON.parse(saved) as T; } catch { /* use initial value */ }
    }
    return typeof initial === 'function' ? (initial as () => T)() : initial;
  });
  useEffect(() => { localStorage.setItem(key, JSON.stringify(value)); }, [key, value]);
  return [value, setValue] as const;
}

function usePosField<K extends keyof PosState>(
  setState: Dispatch<SetStateAction<PosState>>,
  key: K,
) {
  return useCallback((next: SetStateAction<PosState[K]>) => {
    setState((current) => ({
      ...current,
      [key]: typeof next === 'function'
        ? (next as (value: PosState[K]) => PosState[K])(current[key])
        : next,
    }));
  }, [key, setState]);
}

function App() {
  if (!clerkPubKey) throw new Error('Missing VITE_CLERK_PUBLISHABLE_KEY for account sign-in.');
  return (
    <TooltipProvider>
      <ErrorBoundary>
        <WouterRouter base={basePath}>
          <ClerkRouter />
        </WouterRouter>
      </ErrorBoundary>
      <Toaster />
    </TooltipProvider>
  );
}

function ClerkRouter() {
  const [, setLocation] = useLocation();
  return (
    <ClerkProvider
      publishableKey={clerkPubKey}
      proxyUrl={clerkProxyUrl}
      appearance={clerkAppearance}
      signInUrl={`${basePath}/sign-in`}
      signUpUrl={`${basePath}/sign-up`}
      localization={{
        signIn: { start: { title: 'Welcome back', subtitle: 'Sign in to manage your shop.' } },
        signUp: { start: { title: 'Set up your shop', subtitle: 'Create an account to keep your records in sync.' } },
      }}
      routerPush={(to) => setLocation(stripBase(to))}
      routerReplace={(to) => setLocation(stripBase(to), { replace: true })}
    >
      <QueryClientProvider client={queryClient}>
        <ClerkQueryClientCacheInvalidator />
        <Switch>
          <Route path="/" component={HomeRedirect} />
          <Route path="/sign-in/*?" component={SignInPage} />
          <Route path="/sign-up/*?" component={SignUpPage} />
          <Route component={ProtectedApp} />
        </Switch>
      </QueryClientProvider>
    </ClerkProvider>
  );
}

const clerkAppearance = {
  theme: shadcn,
  cssLayerName: 'clerk',
  options: {
    logoPlacement: 'inside' as const,
    logoLinkUrl: basePath || '/',
    logoImageUrl: `${window.location.origin}${basePath}/logo.svg`,
  },
  variables: {
    colorPrimary: '#1e7150',
    colorForeground: '#182a20',
    colorMutedForeground: '#657a70',
    colorDanger: '#da4038',
    colorBackground: '#ffffff',
    colorInput: '#ffffff',
    colorInputForeground: '#182a20',
    colorNeutral: '#182a20',
    fontFamily: "'DM Sans', sans-serif",
    borderRadius: '0.85rem',
  },
  elements: {
    rootBox: 'w-full flex justify-center',
    cardBox: 'bg-white rounded-2xl w-[440px] max-w-full overflow-hidden border border-[#d6e2da] shadow-lg',
    card: '!shadow-none !border-0 !bg-transparent !rounded-none',
    footer: '!shadow-none !border-0 !bg-transparent !rounded-none',
    headerTitle: 'text-[#182a20] font-bold',
    headerSubtitle: 'text-[#657a70]',
    socialButtonsBlockButtonText: 'text-[#182a20]',
    formFieldLabel: 'text-[#182a20]',
    footerActionLink: 'text-[#1e7150] font-semibold',
    footerActionText: 'text-[#657a70]',
    dividerText: 'text-[#657a70]',
    identityPreviewEditButton: 'text-[#1e7150]',
    formFieldSuccessText: 'text-[#1e7150]',
    alertText: 'text-[#da4038]',
    logoBox: 'h-10',
    logoImage: 'h-10 w-auto',
    socialButtonsBlockButton: 'border-[#d6e2da] bg-white',
    formButtonPrimary: 'bg-[#1e7150] hover:bg-[#185d42] text-white',
    formFieldInput: 'border-[#d6e2da] bg-white text-[#182a20]',
    footerAction: 'text-[#657a70]',
    dividerLine: 'bg-[#d6e2da]',
    alert: 'border-[#da4038]',
    otpCodeFieldInput: 'border-[#d6e2da] bg-white text-[#182a20]',
    formFieldRow: 'text-[#182a20]',
    main: 'text-[#182a20]',
  },
};

function SignInPage() {
  return (
    <main className="clerk-auth-page">
      <SignIn routing="path" path={`${basePath}/sign-in`} signUpUrl={`${basePath}/sign-up`} />
    </main>
  );
}

function SignUpPage() {
  return (
    <main className="clerk-auth-page">
      <SignUp routing="path" path={`${basePath}/sign-up`} signInUrl={`${basePath}/sign-in`} />
    </main>
  );
}

function HomeRedirect() {
  return (
    <>
      <Show when="signed-in"><Redirect to="/pos" /></Show>
      <Show when="signed-out"><WelcomePage /></Show>
    </>
  );
}

function WelcomePage() {
  const [, setLocation] = useLocation();
  return (
    <main className="simple-auth-screen">
      <section className="simple-auth-card">
        <img className="simple-auth-logo" src={tucksmartIcon} alt="TuckSmart" />
        <div className="simple-auth-brand">TuckSmart</div>
        <h1>Your shop, in sync.</h1>
        <p className="simple-auth-intro">Record sales, track stock and keep your shop running — even when the connection drops.</p>
        <div className="welcome-points">
          <span><CheckCircle2 size={16} /> Work offline. Sync when you’re back online.</span>
          <span><CheckCircle2 size={16} /> Pick up your shop records on another device.</span>
        </div>
        <button className="btn btn-primary btn-full simple-auth-submit" onClick={() => setLocation('/sign-up')} data-testid="button-welcome-signup">
          Create an account <ArrowRight size={16} />
        </button>
        <button className="btn btn-ghost btn-full" onClick={() => setLocation('/sign-in')} data-testid="button-welcome-signin">
          I already have an account
        </button>
      </section>
    </main>
  );
}

function ProtectedApp() {
  return (
    <>
      <Show when="signed-in"><AppContent /></Show>
      <Show when="signed-out"><Redirect to="/" /></Show>
    </>
  );
}

function ClerkQueryClientCacheInvalidator() {
  const { addListener } = useClerk();
  const client = useQueryClient();
  const previousUser = useRef<string | null | undefined>(undefined);
  useEffect(() => addListener(({ user }) => {
    const userId = user?.id ?? null;
    if (previousUser.current !== undefined && previousUser.current !== userId) client.clear();
    previousUser.current = userId;
  }), [addListener, client]);
  return null;
}

function AppContent() {
  const [location, setLocation] = useLocation();
  const { user } = useUser();
  const { signOut } = useClerk();
  const ownerId = user?.id ?? '';
  const [state, setState] = useStoredState<PosState>(`ts_data_${ownerId}`, EMPTY_POS_STATE);
  const { status: syncStatus, error: syncError, conflicts, retry, pendingCount } = useShopSync(ownerId, state, setState);
  const setProfile = usePosField(setState, 'profile');
  const setProducts = usePosField(setState, 'products');
  const setSales = usePosField(setState, 'sales');
  const setCredits = usePosField(setState, 'credits');
  const setChangeOwed = usePosField(setState, 'changeOwed');
  const setCashTx = usePosField(setState, 'cashTx');
  const { profile, products, sales, credits, changeOwed, cashTx } = state;
  const [toast, setToast] = useState('');
  const [modal, setModal] = useState<'product' | 'money-in' | 'money-out' | 'credit' | 'change' | 'profile' | null>(null);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [selectedRecord, setSelectedRecord] = useState<Credit | ChangeOwed | null>(null);

  const notify = (message: string) => { setToast(message); window.setTimeout(() => setToast(''), 2600); };
  const go = (path: string) => setLocation(path);
  const dailySales = useMemo(() => sales.filter((sale) => dayKey(sale.date) === dayKey(new Date())).reduce((sum, sale) => sum + sale.paidAmount, 0) + credits.flatMap((credit) => credit.payments).filter((payment) => dayKey(payment.date) === dayKey(new Date())).reduce((sum, payment) => sum + payment.amount, 0), [sales, credits]);
  const dailyProfit = useMemo(() => sales.filter((sale) => dayKey(sale.date) === dayKey(new Date())).reduce((sum, sale) => sum + sale.profit * (sale.paidAmount / Math.max(sale.amount, .01)), 0), [sales]);
  const cashBalance = useMemo(() => cashTx.reduce((sum, tx) => sum + (tx.type === 'in' ? tx.amount : -tx.amount), 0) + sales.filter((sale) => dayKey(sale.date) === dayKey(new Date()) && sale.method === 'Cash').reduce((sum, sale) => sum + sale.paidAmount, 0), [cashTx, sales]);
  const outstandingCredit = credits.reduce((sum, credit) => sum + credit.original - credit.paid, 0);
  const outstandingChange = changeOwed.reduce((sum, record) => sum + record.original - record.paid, 0);

  if (!user) return null;
  const path = location === '/' ? '/' : location.replace(/\/$/, '');
  const page = path === '/' || path === '/pos' ? 'home' : path.slice(1);
  const title = page === 'home' ? profile.shopName || 'Your shop' : page === 'sale' ? 'New sale' : page === 'stock' ? 'Products' : page === 'sales' ? 'Sales history' : page === 'money' ? 'Money' : page === 'credit' ? 'Credit' : page === 'change' ? 'Change owed' : page === 'reports' ? 'Reports' : page === 'profile' ? 'Profile' : 'TuckSmart';
  const syncCopy: Record<typeof syncStatus, string> = {
    loading: 'Checking account',
    saved: 'Synced',
    offline: 'Offline · saved here',
    pending: `${pendingCount} change${pendingCount === 1 ? '' : 's'} waiting`,
    syncing: 'Syncing…',
    failed: 'Sync needs retry',
  };
  const handleLogout = () => { void signOut({ redirectUrl: basePath || '/' }); };
  const goBack = () => { if (window.history.length > 1) window.history.back(); else go('/'); };
  return (
    <div className="app-shell">
      <Sidebar page={page} profile={profile} outstandingCredit={outstandingCredit} outstandingChange={outstandingChange} />
      <main className="main-area">
        <header className="topbar">
          <div className="topbar-leading">{page !== 'home' && <button className="icon-btn topbar-back" onClick={goBack} aria-label="Go back" data-testid="button-topbar-back"><ArrowLeft size={18} /></button>}<div><div className="topbar-title">{title}</div><div className="topbar-date">{new Intl.DateTimeFormat('en', { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date())}</div></div></div>
          <div className="topbar-actions"><button className={`sync-pill sync-${syncStatus}`} onClick={retry} title={syncError || (conflicts.length ? `Review ${conflicts.length} synced conflict${conflicts.length === 1 ? '' : 's'}` : 'Tap to retry sync')} aria-label={`${syncCopy[syncStatus]}${syncError ? `: ${syncError}` : ''}`}><span className="sync-dot" /> {syncCopy[syncStatus]}</button><div className="user-chip"><span>{profile.fullName || user.fullName || user.primaryEmailAddress?.emailAddress}</span><div className="avatar">{initials(profile.fullName || user.fullName || 'TuckSmart')}</div></div></div>
        </header>
        <div className="content"><div className="content-inner fade-up">
          {page === 'home' && <CleanHomePage dailySales={dailySales} dailyProfit={dailyProfit} cashBalance={cashBalance} outstandingCredit={outstandingCredit} outstandingChange={outstandingChange} sales={sales} go={go} />}
          {page === 'sale' && <SalePageMobile products={products} setProducts={setProducts} setSales={setSales} credits={credits} setCredits={setCredits} changeOwed={changeOwed} setChangeOwed={setChangeOwed} notify={notify} go={go} />}
          {page === 'stock' && <StockPageCompact products={products} setProducts={setProducts} notify={notify} openProduct={(item) => { setEditingProduct(item); setModal('product'); }} onAdd={() => { setEditingProduct(null); setModal('product'); }} />}
          {page === 'sales' && <SalesPage sales={sales} />}
          {page === 'money' && <MoneyPage cashBalance={cashBalance} cashTx={cashTx} setCashTx={setCashTx} notify={notify} open={(kind) => setModal(kind)} />}
          {page === 'credit' && <CreditPage credits={credits} onSettle={(record) => { setSelectedRecord(record); setModal('credit'); }} />}
          {page === 'change' && <ChangePage records={changeOwed} onSettle={(record) => { setSelectedRecord(record); setModal('change'); }} />}
          {page === 'reports' && <ReportsPage sales={sales} credits={credits} />}
          {page === 'profile' && <ProfilePage profile={profile} email={user.primaryEmailAddress?.emailAddress || ''} syncCopy={syncCopy[syncStatus]} openProfile={() => setModal('profile')} onLogout={handleLogout} />}
          {!['home', 'sale', 'stock', 'sales', 'money', 'credit', 'change', 'reports', 'profile'].includes(page) && <EmptyPage title="Page not found" detail="That TuckSmart page is not available." goHome={() => go('/')} />}
        </div></div>
      </main>
      <BottomNav page={page} />
      {modal === 'product' && <ProductModal product={editingProduct} onClose={() => setModal(null)} onSave={(draft) => { const updatedAt = today(); setProducts((items) => editingProduct ? items.map((item) => item.id === editingProduct.id ? { ...draft, id: item.id, updatedAt } : item) : [...items, { ...draft, id: makeRecordId(), updatedAt }]); setModal(null); notify(editingProduct ? 'Product updated' : 'Product added to stock'); }} />}
      {modal === 'money-in' && <MoneyModal type="in" onClose={() => setModal(null)} onSave={(tx) => { setCashTx((items) => [...items, { ...tx, id: makeRecordId() }]); setModal(null); notify('Money in recorded'); }} />}
      {modal === 'money-out' && <MoneyModal type="out" balance={cashBalance} onClose={() => setModal(null)} onSave={(tx) => { setCashTx((items) => [...items, { ...tx, id: makeRecordId() }]); setModal(null); notify('Money out recorded'); }} />}
      {modal === 'credit' && selectedRecord && <SettlementModal type="credit" record={selectedRecord as Credit} onClose={() => { setModal(null); setSelectedRecord(null); }} onSave={(amount) => { const record = selectedRecord as Credit; const payment = { id: makeRecordId(), amount, date: today() }; setCredits((items) => items.map((item) => item.id === record.id ? { ...item, paid: Math.min(item.original, item.paid + amount), payments: [...item.payments, payment], updatedAt: today() } : item)); setCashTx((items) => [...items, { id: makeRecordId(), type: 'in', amount, reason: `Credit collected · ${record.customer}`, date: today() }]); setModal(null); setSelectedRecord(null); notify('Credit payment saved'); }} />}
      {modal === 'change' && selectedRecord && <SettlementModal type="change" record={selectedRecord as ChangeOwed} onClose={() => { setModal(null); setSelectedRecord(null); }} onSave={(amount) => { const record = selectedRecord as ChangeOwed; const payment = { id: makeRecordId(), amount, date: today() }; setChangeOwed((items) => items.map((item) => item.id === record.id ? { ...item, paid: Math.min(item.original, item.paid + amount), payments: [...item.payments, payment], updatedAt: today() } : item)); setCashTx((items) => [...items, { id: makeRecordId(), type: 'out', amount, reason: `Change repaid · ${record.customer}`, date: today() }]); setModal(null); setSelectedRecord(null); notify('Change repayment saved'); }} />}
      {modal === 'profile' && <ProfileModal profile={profile} onClose={() => setModal(null)} onSave={(next) => { setProfile({ ...next, updatedAt: today() }); setModal(null); notify('Profile saved'); }} />}
      {toast && <div className="toast-message" role="status">{toast}</div>}
    </div>
  );
}

function Sidebar({ page, profile, outstandingCredit, outstandingChange }: { page: string; profile: Profile; outstandingCredit: number; outstandingChange: number }) {
  const links = [{ href: '/', label: 'Overview', icon: LayoutDashboard }, { href: '/sale', label: 'New sale', icon: ShoppingCart }, { href: '/sales', label: 'Sales history', icon: ReceiptText }, { href: '/stock', label: 'Stock', icon: Package }, { href: '/money', label: 'Money', icon: WalletCards }, { href: '/credit', label: 'Credit', icon: BookOpen, badge: outstandingCredit > 0 }, { href: '/change', label: 'Change owed', icon: ArrowLeft, badge: outstandingChange > 0 }, { href: '/reports', label: 'Reports', icon: BarChart3 }];
  return <aside className="app-sidebar"><Link href="/" className="flex items-center gap-3 no-underline text-inherit" data-testid="link-brand"><div className="brand-mark"><Zap size={21} fill="currentColor" /></div><div><div className="brand-word text-[18px]">TuckSmart</div><div className="brand-sub">Daily control</div></div></Link><nav className="sidebar-nav">{links.map(({ href, label, icon: Icon, badge }) => <Link key={href} href={href} className={`sidebar-link ${page === (href === '/' ? 'home' : href.slice(1)) ? 'active' : ''}`} data-testid={`link-${label.toLowerCase().replaceAll(' ', '-')}`}><Icon size={18} /><span>{label}</span>{badge && <span className="nav-badge">!</span>}</Link>)}</nav><Link href="/profile" className={`sidebar-link mt-2 ${page === 'profile' ? 'active' : ''}`} data-testid="link-profile"><UserRound size={18} /><span>{profile.fullName}</span></Link><div className="sidebar-footer">Everything is saved on this device.<br />Made for the busy counter.</div></aside>;
}

function BottomNav({ page }: { page: string }) {
  const links = [{ href: '/', label: 'Home', icon: HomeIcon }, { href: '/sales', label: 'Sales', icon: ReceiptText }, { href: '/stock', label: 'Products', icon: Box }, { href: '/reports', label: 'Reports', icon: BarChart3 }, { href: '/profile', label: 'Profile', icon: UserRound }];
  return <nav className="bottom-nav">{links.map(({ href, label, icon: Icon }) => <Link key={href} href={href} className={`bottom-link ${page === (href === '/' ? 'home' : href.slice(1)) ? 'active' : ''}`} data-testid={`mobile-link-${label.toLowerCase()}`}><Icon /><span>{label}</span></Link>)}</nav>;
}

function CleanHomePage({ dailySales, dailyProfit, cashBalance, outstandingCredit, outstandingChange, sales, go }: { dailySales: number; dailyProfit: number; cashBalance: number; outstandingCredit: number; outstandingChange: number; sales: Sale[]; go: (path: string) => void }) {
  return <><button className="new-sale-banner" onClick={() => go('/sale')} data-testid="button-new-sale-hero"><span className="new-sale-icon"><ShoppingCart size={22} /></span><span className="new-sale-copy"><strong>New Sale</strong><span>Start a quick checkout</span></span><span className="new-sale-arrow"><ArrowRight size={18} /></span></button><div className="section-head home-section-head"><div className="section-title">Today's Overview</div></div><button className="cash-overview-card" onClick={() => go('/money')} data-testid="button-cash-overview"><span className="metric-icon"><WalletCards size={19} /></span><span className="cash-overview-copy"><strong>{money(cashBalance)}</strong><span>Cash in Drawer</span><em>Tap to manage money</em></span><ChevronRight size={21} /></button><div className="metric-grid"><Metric icon={CircleDollarSign} label="Today's Sales" value={money(dailySales)} /><Metric icon={TrendingUp} label="Today's Profit" value={money(dailyProfit)} /><Metric icon={BookOpen} label="Credit Sales" value={money(outstandingCredit)} tone="gold" onClick={() => go('/credit')} testId="button-credit-overview" /><Metric icon={RotateCcw} label="Outstanding Change" value={money(outstandingChange)} tone="coral" onClick={() => go('/change')} testId="button-change-overview" /></div>{sales.length ? <div className="home-recent card card-pad"><div className="section-head mt-0"><div className="section-title">Recent Sales</div><button className="btn btn-ghost" onClick={() => go('/sales')} data-testid="button-view-sales">View all <ChevronRight size={15} /></button></div>{sales.slice(0, 4).map((sale) => <SaleRow key={sale.id} sale={sale} />)}</div> : <div className="card empty-state home-empty"><div className="empty-icon"><Package size={22} /></div><h3>Your shop is ready</h3><p>Add your products to start recording sales.</p><button className="btn btn-primary" onClick={() => go('/stock')} data-testid="button-home-add-product"><Plus size={15} /> Add products</button></div>}</>;
}

function HomePage({ dailySales, dailyProfit, cashBalance, outstandingCredit, outstandingChange, sales, go }: { dailySales: number; dailyProfit: number; cashBalance: number; outstandingCredit: number; outstandingChange: number; sales: Sale[]; go: (path: string) => void }) {
  return <><button className="new-sale-banner" onClick={() => go('/sale')} data-testid="button-new-sale-hero"><span className="new-sale-icon"><ShoppingCart size={22} /></span><span className="new-sale-copy"><strong>New Sale</strong><span>Start a quick checkout</span></span><span className="new-sale-arrow"><ArrowRight size={18} /></span></button><div className="section-head home-section-head"><div className="section-title">Today's Overview</div></div><button className="cash-overview-card" onClick={() => go('/money')} data-testid="button-cash-overview"><span className="metric-icon"><WalletCards size={19} /></span><span className="cash-overview-copy"><strong>{money(cashBalance)}</strong><span>Cash in Drawer</span><em>Tap to manage money</em></span><ChevronRight size={21} /></button><div className="metric-grid"><Metric icon={CircleDollarSign} label="Today's Sales" value={money(dailySales)} /><Metric icon={TrendingUp} label="Today's Profit" value={money(dailyProfit)} /><Metric icon={BookOpen} label="Credit Sales" value={money(outstandingCredit)} tone="gold" onClick={() => go('/credit')} testId="button-credit-overview" /><Metric icon={RotateCcw} label="Outstanding Change" value={money(outstandingChange)} tone="coral" onClick={() => go('/change')} testId="button-change-overview" /></div><div className="section-head"><div className="section-title">Quick Actions</div></div><div className="quick-grid"><QuickAction icon={ShoppingCart} title="New Sale" onClick={() => go('/sale')} /><QuickAction icon={BookOpen} title="Credit" onClick={() => go('/credit')} /><QuickAction icon={RotateCcw} title="Change Owed" onClick={() => go('/change')} /><QuickAction icon={WalletCards} title="Money In / Out" onClick={() => go('/money')} /></div><div className="home-recent card card-pad"><div className="section-head mt-0"><div className="section-title">Recent Sales</div><button className="btn btn-ghost" onClick={() => go('/sales')} data-testid="button-view-sales">View all <ChevronRight size={15} /></button></div>{sales.slice(0, 4).map((sale) => <SaleRow key={sale.id} sale={sale} />)}</div></>;
}

function Metric({ icon: Icon, label, value, tone, onClick, testId }: { icon: typeof CircleDollarSign; label: string; value: string; tone?: 'gold' | 'coral'; onClick?: () => void; testId?: string }) {
  const content = <><div className={`metric-icon ${tone || ''}`}><Icon size={17} /></div><div className="metric-label">{label}</div><div className="metric-value">{value}</div></>;
  return onClick ? <button className="card metric-card" onClick={onClick} data-testid={testId}>{content}</button> : <div className="card metric-card">{content}</div>;
}
function QuickAction({ icon: Icon, title, caption, onClick }: { icon: typeof ShoppingCart; title: string; caption?: string; onClick: () => void }) { return <button className="quick-action" onClick={onClick} data-testid={`button-quick-${title.toLowerCase().replaceAll(' ', '-')}`}><Icon size={19} /><span><span className="quick-title block">{title}</span>{caption && <span className="quick-caption block">{caption}</span>}</span></button>; }
function SaleRow({ sale }: { sale: Sale }) { return <div className="sale-row" data-testid={`row-sale-${sale.id}`}><div className="sale-avatar"><ReceiptText size={17} /></div><div className="row-main"><div className="row-title">{sale.items.map((item) => `${item.quantity}× ${item.name}`).join(', ')}</div><div className="row-meta">{sale.method} · {new Date(Number(sale.date) || sale.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div></div><div className="row-amount">{money(sale.amount)}</div></div>; }

function SalePageMobile({ products, setProducts, setSales, credits, setCredits, changeOwed, setChangeOwed, notify, go }: { products: Product[]; setProducts: React.Dispatch<React.SetStateAction<Product[]>>; setSales: React.Dispatch<React.SetStateAction<Sale[]>>; credits: Credit[]; setCredits: React.Dispatch<React.SetStateAction<Credit[]>>; changeOwed: ChangeOwed[]; setChangeOwed: React.Dispatch<React.SetStateAction<ChangeOwed[]>>; notify: (message: string) => void; go: (path: string) => void }) {
  const [tab, setTab] = useState<'products' | 'cart'>('products');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [method, setMethod] = useState<Sale['method']>('Cash');
  const [received, setReceived] = useState('');
  const [customer, setCustomer] = useState('');
  const [phone, setPhone] = useState('');
  const [cannotChange, setCannotChange] = useState(false);
  const [shortfallCredit, setShortfallCredit] = useState(false);
  const categories = ['All', ...Array.from(new Set(products.map((product) => product.category)))];
  const visible = products.filter((product) => product.name.toLowerCase().includes(query.toLowerCase()) && (category === 'All' || product.category === category));
  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const receivedValue = method === 'Mobile Money' ? total : Number(received) || 0;
  const change = Math.max(0, receivedValue - total);
  const shortfall = Math.max(0, total - receivedValue);
  const add = (product: Product) => {
    if (product.stock < 1) return;
    setCart((items) => {
      const existing = items.find((item) => item.id === product.id);
      return existing ? items.map((item) => item.id === product.id ? { ...item, quantity: Math.min(item.quantity + 1, product.stock) } : item) : [...items, { ...product, quantity: 1 }];
    });
    notify(`${product.name} added`);
  };
  const adjust = (id: PosRecordId, delta: number) => setCart((items) => items.flatMap((item) => item.id === id ? (item.quantity + delta <= 0 ? [] : [{ ...item, quantity: Math.min(item.quantity + delta, item.stock) }]) : [item]));
  const complete = () => {
    if (!cart.length) return notify('Add at least one product to the cart');
    if (method === 'Cash' && receivedValue < total && !shortfallCredit) return notify('Payment is short. Choose credit for the balance or enter more.');
    if ((shortfallCredit || method === 'Credit') && !customer.trim()) return notify('Add the customer name for this credit');
    const paidAmount = method === 'Credit' ? 0 : Math.min(receivedValue, total);
    const sale: Sale = { id: Date.now(), items: cart.map((item) => ({ productId: item.id, name: item.name, quantity: item.quantity })), amount: total, paidAmount, profit: cart.reduce((sum, item) => sum + (item.price - item.cost) * item.quantity, 0), method, date: today() };
    setSales((items) => [sale, ...items]);
    setProducts((items) => items.map((product) => { const item = cart.find((cartItem) => cartItem.id === product.id); return item ? { ...product, stock: product.stock - item.quantity } : product; }));
    if (method === 'Credit' || shortfallCredit) setCredits((items) => [...items, { id: Date.now() + 1, customer: customer.trim(), phone, original: method === 'Credit' ? total : shortfall, paid: 0, items: cart.map((item) => item.name).join(', '), date: today(), payments: [] }]);
    if (method === 'Cash' && cannotChange && change > 0) setChangeOwed((items) => [...items, { id: Date.now() + 2, customer: customer.trim() || 'Walk-in customer', phone, original: change, paid: 0, date: today(), payments: [] }]);
    notify('Sale completed and stock updated');
    go('/');
  };
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  return <div className="sale-page">
    <div className="sale-tabs" role="tablist">
      <button className={`sale-tab ${tab === 'products' ? 'active' : ''}`} onClick={() => setTab('products')} role="tab" aria-selected={tab === 'products'} data-testid="tab-sale-products"><Package size={16} /> Products</button>
      <button className={`sale-tab ${tab === 'cart' ? 'active' : ''}`} onClick={() => setTab('cart')} role="tab" aria-selected={tab === 'cart'} data-testid="tab-sale-cart"><ShoppingCart size={16} /> Cart <span className="sale-tab-count">{cartCount}</span></button>
    </div>
    {tab === 'products' ? <section>
      <div className="toolbar"><div className="search-box"><Search size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search products" data-testid="input-sale-search" /></div><select className="filter-select" value={category} onChange={(event) => setCategory(event.target.value)} data-testid="select-sale-category">{categories.map((item) => <option key={item}>{item}</option>)}</select></div>
      <div className="sale-products">{visible.map((product) => <button key={product.id} className="sale-product" disabled={product.stock < 1} onClick={() => add(product)} data-testid={`button-add-product-${product.id}`}><div className="flex justify-between gap-2"><span className="product-name">{product.name}</span><Plus size={16} color="#238057" /></div><div className="product-category">{product.category}</div><div className="product-price">{money(product.price)}</div><div className="stock-line"><span>{product.stock} in stock</span>{product.stock < 3 ? <span className="stock-low">Low</span> : <span className="stock-ok">Ready</span>}</div></button>)}</div>
      {!visible.length && <div className="card empty-state"><div className="empty-icon"><Package size={22} /></div><h3>No products yet</h3><p>Add your products before starting a sale.</p><button className="btn btn-primary" onClick={() => go('/stock')} data-testid="button-go-products"><Plus size={15} /> Add product</button></div>}
    </section> : <section className="card card-pad sale-cart-panel">
      <div className="section-head mt-0"><div><div className="section-title">Cart <span className="muted">({cartCount})</span></div><div className="muted text-[11px] mt-1">Review the sale before saving it</div></div><ShoppingCart size={19} color="#1b8154" /></div>
      {cart.length ? <div className="cart-items">{cart.map((item) => <div className="cart-line" key={item.id}><div className="row-main"><div className="row-title">{item.name}</div><div className="row-meta">{money(item.price)} each</div></div><div className="qty-controls"><button onClick={() => adjust(item.id, -1)} data-testid={`button-minus-cart-${item.id}`}><Minus size={13} /></button><span>{item.quantity}</span><button onClick={() => adjust(item.id, 1)} data-testid={`button-plus-cart-${item.id}`}><Plus size={13} /></button></div><strong className="text-[13px] text-[#176744]">{money(item.price * item.quantity)}</strong><button className="icon-btn !w-7 !h-7 !border-0 !bg-transparent !text-[#bd625b]" onClick={() => setCart((items) => items.filter((entry) => entry.id !== item.id))} data-testid={`button-remove-cart-${item.id}`}><Trash2 size={14} /></button></div>)}</div> : <div className="empty-state !py-8"><div className="empty-icon"><ShoppingCart size={21} /></div><h3>Your cart is empty</h3><p>Switch to Products to add items.</p><button className="btn btn-light" onClick={() => setTab('products')} data-testid="button-browse-products"><Package size={15} /> Browse products</button></div>}
      <div className="cart-total"><span>Subtotal</span><strong>{money(total)}</strong></div>
      {cart.length > 0 && <div className="grid gap-4"><div><label className="field"><span>Payment method</span></label><div className="payment-methods mt-2">{['Cash', 'Credit', 'Mobile Money'].map((item) => <button key={item} className={`payment-method ${method === item ? 'active' : ''}`} onClick={() => { setMethod(item as Sale['method']); setShortfallCredit(false); if (item === 'Mobile Money') setReceived(total.toFixed(2)); }} data-testid={`button-payment-${item.toLowerCase().replace(' ', '-')}`}>{item}</button>)}</div></div>
        {method !== 'Credit' && <div><label className="field"><span>Amount received</span></label><div className="amount-shortcuts mt-2"><button onClick={() => setReceived(total.toFixed(2))} data-testid="button-exact-amount">Exact {money(total)}</button>{[1, 2, 5, 10, 20].map((amount) => <button key={amount} onClick={() => setReceived((Number(received) + amount).toFixed(2))} data-testid={`button-received-${amount}`}>+${amount}</button>)}</div><input className="field-input mt-2 w-full min-h-[44px] rounded-[12px] border border-[#dce9e0] px-3 outline-none" value={received} onChange={(event) => setReceived(event.target.value)} type="number" min="0" step=".01" placeholder="Or enter amount" data-testid="input-amount-received" />{shortfall > 0 && <div className="notice danger-notice mt-2"><CircleDollarSign size={15} /><span>Short by {money(shortfall)}. <button className="underline font-bold" onClick={() => setShortfallCredit(true)} data-testid="button-convert-credit">Record balance as credit</button></span></div>}{change > 0 && <div className="notice success-notice mt-2"><CheckCircle2 size={15} /><span>Change due: <strong>{money(change)}</strong>{method === 'Cash' && <label className="ml-2"><input type="checkbox" checked={cannotChange} onChange={(event) => setCannotChange(event.target.checked)} data-testid="checkbox-change-owed" /> record as owed</label>}</span></div>}</div>}
        {(method === 'Credit' || shortfallCredit || cannotChange) && <div className="form-grid"><div className="field"><label>Customer name</label><input value={customer} onChange={(event) => setCustomer(event.target.value)} placeholder="e.g. Tariro Moyo" data-testid="input-sale-customer" /></div><div className="field"><label>Phone (optional)</label><input value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="07..." data-testid="input-sale-phone" /></div></div>}
        <button className="btn btn-primary btn-full min-h-[48px]" onClick={complete} data-testid="button-complete-sale"><CheckCircle2 size={17} /> Complete sale · {money(total)}</button>
      </div>}
    </section>}
  </div>;
}

function NewSalePage({ products, setProducts, setSales, credits, setCredits, changeOwed, setChangeOwed, notify, go }: { products: Product[]; setProducts: React.Dispatch<React.SetStateAction<Product[]>>; setSales: React.Dispatch<React.SetStateAction<Sale[]>>; credits: Credit[]; setCredits: React.Dispatch<React.SetStateAction<Credit[]>>; changeOwed: ChangeOwed[]; setChangeOwed: React.Dispatch<React.SetStateAction<ChangeOwed[]>>; notify: (message: string) => void; go: (path: string) => void }) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [method, setMethod] = useState<Sale['method']>('Cash');
  const [received, setReceived] = useState('');
  const [customer, setCustomer] = useState('');
  const [phone, setPhone] = useState('');
  const [cannotChange, setCannotChange] = useState(false);
  const [shortfallCredit, setShortfallCredit] = useState(false);
  const categories = ['All', ...Array.from(new Set(products.map((product) => product.category)))];
  const visible = products.filter((product) => product.name.toLowerCase().includes(query.toLowerCase()) && (category === 'All' || product.category === category));
  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const receivedValue = method === 'Mobile Money' ? total : Number(received) || 0;
  const change = Math.max(0, receivedValue - total);
  const shortfall = Math.max(0, total - receivedValue);
  const add = (product: Product) => { if (product.stock < 1) return; setCart((items) => { const existing = items.find((item) => item.id === product.id); return existing ? items.map((item) => item.id === product.id ? { ...item, quantity: Math.min(item.quantity + 1, product.stock) } : item) : [...items, { ...product, quantity: 1 }]; }); };
  const adjust = (id: PosRecordId, delta: number) => setCart((items) => items.flatMap((item) => item.id === id ? (item.quantity + delta <= 0 ? [] : [{ ...item, quantity: Math.min(item.quantity + delta, item.stock) }]) : [item]));
  const complete = () => {
    if (!cart.length) return notify('Add at least one product to the cart');
    if (method === 'Cash' && receivedValue < total && !shortfallCredit) return notify('Payment is short. Choose credit for the balance or enter more.');
    if ((shortfallCredit || method === 'Credit') && !customer.trim()) return notify('Add the customer name for this credit');
    const paidAmount = method === 'Credit' ? 0 : Math.min(receivedValue, total);
    const sale: Sale = { id: Date.now(), items: cart.map((item) => ({ productId: item.id, name: item.name, quantity: item.quantity })), amount: total, paidAmount, profit: cart.reduce((sum, item) => sum + (item.price - item.cost) * item.quantity, 0), method, date: today() };
    setSales((items) => [sale, ...items]);
    setProducts((items) => items.map((product) => { const item = cart.find((cartItem) => cartItem.id === product.id); return item ? { ...product, stock: product.stock - item.quantity } : product; }));
    if (method === 'Credit' || shortfallCredit) setCredits((items) => [...items, { id: Date.now() + 1, customer: customer.trim(), phone, original: method === 'Credit' ? total : shortfall, paid: 0, items: cart.map((item) => item.name).join(', '), date: today(), payments: [] }]);
    if (method === 'Cash' && cannotChange && change > 0) setChangeOwed((items) => [...items, { id: Date.now() + 2, customer: customer.trim() || 'Walk-in customer', phone, original: change, paid: 0, date: today(), payments: [] }]);
    notify('Sale completed and stock updated');
    go('/');
  };
  return <><div className="flex items-center gap-3 mb-6"><button className="icon-btn" onClick={() => go('/')} data-testid="button-back-sale"><ArrowLeft size={18} /></button><div><div className="eyebrow">Counter mode</div><h1 className="page-heading !mb-0">New sale</h1></div></div><div className="sale-layout"><section><div className="toolbar"><div className="search-box"><Search size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search products" data-testid="input-sale-search" /></div><select className="filter-select" value={category} onChange={(event) => setCategory(event.target.value)} data-testid="select-sale-category">{categories.map((item) => <option key={item}>{item}</option>)}</select></div><div className="sale-products">{visible.map((product) => <button key={product.id} className="sale-product" disabled={product.stock < 1} onClick={() => { add(product); notify(`${product.name} added`); }} data-testid={`button-add-product-${product.id}`}><div className="flex justify-between gap-2"><span className="product-name">{product.name}</span><Plus size={16} color="#238057" /></div><div className="product-category">{product.category}</div><div className="product-price">{money(product.price)}</div><div className="stock-line"><span>{product.stock} in stock</span>{product.stock < 3 ? <span className="stock-low">Low</span> : <span className="stock-ok">Ready</span>}</div></button>)}</div>{!visible.length && <div className="card empty-state"><div className="empty-icon"><Search size={22} /></div><h3>No matching products</h3><p>Try a different search or add this product in Stock.</p></div>}</section><section className="card card-pad cart-card"><div className="section-head mt-0"><div><div className="section-title">Cart <span className="muted">({cart.reduce((sum, item) => sum + item.quantity, 0)})</span></div><div className="muted text-[11px] mt-1">Tap products to add them</div></div><ShoppingCart size={19} color="#1b8154" /></div>{cart.length ? <div className="cart-items">{cart.map((item) => <div className="cart-line" key={item.id}><div className="row-main"><div className="row-title">{item.name}</div><div className="row-meta">{money(item.price)} each</div></div><div className="qty-controls"><button onClick={() => adjust(item.id, -1)} data-testid={`button-minus-cart-${item.id}`}><Minus size={13} /></button><span>{item.quantity}</span><button onClick={() => adjust(item.id, 1)} data-testid={`button-plus-cart-${item.id}`}><Plus size={13} /></button></div><strong className="text-[13px] text-[#176744]">{money(item.price * item.quantity)}</strong><button className="icon-btn !w-7 !h-7 !border-0 !bg-transparent !text-[#bd625b]" onClick={() => setCart((items) => items.filter((entry) => entry.id !== item.id))} data-testid={`button-remove-cart-${item.id}`}><Trash2 size={14} /></button></div>)}</div> : <div className="empty-state !py-8"><div className="empty-icon"><ShoppingCart size={21} /></div><h3>Your cart is ready</h3><p>Choose a product to begin this sale.</p></div>}<div className="cart-total"><span>Subtotal</span><strong>{money(total)}</strong></div>{cart.length > 0 && <div className="grid gap-4"><div><label className="field"><span>Payment method</span></label><div className="payment-methods mt-2">{['Cash', 'Credit', 'Mobile Money'].map((item) => <button key={item} className={`payment-method ${method === item ? 'active' : ''}`} onClick={() => { setMethod(item as Sale['method']); if (item === 'Mobile Money') setReceived(total.toFixed(2)); }} data-testid={`button-payment-${item.toLowerCase().replace(' ', '-')}`}>{item}</button>)}</div></div>{method !== 'Credit' && <div><label className="field"><span>Amount received</span></label><div className="amount-shortcuts mt-2"><button onClick={() => setReceived(total.toFixed(2))} data-testid="button-exact-amount">Exact {money(total)}</button>{[1, 2, 5, 10, 20].map((amount) => <button key={amount} onClick={() => setReceived((Number(received) + amount).toFixed(2))} data-testid={`button-received-${amount}`}>+${amount}</button>)}</div><input className="field-input mt-2 w-full min-h-[44px] rounded-[12px] border border-[#dce9e0] px-3 outline-none" value={received} onChange={(event) => setReceived(event.target.value)} type="number" min="0" step=".01" placeholder="Or enter amount" data-testid="input-amount-received" />{shortfall > 0 && <div className="notice danger-notice mt-2"><CircleDollarSign size={15} /><span>Short by {money(shortfall)}. <button className="underline font-bold" onClick={() => setShortfallCredit(true)} data-testid="button-convert-credit">Record balance as credit</button></span></div>}{change > 0 && <div className="notice success-notice mt-2"><CheckCircle2 size={15} /><span>Change due: <strong>{money(change)}</strong>{method === 'Cash' && <label className="ml-2"><input type="checkbox" checked={cannotChange} onChange={(event) => setCannotChange(event.target.checked)} data-testid="checkbox-change-owed" /> record as owed</label>}</span></div>}</div>}{(method === 'Credit' || shortfallCredit || cannotChange) && <div className="form-grid"><div className="field"><label>Customer name</label><input value={customer} onChange={(event) => setCustomer(event.target.value)} placeholder="e.g. Tariro Moyo" data-testid="input-sale-customer" /><div className="field"><label>Phone (optional)</label><input value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="07..." data-testid="input-sale-phone" /></div></div>}<button className="btn btn-primary btn-full min-h-[48px]" onClick={complete} data-testid="button-complete-sale"><CheckCircle2 size={17} /> Complete sale · {money(total)}</button></div>}</section></div></>;
}

function StockPageCompact({ products, setProducts, notify, openProduct, onAdd }: { products: Product[]; setProducts: React.Dispatch<React.SetStateAction<Product[]>>; notify: (message: string) => void; openProduct: (product: Product) => void; onAdd: () => void }) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [expandedProduct, setExpandedProduct] = useState<PosRecordId | null>(null);
  const categories = ['All', ...Array.from(new Set(products.map((product) => product.category)))];
  const visible = products.filter((product) => product.name.toLowerCase().includes(query.toLowerCase()) && (category === 'All' || product.category === category));
  return <><div className="flex items-end justify-between gap-3 mb-7"><div><div className="eyebrow">Inventory</div><h1 className="page-heading !mb-1">Products</h1><div className="muted text-[13px]">{products.length} products · low stock is 2 units or less</div></div><button className="btn btn-primary" onClick={onAdd} data-testid="button-add-product"><Plus size={16} /> Add product</button></div><div className="toolbar"><div className="search-box"><Search size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search products" data-testid="input-stock-search" /></div><select className="filter-select" value={category} onChange={(event) => setCategory(event.target.value)} data-testid="select-stock-category">{categories.map((item) => <option key={item}>{item}</option>)}</select></div>{visible.length ? <div className="stock-list">{visible.map((product) => { const expanded = expandedProduct === product.id; return <div className={`product-card stock-card ${expanded ? 'expanded' : ''}`} key={product.id} data-testid={`card-product-${product.id}`}><button className="stock-summary" onClick={() => setExpandedProduct(expanded ? null : product.id)} data-testid={`button-toggle-product-${product.id}`}><span><span className="product-name">{product.name}</span><span className="product-category">{product.category}</span></span><span className="stock-summary-meta"><span className={product.stock <= 2 ? 'stock-low' : 'stock-ok'}>{product.stock} units</span><ChevronDown size={17} className={expanded ? 'rotate-180' : ''} /></span></button>{expanded && <div className="stock-details"><div className="stock-detail-prices"><div><span>Sell</span><strong>{money(product.price)}</strong></div><div><span>Cost</span><strong>{money(product.cost)}</strong></div><div><span>Margin</span><strong>{money(product.price - product.cost)}</strong></div></div><div className="stock-detail-actions"><div className="qty-controls !ml-0"><button onClick={() => setProducts((items) => items.map((item) => item.id === product.id ? { ...item, stock: Math.max(0, item.stock - 1) } : item))} data-testid={`button-stock-minus-${product.id}`}><Minus size={13} /></button><span>{product.stock}</span><button onClick={() => setProducts((items) => items.map((item) => item.id === product.id ? { ...item, stock: item.stock + 1 } : item))} data-testid={`button-stock-plus-${product.id}`}><Plus size={13} /></button></div><div className="flex gap-1"><button className="icon-btn !w-8 !h-8" onClick={() => openProduct(product)} data-testid={`button-edit-product-${product.id}`}><Pencil size={15} /></button><button className="icon-btn !w-8 !h-8 !text-[#bd625b]" onClick={() => { if (window.confirm(`Delete ${product.name}?`)) { setProducts((items) => items.filter((item) => item.id !== product.id)); notify('Product deleted'); } }} data-testid={`button-delete-product-${product.id}`}><Trash2 size={15} /></button></div></div></div>}</div>; })}</div> : <div className="card empty-state"><div className="empty-icon"><Package size={23} /></div><h3>No products here yet</h3><p>Add your first product so the counter can move quickly.</p><button className="btn btn-primary" onClick={onAdd} data-testid="button-empty-add-product"><Plus size={15} /> Add product</button></div>}</>;
}

function StockPage({ products, setProducts, notify, openProduct, onAdd }: { products: Product[]; setProducts: React.Dispatch<React.SetStateAction<Product[]>>; notify: (message: string) => void; openProduct: (product: Product) => void; onAdd: () => void }) {
  const [query, setQuery] = useState(''); const [category, setCategory] = useState('All'); const [expandedProduct, setExpandedProduct] = useState<PosRecordId | null>(null);
  const categories = ['All', ...Array.from(new Set(products.map((product) => product.category)))];
  const visible = products.filter((product) => product.name.toLowerCase().includes(query.toLowerCase()) && (category === 'All' || product.category === category));
  return <><div className="flex items-end justify-between gap-3 mb-7"><div><div className="eyebrow">Inventory</div><h1 className="page-heading !mb-1">Stock that stays ready.</h1><div className="muted text-[13px]">{products.length} products registered · low stock is 2 units or less</div></div><button className="btn btn-primary" onClick={onAdd} data-testid="button-add-product"><Plus size={16} /> Add product</button></div><div className="toolbar"><div className="search-box"><Search size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search products" data-testid="input-stock-search" /></div><select className="filter-select" value={category} onChange={(event) => setCategory(event.target.value)} data-testid="select-stock-category">{categories.map((item) => <option key={item}>{item}</option>)}</select></div>{visible.length ? <div className="product-grid">{visible.map((product) => <div className="product-card" key={product.id} data-testid={`card-product-${product.id}`}><div className="product-top"><div><div className="product-name">{product.name}</div><div className="product-category">{product.category}</div></div><div className="flex gap-1"><button className="icon-btn !w-8 !h-8 !border-0" onClick={() => openProduct(product)} data-testid={`button-edit-product-${product.id}`}><Pencil size={15} /></button><button className="icon-btn !w-8 !h-8 !border-0 !text-[#bd625b]" onClick={() => { if (window.confirm(`Delete ${product.name}?`)) { setProducts((items) => items.filter((item) => item.id !== product.id)); notify('Product deleted'); } }} data-testid={`button-delete-product-${product.id}`}><Trash2 size={15} /></button></div></div><div className="product-price">{money(product.price)}</div><div className="stock-line"><span>Cost {money(product.cost)}</span><span className={product.stock <= 2 ? 'stock-low' : 'stock-ok'}>{product.stock <= 2 ? 'Low stock' : `${product.stock} ready`}</span></div><div className="flex items-center justify-between mt-4 pt-3 border-t border-[#edf2ee]"><div className="qty-controls !ml-0"><button onClick={() => setProducts((items) => items.map((item) => item.id === product.id ? { ...item, stock: Math.max(0, item.stock - 1) } : item))} data-testid={`button-stock-minus-${product.id}`}><Minus size={13} /></button><span>{product.stock}</span><button onClick={() => setProducts((items) => items.map((item) => item.id === product.id ? { ...item, stock: item.stock + 1 } : item))} data-testid={`button-stock-plus-${product.id}`}><Plus size={13} /></button></div><button className="btn btn-ghost !min-h-[31px] !px-2 text-[11px]" onClick={() => { openProduct(product); }} data-testid={`button-restock-${product.id}`}>Edit details</button></div></div>)}</div> : <div className="card empty-state"><div className="empty-icon"><Package size={23} /></div><h3>No products here yet</h3><p>Add your first product so the counter can move quickly.</p><button className="btn btn-primary" onClick={onAdd} data-testid="button-empty-add-product"><Plus size={15} /> Add product</button></div>}</>;
}

function SalesPage({ sales }: { sales: Sale[] }) { const [query, setQuery] = useState(''); const [filter, setFilter] = useState('All'); const visible = sales.filter((sale) => sale.items.some((item) => item.name.toLowerCase().includes(query.toLowerCase())) && (filter === 'All' || sale.method === filter)); return <><div className="eyebrow">Transactions</div><h1 className="page-heading">Sales history</h1><div className="toolbar"><div className="search-box"><Search size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by product" data-testid="input-sales-search" /></div><select className="filter-select" value={filter} onChange={(event) => setFilter(event.target.value)} data-testid="select-sales-filter"><option>All</option><option>Cash</option><option>Credit</option><option>Mobile Money</option></select></div><div className="card card-pad">{visible.length ? visible.map((sale) => <SaleRow key={sale.id} sale={sale} />) : <EmptyContent icon={ReceiptText} title="No sales found" detail="Completed sales will appear here, ready to review." />}</div></>; }

function MoneyPage({ cashBalance, cashTx, setCashTx, notify, open }: { cashBalance: number; cashTx: CashTx[]; setCashTx: React.Dispatch<React.SetStateAction<CashTx[]>>; notify: (message: string) => void; open: (kind: 'money-in' | 'money-out') => void }) { const todayIn = cashTx.filter((tx) => dayKey(tx.date) === dayKey(new Date()) && tx.type === 'in').reduce((s, tx) => s + tx.amount, 0); const todayOut = cashTx.filter((tx) => dayKey(tx.date) === dayKey(new Date()) && tx.type === 'out').reduce((s, tx) => s + tx.amount, 0); return <><div className="eyebrow">Cash drawer</div><h1 className="page-heading">Money, made clear.</h1><div className="hero-card"><div className="hero-content"><div className="hero-label">Current cash balance</div><div className="hero-amount">{money(cashBalance)}</div><div className="hero-note">Includes cash sales and drawer movements</div></div></div><div className="summary-strip mt-4"><div className="summary-mini"><label>Today's money in</label><strong>{money(todayIn)}</strong></div><div className="summary-mini coral"><label>Today's money out</label><strong>{money(todayOut)}</strong></div><div className="summary-mini gold"><label>Keep an eye on</label><strong>{cashBalance < 20 ? 'Low float' : 'Healthy float'}</strong></div></div><div className="flex gap-3 mt-5"><button className="btn btn-light" onClick={() => open('money-in')} data-testid="button-money-in"><ArrowDownToLine size={16} /> Money in</button><button className="btn btn-danger" onClick={() => open('money-out')} data-testid="button-money-out"><ArrowUpFromLine size={16} /> Money out</button></div><div className="section-head"><div className="section-title">Transaction history</div></div><div className="card card-pad">{cashTx.length ? [...cashTx].reverse().map((tx) => <div className="transaction-row" key={tx.id}><div className={`sale-avatar ${tx.type === 'out' ? '!bg-[#ffebe7] !text-[#bd4c43]' : ''}`}>{tx.type === 'in' ? <ArrowDownToLine size={17} /> : <ArrowUpFromLine size={17} />}</div><div className="row-main"><div className="row-title">{tx.reason}</div><div className="row-meta">{new Date(tx.date).toLocaleDateString()} · {tx.type === 'in' ? 'Money in' : 'Money out'}</div></div><div className={`row-amount ${tx.type === 'out' ? '!text-[#bd4c43]' : ''}`}>{tx.type === 'out' ? '-' : '+'}{money(tx.amount)}</div><button className="icon-btn !w-7 !h-7 !border-0" onClick={() => { setCashTx((items) => items.filter((item) => item.id !== tx.id)); notify('Transaction removed'); }} data-testid={`button-delete-cash-${tx.id}`}><Trash2 size={14} /></button></div>) : <EmptyContent icon={WalletCards} title="No drawer movements" detail="Money in and out will be listed here." />}</div></>; }

function CreditPage({ credits, onSettle }: { credits: Credit[]; onSettle: (credit: Credit) => void }) { return <><div className="eyebrow">Customer book</div><h1 className="page-heading">Credit, without the guesswork.</h1><div className="notice mb-5"><BookOpen size={16} /><span>Partial collections are added to today's sales when you receive them.</span></div><div className="card card-pad">{credits.length ? credits.map((credit) => <CreditRow key={credit.id} credit={credit} onSettle={() => onSettle(credit)} />) : <EmptyContent icon={BookOpen} title="No credit records" detail="When a customer needs a little time, their balance can live here." />}</div></>; }
function CreditRow({ credit, onSettle }: { credit: Credit; onSettle: () => void }) { const remaining = Math.max(0, credit.original - credit.paid); return <div className="credit-row"><div className="sale-avatar"><Users size={17} /></div><div className="row-main"><div className="row-title">{credit.customer}</div><div className="row-meta">{credit.items} · {new Date(credit.date).toLocaleDateString()}</div><div className="mt-2 h-1.5 rounded-full bg-[#edf3ee] overflow-hidden"><div className="h-full rounded-full bg-[#4d9d70]" style={{ width: `${Math.min(100, credit.paid / credit.original * 100)}%` }} /></div></div><div className="text-right"><div className="row-amount">{money(remaining)}</div><div className="row-meta">{remaining ? 'remaining' : 'settled'}</div>{remaining > 0 && <button className="btn btn-light !min-h-[32px] !px-2 !mt-2 text-[11px]" onClick={onSettle} data-testid={`button-collect-credit-${credit.id}`}>Collect</button>}</div></div>; }
function ChangePage({ records, onSettle }: { records: ChangeOwed[]; onSettle: (record: ChangeOwed) => void }) { return <><div className="eyebrow">Customer promises</div><h1 className="page-heading">Change owed, remembered.</h1><div className="notice mb-5"><ArrowLeft size={16} /><span>Record the change you could not provide, then settle it in parts when customers return.</span></div><div className="card card-pad">{records.length ? records.map((record) => <ChangeRow key={record.id} record={record} onSettle={() => onSettle(record)} />) : <EmptyContent icon={ArrowLeft} title="Nothing waiting" detail="Change promises will show here until they are settled." />}</div></>; }
function ChangeRow({ record, onSettle }: { record: ChangeOwed; onSettle: () => void }) { const remaining = Math.max(0, record.original - record.paid); return <div className="credit-row"><div className="sale-avatar !bg-[#fff2d9] !text-[#a66d1e]"><ArrowLeft size={17} /></div><div className="row-main"><div className="row-title">{record.customer}</div><div className="row-meta">{new Date(record.date).toLocaleDateString()} · original {money(record.original)}</div><div className="mt-2 h-1.5 rounded-full bg-[#edf3ee] overflow-hidden"><div className="h-full rounded-full bg-[#d39a41]" style={{ width: `${Math.min(100, record.paid / record.original * 100)}%` }} /></div></div><div className="text-right"><div className="row-amount !text-[#a66d1e]">{money(remaining)}</div><div className="row-meta">{remaining ? 'to repay' : 'settled'}</div>{remaining > 0 && <button className="btn btn-light !min-h-[32px] !px-2 !mt-2 text-[11px]" onClick={onSettle} data-testid={`button-settle-change-${record.id}`}>Settle</button>}</div></div>; }

function ReportsPage({ sales, credits }: { sales: Sale[]; credits: Credit[] }) { const range = (days: number) => sales.filter((sale) => Date.now() - new Date(Number(sale.date) || sale.date).getTime() < days * 86400000); const summarize = (items: Sale[]) => ({ sales: items.reduce((sum, sale) => sum + sale.paidAmount, 0), profit: items.reduce((sum, sale) => sum + sale.profit * (sale.paidAmount / Math.max(.01, sale.amount)), 0), count: items.length }); const periods = [{ label: 'Today', value: summarize(range(1)) }, { label: 'This week', value: summarize(range(7)) }, { label: 'This month', value: summarize(range(30)) }]; return <><div className="eyebrow">A quieter view of the numbers</div><h1 className="page-heading">Reports</h1><div className="card card-pad"><div className="section-head mt-0"><div className="section-title">Sales & profit</div><FileText size={19} color="#1b8154" /></div>{periods.map((period) => <div className="sale-row" key={period.label}><div className="metric-icon"><BarChart3 size={17} /></div><div className="row-main"><div className="row-title">{period.label}</div><div className="row-meta">{period.value.count} completed {period.value.count === 1 ? 'sale' : 'sales'}</div></div><div className="text-right"><div className="row-amount">{money(period.value.sales)}</div><div className="row-meta">profit {money(period.value.profit)}</div></div></div>)}</div><div className="split-grid mt-4"><div className="card card-pad"><div className="section-title mb-4">Payment mix</div>{['Cash', 'Mobile Money', 'Credit'].map((method) => { const total = sales.filter((sale) => sale.method === method).reduce((sum, sale) => sum + sale.paidAmount, 0); return <div className="flex justify-between items-center py-3 border-t border-[#edf2ee] text-[13px]" key={method}><span>{method}</span><strong className="text-[#196a46]">{money(total)}</strong></div>; })}</div><div className="card card-pad"><div className="section-title mb-4">Customer book</div><div className="summary-mini gold"><label>Still to collect</label><strong>{money(credits.reduce((sum, credit) => sum + credit.original - credit.paid, 0))}</strong></div><div className="muted text-[12px] mt-4">Keep this close when planning your next supplier run.</div></div></div></>; }

function ProfilePage({ profile, email, syncCopy, openProfile, onLogout }: { profile: Profile; email: string; syncCopy: string; openProfile: () => void; onLogout: () => void }) {
  return <>
    <div className="eyebrow">Your TuckSmart</div><h1 className="page-heading">Profile</h1>
    <div className="profile-layout">
      <div className="card card-pad profile-card">
        <div className="profile-avatar">{initials(profile.fullName || email || 'TuckSmart')}</div>
        <div className="profile-name">{profile.fullName || 'Shop owner'}</div>
        <div className="profile-shop">{email}</div>
        <div className="details-list">
          <div className="detail-item"><label>Shop</label><span>{profile.shopName || 'Not set yet'}</span></div>
          <div className="detail-item"><label>Phone number</label><span>{profile.phone || 'Not set'}</span></div>
          <div className="detail-item"><label>Sync</label><span className="text-[#28724d]">{syncCopy}</span></div>
        </div>
        <button className="btn btn-danger btn-full mt-6" onClick={onLogout} data-testid="button-logout"><LogOut size={16} /> Sign out</button>
      </div>
      <div className="card card-pad">
        <div className="section-head mt-0"><div><div className="section-title">Shop details</div><div className="muted text-[12px] mt-1">Shared with your other signed-in devices.</div></div><Settings2 size={18} color="#799084" /></div>
        <div className="details-list">
          <div className="detail-item"><label>Full name</label><span>{profile.fullName || 'Not set'}</span></div>
          <div className="detail-item"><label>Shop name</label><span>{profile.shopName || 'Not set'}</span></div>
          <div className="detail-item"><label>Phone</label><span>{profile.phone || 'Not set'}</span></div>
        </div>
        <div className="form-actions">
          <button className="btn btn-light" onClick={openProfile} data-testid="button-edit-profile"><Pencil size={15} /> Edit shop details</button>
        </div>
      </div>
    </div>
  </>;
}
function EmptyPage({ title, detail, goHome }: { title: string; detail: string; goHome: () => void }) { return <div className="card empty-state"><div className="empty-icon"><FileText size={22} /></div><h3>{title}</h3><p>{detail}</p><button className="btn btn-primary" onClick={goHome} data-testid="button-go-home">Back home</button></div>; }
function EmptyContent({ icon: Icon, title, detail }: { icon: typeof FileText; title: string; detail: string }) { return <div className="empty-state"><div className="empty-icon"><Icon size={22} /></div><h3>{title}</h3><p>{detail}</p></div>; }

function Modal({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) { return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><div className="modal"><div className="modal-head"><h2>{title}</h2><button type="button" className="icon-btn" onClick={onClose} data-testid="button-close-modal"><X size={18} /></button></div><div className="modal-body">{children}</div></div></div>; }
function ProductModal({ product, onClose, onSave }: { product: Product | null; onClose: () => void; onSave: (product: Omit<Product, 'id'>) => void }) {
  const [draft, setDraft] = useState<Omit<Product, 'id'>>({ name: product?.name || '', category: product?.category || 'Grocery', price: product?.price || 0, cost: product?.cost || 0, stock: product?.stock || 0 });
  const [error, setError] = useState('');
  const update = <K extends keyof Omit<Product, 'id'>>(key: K, value: Omit<Product, 'id'>[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setError('');
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!draft.name.trim()) return setError('Enter a product name.');
    if (!Number.isFinite(draft.price) || draft.price <= 0) return setError('Enter a selling price greater than zero.');
    onSave({ ...draft, name: draft.name.trim() });
  };
  return <Modal title={product ? 'Edit product' : 'Add product'} onClose={onClose}><form className="form-grid" onSubmit={submit}>
    <div className="field full"><label htmlFor="product-name">Product name</label><input id="product-name" name="productName" type="text" value={draft.name} onChange={(event) => update('name', event.target.value)} placeholder="e.g. Mazoe Orange Crush" autoComplete="off" data-testid="input-product-name" /></div>
    <div className="field"><label htmlFor="product-category">Category</label><select id="product-category" name="productCategory" value={draft.category} onChange={(event) => update('category', event.target.value)} data-testid="select-product-category"><option>Grocery</option><option>Beverages</option><option>Bakery</option><option>Dairy</option><option>Snacks</option></select></div>
    <div className="field"><label htmlFor="product-stock">Stock units</label><input id="product-stock" name="productStock" type="number" min="0" step="1" value={draft.stock} onChange={(event) => update('stock', Number(event.target.value))} data-testid="input-product-stock" /></div>
    <div className="field"><label htmlFor="product-price">Selling price <span aria-hidden="true">*</span></label><input id="product-price" name="productPrice" type="number" min="0.01" step=".01" required value={draft.price || ''} onChange={(event) => update('price', Number(event.target.value))} placeholder="0.00" data-testid="input-product-price" /></div>
    <div className="field"><label htmlFor="product-cost">Cost price</label><input id="product-cost" name="productCost" type="number" min="0" step=".01" value={draft.cost || ''} onChange={(event) => update('cost', Number(event.target.value))} placeholder="0.00" data-testid="input-product-cost" /></div>
    {error && <div className="field-error field full" role="alert">{error}</div>}
    <div className="form-actions field full"><button type="button" className="btn btn-ghost" onClick={onClose} data-testid="button-cancel-product">Cancel</button><button className="btn btn-primary" type="submit" data-testid="button-save-product"><Check size={15} /> Save product</button></div>
  </form></Modal>;
}

function MoneyModal({ type, balance = 0, onClose, onSave }: { type: 'in' | 'out'; balance?: number; onClose: () => void; onSave: (tx: Omit<CashTx, 'id'>) => void }) { const [amount, setAmount] = useState(''); const [reason, setReason] = useState(''); const [error, setError] = useState(''); const submit = (event: FormEvent) => { event.preventDefault(); const value = Number(amount); if (!value || value <= 0) return setError('Enter an amount greater than zero.'); if (type === 'out' && value > balance) return setError(`Only ${money(balance)} is available in the drawer.`); if (!reason.trim()) return setError('Add a short reason for this movement.'); onSave({ type, amount: value, reason: reason.trim(), date: today() }); }; return <Modal title={type === 'in' ? 'Record money in' : 'Record money out'} onClose={onClose}><form className="grid gap-4" onSubmit={submit}><div className="notice">{type === 'in' ? <ArrowDownToLine size={16} /> : <ArrowUpFromLine size={16} />}<span>{type === 'in' ? 'Add cash put into the drawer.' : `Available now: ${money(balance)}. Money out cannot exceed this.`}</span></div><div className="field"><label>Amount</label><input autoFocus type="number" step=".01" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" data-testid={`input-money-${type}-amount`} /></div><div className="field"><label>Reason</label><input value={reason} onChange={(e) => setReason(e.target.value)} placeholder={type === 'in' ? 'e.g. Opening float' : 'e.g. Supplier payment'} data-testid={`input-money-${type}-reason`} /></div>{error && <div className="field-error">{error}</div>}<div className="form-actions"><button type="button" className="btn btn-ghost" onClick={onClose} data-testid="button-cancel-money">Cancel</button><button type="submit" className="btn btn-primary" data-testid={`button-save-money-${type}`}>{type === 'in' ? 'Record money in' : 'Record money out'}</button></div></form></Modal>; }
function SettlementModal({ type, record, onClose, onSave }: { type: 'credit' | 'change'; record: Credit | ChangeOwed; onClose: () => void; onSave: (amount: number) => void }) {
  const [amount, setAmount] = useState('');
  const [error, setError] = useState('');
  const remaining = Math.max(0, record.original - record.paid);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) return setError('Enter an amount greater than zero.');
    if (value > remaining) return setError(`Enter ${money(remaining)} or less.`);
    setError('');
    onSave(value);
  };
  return <Modal title={type === 'credit' ? `Collect from ${record.customer}` : `Settle ${record.customer}'s change`} onClose={onClose}>
    <form className="grid gap-4" onSubmit={submit}>
      <div className="summary-mini"><label>Remaining balance</label><strong>{money(remaining)}</strong></div>
      <div className="field"><label>Amount {type === 'credit' ? 'collected' : 'paid back'}</label><input autoFocus type="number" min="0.01" max={remaining} step=".01" value={amount} onChange={(e) => { setAmount(e.target.value); setError(''); }} placeholder="0.00" data-testid={`input-settlement-${type}`} /></div>
      {error && <div className="field-error">{error}</div>}
      <button className="btn btn-primary btn-full" type="submit" disabled={!remaining} data-testid={`button-save-settlement-${type}`}><Check size={16} /> Save payment</button>
    </form>
  </Modal>;
}
function ProfileModal({ profile, onClose, onSave }: { profile: Profile; onClose: () => void; onSave: (profile: Profile) => void }) { const [draft, setDraft] = useState(profile); return <Modal title="Edit profile" onClose={onClose}><form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); onSave(draft); }}><div className="field"><label>Full name</label><input value={draft.fullName} onChange={(e) => setDraft({ ...draft, fullName: e.target.value })} data-testid="input-profile-name" /></div><div className="field"><label>Shop name</label><input value={draft.shopName} onChange={(e) => setDraft({ ...draft, shopName: e.target.value })} data-testid="input-profile-shop" /></div><div className="field"><label>Phone</label><input value={draft.phone} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} data-testid="input-profile-phone" /></div><div className="form-actions"><button type="button" className="btn btn-ghost" onClick={onClose} data-testid="button-cancel-profile">Cancel</button><button className="btn btn-primary" type="submit" data-testid="button-save-profile"><Check size={15} /> Save changes</button></div></form></Modal>; }
export default App;