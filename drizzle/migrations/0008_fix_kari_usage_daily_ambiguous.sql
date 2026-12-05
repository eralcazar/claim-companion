CREATE OR REPLACE FUNCTION public.get_kari_usage_daily(_from timestamp with time zone, _to timestamp with time zone)
 RETURNS TABLE(day date, total_tokens bigint, cost_usd_micros bigint, messages bigint)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Solo admin';
  END IF;

  RETURN QUERY
  SELECT (l.created_at AT TIME ZONE 'America/Mexico_City')::date AS d,
         COALESCE(SUM(l.total_tokens),0)::bigint,
         COALESCE(SUM(l.cost_usd_micros),0)::bigint,
         COUNT(*)::bigint
  FROM public.ai_token_usage_log l
  WHERE l.created_at >= _from AND l.created_at < _to
  GROUP BY 1
  ORDER BY 1;
END;
$function$;