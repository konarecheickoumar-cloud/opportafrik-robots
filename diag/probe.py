import sys, urllib.request, json, re, time, ssl
UA="OpportunitesAfriqueBot/1.0 (+https://opportafrik.com; contact@opportafrik.com)"
def get(u):
    try:
        r=urllib.request.urlopen(urllib.request.Request(u,headers={"User-Agent":UA}),timeout=20)
        return r.status, r.headers.get("content-type",""), r.read(400000).decode("utf-8","replace")
    except urllib.error.HTTPError as e: return e.code, e.headers.get("content-type",""), ""
    except Exception as e: return 0, "", str(e)[:80]
for d in sys.argv[1:]:
    b="https://"+d
    s,ct,t=get(b+"/robots.txt")
    blocked="?"
    if s==200 and "text/plain" in ct:
        # bloc User-agent: *
        blk=re.split(r"(?im)^user-agent:",t); dis=[]
        for x in blk:
            lines=x.strip().splitlines()
            if lines and lines[0].strip()=="*": dis+= [l.split(":",1)[1].strip() for l in lines[1:] if l.lower().startswith("disallow")]
        blocked="TOUT INTERDIT" if "/" in dis else ("ok (%d règles)"%len(dis))
    elif s==200: blocked="robots.txt non texte (défi anti-robots ?)"
    s2,ct2,t2=get(b+"/wp-json/wp/v2/types")
    types=""
    if s2==200 and "json" in ct2:
        try: types=",".join(k for k in json.loads(t2).keys() if k not in("page","attachment","nav_menu_item","wp_block","wp_template","wp_template_part","wp_navigation","wp_global_styles","wp_font_family","wp_font_face"))
        except: types="json?"
    s3,ct3,t3=get(b+"/feed/")
    n=len(re.findall(r"<item>",t3))
    print(f"{d:35} robots={s}:{blocked:28} wp={s2}:{types[:60]:60} feed={s3}:{n}")
    time.sleep(2)
