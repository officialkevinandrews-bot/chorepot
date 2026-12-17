import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, CheckCircle2, Mail, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { requestAccountDeletion } from "./billing-client";
import { ChorepotBrandMark } from "./brand-logo";
import {
  DEVELOPER_NAME,
  MAX_BILLED_CHILDREN,
  SITE_ORIGIN,
  SUPPORT_EMAIL,
  TRIAL_DAYS,
  isRunningInApk,
  money,
  subscriptionPence,
} from "./model";

const LAST_UPDATED = "17 December 2026";

function LegalShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  const navigate = useNavigate();
  const [inApk, setInApk] = useState(false);

  useEffect(() => {
    setInApk(isRunningInApk());
  }, []);

  function handleInAppBack() {
    if (typeof window !== "undefined" && window.history.length > 1) {
      window.history.back();
    } else {
      void navigate({ to: "/dashboard" });
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-card/80 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-5 py-4">
          {inApk ? (
            <span className="flex items-center gap-2 font-extrabold text-foreground">
              <ChorepotBrandMark size="sm" />
              <span>
                chorepot<span className="text-primary">.</span>
              </span>
            </span>
          ) : (
            <Link to="/" className="flex items-center gap-2 font-extrabold text-foreground">
              <ChorepotBrandMark size="sm" />
              <span>
                chorepot<span className="text-primary">.</span>
              </span>
            </Link>
          )}
          {inApk ? (
            <Button type="button" variant="ghost" size="sm" onClick={handleInAppBack}>
              <ArrowLeft size={15} /> Back
            </Button>
          ) : (
            <Button variant="ghost" size="sm" asChild>
              <Link to="/">
                <ArrowLeft size={15} /> Back to home
              </Link>
            </Button>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-5 py-10">
        <div className="mb-8 space-y-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
            <ShieldCheck size={14} /> {DEVELOPER_NAME} · United Kingdom
          </span>
          <h1 className="text-3xl font-black tracking-tight sm:text-4xl">{title}</h1>
          <p className="text-base text-muted-foreground">{subtitle}</p>
          <p className="text-xs text-muted-foreground">Last updated: {LAST_UPDATED}</p>
        </div>

        <article className="space-y-8 rounded-2xl border border-border bg-card p-6 text-sm leading-relaxed shadow-sm sm:p-8">
          {children}
        </article>

        <footer className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-6 text-xs text-muted-foreground">
          <span>
            © {new Date().getFullYear()} {DEVELOPER_NAME} (Chorepot)
          </span>
          <nav className="flex flex-wrap items-center gap-4">
            <Link to="/privacy" className="font-semibold hover:text-primary hover:underline">
              Privacy Policy
            </Link>
            <Link to="/terms" className="font-semibold hover:text-primary hover:underline">
              Terms of Service
            </Link>
            <Link to="/delete-account" className="font-semibold hover:text-primary hover:underline">
              Delete Account
            </Link>
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="font-semibold text-primary hover:underline"
            >
              {SUPPORT_EMAIL}
            </a>
          </nav>
        </footer>
      </main>
    </div>
  );
}

export function PrivacyPolicyPage() {
  return (
    <LegalShell
      title="Privacy Policy"
      subtitle="How Chorepot collects, protects, and deletes family and children’s information."
    >
      <section className="space-y-2">
        <h2 className="text-lg font-extrabold">1. Who we are</h2>
        <p className="text-muted-foreground">
          Chorepot (available at{" "}
          <a className="font-semibold text-primary underline" href={SITE_ORIGIN}>
            {SITE_ORIGIN}
          </a>{" "}
          and on Android via Google Play) is operated by <strong>{DEVELOPER_NAME}</strong> in the
          United Kingdom. For any privacy questions or data requests, email{" "}
          <a className="font-semibold text-primary underline" href={`mailto:${SUPPORT_EMAIL}`}>
            {SUPPORT_EMAIL}
          </a>
          .
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-extrabold">2. Information we collect</h2>
        <ul className="list-disc space-y-1.5 pl-5 text-muted-foreground">
          <li>
            <strong>Parent & co-parent accounts:</strong> Email address, display name, chosen
            avatar, and authentication credentials (or Google Sign-In identifier).
          </li>
          <li>
            <strong>Child profiles (parent-created):</strong> First name or nickname, chosen Buddy
            character, wearables/room layout, chore history, Care Stars, savings goals, and virtual
            pocket-money balances. Younger children do <strong>not</strong> need an email address or
            separate login.
          </li>
          <li>
            <strong>Optional chore proof photos:</strong> When a child or parent chooses to attach a
            photo of a finished chore, it is stored in private household-only storage and visible
            solely to invited members of that household.
          </li>
          <li>
            <strong>Subscription records:</strong> Plan status, child-tier count, renewal date, and
            non-sensitive payment tokens from Google Play Billing (Android) or Stripe (web). We
            never see or store your full card number.
          </li>
          <li>
            <strong>Camera permission (optional chore photo proof):</strong> If you allow camera
            access on Android, it is used strictly when you or your child chooses to photograph a
            finished chore for parent approval. Photos stay private to your household and are
            automatically cleaned up when chores reset or are deleted.
          </li>
          <li>
            <strong>Optional push notification tokens:</strong> If you enable reminders, we store
            your device push token so we can send chore approval alerts.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-extrabold">
          3. Children’s privacy (UK GDPR & Families Policy)
        </h2>
        <p className="text-muted-foreground">
          Chorepot is designed for parents and children to use together inside a private family
          space:
        </p>
        <ul className="list-disc space-y-1.5 pl-5 text-muted-foreground">
          <li>
            <strong>Zero advertising & zero third-party ad tracking:</strong> We never show adverts
            to parents or children, never embed ad SDKs, and never track children across apps or
            websites.
          </li>
          <li>
            <strong>Parent-controlled accounts:</strong> Only an adult parent creates the household,
            adds child profiles, approves chores, and manages subscriptions behind a Parent Gate /
            PIN.
          </li>
          <li>
            <strong>No real-money purchases for children:</strong> Care Stars used in Buddy Studio
            are earned purely from completed chores and can never be purchased with real money.
          </li>
          <li>
            <strong>Private by default:</strong> There is no public profile, no messaging with
            strangers, and no data sharing outside your household.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-extrabold">4. How we use & share data</h2>
        <p className="text-muted-foreground">
          We only use your information to run Chorepot for your household, sync updates across your
          family devices, process parent subscriptions, and respond to support requests. We never
          sell your family’s personal data. We rely on trusted infrastructure processors solely to
          operate the service: Supabase (database, authentication & private photo storage), Google
          Play Billing (Android subscriptions), Stripe (web subscriptions), and Firebase Cloud
          Messaging (optional alerts).
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-extrabold">5. Data retention & deletion</h2>
        <p className="text-muted-foreground">
          We keep your household data only while your account is active. You can permanently delete
          your account and entire household data—including child profiles, ledger entries, Buddy
          items, and chore proof photos—at any time from{" "}
          <strong>Parent Settings → Delete account</strong> inside the app, or online at{" "}
          <Link to="/delete-account" className="font-semibold text-primary underline">
            chorepot.co.uk/delete-account
          </Link>
          . Statutory payment receipts required for UK tax accounting remain only with Google Play
          or Stripe.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-extrabold">6. Your UK GDPR rights</h2>
        <p className="text-muted-foreground">
          Under UK GDPR you have the right to access, correct, export, or erase your family’s
          personal data, and to withdraw consent at any time. Email{" "}
          <a className="font-semibold text-primary underline" href={`mailto:${SUPPORT_EMAIL}`}>
            {SUPPORT_EMAIL}
          </a>{" "}
          and we will respond within 30 days (usually within 48 hours). You also have the right to
          lodge a complaint with the UK Information Commissioner’s Office (ICO) at{" "}
          <a
            className="font-semibold text-primary underline"
            href="https://ico.org.uk"
            target="_blank"
            rel="noopener noreferrer"
          >
            ico.org.uk
          </a>
          .
        </p>
      </section>
    </LegalShell>
  );
}

export function TermsPage() {
  return (
    <LegalShell
      title="Terms of Service"
      subtitle="Clear, parent-friendly terms for using Chorepot in the United Kingdom."
    >
      <section className="space-y-2">
        <h2 className="text-lg font-extrabold">1. About Chorepot</h2>
        <p className="text-muted-foreground">
          Chorepot is a family chore and pocket-money tracking application operated by{" "}
          <strong>{DEVELOPER_NAME}</strong>. By creating a parent account, you confirm that you are
          at least 18 years old and authorised to manage profiles for children in your household.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-extrabold">2. Virtual pocket-money tracker only</h2>
        <p className="text-muted-foreground">
          Chorepot records chores, virtual balances, savings goals, and payday history for family
          convenience. <strong>Chorepot is not a bank, e-money service, or payment wallet.</strong>{" "}
          We never hold, transmit, or settle pocket-money funds between parents and children—parents
          continue to pay pocket money directly via cash or their own banking arrangements.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-extrabold">
          3. {TRIAL_DAYS}-day free trial & household subscriptions (UK GBP)
        </h2>
        <ul className="list-disc space-y-1.5 pl-5 text-muted-foreground">
          <li>
            <strong>Free trial:</strong> Every new household receives a{" "}
            <strong>{TRIAL_DAYS}-day full-access free trial</strong> with no payment card required
            upfront.
          </li>
          <li>
            <strong>Household pricing:</strong> After your trial, one household subscription covers
            all parents and co-parents plus your active children at{" "}
            <strong>
              {money(subscriptionPence(1, "monthly"))}/month (or{" "}
              {money(subscriptionPence(1, "yearly"))}/year) for your first child
            </strong>
            , plus <strong>£1/month (or £10/year) for each additional child</strong>, capped at{" "}
            <strong>
              {money(subscriptionPence(MAX_BILLED_CHILDREN, "monthly"))}/month (or{" "}
              {money(subscriptionPence(MAX_BILLED_CHILDREN, "yearly"))}/year) for 5 or more children
            </strong>
            .
          </li>
          <li>
            <strong>Billing & auto-renewal:</strong> Subscriptions started in the Android app are
            billed and managed through <strong>Google Play</strong>. Web subscriptions are billed
            and managed through <strong>Stripe</strong>. Subscriptions renew automatically until
            cancelled.
          </li>
          <li>
            <strong>Cancelling anytime:</strong> You can cancel at any time in Google Play
            Subscriptions (Android) or Parent Settings → Manage Billing (Web). You keep full access
            until the end of your paid period.
          </li>
          <li>
            <strong>Your data is never wiped on expiry:</strong> If a trial or subscription lapses,
            your family’s balances, ledger history, avatars, and Buddy items remain safely preserved
            in read-only mode until you resubscribe or choose to delete your account.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-extrabold">4. Refunds & UK consumer rights</h2>
        <p className="text-muted-foreground">
          Google Play subscriptions follow Google Play’s refund policy via your Google Play order
          history. For web subscriptions billed via Stripe, contact{" "}
          <a className="font-semibold text-primary underline" href={`mailto:${SUPPORT_EMAIL}`}>
            {SUPPORT_EMAIL}
          </a>{" "}
          within 14 days of a renewal or unexpected charge and we will be happy to help in line with
          UK Consumer Rights Act 2015 protections.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-extrabold">5. Acceptable use & contact</h2>
        <p className="text-muted-foreground">
          Please use Chorepot only for personal family organisation and do not upload unlawful
          content or attempt to access another household’s data. Questions? Contact{" "}
          <a className="font-semibold text-primary underline" href={`mailto:${SUPPORT_EMAIL}`}>
            {SUPPORT_EMAIL}
          </a>
          .
        </p>
      </section>
    </LegalShell>
  );
}

export function DeleteAccountPage() {
  const navigate = useNavigate();
  const [signedInEmail, setSignedInEmail] = useState<string | null>(null);
  const [confirmWord, setConfirmWord] = useState("");
  const [deleteHousehold, setDeleteHousehold] = useState(true);
  const [busy, setBusy] = useState(false);
  const [deleted, setDeleted] = useState(false);

  useEffect(() => {
    void supabase.auth.getUser().then(({ data }) => {
      setSignedInEmail(data.user?.email ?? null);
    });
  }, []);

  async function handleSelfDelete() {
    if (confirmWord.trim().toUpperCase() !== "DELETE") {
      toast.error("Please type DELETE to confirm permanent account removal.");
      return;
    }
    setBusy(true);
    const res = await requestAccountDeletion({ deleteHousehold });
    setBusy(false);
    if (!res.ok) {
      toast.error(res.error ?? "Could not delete account right now.");
      return;
    }
    setDeleted(true);
    toast.success("Your Chorepot account and data have been permanently deleted.");
    setTimeout(() => {
      void navigate({ to: "/" });
    }, 2200);
  }

  return (
    <LegalShell
      title="Delete Your Account & Data"
      subtitle="Permanently remove your Chorepot parent account and family data at any time."
    >
      <section className="space-y-2">
        <h2 className="text-lg font-extrabold">What gets deleted</h2>
        <p className="text-muted-foreground">
          When you request full household deletion, {DEVELOPER_NAME} permanently removes:
        </p>
        <ul className="list-disc space-y-1.5 pl-5 text-muted-foreground">
          <li>Your parent login, profile name, email address, and push notification tokens.</li>
          <li>
            All parent-managed child profiles, chores, savings goals, virtual pocket-money ledgers,
            and Buddy Studio avatars, wearables, and decorated rooms.
          </li>
          <li>All uploaded chore proof photos stored in private household storage.</li>
          <li>Your household subscription record in Chorepot.</li>
        </ul>
        <p className="text-xs text-muted-foreground">
          <strong>Important:</strong> Deleting your Chorepot account does not automatically cancel
          an active Google Play subscription—please cancel active Android subscriptions in Google
          Play first (Stripe web subscriptions are cancelled automatically). Historical payment
          invoices retained by Google Play or Stripe for UK statutory accounting cannot be deleted
          early.
        </p>
      </section>

      <section className="space-y-3 rounded-xl border border-destructive/30 bg-destructive/5 p-5">
        <h2 className="flex items-center gap-2 text-base font-extrabold text-destructive">
          <Trash2 size={17} /> Option 1: Instant self-service deletion
        </h2>
        {deleted ? (
          <div className="flex items-center gap-2 text-sm font-semibold text-primary">
            <CheckCircle2 size={18} /> Account permanently deleted. Redirecting to home…
          </div>
        ) : signedInEmail ? (
          <div className="space-y-3">
            <p className="text-muted-foreground">
              Signed in as <strong>{signedInEmail}</strong>. You can also trigger this anytime
              inside the Chorepot app via <strong>Settings → Delete account</strong>.
            </p>
            <label className="flex items-start gap-2 text-xs text-foreground">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={deleteHousehold}
                onChange={(e) => setDeleteHousehold(e.target.checked)}
              />
              <span>
                Also delete my entire household (all managed child profiles, chores, balances, Buddy
                items, and proof photos) if I am the household parent.
              </span>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-bold">Type DELETE to confirm permanent removal</span>
              <Input
                value={confirmWord}
                onChange={(e) => setConfirmWord(e.target.value)}
                placeholder="DELETE"
                autoComplete="off"
              />
            </label>
            <Button
              type="button"
              variant="destructive"
              disabled={busy || confirmWord.trim().toUpperCase() !== "DELETE"}
              onClick={() => void handleSelfDelete()}
            >
              <Trash2 size={15} /> {busy ? "Deleting account…" : "Permanently delete my account"}
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-muted-foreground">
              Sign in to delete your account immediately online, or open Chorepot and go to{" "}
              <strong>Settings → Delete account</strong>.
            </p>
            <Button asChild size="sm">
              <Link to="/auth">Sign in to delete account</Link>
            </Button>
          </div>
        )}
      </section>

      <section className="space-y-2">
        <h2 className="flex items-center gap-2 text-base font-extrabold">
          <Mail size={16} className="text-primary" /> Option 2: Request deletion by email
        </h2>
        <p className="text-muted-foreground">
          Can’t access your login? Email{" "}
          <a
            className="font-semibold text-primary underline"
            href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("Chorepot Account Deletion Request")}`}
          >
            {SUPPORT_EMAIL}
          </a>{" "}
          from the parent email address registered on your account (include your household name if
          known). We will verify ownership and permanently erase all data within{" "}
          <strong>48 hours</strong> (and always well within UK GDPR’s 30-day statutory window).
        </p>
      </section>
    </LegalShell>
  );
}
