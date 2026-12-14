"""Apply an owner command from an issue title/body (or the manual input). Run by the 'watch list' workflow.
  watch add <ids...> / watch remove <ids...>   -> watch.json   (the shared watch list)
  sold <ids...> / unsold <ids...>               -> removed.json (houses taken off the site for everyone)
ids look like rm:123456 or otm:123456."""
import datetime, json, os, re, sys

text = (os.environ.get("TITLE", "") + "\n" + os.environ.get("BODY", "")).strip()
m = re.match(r"\s*(?:watch\s+(add|remove)|(sold|unsold))\b", text, re.I)
if not m:
    sys.exit("not a command")
op = (m.group(1) or m.group(2)).lower()
ids = list(dict.fromkeys(re.findall(r"\b(?:rm|otm):\d{1,12}\b", text)))[:200]


def load(name):
    return json.load(open(name, encoding="utf-8")) if os.path.exists(name) else {}


def save(name, obj):
    with open(name, "w", encoding="utf-8") as f:
        json.dump(obj, f, indent=1, sort_keys=True, ensure_ascii=False)


data = load("deals.json")
deals = {d["id"]: d for d in data.get("deals", [])}
alias = data.get("alias", {})
today = datetime.date.today().isoformat()
done = []
if op in ("add", "remove"):
    W = load("watch.json")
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
    save("watch.json", W)
    print(f"watch {op}: {', '.join(done) or 'nothing to change'} ({len(W)} on the list)")
else:
    R = load("removed.json")
    for i in ids:
        i = alias.get(i, i)
        if op == "sold":
            if i in R:
                continue
            d = deals.get(i) or {}
            R[i] = {"date": today, "title": d.get("title"), "address": d.get("address"), "price": d.get("price")}
            done.append(i)
        elif R.pop(i, None) is not None:
            done.append(i)
    save("removed.json", R)
    print(f"{op}: {', '.join(done) or 'nothing to change'} ({len(R)} removed in total)")
