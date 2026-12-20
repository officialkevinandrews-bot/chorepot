import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowRight,
  Camera,
  PiggyBank,
  CalendarDays,
  Tablet,
  Users,
  Sparkles,
  ShieldCheck,
  KeyRound,
  Play,
  Check,
  Minus,
  Plus,
  Star,
  PawPrint,
  Gift,
  Wand2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AndroidDownloadCard } from "./android-download-card";
import { ChorepotBrandMark } from "./brand-logo";
import { captureTrafficAttribution } from "./attribution";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  ANDROID_APK_FILENAME,
  ANDROID_APK_PATH,
  DEVELOPER_NAME,
  MAX_BILLED_CHILDREN,
  SUBSCRIPTION_RATES,
  SUPPORT_EMAIL,
  TRIAL_DAYS,
  billedChildTier,
  isRunningInApk,
  money,
  subscriptionPence,
  subscriptionYearlySavingPence,
  type SubscriptionPeriod,
} from "./model";
import parentShot from "@/assets/app-parent.webp.asset.json";
import buddyShot from "@/assets/app-buddy.webp.asset.json";
import childShot from "@/assets/app-child.webp.asset.json";
import moneyShot from "@/assets/app-money.webp.asset.json";

const WALKTHROUGH_YOUTUBE_ID = "Yf5dWBGU-i0";
const WALKTHROUGH_POSTER_URL = "/walkthrough-poster-v4.webp";
const YOUTUBE_CHANNEL_URL = "https://www.youtube.com/@chorepotuk";

const MAX_PRICED_CHILDREN = 8;

const screenshots = [
  {
    id: "parent",
    label: "Parent approvals",
    title: "One calm place to see how the week is going",
    caption:
      "This week’s earnings pot, chores waiting for your thumbs up, and every child’s balance—approve a finished chore with one tap.",
    src: parentShot.url,
    alt: "Chorepot parent overview showing this week’s earnings pot, chores waiting for approval and children’s balances",
  },
  {
    id: "buddy",
    label: "Buddy Den",
    title: "A Buddy that cheers them on",
    caption:
      "Each child looks after their own Buddy—pet it, feed it, dress it up and open the Daily Chore Chest with Stars earned from finished chores.",
    src: buddyShot.url,
    alt: "Chorepot Buddy Den showing a child’s Buddy character, care buttons, snacks and the Daily Chore Chest",
  },
  {
    id: "child",
    label: "Child’s view",
    title: "Their own cheerful home screen",
    caption:
      "Children pick a colour theme, see their Buddy reminding them what’s left today, and watch their weekly pot fill up.",
    src: childShot.url,
    alt: "Chorepot child view with a colour theme picker, Buddy encouragement message and weekly earnings",
  },
  {
    id: "money",
    label: "Payday & savings",
    title: "Payday without the guesswork",
    caption:
      "See what each child earned, what’s awaiting approval and what’s due, then tap Mark as paid when you hand the money over.",
    src: moneyShot.url,
    alt: "Chorepot pocket money page with each child’s payday summary and savings goals",
  },
] as const;

const parentBenefits = [
  {
    title: "No more nagging",
    text: "Children open the app and see exactly what’s on today, so you stop repeating yourself.",
  },
  {
    title: "Proof before pocket money",
    text: "Ask for a photo of the tidy bedroom or finished homework, then approve or send it back with a note.",
  },
  {
    title: "Real money lessons",
    text: "Earning, saving towards a goal and waiting for payday—in pounds and pence they understand.",
  },
  {
    title: "Both parents in the loop",
    text: "Invite a co-parent so either of you can set chores, approve them and settle payday.",
  },
] as const;

const childBenefits = [
  {
    title: "A Buddy of their very own",
    text: "50 characters to choose from, to name, pet, feed and play with.",
  },
  {
    title: "Stars for every chore",
    text: "Finished chores earn Stars to spend on snacks, outfits and decorations in the Star Shop.",
  },
  {
    title: "A treasure chest every day",
    text: "Daily streaks and the Daily Chore Chest give them a reason to come back tomorrow.",
  },
  {
    title: "Goals they can see",
    text: "A savings bar that fills up towards the LEGO set, bike or game they’re dreaming of.",
  },
] as const;

