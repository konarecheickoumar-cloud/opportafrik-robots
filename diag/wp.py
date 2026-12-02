import sys, urllib.request, json, time, html
UA="OpportunitesAfriqueBot/1.0 (+https://opportafrik.com; contact@opportafrik.com)"
def j(u):
    try: return json.loads(urllib.request.urlopen(urllib.request.Request(u,headers={"User-Agent":UA}),timeout=25).read())
    except Exception as e: return {"_err":str(e)[:100]}
for d in sys.argv[1:]:
    b="https://"+d+"/wp-json/wp/v2/"
    print("#####",d)
    t=j(b+"types")
    if isinstance(t,dict): print(" types:", {k:v.get("rest_base") for k,v in t.items() if isinstance(v,dict) and k not in("page","attachment","nav_menu_item","wp_block","wp_template","wp_template_part","wp_navigation","wp_global_styles","wp_font_family","wp_font_face")})
    c=j(b+"categories?per_page=25&orderby=count&order=desc&_fields=id,name,count")
    if isinstance(c,list): print(" cats:", "; ".join(f"{x['id']}={html.unescape(x['name'])}({x['count']})" for x in c))
    else: print(" cats:",c)
    for rb in ["posts","job-listings","jobs","job_listing"]:
        p=j(b+rb+"?per_page=5&_fields=date_gmt,title,link")
        if isinstance(p,list) and p:
            print(f" {rb}:")
            for x in p:
                try: print("   ",x.get("date_gmt"),html.unescape(x["title"]["rendered"])[:90],"|",x["link"][:80])
                except Exception: print("   ?",str(x)[:120])
    time.sleep(2)
