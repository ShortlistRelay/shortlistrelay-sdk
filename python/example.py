import shortlistrelay as sr

filters = dict(market="JP", model="human_agency", limit=25)
cursor = None
while True:
    page = sr.search(**filters, cursor=cursor)
    matches = sr.shortlist(page["offers"], currency="JPY", unit="month", max_rate=250000)
    for row in matches:
        print(row["provider"], row["plan"], row["basis"], row["rate"], "JPY/month",
              row["minimum_months"], "minimum months", row["notes"],
              row["source_url"], row["checked_date"], row["directory_url"])
    cursor = page["next_cursor"]
    if not cursor:
        break

print(sr.compare("sukima-1", "marsiees-1"))
print(sr.estimate("sukima-1", 8))