function WalkthroughVideo() {
  const [playing, setPlaying] = useState(false);

  return (
    <div className="hero-video">
      {playing ? (
        <iframe
          src={`https://www.youtube.com/embed/${WALKTHROUGH_YOUTUBE_ID}?autoplay=1&rel=0&playsinline=1&cc_lang_pref=en-GB`}
          title="Chorepot UK App Tour — Kids Chores, Pocket Money & 50 Collectible Buddies"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
      ) : (
        <button
          type="button"
          className="hero-video-poster"
          onClick={() => setPlaying(true)}
          aria-label="Play the Chorepot walkthrough video on YouTube (2 minutes 49 seconds)"
        >
          <img
            src={WALKTHROUGH_POSTER_URL}
            alt="Chorepot UK App Tour — Chores without the nagging, featuring a child’s Buddy Den"
            width={1600}
            height={900}
            fetchPriority="high"
          />
          <span className="hero-video-play">
            <Play size={30} fill="currentColor" />
          </span>
          <span className="hero-video-label">Watch the full app tour · with sound</span>
        </button>
      )}
    </div>
  );
}

function PricingCard() {
  const [childCount, setChildCount] = useState(2);
  const [period, setPeriod] = useState<SubscriptionPeriod>("monthly");
  const extra = childCount - 1;
  const rates = SUBSCRIPTION_RATES[period];
  const unit = period === "monthly" ? "a month" : "a year";

  return (
    <div className="pricing-card">
      <div className="pricing-period" role="group" aria-label="Billing period">
        <button
          type="button"
          className={period === "monthly" ? "active" : ""}
          aria-pressed={period === "monthly"}
          onClick={() => setPeriod("monthly")}
        >
          Monthly
        </button>
        <button
          type="button"
          className={period === "yearly" ? "active" : ""}
          aria-pressed={period === "yearly"}
          onClick={() => setPeriod("yearly")}
        >
          Yearly <span>2 months free</span>
        </button>
      </div>

      <div className="pricing-rates">
        <div className="pricing-rate">
          <strong>{money(rates.firstChildPence)}</strong>
          <span>{unit} for your first child</span>
        </div>
        <span className="pricing-plus">+</span>
        <div className="pricing-rate">
          <strong>{money(rates.extraChildPence)}</strong>
          <span>{unit} for each extra child</span>
        </div>
      </div>

      <div className="pricing-calc">
        <span className="pricing-calc-label">How many children?</span>
        <div className="pricing-stepper">
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Fewer children"
            disabled={childCount <= 1}
            onClick={() => setChildCount((n) => Math.max(1, n - 1))}
          >
            <Minus size={16} />
          </Button>
          <output aria-live="polite" data-testid="pricing-children">
            {childCount}
          </output>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="More children"
            disabled={childCount >= MAX_PRICED_CHILDREN}
            onClick={() => setChildCount((n) => Math.min(MAX_PRICED_CHILDREN, n + 1))}
          >
            <Plus size={16} />
          </Button>
        </div>
        <p className="pricing-total" data-testid="pricing-total">
          <strong>{money(subscriptionPence(childCount, period))}</strong> {unit}
        </p>
        <p className="pricing-breakdown" data-testid="pricing-breakdown">
          {extra === 0
            ? "One child"
            : childCount > MAX_BILLED_CHILDREN
              ? `Big Family cap (${MAX_BILLED_CHILDREN}+ children max ${money(subscriptionPence(MAX_BILLED_CHILDREN, period))} ${unit})`
              : `First child ${money(rates.firstChildPence)} + ${billedChildTier(childCount) - 1} extra × ${money(rates.extraChildPence)}`}
          {period === "yearly"
            ? ` · saves ${money(subscriptionYearlySavingPence(childCount))} a year`
            : ` · or ${money(subscriptionPence(childCount, "yearly"))} a year`}
        </p>
      </div>

      <ul className="pricing-list">
        <li>
          <Check size={16} /> {TRIAL_DAYS}-day full-access free trial — no card required upfront
        </li>
        <li>
          <Check size={16} /> Everything included — capped at{" "}
          {money(subscriptionPence(MAX_BILLED_CHILDREN, "monthly"))}/mo or{" "}
          {money(subscriptionPence(MAX_BILLED_CHILDREN, "yearly"))}/yr for 5+ children
        </li>
        <li>
          <Check size={16} /> Parents and co-parents are always free · zero adverts
        </li>
      </ul>

      <Button size="lg" asChild className="w-full">
        <Link to="/auth" search={{ signup: "yes" }}>
          Start {TRIAL_DAYS}-day free trial <ArrowRight size={16} />
        </Link>
      </Button>
      <p className="pricing-note">
        No card needed to try Chorepot with your family. Cancel anytime.
      </p>
    </div>
  );
}

