-- סנכרון הדגמים בהדמיות עם 83 הדגמים הפעילים ב-Odoo (רשימה מצ'אט המוצרים, 27/12/2026).
-- שם וגימורים: כמו ב-Odoo. בוק־מאץ': "כן" ב-Odoo נרשם כאן "כן"; "לא" ב-Odoo לא דורס סימון קיים (שם "לא" יכול להיות גם "לא סומן").
-- שום שורה לא נמחקת: דגם שלא ברשימה רק מוסתר (active=false), ומזהים קיימים לא משתנים. הרצה חוזרת לא יוצרת כפילויות.
alter table public.stones add column if not exists odoo_template_id integer;
alter table public.stones add column if not exists finishes text[];
create unique index if not exists stones_odoo_template_id_key on public.stones (odoo_template_id) where odoo_template_id is not null;

-- 1. דגמים שכבר קיימים כאן
update public.stones s set odoo_template_id = v.odoo, name = v.name, finishes = v.fin::text[], active = true,
  bookmatch = case when v.bm then true else s.bookmatch end, slab_path = coalesce(v.img, s.slab_path)
from (values
  (140,39,'טרוונטין דזרט','{matte}',false,'site:slabs/travertine-desert.jpg'),
  (123,23,'אייבורי קלאוד','{structure}',false,null),
  (120,19,'אייס בלום','{matte,polished,lappato}',true,null),
  (167,69,'אנטיקו קלאסיקו','{matte,polished}',true,null),
  (175,140,'ארבל מיראז׳','{matte}',false,null),
  (151,66,'ארקטיק בלאק','{structure}',false,null),
  (109,5,'בז׳ הרמוני','{matte,polished}',true,null),
  (129,30,'ביאנקו טרוונטינו','{matte}',true,null),
  (128,29,'ביאנקו לאסה','{matte,polished}',true,null),
  (132,35,'גולדן דאסט','{matte,polished}',true,null),
  (117,15,'גולדן סנד','{matte,structure}',false,null),
  (169,71,'גלואו אייבורי','{polished}',true,null),
  (174,77,'גלואו גרין','{polished}',true,null),
  (170,72,'גלואו ויולט','{polished}',true,null),
  (114,14,'ווייט מיסט','{matte,polished}',true,null),
  (176,147,'ווילד טימבר','{brushed}',false,null),
  (130,116,'ולורה','{matte,polished}',true,null),
  (121,21,'ונילה לייט','{matte,polished}',true,null),
  (106,6,'טאג׳ מאהל','{matte,polished}',true,null),
  (137,44,'טאג׳ מאהל מון','{matte,polished}',true,null),
  (138,45,'טאג׳ מאהל מון לייט','{matte,polished}',true,null),
  (183,114,'טקטוניק','{matte,structure}',false,null),
  (161,75,'טרה','{matte}',false,null),
  (112,12,'טרוונטין לאטה','{matte}',true,null),
  (15,223,'טרוונטין עומר','{matte}',false,'site:slabs/travertine-omer.jpg'),
  (142,42,'טרוונטין רומא','{matte}',true,null),
  (164,80,'טרוונטין רוסו','{matte,brushed}',true,null),
  (180,111,'טרוונטינו סולה','{matte}',false,null),
  (135,43,'ליימסטון סיישל','{structure}',false,null),
  (131,34,'לינקולן אורו','{matte,polished}',true,null),
  (172,74,'מיסטיק אופוריה','{polished}',true,null),
  (171,73,'מיסטיק הופ','{polished}',true,null),
  (119,18,'נובה פריים','{matte}',false,null),
  (152,133,'נרו לוקס','{structure}',false,'site:slabs/nero-lux.jpg'),
  (122,22,'סהרה ווייט','{matte,polished,lappato}',true,null),
  (148,52,'סטון בלאק','{structure}',false,null),
  (157,138,'סטון גריי','{brushed}',false,null),
  (110,10,'סטון וייט','{structure}',false,null),
  (179,131,'סטונוויל','{matte}',true,null),
  (141,41,'סמנטו','{matte}',false,'site:slabs/cemento.jpg'),
  (162,78,'פטגוניה','{matte}',true,null),
  (155,136,'פיאטרה טרה','{matte}',false,null),
  (147,61,'פיאטרה רוק','{matte}',false,null),
  (154,57,'פיור די בוסקו','{matte,polished}',true,null),
  (168,68,'פריים סטון','{matte}',true,null),
  (125,135,'קלאוד ויין','{matte}',false,null),
  (146,51,'קלאסיק בלאק','{matte}',false,null),
  (133,36,'קלאסיק ווייט','{matte}',false,null),
  (124,132,'קלקטה אלבה','{matte,polished}',true,null),
  (126,27,'קלקטה קאמל','{matte,polished}',true,null),
  (145,146,'קרבון רוק','{matte,brushed}',false,null),
  (113,112,'קריסטל סנואו','{polished}',false,null),
  (144,134,'רויאל בלאק','{matte}',false,null),
  (156,60,'שאדו סטון','{matte,polished}',true,null)
) as v(id, odoo, name, fin, bm, img) where s.id = v.id;
-- לוח 124 הוצג אצלנו בשם "מצ׳יה וצ׳יה"; לפי תמונת הלוח ב-Odoo זו קלקטה אלבה.
update public.stones set name_en = 'Calacatta Alba' where id = 124;
update public.stones set name_en = 'Travertine Omer' where id = 15;

-- 2. דגמים חדשים
insert into public.stones (odoo_template_id, name, name_en, finishes, bookmatch, slab_path, supplier, active)
select v.odoo, v.name, v.en, v.fin::text[], case when v.bm then true end, v.img, 'Barstone', true from (values
  (40,'ארקטיק סנד','Arctic Sand','{structure}',false,'site:slabs/arctic-sand.jpg'),
  (239,'אבוריו',null,'{matte}',false,'site:slabs/avorio.jpg'),
  (221,'אורו ניו',null,'{matte}',false,'site:slabs/oro-new.jpg'),
  (234,'אזוה באיה',null,'{polished}',false,'site:slabs/azul-bahia.jpg'),
  (229,'אפולו',null,'{matte}',false,'site:slabs/apollo.jpg'),
  (38,'ארבסקטו','Arbasceto','{matte}',false,'site:slabs/arabescato.jpg'),
  (235,'ביאנקו לגונה',null,'{matte}',false,'site:slabs/bianco-laguna.jpg'),
  (226,'בלאק דיאמונד',null,'{polished}',false,null),
  (150,'גריי פיאטרה',null,'{matte}',false,'site:slabs/grey-pietra.jpg'),
  (233,'גרייט קלקטה',null,'{matte}',false,'site:slabs/great-calacatta.jpg'),
  (139,'דמוי עץ אלברו',null,'{brushed}',false,'site:slabs/wood-albero.jpg'),
  (224,'טרוורטין טרה',null,'{polished}',false,'site:slabs/travertine-terra.jpg'),
  (222,'יוניברס',null,'{matte}',false,'site:slabs/universe.jpg'),
  (148,'לבן חלק קוורץ 2141',null,'{lappato}',false,'site:slabs/quartz-2141.jpg'),
  (238,'למבורגיני',null,'{matte}',false,'site:slabs/lamborghini.jpg'),
  (228,'מייקל',null,'{matte}',false,'site:slabs/michael.jpg'),
  (113,'נאו קלאוד',null,'{matte,silk}',false,'site:slabs/neo-cloud.jpg'),
  (227,'סטטריו אקסטרה',null,'{matte}',false,'site:slabs/statuario-extra.jpg'),
  (115,'סיה גולד',null,'{matte}',false,'site:slabs/sia-gold.jpg'),
  (143,'קוורץ לבן בהיר 4500',null,'{lappato}',false,null),
  (225,'קורטינה',null,'{matte}',false,'site:slabs/cortina.jpg'),
  (230,'קלקטה גריזו',null,'{matte}',false,'site:slabs/calacatta-grigio.jpg'),
  (149,'קלקטה ויולה',null,'{matte}',false,null),
  (152,'קלקטה לומוס',null,'{matte}',false,'site:slabs/calacatta-lumos.jpg'),
  (142,'קלקטה קרדו',null,'{matte,polished}',false,'site:slabs/calacatta-cardo.jpg'),
  (144,'קריסטל פורזה מבריק',null,'{polished}',false,'site:slabs/cristal-forza.jpg'),
  (236,'קריסטלו',null,'{polished}',false,'site:slabs/cristallo.jpg'),
  (237,'רומה בלו',null,'{polished}',false,'site:slabs/roma-blue.jpg'),
  (231,'רפאלו',null,'{matte}',false,'site:slabs/raffaello.jpg')
) as v(odoo, name, en, fin, bm, img)
where not exists (select 1 from public.stones s where s.odoo_template_id = v.odoo);

-- 3. פעילים בהדמיות אבל לא ברשימה של Odoo: אמבר, ארקטיק בז׳, בז׳ קלאוד, דזרט סנד, ונה מרינה, ונילה בז׳, טראצו סביה, רויאל אמרלד
update public.stones set active = false where id in (181,139,136,182,184,177,178,165) and odoo_template_id is null;
