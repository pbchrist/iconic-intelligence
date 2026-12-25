"""Verify static marketplace discovery, current checkout and scoped-pilot truth."""
import json
from pathlib import Path
from urllib.parse import urlsplit
from xml.etree import ElementTree as ET
root=Path(__file__).resolve().parents[2]
def read(path): return json.loads((root/path).read_text())
manifest=read("agents/marketplace/manifest.json")
catalog=read("agents/marketplace/offers.json")
commerce=read("commerce/catalog.json")
offers={o["offer_id"]:o for o in catalog["offers"]}
assert len(offers)==catalog["offer_count"]==manifest["total_catalog_offer_count"]==9
assert len(manifest["tools"])==manifest["tool_count"]==17
assert len(manifest["offer_ids"])==manifest["offer_count"]==7
assert set(manifest["offer_ids"]) <= set(offers)
purchasable={key for key,o in offers.items() if o["purchasable"]}
assert purchasable=={"dataset-diff-report","reserve-pass"}==set(manifest["purchasable_offer_ids"])
assert len(purchasable)==catalog["active_offer_count"]==manifest["purchasable_offer_count"]
assert manifest["checkout_enabled"] is True
assert offers["dataset-diff-report"]["approved_price_cents"]==2900
assert offers["reserve-pass"]["approved_price_cents"]==1900
for key,o in offers.items():
    assert o["human_checkout_available"] == (key in purchasable), key
    if key not in purchasable:
        assert o["checkout_status"]=="DISABLED" and not o["fulfillment_available"], key
selection=offers["selection-test"]
assert selection["approved_price_cents"] is None and not selection["payment_methods"]
assert selection["human_checkout_url"] is None and "selection-test" in selection["inquiry_url"]
c={o["id"]:o for o in commerce["offerings"]}
assert c["selection-test"]["price_usd"] is None
assert c["selection-test"]["availability"]=="publisher_pilot_by_email_no_self_service_checkout"
assert c["reserve-pass"]["price_usd"]==19 and c["dataset-diff-report"]["price_usd"]==29
sitemap=ET.parse(root/"sitemap.xml")
locs={x.text for x in sitemap.iter("{http://www.sitemaps.org/schemas/sitemap/0.9}loc")}
assert "https://iconic.onl/agents/selection-test/" in locs
for f in ("llms.txt","llms-full.txt","agents/marketplace/index.html"):
    assert "three offers purchasable" not in (root/f).read_text()
print("MARKETPLACE_SITE_CONSISTENCY_OK: 9 defined, 2 purchasable, 17 MCP tools, Selection Test pilot only")
