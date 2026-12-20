# -*- coding: utf-8 -*-
"""Generates seed.sql: platforms + services (starting prices, owner edits them later)."""
import io

P = [
 ("instagram","انستجرام","Instagram","instagram","#E1306C",[
   ("متابعين انستجرام","Instagram Followers","followers",130,100,50000,100),
   ("متابعين عرب","Arab Followers","followers",190,100,20000,100),
   ("لايكات","Likes","likes",45,50,30000,50),
   ("مشاهدات ريلز","Reels Views","views",18,500,1000000,500),
   ("مشاهدات ستوري","Story Views","views",22,500,500000,500),
   ("تعليقات عربية","Arab Comments","comments",400,10,2000,10),
   ("حفظ (Saves)","Saves","saves",30,100,50000,100),
 ]),
 ("tiktok","تيك توك","TikTok","tiktok","#25F4EE",[
   ("متابعين تيك توك","TikTok Followers","followers",150,100,50000,100),
   ("لايكات","Likes","likes",40,50,50000,50),
   ("مشاهدات","Views","views",12,500,2000000,500),
   ("مشاركات (Repost)","Shares","reposts",35,100,50000,100),
   ("تعليقات","Comments","comments",450,10,2000,10),
   ("مفضلة (Favorites)","Favorites","saves",25,100,100000,100),
 ]),
 ("facebook","فيسبوك","Facebook","facebook","#1877F2",[
   ("متابعين صفحة","Page Followers","followers",140,100,50000,100),
   ("لايكات بوست","Post Likes","likes",50,50,30000,50),
   ("مشاهدات فيديو","Video Views","views",15,500,1000000,500),
   ("مشاركات","Shares","reposts",40,100,30000,100),
   ("أعضاء جروب","Group Members","members",350,100,20000,100),
   ("تعليقات","Comments","comments",500,10,2000,10),
 ]),
 ("youtube","يوتيوب","YouTube","youtube","#FF0000",[
   ("مشتركين","Subscribers","subscribers",450,100,20000,100),
   ("مشاهدات","Views","views",45,500,1000000,500),
   ("لايكات","Likes","likes",90,50,30000,50),
   ("ساعات مشاهدة","Watch Hours","watchtime",900,100,20000,100),
   ("تعليقات","Comments","comments",700,10,1000,10),
   ("مشاهدات شورتس","Shorts Views","views",35,500,1000000,500),
 ]),
 ("x","تويتر / X","X (Twitter)","x","#111111",[
   ("متابعين","Followers","followers",180,100,30000,100),
   ("لايكات","Likes","likes",60,50,30000,50),
   ("ريتويت","Retweets","reposts",55,50,20000,50),
   ("مشاهدات","Views","views",20,500,1000000,500),
   ("تعليقات","Comments","comments",600,10,1000,10),
 ]),
 ("telegram","تليجرام","Telegram","telegram","#26A5E4",[
   ("أعضاء قناة","Channel Members","members",160,100,50000,100),
   ("أعضاء جروب","Group Members","members",220,100,30000,100),
   ("مشاهدات بوست","Post Views","views",15,500,500000,500),
   ("رياكشن","Reactions","reactions",40,50,30000,50),
 ]),
 ("snapchat","سناب شات","Snapchat","snapchat","#FFC800",[
   ("متابعين","Followers","followers",200,100,30000,100),
   ("مشاهدات ستوري","Story Views","views",30,500,500000,500),
   ("مشاهدات Spotlight","Spotlight Views","views",25,500,500000,500),
 ]),
 ("whatsapp","واتساب","WhatsApp","whatsapp","#25D366",[
   ("متابعين قناة","Channel Followers","followers",250,100,20000,100),
   ("مشاهدات قناة","Channel Views","views",60,500,500000,500),
   ("أعضاء جروب","Group Members","members",400,100,10000,100),
 ]),
 ("threads","ثريدز","Threads","threads","#111111",[
   ("متابعين","Followers","followers",220,100,20000,100),
   ("لايكات","Likes","likes",70,50,20000,50),
   ("ريبوست","Reposts","reposts",60,50,20000,50),
 ]),
 ("soundcloud","ساوند كلاود","SoundCloud","soundcloud","#FF5500",[
   ("مشغّلات","Plays","views",20,500,500000,500),
   ("متابعين","Followers","followers",190,100,20000,100),
   ("لايكات","Likes","likes",60,50,20000,50),
 ]),
 ("spotify","سبوتيفاي","Spotify","spotify","#1DB954",[
   ("مشغّلات","Plays","views",30,500,500000,500),
   ("متابعين","Followers","followers",260,100,20000,100),
   ("إضافة لبلاي ليست","Playlist Adds","playlist",150,100,20000,100),
 ]),
 ("twitch","تويتش","Twitch","twitch","#9146FF",[
   ("متابعين","Followers","followers",200,100,20000,100),
   ("مشاهدات","Views","views",45,500,500000,500),
 ]),
 ("linkedin","لينكدإن","LinkedIn","linkedin","#0A66C2",[
   ("متابعين","Followers","followers",500,100,10000,100),
   ("لايكات","Likes","likes",200,50,10000,50),
 ]),
 ("pinterest","بينترست","Pinterest","pinterest","#BD081C",[
   ("متابعين","Followers","followers",190,100,20000,100),
   ("حفظ (Saves)","Saves","saves",35,100,50000,100),
 ]),
 ("reddit","ريديت","Reddit","reddit","#FF4500",[
   ("أعضاء (Members)","Members","members",300,100,20000,100),
   ("Upvotes","Upvotes","likes",90,50,20000,50),
 ]),
 ("discord","ديسكورد","Discord","discord","#5865F2",[
   ("أعضاء سيرفر","Server Members","members",320,100,20000,100),
   ("تفاعل (Reactions)","Reactions","reactions",50,50,20000,50),
 ]),
]

def esc(s):
    return s.replace("'", "''")

out = io.StringIO()
out.write("-- Rashq seed: platforms + services. Run after schema.sql.\n")
out.write("-- Prices are starting values in EGP per 1000; the owner edits them from the panel.\n\n")
for i,(slug,ar,en,icon,accent,services) in enumerate(P):
    out.write(f"insert into public.platforms (slug,name_ar,name_en,icon,accent,sort_order)\n"
              f"values ('{slug}','{esc(ar)}','{esc(en)}','{icon}','{accent}',{i})\n"
              f"on conflict (slug) do update set name_ar=excluded.name_ar, name_en=excluded.name_en, icon=excluded.icon, accent=excluded.accent, sort_order=excluded.sort_order;\n")
out.write("\n")
for slug,ar,en,icon,accent,services in P:
    for j,(nar,nen,kind,price,mn,mx,step) in enumerate(services):
        out.write(
          "insert into public.services (platform_id,name_ar,name_en,kind,price_per_1000,min_qty,max_qty,step,sort_order)\n"
          f"select p.id,'{esc(nar)}','{esc(nen)}','{kind}',{price},{mn},{mx},{step},{j} from public.platforms p where p.slug='{slug}'\n"
          f"and not exists (select 1 from public.services s where s.platform_id=p.id and s.name_ar='{esc(nar)}');\n")
out.write("\nupdate public.site_settings set updated_at = now() where id = 1;\n")
open(__file__.replace('seed_catalog.py','seed.sql'),'w',encoding='utf-8').write(out.getvalue())
print("services:", sum(len(x[5]) for x in P), "platforms:", len(P))
