CREATE TABLE public.household_subscriptions (
  household_id uuid PRIMARY KEY REFERENCES public.households(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'trialing' CHECK (status IN ('trialing','active','past_due','canceled','expired','founder_free')),
  provider text NOT NULL DEFAULT 'trial' CHECK (provider IN ('trial','stripe','google_play','founder')),
  billing_period text CHECK (billing_period IS NULL OR billing_period IN ('monthly','yearly')),
  licensed_children int NOT NULL DEFAULT 1,
  trial_starts_at timestamptz NOT NULL DEFAULT now(),
  trial_ends_at timestamptz NOT NULL DEFAULT (now() + interval '14 days'),
  current_period_end timestamptz,
  cancel_at_period_end boolean NOT NULL DEFAULT false,
  is_founder_free boolean NOT NULL DEFAULT false,
  comped_note text,
  stripe_customer_id text,
  stripe_subscription_id text,
  google_play_purchase_token text,
  google_play_base_plan_id text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.household_subscriptions TO authenticated;
GRANT ALL ON public.household_subscriptions TO service_role;

ALTER TABLE public.household_subscriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY family_subscription_read ON public.household_subscriptions
  FOR SELECT TO authenticated
  USING (household_id IN (SELECT r.household_id FROM public.user_roles r WHERE r.user_id = (SELECT auth.uid())));

CREATE FUNCTION public.create_household_trial() RETURNS trigger
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.household_subscriptions (household_id, status, provider, trial_starts_at, trial_ends_at)
  VALUES (new.id, 'trialing', 'trial', now(), now() + interval '14 days')
  ON CONFLICT (household_id) DO NOTHING;
  RETURN new;
END $$;

REVOKE EXECUTE ON FUNCTION public.create_household_trial() FROM public, anon, authenticated;

CREATE TRIGGER household_trial_start AFTER INSERT ON public.households
  FOR EACH ROW EXECUTE FUNCTION public.create_household_trial();

INSERT INTO public.household_subscriptions (household_id)
SELECT h.id FROM public.households h
WHERE NOT EXISTS (SELECT 1 FROM public.household_subscriptions s WHERE s.household_id = h.id);