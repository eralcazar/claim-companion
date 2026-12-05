ALTER TABLE public.user_pregrants ADD COLUMN ocr_pages_per_month integer CHECK (ocr_pages_per_month IS NULL OR ocr_pages_per_month >= 0);
COMMENT ON COLUMN public.user_pregrants.ocr_pages_per_month IS 'Admin-assigned monthly OCR override; NULL keeps the subscription quota.';

CREATE OR REPLACE FUNCTION public.sync_subscription_ocr_quota(_user_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $function$
DECLARE
  v_pages integer := 0;
  v_override integer;
  v_period_start timestamptz;
  v_period_end timestamptz;
BEGIN
  SELECT g.ocr_pages_per_month INTO v_override
  FROM public.user_pregrants g WHERE g.applied_user_id = _user_id AND g.applied_at IS NOT NULL;
  IF v_override IS NOT NULL THEN
    v_period_start := date_trunc('month', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC';
    v_period_end := v_period_start + interval '1 month';
    INSERT INTO public.ocr_quotas (user_id, subscription_balance, period_start, period_end, updated_at)
    VALUES (_user_id, v_override, v_period_start, v_period_end, now())
    ON CONFLICT (user_id) DO UPDATE
      SET subscription_balance = CASE
            WHEN public.ocr_quotas.period_start = EXCLUDED.period_start
             AND public.ocr_quotas.period_end = EXCLUDED.period_end
            THEN public.ocr_quotas.subscription_balance
            ELSE EXCLUDED.subscription_balance END,
          period_start = EXCLUDED.period_start,
          period_end = EXCLUDED.period_end,
          updated_at = now();
    RETURN;
  END IF;

  SELECT COALESCE(sp.ocr_pages_per_month, 0), s.current_period_start, s.current_period_end
  INTO v_pages, v_period_start, v_period_end
  FROM public.subscriptions s
  LEFT JOIN public.subscription_plans sp ON sp.id = s.plan_id
  WHERE s.user_id = _user_id AND s.status IN ('active','trialing')
  ORDER BY s.updated_at DESC LIMIT 1;

  INSERT INTO public.ocr_quotas (user_id, subscription_balance, period_start, period_end, updated_at)
  VALUES (_user_id, v_pages, v_period_start, v_period_end, now())
  ON CONFLICT (user_id) DO UPDATE
    SET subscription_balance = EXCLUDED.subscription_balance,
        period_start = EXCLUDED.period_start,
        period_end = EXCLUDED.period_end,
        updated_at = now();
END;
$function$;

CREATE OR REPLACE FUNCTION public.sync_pregrant_ocr_quota()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $function$
BEGIN
  IF NEW.applied_user_id IS NOT NULL AND NEW.applied_at IS NOT NULL
     AND NEW.ocr_pages_per_month IS NOT NULL THEN
    PERFORM public.sync_subscription_ocr_quota(NEW.applied_user_id);
  END IF;
  RETURN NULL;
END;
$function$;
REVOKE EXECUTE ON FUNCTION public.sync_pregrant_ocr_quota() FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sync_pregrant_ocr_quota() TO service_role;
CREATE TRIGGER user_pregrants_sync_ocr
AFTER INSERT OR UPDATE OF applied_user_id, applied_at, ocr_pages_per_month
ON public.user_pregrants FOR EACH ROW EXECUTE FUNCTION public.sync_pregrant_ocr_quota();