-- הפרטים שהלקוח אישר במפורש בחתימה (קנט: גובה ואיפה; כיור בנוי: סוג ומידה), כטקסט כמו שהוצג לו.
alter table public.order_shares add column if not exists confirmed jsonb;
