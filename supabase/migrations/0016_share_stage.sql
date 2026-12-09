-- שני שלבי אישור ללקוח: pre = לפני המדידה (עיצוב, קנט, סוג הכיור), final = המידות הסופיות אחרי המדידה.
-- קישורים קיימים נשארים "final" — כמו שעבדו עד היום.
alter table public.order_shares add column if not exists stage text not null default 'final';
do $$ begin
  alter table public.order_shares add constraint order_shares_stage_chk check (stage in ('pre', 'final'));
exception when duplicate_object then null; end $$;
