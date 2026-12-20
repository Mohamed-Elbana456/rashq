-- Rashq seed: platforms + services. Run after schema.sql.
-- Prices are starting values in EGP per 1000; the owner edits them from the panel.

insert into public.platforms (slug,name_ar,name_en,icon,accent,sort_order)
values ('instagram','انستجرام','Instagram','instagram','#E1306C',0)
on conflict (slug) do update set name_ar=excluded.name_ar, name_en=excluded.name_en, icon=excluded.icon, accent=excluded.accent, sort_order=excluded.sort_order;
insert into public.platforms (slug,name_ar,name_en,icon,accent,sort_order)
values ('tiktok','تيك توك','TikTok','tiktok','#25F4EE',1)
on conflict (slug) do update set name_ar=excluded.name_ar, name_en=excluded.name_en, icon=excluded.icon, accent=excluded.accent, sort_order=excluded.sort_order;
insert into public.platforms (slug,name_ar,name_en,icon,accent,sort_order)
values ('facebook','فيسبوك','Facebook','facebook','#1877F2',2)
on conflict (slug) do update set name_ar=excluded.name_ar, name_en=excluded.name_en, icon=excluded.icon, accent=excluded.accent, sort_order=excluded.sort_order;
insert into public.platforms (slug,name_ar,name_en,icon,accent,sort_order)
values ('youtube','يوتيوب','YouTube','youtube','#FF0000',3)
on conflict (slug) do update set name_ar=excluded.name_ar, name_en=excluded.name_en, icon=excluded.icon, accent=excluded.accent, sort_order=excluded.sort_order;
insert into public.platforms (slug,name_ar,name_en,icon,accent,sort_order)
values ('x','تويتر / X','X (Twitter)','x','#111111',4)
on conflict (slug) do update set name_ar=excluded.name_ar, name_en=excluded.name_en, icon=excluded.icon, accent=excluded.accent, sort_order=excluded.sort_order;
insert into public.platforms (slug,name_ar,name_en,icon,accent,sort_order)
values ('telegram','تليجرام','Telegram','telegram','#26A5E4',5)
on conflict (slug) do update set name_ar=excluded.name_ar, name_en=excluded.name_en, icon=excluded.icon, accent=excluded.accent, sort_order=excluded.sort_order;
insert into public.platforms (slug,name_ar,name_en,icon,accent,sort_order)
values ('snapchat','سناب شات','Snapchat','snapchat','#FFC800',6)
on conflict (slug) do update set name_ar=excluded.name_ar, name_en=excluded.name_en, icon=excluded.icon, accent=excluded.accent, sort_order=excluded.sort_order;
insert into public.platforms (slug,name_ar,name_en,icon,accent,sort_order)
values ('whatsapp','واتساب','WhatsApp','whatsapp','#25D366',7)
on conflict (slug) do update set name_ar=excluded.name_ar, name_en=excluded.name_en, icon=excluded.icon, accent=excluded.accent, sort_order=excluded.sort_order;
insert into public.platforms (slug,name_ar,name_en,icon,accent,sort_order)
values ('threads','ثريدز','Threads','threads','#111111',8)
on conflict (slug) do update set name_ar=excluded.name_ar, name_en=excluded.name_en, icon=excluded.icon, accent=excluded.accent, sort_order=excluded.sort_order;
insert into public.platforms (slug,name_ar,name_en,icon,accent,sort_order)
values ('soundcloud','ساوند كلاود','SoundCloud','soundcloud','#FF5500',9)
on conflict (slug) do update set name_ar=excluded.name_ar, name_en=excluded.name_en, icon=excluded.icon, accent=excluded.accent, sort_order=excluded.sort_order;
insert into public.platforms (slug,name_ar,name_en,icon,accent,sort_order)
values ('spotify','سبوتيفاي','Spotify','spotify','#1DB954',10)
on conflict (slug) do update set name_ar=excluded.name_ar, name_en=excluded.name_en, icon=excluded.icon, accent=excluded.accent, sort_order=excluded.sort_order;
insert into public.platforms (slug,name_ar,name_en,icon,accent,sort_order)
values ('twitch','تويتش','Twitch','twitch','#9146FF',11)
on conflict (slug) do update set name_ar=excluded.name_ar, name_en=excluded.name_en, icon=excluded.icon, accent=excluded.accent, sort_order=excluded.sort_order;
insert into public.platforms (slug,name_ar,name_en,icon,accent,sort_order)
values ('linkedin','لينكدإن','LinkedIn','linkedin','#0A66C2',12)
on conflict (slug) do update set name_ar=excluded.name_ar, name_en=excluded.name_en, icon=excluded.icon, accent=excluded.accent, sort_order=excluded.sort_order;
insert into public.platforms (slug,name_ar,name_en,icon,accent,sort_order)
values ('pinterest','بينترست','Pinterest','pinterest','#BD081C',13)
on conflict (slug) do update set name_ar=excluded.name_ar, name_en=excluded.name_en, icon=excluded.icon, accent=excluded.accent, sort_order=excluded.sort_order;
insert into public.platforms (slug,name_ar,name_en,icon,accent,sort_order)
values ('reddit','ريديت','Reddit','reddit','#FF4500',14)
on conflict (slug) do update set name_ar=excluded.name_ar, name_en=excluded.name_en, icon=excluded.icon, accent=excluded.accent, sort_order=excluded.sort_order;
insert into public.platforms (slug,name_ar,name_en,icon,accent,sort_order)
values ('discord','ديسكورد','Discord','discord','#5865F2',15)
on conflict (slug) do update set name_ar=excluded.name_ar, name_en=excluded.name_en, icon=excluded.icon, accent=excluded.accent, sort_order=excluded.sort_order;

insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'متابعين انستجرام','Instagram Followers','followers',130,100,50000,100,0 from public.platforms p where p.slug='instagram'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='متابعين انستجرام');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'متابعين عرب','Arab Followers','followers',190,100,20000,100,1 from public.platforms p where p.slug='instagram'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='متابعين عرب');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'لايكات','Likes','likes',45,50,30000,50,2 from public.platforms p where p.slug='instagram'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='لايكات');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'مشاهدات ريلز','Reels Views','views',18,500,1000000,500,3 from public.platforms p where p.slug='instagram'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='مشاهدات ريلز');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'مشاهدات ستوري','Story Views','views',22,500,500000,500,4 from public.platforms p where p.slug='instagram'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='مشاهدات ستوري');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'تعليقات عربية','Arab Comments','comments',400,10,2000,10,5 from public.platforms p where p.slug='instagram'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='تعليقات عربية');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'حفظ (Saves)','Saves','saves',30,100,50000,100,6 from public.platforms p where p.slug='instagram'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='حفظ (Saves)');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'متابعين تيك توك','TikTok Followers','followers',150,100,50000,100,0 from public.platforms p where p.slug='tiktok'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='متابعين تيك توك');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'لايكات','Likes','likes',40,50,50000,50,1 from public.platforms p where p.slug='tiktok'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='لايكات');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'مشاهدات','Views','views',12,500,2000000,500,2 from public.platforms p where p.slug='tiktok'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='مشاهدات');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'مشاركات (Repost)','Shares','reposts',35,100,50000,100,3 from public.platforms p where p.slug='tiktok'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='مشاركات (Repost)');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'تعليقات','Comments','comments',450,10,2000,10,4 from public.platforms p where p.slug='tiktok'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='تعليقات');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'مفضلة (Favorites)','Favorites','saves',25,100,100000,100,5 from public.platforms p where p.slug='tiktok'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='مفضلة (Favorites)');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'متابعين صفحة','Page Followers','followers',140,100,50000,100,0 from public.platforms p where p.slug='facebook'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='متابعين صفحة');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'لايكات بوست','Post Likes','likes',50,50,30000,50,1 from public.platforms p where p.slug='facebook'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='لايكات بوست');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'مشاهدات فيديو','Video Views','views',15,500,1000000,500,2 from public.platforms p where p.slug='facebook'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='مشاهدات فيديو');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'مشاركات','Shares','reposts',40,100,30000,100,3 from public.platforms p where p.slug='facebook'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='مشاركات');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'أعضاء جروب','Group Members','members',350,100,20000,100,4 from public.platforms p where p.slug='facebook'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='أعضاء جروب');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'تعليقات','Comments','comments',500,10,2000,10,5 from public.platforms p where p.slug='facebook'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='تعليقات');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'مشتركين','Subscribers','subscribers',450,100,20000,100,0 from public.platforms p where p.slug='youtube'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='مشتركين');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'مشاهدات','Views','views',45,500,1000000,500,1 from public.platforms p where p.slug='youtube'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='مشاهدات');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'لايكات','Likes','likes',90,50,30000,50,2 from public.platforms p where p.slug='youtube'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='لايكات');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'ساعات مشاهدة','Watch Hours','watchtime',900,100,20000,100,3 from public.platforms p where p.slug='youtube'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='ساعات مشاهدة');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'تعليقات','Comments','comments',700,10,1000,10,4 from public.platforms p where p.slug='youtube'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='تعليقات');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'مشاهدات شورتس','Shorts Views','views',35,500,1000000,500,5 from public.platforms p where p.slug='youtube'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='مشاهدات شورتس');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'متابعين','Followers','followers',180,100,30000,100,0 from public.platforms p where p.slug='x'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='متابعين');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'لايكات','Likes','likes',60,50,30000,50,1 from public.platforms p where p.slug='x'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='لايكات');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'ريتويت','Retweets','reposts',55,50,20000,50,2 from public.platforms p where p.slug='x'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='ريتويت');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'مشاهدات','Views','views',20,500,1000000,500,3 from public.platforms p where p.slug='x'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='مشاهدات');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'تعليقات','Comments','comments',600,10,1000,10,4 from public.platforms p where p.slug='x'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='تعليقات');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'أعضاء قناة','Channel Members','members',160,100,50000,100,0 from public.platforms p where p.slug='telegram'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='أعضاء قناة');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'أعضاء جروب','Group Members','members',220,100,30000,100,1 from public.platforms p where p.slug='telegram'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='أعضاء جروب');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'مشاهدات بوست','Post Views','views',15,500,500000,500,2 from public.platforms p where p.slug='telegram'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='مشاهدات بوست');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'رياكشن','Reactions','reactions',40,50,30000,50,3 from public.platforms p where p.slug='telegram'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='رياكشن');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'متابعين','Followers','followers',200,100,30000,100,0 from public.platforms p where p.slug='snapchat'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='متابعين');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'مشاهدات ستوري','Story Views','views',30,500,500000,500,1 from public.platforms p where p.slug='snapchat'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='مشاهدات ستوري');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'مشاهدات Spotlight','Spotlight Views','views',25,500,500000,500,2 from public.platforms p where p.slug='snapchat'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='مشاهدات Spotlight');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'متابعين قناة','Channel Followers','followers',250,100,20000,100,0 from public.platforms p where p.slug='whatsapp'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='متابعين قناة');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'مشاهدات قناة','Channel Views','views',60,500,500000,500,1 from public.platforms p where p.slug='whatsapp'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='مشاهدات قناة');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'أعضاء جروب','Group Members','members',400,100,10000,100,2 from public.platforms p where p.slug='whatsapp'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='أعضاء جروب');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'متابعين','Followers','followers',220,100,20000,100,0 from public.platforms p where p.slug='threads'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='متابعين');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'لايكات','Likes','likes',70,50,20000,50,1 from public.platforms p where p.slug='threads'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='لايكات');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'ريبوست','Reposts','reposts',60,50,20000,50,2 from public.platforms p where p.slug='threads'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='ريبوست');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'مشغّلات','Plays','views',20,500,500000,500,0 from public.platforms p where p.slug='soundcloud'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='مشغّلات');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'متابعين','Followers','followers',190,100,20000,100,1 from public.platforms p where p.slug='soundcloud'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='متابعين');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'لايكات','Likes','likes',60,50,20000,50,2 from public.platforms p where p.slug='soundcloud'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='لايكات');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'مشغّلات','Plays','views',30,500,500000,500,0 from public.platforms p where p.slug='spotify'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='مشغّلات');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'متابعين','Followers','followers',260,100,20000,100,1 from public.platforms p where p.slug='spotify'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='متابعين');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'إضافة لبلاي ليست','Playlist Adds','playlist',150,100,20000,100,2 from public.platforms p where p.slug='spotify'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='إضافة لبلاي ليست');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'متابعين','Followers','followers',200,100,20000,100,0 from public.platforms p where p.slug='twitch'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='متابعين');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'مشاهدات','Views','views',45,500,500000,500,1 from public.platforms p where p.slug='twitch'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='مشاهدات');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'متابعين','Followers','followers',500,100,10000,100,0 from public.platforms p where p.slug='linkedin'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='متابعين');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'لايكات','Likes','likes',200,50,10000,50,1 from public.platforms p where p.slug='linkedin'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='لايكات');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'متابعين','Followers','followers',190,100,20000,100,0 from public.platforms p where p.slug='pinterest'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='متابعين');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'حفظ (Saves)','Saves','saves',35,100,50000,100,1 from public.platforms p where p.slug='pinterest'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='حفظ (Saves)');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'أعضاء (Members)','Members','members',300,100,20000,100,0 from public.platforms p where p.slug='reddit'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='أعضاء (Members)');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'Upvotes','Upvotes','likes',90,50,20000,50,1 from public.platforms p where p.slug='reddit'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='Upvotes');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'أعضاء سيرفر','Server Members','members',320,100,20000,100,0 from public.platforms p where p.slug='discord'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='أعضاء سيرفر');
insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)
select p.id,'تفاعل (Reactions)','Reactions','reactions',50,50,20000,50,1 from public.platforms p where p.slug='discord'
and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='تفاعل (Reactions)');

update public.site_settings set updated_at = now() where id = 1;
