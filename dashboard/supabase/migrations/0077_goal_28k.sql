-- Big goal lowered from €30K to €28K revenue by June 2027 (Alvaro, 2026-12-03)
update public.kpi_targets set target = 28000 where metric = 'Revenue' and target = 30000;