export function LandingPage() {
  const [inviteCode, setInviteCode] = useState("");
  const [activeShot, setActiveShot] = useState<string>("parent");
  const [inApk, setInApk] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    setInApk(isRunningInApk());
    captureTrafficAttribution();
  }, []);

  function joinWithCode(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const cleaned = inviteCode.trim().toUpperCase();
    if (cleaned.length < 4) return;
    navigate({ to: "/auth", search: { code: cleaned } });
  }

  const currentShot = screenshots.find((s) => s.id === activeShot) ?? screenshots[0];

  return (
    <div className="landing-page">
      <header className="landing-header">
        <Link to="/" className="brand">
          <ChorepotBrandMark />
          chorepot<span className="brand-dot">.</span>
        </Link>

        <nav className="landing-nav">
          <a href="#why">Parents & kids</a>
          <a href="#how-it-works">How it works</a>
          <a href="#screenshots">Inside the app</a>
          <a href="#pricing">Pricing</a>
        </nav>

        <div className="landing-actions">
          <Button variant="outline" size="sm" asChild className="hide-mobile">
            <Link to="/auth">Sign in</Link>
          </Button>
          <Button size="sm" asChild>
            <Link to="/auth" search={{ signup: "yes" }}>
              Get started free
            </Link>
          </Button>
        </div>
      </header>

      <main>
        <section className="hero-section">
          <div className="hero-copy">
            <span className="hero-badge">🌱 MADE FOR UK FAMILIES</span>
            <h1>
              Chores done without the nagging.{" "}
              <span className="text-primary">Pocket money earned with pride.</span>
            </h1>
            <p className="hero-lead">
              You set the chores and what they’re worth. Your children tick them off, cheered on by
              their own Buddy, and you approve with a tap. They learn that money is earned—and you
              get a calmer week.
            </p>

            <div className="hero-ctas">
              <Button size="lg" asChild>
                <Link to="/auth" search={{ signup: "yes" }}>
                  Get started free <ArrowRight size={16} />
                </Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link to="/auth">Sign in</Link>
              </Button>
            </div>
            <ul className="hero-points">
              <li>
                <Check size={15} /> Set up in about two minutes
              </li>
              <li>
                <Check size={15} /> Children don’t need an email address
              </li>
              <li>
                <Check size={15} /> No adverts, ever
              </li>
            </ul>
          </div>

          <div className="hero-visual">
            <WalkthroughVideo />
            <p className="hero-video-caption">
              See the whole app in two and a half minutes—every screen is the real thing.
            </p>
          </div>
        </section>

        <section id="why" className="landing-section">
          <div className="section-intro">
            <span className="eyebrow">ONE APP, TWO HAPPY SIDES</span>
            <h2>Parents get peace. Kids get a reason to help.</h2>
          </div>

          <div className="why-grid">
            <article className="why-card why-parents">
              <h3>
                <ShieldCheck size={20} /> Why parents love it
              </h3>
              <ul>
                {parentBenefits.map((item) => (
                  <li key={item.title}>
                    <Check size={18} />
                    <div>
                      <strong>{item.title}</strong>
                      <p>{item.text}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </article>
            <article className="why-card why-kids">
              <h3>
                <PawPrint size={20} /> Why kids love it
              </h3>
              <ul>
                {childBenefits.map((item) => (
                  <li key={item.title}>
                    <Star size={18} />
                    <div>
                      <strong>{item.title}</strong>
                      <p>{item.text}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </article>
          </div>

          <div className="section-cta">
            <Button size="lg" asChild>
              <Link to="/auth" search={{ signup: "yes" }}>
                Create your family account <ArrowRight size={16} />
              </Link>
            </Button>
          </div>
        </section>

        <section id="how-it-works" className="landing-section">
          <div className="section-intro">
            <span className="eyebrow">SIMPLE & REWARDING</span>
            <h2>How Chorepot works for your family</h2>
            <p>From first chore to payday in four small steps.</p>
          </div>

          <div className="steps-grid steps-four">
            <article className="step-card">
              <span className="step-num">1</span>
              <h3>Set up your family & chores</h3>
              <p>
                Add your children and pick from 80 starter chores or write your own, each with a day
                of the week and a pocket money reward.
              </p>
            </article>
            <article className="step-card">
              <span className="step-num">2</span>
              <h3>Kids tick chores off</h3>
              <p>
                Children see today’s chores, tick them off—adding a photo if you’ve asked for
                one—and earn Stars to look after their Buddy.
              </p>
            </article>
            <article className="step-card">
              <span className="step-num">3</span>
              <h3>You approve with a tap</h3>
              <p>
                Check the photo, approve, or send it back with a friendly note. Approved chores go
                straight onto their balance.
              </p>
            </article>
            <article className="step-card">
              <span className="step-num">4</span>
              <h3>Payday & savings</h3>
              <p>
                On payday you see what each child is owed, hand it over and tap Mark as paid.
                Savings goals keep track of what they’re putting aside.
              </p>
            </article>
          </div>
        </section>

        <section id="screenshots" className="landing-section screenshots-band">
          <div className="section-intro">
            <span className="eyebrow">REAL APP SCREENS</span>
            <h2>Designed for parents and kids alike</h2>
            <p>Take a look around, shown here with a sample family.</p>
          </div>

          <div className="shot-tabs">
            {screenshots.map((shot) => (
              <button
                key={shot.id}
                type="button"
                className={`shot-tab ${activeShot === shot.id ? "active" : ""}`}
                aria-pressed={activeShot === shot.id}
                onClick={() => setActiveShot(shot.id)}
              >
                {shot.label}
              </button>
            ))}
          </div>

          <div className="shot-showcase">
            <div className="shot-frame">
              <div className="shot-bar">
                <span />
                <span />
                <span />
                <small>chorepot · {currentShot.label}</small>
              </div>
              <img
                key={currentShot.id}
                src={currentShot.src}
                alt={currentShot.alt}
                width={1600}
                height={1000}
                loading="lazy"
              />
            </div>
            <div className="shot-caption">
              <h3>{currentShot.title}</h3>
              <p>{currentShot.caption}</p>
            </div>
          </div>
        </section>

        <section id="features" className="landing-section">
          <div className="section-intro">
            <span className="eyebrow">EVERYTHING YOUR FAMILY NEEDS</span>
            <h2>Built around real family routines</h2>
          </div>

          <div className="features-grid">
            <div className="feature-card">
              <span className="feature-icon mint">
                <PawPrint size={20} />
              </span>
              <h3>A Buddy for every child</h3>
              <p>
                50 characters to choose from, each with a home to decorate, outfits to wear and
                moods that brighten when chores get done.
              </p>
            </div>
            <div className="feature-card">
              <span className="feature-icon amber">
                <Gift size={20} />
              </span>
              <h3>Stars, streaks & a Daily Chore Chest</h3>
              <p>
                Stars are pretend rewards for the Star Shop, earned alongside real pocket money.
                Brothers and sisters can send each other high-fives too.
              </p>
            </div>
            <div className="feature-card">
              <span className="feature-icon pink">
                <Camera size={20} />
              </span>
              <h3>Photo proof & parent approval</h3>
              <p>
                Ask for a photo on any chore. Review it, approve in one tap, or send it back with a
                helpful note.
              </p>
            </div>
            <div className="feature-card">
              <span className="feature-icon lavender">
                <Wand2 size={20} />
              </span>
              <h3>Weekly budget, split for you</h3>
              <p>
                Tell Chorepot how much pocket money each child can earn in a week and it shares the
                amount across their chores, to the penny.
              </p>
            </div>
            <div className="feature-card">
              <span className="feature-icon peach">
                <PiggyBank size={20} />
              </span>
              <h3>Savings goals they can see</h3>
              <p>
                Children set a target for a toy, outing or game and watch the bar fill up as they
                put money aside.
              </p>
            </div>
            <div className="feature-card">
              <span className="feature-icon mint">
                <CalendarDays size={20} />
              </span>
              <h3>Weekly or monthly payday</h3>
              <p>
                Choose your payday and see earned, awaiting approval and owed amounts for every
                child. Chorepot keeps the tally—you hand over the money.
              </p>
            </div>
            <div className="feature-card">
              <span className="feature-icon amber">
                <Tablet size={20} />
              </span>
              <h3>Kid Mode on a shared device</h3>
              <p>
                Younger children can use your phone or tablet in Kid Mode, with a 4-digit Parent PIN
                to get back to the grown-up side.
              </p>
            </div>
            <div className="feature-card">
              <span className="feature-icon pink">
                <Users size={20} />
              </span>
              <h3>Co-parents & easy invites</h3>
              <p>
                Invite the other parent and older children by link, WhatsApp, email, QR or a short
                family code.
              </p>
            </div>
            <div className="feature-card">
              <span className="feature-icon lavender">
                <ShieldCheck size={20} />
              </span>
              <h3>Private to your family</h3>
              <p>
                Only the people you invite can see your household. Photos stay in the family, and we
                never sell your information.
              </p>
            </div>
          </div>
        </section>

        <section id="pricing" className="landing-section pricing-band">
          <div className="section-intro">
            <span className="eyebrow">SIMPLE, HONEST PRICING</span>
            <h2>Less than a chocolate bar a week</h2>
            <p>One small price per child, monthly or yearly. Nothing hidden, nothing to upgrade.</p>
          </div>
          <PricingCard />
        </section>

        {!inApk && (
          <section id="android-app" className="landing-section android-download-band">
            <div className="section-intro">
              <span className="eyebrow">ANDROID PHONES & TABLETS</span>
              <h2>Prefer an app on your phone?</h2>
              <p>
                Chorepot works in any web browser, and there’s an Android app for your phone and
                your children’s tablets.
              </p>
            </div>
            <AndroidDownloadCard showQr />
          </section>
        )}

        <section className="cta-banner">
          <div className="cta-banner-inner">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-primary">
                <Sparkles size={14} /> LITTLE CHORES. BIG LIFE LESSONS.
              </span>
              <h2>Ready to start your family’s chore pot?</h2>
              <p>
                Create your account, add your children in about two minutes, and pick a few starter
                chores to get going today.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button size="lg" asChild>
                <Link to="/auth" search={{ signup: "yes" }}>
                  Get started free <ArrowRight size={16} />
                </Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link to="/auth">Sign in</Link>
              </Button>
            </div>
          </div>

          <form id="join-code" className="join-strip" onSubmit={joinWithCode}>
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <KeyRound size={15} className="text-primary" />
              Been invited to a family? Enter your invite code
            </div>
            <div className="hero-join-row">
              <Input
                id="footer-invite-code"
                name="inviteCode"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                placeholder="e.g. A1B2C3"
                maxLength={8}
                aria-label="Family invite code"
              />
              <Button type="submit" variant="secondary">
                Join family <ArrowRight size={14} />
              </Button>
            </div>
          </form>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="flex items-center gap-2 font-extrabold text-foreground">
          <ChorepotBrandMark size="sm" />
          <span>
            chorepot<span className="text-primary">.</span>
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <ShieldCheck size={13} /> Private per-household data
          </span>
          {!inApk && (
            <a
              href={ANDROID_APK_PATH}
              download={ANDROID_APK_FILENAME}
              type="application/vnd.android.package-archive"
              className="font-semibold text-primary hover:underline"
            >
              Download Android APK
            </a>
          )}
          <Dialog>
            <DialogTrigger asChild>
              <button type="button" className="font-semibold text-primary hover:underline">
                Privacy & child data
              </button>
            </DialogTrigger>
            <DialogContent className="max-h-[85vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Privacy & your children’s data</DialogTitle>
                <DialogDescription>
                  How Chorepot looks after your family’s information.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 text-sm text-foreground">
                <div>
                  <h3 className="font-bold">Your household is private</h3>
                  <p className="text-muted-foreground">
                    Chores, balances, savings goals and messages can only be seen by the parents and
                    children you invite into your own household. Other families never see them.
                  </p>
                </div>
                <div>
                  <h3 className="font-bold">Photo proof stays in the family</h3>
                  <p className="text-muted-foreground">
                    Photos your children add to a chore are stored privately and can only be opened
                    by members of your household.
                  </p>
                </div>
                <div>
                  <h3 className="font-bold">Children need very little</h3>
                  <p className="text-muted-foreground">
                    Younger children can be added with just a first name and a Buddy character—no
                    email address required.
                  </p>
                </div>
                <div>
                  <h3 className="font-bold">No adverts, no selling data</h3>
                  <p className="text-muted-foreground">
                    Chorepot shows no advertising to parents or children, and we never sell your
                    family’s information.
                  </p>
                </div>
                <div>
                  <h3 className="font-bold">Questions or deletion requests</h3>
                  <p className="text-muted-foreground">
                    Email{" "}
                    <a
                      className="font-semibold text-primary underline"
                      href={`mailto:${SUPPORT_EMAIL}`}
                    >
                      {SUPPORT_EMAIL}
                    </a>{" "}
                    to ask what we hold about your family or to have it removed.
                  </p>
                </div>
              </div>
            </DialogContent>
          </Dialog>
          <Link to="/privacy" className="font-semibold hover:text-primary hover:underline">
            Privacy Policy
          </Link>
          <Link to="/terms" className="font-semibold hover:text-primary hover:underline">
            Terms
          </Link>
          <Link to="/delete-account" className="font-semibold hover:text-primary hover:underline">
            Delete account
          </Link>
          <a
            href={YOUTUBE_CHANNEL_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold hover:text-primary hover:underline"
          >
            YouTube
          </a>
          <a
            href={`mailto:${SUPPORT_EMAIL}`}
            className="font-semibold text-primary hover:underline"
          >
            {SUPPORT_EMAIL}
          </a>
          <span>{DEVELOPER_NAME} · Made for UK families</span>
        </div>
      </footer>
    </div>
  );
}
