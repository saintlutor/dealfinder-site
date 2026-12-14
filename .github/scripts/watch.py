"""Apply a watch-list command to watch.json. Run by the 'watch list' workflow.
Command text (issue title + body, or the manual input): 'watch add <ids...>' or 'watch remove <ids...>',
ids like rm:123456 or otm:123456."""
import datetime, json, os, re, sys

text = (os.environ.get("TITLE", "") + "\n" + os.environ.get("BODY", "")).strip()
m = re.match(r"\s*watch\s+(add|remove)\b", text, re.I)
if not m:
    sys.exit("not a watch command")
op = m.group(1).lower()
ids = list(dict.fromkeys(re.findall(r"\b(?:rm|otm):\d{1,12}\b", text)))[:200]
W = json.load(open("watch.json", encoding="utf-8")) if os.path.exists("watch.json") else {}
deals = {d["id"]: d for d in json.load(open("deals.json", encoding="utf-8"))["deals"]}
alias = json.load(open("deals.json", encoding="utf-8")).get("alias", {})
today = datetime.date.today().isoformat()
done = []
for i in ids:
    i = alias.get(i, i)
    if op == "add":
        d = deals.get(i)
        if i in W or not d:
            continue
        W[i] = {"price": d["price"], "since": today, "title": d["title"], "address": d["address"],
                "url": d["url"], "image": d.get("image"), "source": d.get("source")}
        done.append(i)
    elif W.pop(i, None) is not None:
        done.append(i)
with open("watch.json", "w", encoding="utf-8") as f:
    json.dump(W, f, indent=1, sort_keys=True, ensure_ascii=False)
print(f"{op}: {', '.join(done) or 'nothing to change'} ({len(W)} on the list)")
