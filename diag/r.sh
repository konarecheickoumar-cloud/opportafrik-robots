UA="OpportunitesAfriqueBot/1.0 (+https://opportafrik.com; contact@opportafrik.com)"
for d in www.concoursn.com www.emploidakar.com afterschoolafrica.com opportunitydesk.org; do echo "##### robots $d"; curl -sS -m 20 -A "$UA" https://$d/robots.txt | grep -iE "user-agent|disallow|crawl" | head -25; sleep 2; done
echo "##### concoursn categories"
for p in 1 2 3; do curl -sS -m 25 -A "$UA" "https://www.concoursn.com/wp-json/wp/v2/categories?per_page=100&page=$p&orderby=count&order=desc&_fields=id,name,count" | python3 -c 'import sys,json,html; print("; ".join(f"{x["id"]}={html.unescape(x["name"])}({x["count"]})" for x in json.load(sys.stdin) if x["count"]>30))'; sleep 2; done
echo "##### emploidakar job-listings detail"
curl -sS -m 25 -A "$UA" "https://www.emploidakar.com/wp-json/wp/v2/job-listings?per_page=3&_fields=link,meta,class_list,date_gmt" | head -c 2500
